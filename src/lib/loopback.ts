// "Is this really the developer's own computer?" Used by the rails around APP_ENV=local (env.ts) and by
// the local outbox page. No framework imports, so both can be tested on their own.

const LOOPBACK = /^(localhost|127(\.\d{1,3}){3}|::1|::ffff:127(\.\d{1,3}){3})$/i;

export const isLoopbackHost = (hostname: string) => LOOPBACK.test(hostname.replace(/^\[|\]$/g, ""));

export function isLoopbackUrl(v: string) {
  try { return isLoopbackHost(new URL(v).hostname); } catch { return false; }
}

// Variables that hosting platforms set by themselves. One of them present means "not a developer's computer".
const HOST_MARKERS = ["VERCEL", "VERCEL_ENV", "NETLIFY", "AWS_LAMBDA_FUNCTION_NAME", "AWS_EXECUTION_ENV", "K_SERVICE", "KUBERNETES_SERVICE_HOST", "FLY_APP_NAME", "RENDER", "RAILWAY_ENVIRONMENT", "DYNO", "WEBSITE_INSTANCE_ID"];
export const hostingPlatform = (vars: Record<string, string | undefined>) => HOST_MARKERS.find((k) => vars[k]) ?? null;

/** True only if every address the request names, including those a proxy recorded, is this computer. */
export function isLoopbackRequest(h: { get(name: string): string | null }) {
  const hosts = [h.get("host"), ...(h.get("x-forwarded-host") ?? "").split(",")].map((v) => v?.trim()).filter((v): v is string => !!v);
  const clients = [...(h.get("x-forwarded-for") ?? "").split(","), h.get("x-real-ip")].map((v) => v?.trim()).filter((v): v is string => !!v);
  return hosts.length > 0 && hosts.every((v) => isLoopbackUrl(`http://${v}`)) && clients.every(isLoopbackHost) && !h.get("forwarded");
}
