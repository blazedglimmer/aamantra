// Prints the HMAC of each email for BETA_ALLOWLIST_HMACS (never store plaintext invitees).
// Usage: npm run allowlist:hash -- someone@example.test other@example.test
import "./load-env.ts";
import { hmacHex } from "../src/lib/crypto.ts";

const key = process.env.BETA_ALLOWLIST_KEY;
if (!key) { console.error("BETA_ALLOWLIST_KEY is not set"); process.exit(1); }
const emails = process.argv.slice(2);
if (!emails.length) { console.error("Give one or more email addresses"); process.exit(1); }
console.log(emails.map((e) => hmacHex(key, e.trim().toLowerCase())).join(","));
