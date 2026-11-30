import type { OrganizationRole } from "../models/Membership.js";

declare global {
  namespace Express {
    interface Request {
      authUser?: { _id: unknown; name: string; email: string };
      membership?: { _id: unknown; organization: unknown; user: unknown; role: OrganizationRole; status: string };
    }
  }
}
export {};
