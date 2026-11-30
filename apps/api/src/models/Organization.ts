import { model, Schema, type InferSchemaType } from "mongoose";

const organizationSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
  status: { type: String, enum: ["active", "suspended"], default: "active", required: true }
}, { timestamps: true });
organizationSchema.index({ slug: 1 }, { unique: true });
export type Organization = InferSchemaType<typeof organizationSchema>;
export const OrganizationModel = model("Organization", organizationSchema);
