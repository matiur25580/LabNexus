import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/labnexus"),
  AUTH_ACCESS_TOKEN_SECRET: z.string().min(32),
  AUTH_TOKEN_ISSUER: z.string().min(1).default("labnexus-api"),
  AUTH_TOKEN_AUDIENCE: z.string().min(1).default("labnexus-web"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14)
});
const parsed = schema.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
if (parsed.data.NODE_ENV === "production" &&
    (parsed.data.AUTH_ACCESS_TOKEN_SECRET.length < 48 || parsed.data.AUTH_ACCESS_TOKEN_SECRET.startsWith("replace-this-"))) {
  throw new Error("Production AUTH_ACCESS_TOKEN_SECRET must be a unique random value of at least 48 characters.");
}
export const env = parsed.data;
