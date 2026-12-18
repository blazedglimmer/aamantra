// Server error reporting hook. Errors are logged as scrubbed JSON lines (no emails, tokens or
// content). An external error tracker (e.g. Sentry) is an integration point, not installed.
export async function register() {}

export async function onRequestError(err: unknown, request: { path: string; method: string }, context: { routerKind: string; routeType: string; routePath?: string }) {
  const { logError } = await import("./src/lib/logger.ts");
  logError("request.error", err, { method: request.method, route: context.routePath ?? "unknown", kind: context.routeType });
}
