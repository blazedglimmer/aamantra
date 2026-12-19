// Server error reporting hook: every unhandled request error goes through the observability
// abstraction (scrubbed log line; Sentry-compatible event only when SENTRY_DSN is configured).
export async function register() {}

export async function onRequestError(err: unknown, request: { path: string; method: string }, context: { routerKind: string; routeType: string; routePath?: string }) {
  const { captureError } = await import("./src/lib/observability.ts");
  captureError(err, { area: "request", method: request.method, route: context.routePath ?? "unknown", kind: context.routeType });
}
