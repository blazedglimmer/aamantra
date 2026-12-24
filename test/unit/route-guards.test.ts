// F-2: getSession() only says who is signed in. Pages, actions and routes must use requireUser(),
// requireUserPage() or an admin guard, which also check consent and a pending account deletion.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// Files that may ask for the bare session, and why.
const ALLOWED: Record<string, string> = {
  "app/_components/SiteHeader.tsx": "chooses between Sign in and the account menu",
  "app/sign-in/page.tsx": "skips the form for someone already signed in",
  "app/settings/restore/page.tsx": "for accounts waiting to be deleted",
  "app/_actions/account.ts": "restores such an account",
  "app/admin/verify/page.tsx": "second-factor step, decides with adminState()",
  "app/_actions/admin.ts": "second-factor step, decides with adminState()",
};
const files = (fs.readdirSync("app", { recursive: true }) as string[]).map((f) => `app/${f.replace(/\\/g, "/")}`).filter((f) => /\.tsx?$/.test(f));

test("only the listed files use the bare session; no route handler does", () => {
  const using = files.filter((f) => /\bgetSession\s*\(/.test(fs.readFileSync(f, "utf8"))).sort();
  assert.deepEqual(using, Object.keys(ALLOWED).sort());
  assert.ok(!using.some((f) => f.endsWith("/route.ts")));
});

test("every route handler is either known to be public or guarded", () => {
  const PUBLIC = /^app\/(api\/(auth|beacon|cron|csp-report|health|ready)\/|g\/|i\/|m\/|review\/)/;
  for (const f of files.filter((x) => x.endsWith("/route.ts") && !PUBLIC.test(x))) assert.match(fs.readFileSync(f, "utf8"), /await require(User|Admin)\(\)/, f);
});

test("consent is waived only for the consent step and the account pages", () => {
  const waived = files.filter((f) => /consent:\s*false/.test(fs.readFileSync(f, "utf8"))).sort();
  assert.deepEqual(waived, ["app/_actions/account.ts", "app/settings/page.tsx", "app/welcome/page.tsx"]);
});
