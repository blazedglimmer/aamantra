// Keyed hashes and signed tokens (node:crypto only). Each purpose uses its own key (SECURITY §2).
import crypto from "node:crypto";

export const hmacHex = (key: string, data: string) => crypto.createHmac("sha256", key).update(data).digest("hex");
export const sha256Hex = (data: Buffer | string) => crypto.createHash("sha256").update(data).digest("hex");

export function timingSafeEqualStr(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Unambiguous lowercase alphabet for slugs (no 0/o, 1/l/i).
const ALPHA = "abcdefghjkmnpqrstuvwxyz23456789";
export function randomSuffix(len = 6) {
  // Rejection sampling: 248 = 8 × 31, so bytes >= 248 are discarded and every letter is equally likely.
  let s = "";
  while (s.length < len) for (const b of crypto.randomBytes(len * 2)) { if (b < 248 && s.length < len) s += ALPHA[b % ALPHA.length]; }
  return s;
}

export const randomKey = (bytes = 16) => crypto.randomBytes(bytes).toString("base64url");

// Compact signed token: base64url(JSON payload) + "." + base64url(HMAC). Payload carries `exp` (ms).
export function signToken(key: string, payload: Record<string, unknown>) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken<T extends { exp: number }>(key: string, token: string, now = Date.now()): T | null {
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const expect = crypto.createHmac("sha256", key).update(body).digest("base64url");
  if (!timingSafeEqualStr(sig, expect)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
    if (typeof p.exp !== "number" || p.exp < now) return null;
    return p;
  } catch {
    return null;
  }
}
