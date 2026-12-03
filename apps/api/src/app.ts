import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { authRouter } from "./routes/auth.js";
import { organizationsRouter } from "./routes/organizations.js";
import { laboratoryRouter } from "./routes/laboratory.js";
import { testingRouter } from "./routes/testing.js";
import { equipmentRouter } from "./routes/equipment.js";
import { qualityControlRouter } from "./routes/quality-control.js";
import { inventoryRouter } from "./routes/inventory.js";
import { requisitionsRouter } from "./routes/requisitions.js";
import { specimenCustodyRouter } from "./routes/specimen-custody.js";
import { HttpError } from "./lib/http.js";

export const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: env.WEB_ORIGIN,
  credentials: true,
  methods: ["GET", "POST", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json({ limit: "100kb", strict: true }));
app.use(cookieParser());
app.get("/api/v1/health", (_req, res) => res.status(200).json({
  status: "ok", service: "labnexus-api", timestamp: new Date().toISOString()
}));
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/organizations", organizationsRouter);
app.use("/api/v1/organizations", laboratoryRouter);
app.use("/api/v1/organizations", testingRouter);
app.use("/api/v1/organizations", equipmentRouter);
app.use("/api/v1/organizations", qualityControlRouter);
app.use("/api/v1/organizations", inventoryRouter);
app.use("/api/v1/organizations", requisitionsRouter);
app.use("/api/v1/organizations", specimenCustodyRouter);
app.use("/api/v1", (_req, res) => res.status(404).json({
  error: { code: "ROUTE_NOT_FOUND", message: "The requested API route was not found." }
}));
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ error: { code: "INVALID_JSON", message: "Request body must contain valid JSON." } });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (typeof err === "object" && err !== null && "name" in err && err.name === "ZodError") {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "One or more request fields are invalid." } });
    return;
  }
  console.error("Unhandled API error", err instanceof Error ? err.name : "unknown error");
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred." } });
});
