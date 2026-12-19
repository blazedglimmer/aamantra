// Open-redirect guard for post-sign-in destinations (security audit, Dec 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { safeNext } from "../../src/lib/safe-next.ts";

test("same-site paths pass through", () => {
  for (const ok of ["/dashboard", "/c/0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b/edit/names?imported=1", "/admin", "/settings"]) assert.equal(safeNext(ok), ok);
});

test("anything that could leave the site falls back to the dashboard", () => {
  const bad = [
    "//evil.example", "/\\evil.example", "/\t/evil.example", "/\n/evil.example", "/%09/evil.example", "/%5Cevil.example",
    "/%2F%2Fevil.example", "https://evil.example", "javascript:alert(1)", "evil.example", "", " /dashboard", "/dash board",
    "/\u0000x", "/x y", 42, null, undefined, "/" + "a".repeat(600),
  ];
  for (const b of bad) assert.equal(safeNext(b), "/dashboard", JSON.stringify(b));
});
