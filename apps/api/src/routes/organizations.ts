import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { OrganizationModel } from "../models/Organization.js";
import { MembershipModel, ORGANIZATION_ROLES } from "../models/Membership.js";
import { UserModel } from "../models/User.js";
import { asyncHandler, HttpError } from "../lib/http.js";
import { authenticate, requireOrganizationMembership, requirePermission } from "../middleware/auth.js";

export const organizationsRouter = Router();
organizationsRouter.use(authenticate);
const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().toLowerCase().min(3).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
});
const addMemberSchema = z.object({
  email: z.string().trim().email().max(254),
  role: z.enum(ORGANIZATION_ROLES).default("technician")
});
const safeOrganization = (organization: { _id: unknown; name: string; slug: string; status: string }) => ({
  id: String(organization._id), name: organization.name, slug: organization.slug, status: organization.status
});

organizationsRouter.post("/", asyncHandler(async (req, res) => {
  const input = createSchema.parse(req.body);
  let organization;
  try { organization = await OrganizationModel.create(input); }
  catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      throw new HttpError(409, "ORGANIZATION_SLUG_TAKEN", "That organization URL is already in use.");
    }
    throw error;
  }
  try {
    await MembershipModel.create({
      organization: organization._id, user: req.authUser!._id, role: "owner",
      status: "active", createdBy: req.authUser!._id
    });
  } catch (error) {
    await OrganizationModel.deleteOne({ _id: organization._id });
    throw error;
  }
  res.status(201).json({ organization: safeOrganization(organization), role: "owner" });
}));

organizationsRouter.get("/", asyncHandler(async (req, res) => {
  const memberships = await MembershipModel.find({ user: req.authUser!._id, status: "active" })
    .populate("organization", "name slug status").lean();
  res.json({ organizations: memberships
    .filter(item => item.organization && (item.organization as unknown as { status?: string }).status === "active")
    .map(item => {
      const organization = item.organization as unknown as { _id: unknown; name: string; slug: string; status: string };
      return { ...safeOrganization(organization), role: item.role, membershipId: String(item._id) };
    }) });
}));

organizationsRouter.get("/:organizationId", requireOrganizationMembership, requirePermission("organization:read"), asyncHandler(async (req, res) => {
  const organization = await OrganizationModel.findOne({ _id: req.params.organizationId, status: "active" });
  if (!organization) throw new HttpError(404, "ORGANIZATION_NOT_FOUND", "The requested organization was not found.");
  res.json({ organization: safeOrganization(organization), role: req.membership!.role });
}));

organizationsRouter.get("/:organizationId/members", requireOrganizationMembership, requirePermission("members:read"), asyncHandler(async (req, res) => {
  const members = await MembershipModel.find({ organization: req.params.organizationId })
    .populate("user", "name email status").sort({ createdAt: 1 }).lean();
  res.json({ members: members.filter(item => item.user).map(item => {
    const user = item.user as unknown as { _id: unknown; name: string; email: string };
    return {
      id: String(item._id), role: item.role, status: item.status,
      user: { id: String(user._id), name: user.name, email: user.email }
    };
  }) });
}));

organizationsRouter.post("/:organizationId/members", requireOrganizationMembership, requirePermission("members:manage"), asyncHandler(async (req, res) => {
  const input = addMemberSchema.parse(req.body);
  const actorRole = req.membership!.role;
  if (actorRole !== "owner" && (input.role === "owner" || input.role === "lab_administrator")) {
    throw new HttpError(403, "ROLE_ASSIGNMENT_FORBIDDEN", "Only an organization owner can assign this role.");
  }
  const user = await UserModel.findOne({ email: input.email.toLowerCase(), status: "active" });
  if (!user) throw new HttpError(404, "ACTIVE_USER_NOT_FOUND", "No active account exists for that email. Invitations are not enabled.");
  try {
    const membership = await MembershipModel.create({
      organization: req.params.organizationId, user: user._id, role: input.role,
      status: "active", createdBy: req.authUser!._id
    });
    res.status(201).json({ membership: { id: String(membership._id), role: membership.role, status: membership.status, user: { id: String(user._id), name: user.name, email: user.email } } });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      throw new HttpError(409, "MEMBERSHIP_EXISTS", "This user already has a membership in the organization.");
    }
    throw error;
  }
}));

organizationsRouter.patch("/:organizationId/members/:membershipId/suspend", requireOrganizationMembership, requirePermission("members:manage"), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.membershipId)) {
    throw new HttpError(404, "MEMBERSHIP_NOT_FOUND", "The membership was not found.");
  }
  const target = await MembershipModel.findOne({ _id: req.params.membershipId, organization: req.params.organizationId, status: "active" });
  if (!target) throw new HttpError(404, "MEMBERSHIP_NOT_FOUND", "The membership was not found.");
  if (String(target.user) === String(req.authUser!._id)) {
    throw new HttpError(409, "SELF_SUSPENSION_NOT_ALLOWED", "You cannot suspend your own active membership.");
  }
  if (target.role === "owner") {
    throw new HttpError(409, "OWNER_TRANSFER_REQUIRED", "Owner suspension is disabled until an ownership-transfer workflow exists.");
  }
  if (target.role === "lab_administrator" && req.membership!.role !== "owner") {
    throw new HttpError(403, "OWNER_ACTION_REQUIRED", "Only an owner can suspend a lab administrator.");
  }
  target.status = "suspended";
  await target.save();
  res.json({ membership: { id: String(target._id), status: target.status } });
}));
