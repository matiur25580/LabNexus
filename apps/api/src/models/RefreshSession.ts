import { model, Schema, type InferSchemaType } from "mongoose";

const refreshSessionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  familyId: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date, default: null },
  replacedByTokenHash: { type: String, default: null, select: false },
  userAgent: { type: String, maxlength: 500, default: null },
  ipAddress: { type: String, maxlength: 64, default: null }
}, { timestamps: true });
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
refreshSessionSchema.index({ user: 1, familyId: 1, revokedAt: 1 });
export type RefreshSession = InferSchemaType<typeof refreshSessionSchema>;
export const RefreshSessionModel = model("RefreshSession", refreshSessionSchema);
