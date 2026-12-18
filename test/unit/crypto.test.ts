import { test } from "node:test";
import assert from "node:assert/strict";
import { signToken, verifyToken, randomSuffix, hmacHex, timingSafeEqualStr } from "../../src/lib/crypto.ts";

test("signed tokens verify, expire and reject tampering or the wrong key", () => {
  const t = signToken("k1", { sid: "s", exp: Date.now() + 60_000 });
  assert.equal(verifyToken<{ sid: string; exp: number }>("k1", t)?.sid, "s");
  assert.equal(verifyToken("k2", t), null);
  assert.equal(verifyToken("k1", t, Date.now() + 120_000), null);
  const [body, sig] = t.split(".");
  const forged = Buffer.from(JSON.stringify({ sid: "admin", exp: Date.now() + 60_000 })).toString("base64url");
  assert.equal(verifyToken("k1", `${forged}.${sig}`), null);
  assert.equal(verifyToken("k1", `${body}.${sig}.x`), null);
  assert.equal(verifyToken("k1", "garbage"), null);
  assert.equal(verifyToken("k1", signToken("k1", { sid: "s" } as never)), null, "a token without exp never verifies");
});

test("slug suffixes use the unambiguous alphabet with no modulo bias", () => {
  const counts = new Map<string, number>();
  for (let i = 0; i < 4000; i++) for (const c of randomSuffix(8)) counts.set(c, (counts.get(c) ?? 0) + 1);
  assert.equal(counts.size, 31);
  for (const c of "01ilo") assert.ok(!counts.has(c), c);
  const vals = [...counts.values()];
  const mean = 32000 / 31;
  for (const v of vals) assert.ok(Math.abs(v - mean) < mean * 0.15, `count ${v} vs mean ${mean}`);
});

test("HMAC and constant-time comparison", () => {
  assert.equal(hmacHex("k", "a"), hmacHex("k", "a"));
  assert.notEqual(hmacHex("k", "a"), hmacHex("k2", "a"));
  assert.ok(timingSafeEqualStr("abc", "abc"));
  assert.ok(!timingSafeEqualStr("abc", "abd"));
  assert.ok(!timingSafeEqualStr("abc", "ab"));
});
