import { model, Schema, type InferSchemaType } from "mongoose";

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  status: { type: String, enum: ["active", "disabled"], default: "active", required: true }
}, { timestamps: true });
userSchema.index({ email: 1 }, { unique: true });
export type User = InferSchemaType<typeof userSchema>;
export const UserModel = model("User", userSchema);
