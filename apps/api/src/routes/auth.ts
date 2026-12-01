import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { UserModel } from "../models/User.js";
import { MembershipModel } from "../models/Membership.js";
import { RefreshSessionModel } from "../models/RefreshSession.js";
import { asyncHandler, HttpError, requireTrustedOrigin } from "../lib/http.js";
import { authenticate } from "../middleware/auth.js";
import {
  clearRefreshCookie, createAccessToken, hashRefreshToken, issueRefreshSession,
  REFRESH_COOKIE, setRefreshCookie
} from "../services/tokens.js";
import { env } from "../config/env.js";
import { randomBytes } from "node:crypto";

export const authRouter = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: true, legacyHeaders: false });
authRouter.use(authLimiter);
const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128)
});
const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) });
const safeUser = (user: { _id: unknown; name: string; email: string }) => ({
  id: String(user._id), name: user.name, email: user.email
});
const sessionMetadata = (req: { get(name: string): string | undefined; ip?: string }) => ({
  userAgent: req.get("user-agent"), ipAddress: req.ip
});

authRouter.post("/register", asyncHandler(async (req, res) => {
  const input = registerSchema.parse(req.body);
  const email = input.email.toLowerCase();
  const passwordHash = await bcrypt.hash(input.password, 12);
  let user;
  try { user = await UserModel.create({ name: input.name, email, passwordHash }); }
  catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      throw new HttpError(409, "EMAIL_ALREADY_REGISTERED", "An account with this email already exists.");
    }
    throw error;
  }
  await issueRefreshSession(String(user._id), res, sessionMetadata(req));
  res.status(201).json({ accessToken: createAccessToken(String(user._id)), user: safeUser(user) });
}));

authRouter.post("/login", asyncHandler(async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = await UserModel.findOne({ email: input.email.toLowerCase() }).select("+passwordHash");
  if (!user || user.status !== "active" || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }
  await issueRefreshSession(String(user._id), res, sessionMetadata(req));
  res.status(200).json({ accessToken: createAccessToken(String(user._id)), user: safeUser(user) });
}));

authRouter.post("/refresh", asyncHandler(async (req, res) => {
  requireTrustedOrigin(req);
  const oldToken = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (!oldToken || oldToken.length > 256) throw new HttpError(401, "INVALID_REFRESH_SESSION", "The session has expired. Please sign in again.");
  const oldHash = hashRefreshToken(oldToken);
  const session = await RefreshSessionModel.findOne({ tokenHash: oldHash }).select("+tokenHash +replacedByTokenHash");
  if (!session) throw new HttpError(401, "INVALID_REFRESH_SESSION", "The session has expired. Please sign in again.");
  if (session.revokedAt) {
    await RefreshSessionModel.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    clearRefreshCookie(res);
    throw new HttpError(401, "REFRESH_TOKEN_REUSE", "Session reuse was detected. Please sign in again.");
  }
  if (session.expiresAt <= new Date()) {
    session.revokedAt = new Date();
    await session.save();
    clearRefreshCookie(res);
    throw new HttpError(401, "INVALID_REFRESH_SESSION", "The session has expired. Please sign in again.");
  }
  const user = await UserModel.findById(session.user).select("_id name email status");
  if (!user || user.status !== "active") {
    await RefreshSessionModel.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    clearRefreshCookie(res);
    throw new HttpError(401, "INVALID_REFRESH_SESSION", "The session is no longer active.");
  }
  const nextToken = randomBytes(48).toString("base64url");
  const nextHash = hashRefreshToken(nextToken);
  await RefreshSessionModel.create({
    user: user._id, tokenHash: nextHash, familyId: session.familyId,
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86400000),
    userAgent: req.get("user-agent")?.slice(0, 500) ?? null,
    ipAddress: req.ip?.slice(0, 64) ?? null
  });
  const rotated = await RefreshSessionModel.updateOne(
    { _id: session._id, revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { revokedAt: new Date(), replacedByTokenHash: nextHash } }
  );
  if (rotated.modifiedCount !== 1) {
    await RefreshSessionModel.deleteOne({ tokenHash: nextHash });
    const latest = await RefreshSessionModel.findById(session._id);
    if (latest?.revokedAt) await RefreshSessionModel.updateMany({ familyId: session.familyId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    clearRefreshCookie(res);
    throw new HttpError(401, "INVALID_REFRESH_SESSION", "The session could not be refreshed. Please sign in again.");
  }
  setRefreshCookie(res, nextToken);
  res.status(200).json({ accessToken: createAccessToken(String(user._id)), user: safeUser(user) });
}));

authRouter.post("/logout", asyncHandler(async (req, res) => {
  requireTrustedOrigin(req);
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (token) await RefreshSessionModel.updateOne({ tokenHash: hashRefreshToken(token), revokedAt: null }, { $set: { revokedAt: new Date() } });
  clearRefreshCookie(res);
  res.status(204).send();
}));

authRouter.post("/logout-all", authenticate, asyncHandler(async (req, res) => {
  requireTrustedOrigin(req);
  await RefreshSessionModel.updateMany({ user: req.authUser!._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  clearRefreshCookie(res);
  res.status(204).send();
}));

authRouter.get("/me", authenticate, asyncHandler(async (req, res) => {
  const memberships = await MembershipModel.find({ user: req.authUser!._id, status: "active" })
    .populate("organization", "name slug status").lean();
  res.json({
    user: { id: String(req.authUser!._id), name: req.authUser!.name, email: req.authUser!.email },
    memberships: memberships.filter(item => item.organization && (item.organization as unknown as { status?: string }).status === "active")
      .map(item => {
        const organization = item.organization as unknown as { _id: unknown; name: string; slug: string };
        return {
          id: String(item._id), role: item.role,
          organization: { id: String(organization._id), name: organization.name, slug: organization.slug }
        };
      })
  });
}));
