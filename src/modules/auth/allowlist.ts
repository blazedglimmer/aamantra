// Invite-only beta allowlist (D22; SECURITY-AND-PRIVACY §2): HMACs of invited emails, never
// plaintext. Checked before an OTP is sent and again before an account is created.
import { env } from "../../lib/env.ts";
import { hmacHex, timingSafeEqualStr } from "../../lib/crypto.ts";

export const normaliseEmail = (e: string) => e.trim().toLowerCase();

export function isAllowlisted(email: string) {
  const cfg = env();
  if (!cfg.BETA_ALLOWLIST_ENABLED) return true;
  if (isAdminEmail(email)) return true;
  if (!cfg.BETA_ALLOWLIST_KEY) return false;
  const h = hmacHex(cfg.BETA_ALLOWLIST_KEY, normaliseEmail(email));
  return cfg.BETA_ALLOWLIST_HMACS.some((x) => timingSafeEqualStr(x.toLowerCase(), h));
}

export const isAdminEmail = (email: string) => env().ADMIN_EMAILS.map(normaliseEmail).includes(normaliseEmail(email));
