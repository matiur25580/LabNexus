import type { Types } from "mongoose";
import type { OrganizationRole } from "../models/Membership.js";

declare global {
  namespace Express {
    interface Request {
      authUser?: { _id: Types.ObjectId; name: string; email: string };
      membership?: {
        _id: Types.ObjectId;
        organization: Types.ObjectId;
        user: Types.ObjectId;
        role: OrganizationRole;
        status: string;
      };
    }
  }
}
export {};
