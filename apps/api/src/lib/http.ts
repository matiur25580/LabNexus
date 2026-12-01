import type { NextFunction, Request, RequestHandler, Response } from "express";
import { env } from "../config/env.js";

export class HttpError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
    this.name = "HttpError";
  }
}
export const asyncHandler = (
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler => (req, res, next) => {
  void handler(req, res, next).catch(next);
};
export function requireTrustedOrigin(req: Request): void {
  if (req.get("origin") !== env.WEB_ORIGIN) {
    throw new HttpError(403, "UNTRUSTED_ORIGIN", "The request origin is not allowed.");
  }
}
