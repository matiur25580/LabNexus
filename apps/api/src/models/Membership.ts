import { model, Schema, type InferSchemaType } from "mongoose";

export const ORGANIZATION_ROLES = [
  "owner",
  "lab_administrator",
  "principal_investigator",
  "lab_manager",
  "technician",
  "quality_reviewer",
  "auditor",
  "read_only_analyst"
] as const;
export type OrganizationRole = typeof ORGANIZATION_ROLES[number];

const membershipSchema = new Schema({
  organization: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },
  role: { type: String, enum: ORGANIZATION_ROLES, required: true },
  status: { type: String, enum: ["active", "suspended"], default: "active", required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });
membershipSchema.index({ organization: 1, user: 1 }, { unique: true });
membershipSchema.index({ user: 1, status: 1 });
membershipSchema.index({ organization: 1, status: 1, role: 1 });
export type Membership = InferSchemaType<typeof membershipSchema>;
export const MembershipModel = model("Membership", membershipSchema);
