import { createHash, randomBytes } from "node:crypto";
import jwt, { type JwtPayload } from "jsonwebtoken";
import type { Response } from "express";
import { env } from "../config/env.js";
import { RefreshSessionModel } from "../models/RefreshSession.js";

export const REFRESH_COOKIE = "labnexus_refresh";
const cookieOptions = () => ({
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/api/v1/auth",
  maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
});
export function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, cookieOptions());
}
export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions(), maxAge: 0 });
}
export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
export function createAccessToken(userId: string): string {
  return jwt.sign({}, env.AUTH_ACCESS_TOKEN_SECRET, {
    algorithm: "HS256",
    subject: userId,
    issuer: env.AUTH_TOKEN_ISSUER,
    audience: env.AUTH_TOKEN_AUDIENCE,
    expiresIn: 900
  });
}
export function verifyAccessToken(token: string): string {
  const payload = jwt.verify(token, env.AUTH_ACCESS_TOKEN_SECRET, {
    algorithms: ["HS256"],
    issuer: env.AUTH_TOKEN_ISSUER,
    audience: env.AUTH_TOKEN_AUDIENCE
  }) as JwtPayload;
  if (typeof payload.sub !== "string") throw new Error("Invalid token subject");
  return payload.sub;
}
export async function issueRefreshSession(
  userId: string,
  res: Response,
  metadata: { userAgent?: string; ipAddress?: string },
  familyId = randomBytes(18).toString("hex")
): Promise<void> {
  const token = randomBytes(48).toString("base64url");
  const tokenHash = hashRefreshToken(token);
  await RefreshSessionModel.create({
    user: userId,
    tokenHash,
    familyId,
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86400000),
    userAgent: metadata.userAgent?.slice(0, 500) ?? null,
    ipAddress: metadata.ipAddress?.slice(0, 64) ?? null
  });
  setRefreshCookie(res, token);
}
