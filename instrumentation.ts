// Server error reporting hook: every unhandled request error goes through the observability
// abstraction (scrubbed log line; Sentry-compatible event only when SENTRY_DSN is configured).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  // Report a wrong configuration when the server starts, not on the first guest's visit. /api/ready
  // answers 503 until it is corrected.
  const { env } = await import("./src/lib/env.ts");
  try { env(); } catch (e) { console.error(JSON.stringify({ level: "error", event: "config.invalid", message: (e as Error).message })); }
}

export async function onRequestError(err: unknown, request: { path: string; method: string; headers: { [key: string]: string | string[] | undefined } }, context: { routerKind: string; routeType: string; routePath?: string }) {
  const { captureError } = await import("./src/lib/observability.ts");
  const rid = request.headers["x-request-id"] ?? request.headers["x-vercel-id"];
  captureError(err, { area: "request", rid: typeof rid === "string" ? rid.slice(0, 64) : undefined, method: request.method, route: context.routePath ?? "unknown", kind: context.routeType });
}
