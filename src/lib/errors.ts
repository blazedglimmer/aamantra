// Typed application errors. Messages are safe to show to the signed-in user; they never carry
// content or personal data (SECURITY-AND-PRIVACY §6).
export type ErrorCode =
  | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "INVALID" | "CONFLICT" | "RATE_LIMITED"
  | "PRECONDITION" | "DISABLED" | "RENDER_FAILED" | "UPLOAD_REJECTED";

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly details?: Record<string, unknown>;
  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.details = details;
  }
}

export const notFound = (what = "Not found") => new AppError("NOT_FOUND", what);
export const forbidden = () => new AppError("FORBIDDEN", "You do not have access to this.");
export const invalid = (message: string, details?: Record<string, unknown>) => new AppError("INVALID", message, details);

export const HTTP_STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, INVALID: 400, CONFLICT: 409, RATE_LIMITED: 429,
  PRECONDITION: 412, DISABLED: 403, RENDER_FAILED: 502, UPLOAD_REJECTED: 422,
};

// Result type returned by Server Actions to client components.
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: ErrorCode; message: string; details?: Record<string, unknown> };

export function toActionError(e: unknown): Extract<ActionResult, { ok: false }> {
  if (e instanceof AppError) return { ok: false, code: e.code, message: e.message, details: e.details };
  if (e && typeof e === "object" && "digest" in e) throw e; // Next.js redirect / notFound control flow
  const ref = captureError(e, { area: "action" }).slice(0, 12); // the same reference is in the log line
  return { ok: false, code: "INVALID", message: `Something went wrong. Please try again.${ref ? ` (Reference ${ref})` : ""}` };
}

import { captureError } from "./observability.ts";
