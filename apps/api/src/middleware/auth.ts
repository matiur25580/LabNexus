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
  owner: ["organization:read", "members:read", "members:manage", "workspace:read", "sites:list", "sites:create", "sites:assign", "sites:manage", "equipment:read", "equipment:manage", "samples:read", "samples:manage", "samples:custody:read", "methods:read", "methods:manage", "methods:publish", "tests:read", "tests:manage", "tests:execute", "results:read", "results:enter", "results:approve"],
  lab_administrator: ["organization:read", "members:read", "members:manage", "workspace:read", "sites:list", "sites:create", "sites:assign", "sites:manage", "equipment:read", "equipment:manage", "samples:read", "samples:manage", "samples:custody:read", "methods:read", "methods:manage", "methods:publish", "tests:read", "tests:manage", "tests:execute", "results:read", "results:enter", "results:approve"],
  principal_investigator: ["organization:read", "members:read", "workspace:read", "sites:list", "sites:create", "equipment:read", "samples:read", "samples:manage", "samples:custody:read", "methods:read", "methods:manage", "tests:read", "tests:manage", "results:read", "results:enter"],
  lab_manager: ["organization:read", "members:read", "workspace:read", "sites:list", "sites:create", "sites:assign", "sites:manage", "equipment:read", "equipment:manage", "samples:read", "samples:manage", "samples:custody:read", "methods:read", "methods:manage", "tests:read", "tests:manage", "tests:execute", "results:read", "results:enter"],
  technician: ["organization:read", "workspace:read", "sites:list", "equipment:read", "samples:read", "samples:manage", "samples:custody:read", "methods:read", "tests:read", "tests:execute", "results:read", "results:enter"],
  quality_reviewer: ["organization:read", "workspace:read", "sites:list", "equipment:read", "samples:read", "samples:custody:read", "methods:read", "methods:publish", "tests:read", "results:read", "results:approve"],
  auditor: ["organization:read", "members:read", "workspace:read", "sites:list", "equipment:read", "samples:read", "samples:custody:read", "methods:read", "tests:read", "results:read"],
  read_only_analyst: ["organization:read", "workspace:read", "sites:list", "equipment:read", "samples:read", "methods:read", "tests:read", "results:read"]
};
export function requirePermission(permission: string): RequestHandler {
  return (req, _res, next) => {
    if (!req.membership || !permissions[req.membership.role]?.includes(permission)) {
      next(new HttpError(403, "PERMISSION_DENIED", "You do not have permission to perform this action."));
      return;
    }
    next();
  };
}
