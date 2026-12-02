import type { RequestHandler } from "express";
import mongoose from "mongoose";
import { UserModel } from "../models/User.js";
import { OrganizationModel } from "../models/Organization.js";
import { MembershipModel } from "../models/Membership.js";
import { verifyAccessToken } from "../services/tokens.js";
import { asyncHandler, HttpError } from "../lib/http.js";
import type { OrganizationRole } from "../models/Membership.js";

export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const header = req.get("authorization");
  if (!header?.startsWith("Bearer ")) throw new HttpError(401, "AUTH_REQUIRED", "Authentication is required.");
  let userId: string;
  try { userId = verifyAccessToken(header.slice(7)); }
  catch { throw new HttpError(401, "INVALID_SESSION", "The session is invalid or has expired."); }
  const user = await UserModel.findById(userId).select("_id name email status");
  if (!user || user.status !== "active") throw new HttpError(401, "INVALID_SESSION", "The session is invalid or has expired.");
  req.authUser = { _id: user._id, name: user.name, email: user.email };
  next();
});

export const requireOrganizationMembership: RequestHandler = asyncHandler(async (req, _res, next) => {
  if (!req.authUser) throw new HttpError(401, "AUTH_REQUIRED", "Authentication is required.");
  if (!mongoose.isValidObjectId(req.params.organizationId)) {
    throw new HttpError(404, "ORGANIZATION_NOT_FOUND", "The requested organization was not found.");
  }
  const organization = await OrganizationModel.findOne({ _id: req.params.organizationId, status: "active" }).select("_id");
  if (!organization) throw new HttpError(404, "ORGANIZATION_NOT_FOUND", "The requested organization was not found.");
  const membership = await MembershipModel.findOne({
    organization: organization._id,
    user: req.authUser._id,
    status: "active"
  });
  if (!membership) throw new HttpError(404, "ORGANIZATION_NOT_FOUND", "The requested organization was not found.");
  req.membership = {
    _id: membership._id,
    organization: membership.organization,
    user: membership.user,
    role: membership.role as OrganizationRole,
    status: membership.status
  };
  next();
});

const permissions: Record<OrganizationRole, string[]> = {
  owner: ["organization:read", "members:read", "members:manage", "workspace:read", "sites:read", "sites:manage", "samples:read", "samples:manage", "samples:custody", "methods:read", "methods:manage", "methods:publish", "tests:read", "tests:manage", "tests:execute", "results:read", "results:enter", "results:approve", "equipment:read", "equipment:manage", "equipment:events:manage", "quality:read", "quality:manage", "quality:run", "quality:review", "inventory:read", "inventory:manage", "inventory:receive", "inventory:move"],
  lab_administrator: ["organization:read", "members:read", "members:manage", "workspace:read", "sites:read", "sites:manage", "samples:read", "samples:manage", "samples:custody", "methods:read", "methods:manage", "methods:publish", "tests:read", "tests:manage", "tests:execute", "results:read", "results:enter", "results:approve", "equipment:read", "equipment:manage", "equipment:events:manage", "quality:read", "quality:manage", "quality:run", "quality:review", "inventory:read", "inventory:manage", "inventory:receive", "inventory:move"],
  principal_investigator: ["organization:read", "members:read", "workspace:read", "sites:read", "sites:manage", "samples:read", "samples:manage", "samples:custody", "methods:read", "methods:manage", "tests:read", "tests:manage", "results:read", "results:enter", "equipment:read", "equipment:manage", "equipment:events:manage", "quality:read", "quality:manage", "quality:run", "inventory:read", "inventory:manage", "inventory:receive", "inventory:move"],
  lab_manager: ["organization:read", "members:read", "workspace:read", "sites:read", "sites:manage", "samples:read", "samples:manage", "samples:custody", "methods:read", "methods:manage", "tests:read", "tests:manage", "tests:execute", "results:read", "results:enter", "equipment:read", "equipment:manage", "equipment:events:manage", "quality:read", "quality:manage", "quality:run", "inventory:read", "inventory:manage", "inventory:receive", "inventory:move"],
  technician: ["organization:read", "workspace:read", "sites:read", "samples:read", "samples:manage", "samples:custody", "methods:read", "tests:read", "tests:execute", "results:read", "results:enter", "equipment:read", "quality:read", "quality:run", "inventory:read", "inventory:manage", "inventory:receive", "inventory:move"],
  quality_reviewer: ["organization:read", "workspace:read", "sites:read", "samples:read", "methods:read", "methods:publish", "tests:read", "results:read", "results:approve", "equipment:read", "equipment:events:manage", "quality:read", "quality:review", "inventory:read", "inventory:manage", "inventory:receive", "inventory:move"],
  auditor: ["organization:read", "members:read", "workspace:read", "sites:read", "samples:read", "methods:read", "tests:read", "results:read", "equipment:read", "quality:read", "inventory:read", "inventory:manage", "inventory:receive", "inventory:move"],
  read_only_analyst: ["organization:read", "workspace:read", "sites:read", "samples:read", "methods:read", "tests:read", "results:read", "equipment:read", "quality:read", "inventory:read", "inventory:manage", "inventory:receive", "inventory:move"]
};
export function hasPermission(role: OrganizationRole, permission: string): boolean { return permissions[role]?.includes(permission) ?? false; }
export function requirePermission(permission: string): RequestHandler {
  return (req, _res, next) => {
    if (!req.membership || !hasPermission(req.membership.role, permission)) {
      next(new HttpError(403, "PERMISSION_DENIED", "You do not have permission to perform this action."));
      return;
    }
    next();
  };
}
