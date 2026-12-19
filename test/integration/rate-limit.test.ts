// Shared rate limiting against the real PostgreSQL store: atomicity under concurrency, several
// separate processes sharing one limit (multi-instance), window reset, isolation between policies
// and identifiers, fail-safe behaviour when the store is unavailable, and 429 + Retry-After.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setupTestDb, teardown } from "./setup.ts";

type RL = typeof import("../../src/lib/rate-limit.ts");
let rl: RL;
const run = promisify(execFile);

before(async () => {
  await setupTestDb();
  rl = await import("../../src/lib/rate-limit.ts");
});
after(teardown);

const pol = (name: string, max: number, windowSec = 60, onStoreError: "deny" | "allow" = "deny") => ({ name, max, windowSec, onStoreError });

test("allows exactly max hits in a window, then refuses with a Retry-After inside the window", async () => {
  const p = pol("t-basic", 3, 120);
  const r = [];
  for (let i = 0; i < 5; i++) r.push(await rl.limit(p, "id-1"));
  assert.deepEqual(r.map((x) => x.ok), [true, true, true, false, false]);
  assert.equal(r[2].remaining, 0);
  assert.ok(r[4].retryAfterSec > 0 && r[4].retryAfterSec <= 120, `retryAfter ${r[4].retryAfterSec}`);
});

test("policies and identifiers are independent; keys are HMACs (no raw identifier stored)", async () => {
  const a = pol("t-iso-a", 1), b = pol("t-iso-b", 1);
  assert.equal((await rl.limit(a, "person@example.test")).ok, true);
  assert.equal((await rl.limit(a, "person@example.test")).ok, false);
  assert.equal((await rl.limit(b, "person@example.test")).ok, true);
  assert.equal((await rl.limit(a, "other@example.test")).ok, true);
  const { db } = await import("../../src/lib/db.ts");
  const keys = (await db().rateLimitBucket.findMany({ select: { key: true } })).map((k) => k.key);
  assert.ok(keys.every((k) => /^[0-9a-f]{64}$/.test(k)), "keys are hex HMACs");
  assert.ok(!keys.some((k) => k.includes("example")), "no raw identifier in keys");
});

test("atomic under concurrency: 200 simultaneous hits on one key allow exactly max", async () => {
  const p = pol("t-concurrent", 25);
  const res = await Promise.all(Array.from({ length: 200 }, () => rl.limit(p, "same")));
  assert.equal(res.filter((r) => r.ok).length, 25);
});

test("multi-instance: four separate processes sharing one limit allow exactly max in total", async () => {
  const p = pol("t-multi", 30);
  const worker = new URL("./workers/rate-limit-worker.ts", import.meta.url);
  const outs = await Promise.all([0, 1, 2, 3].map(() => run(process.execPath, ["--conditions=react-server", worker.pathname.replace(/^\/([A-Za-z]:)/, "$1"), JSON.stringify(p), "shared-id", "25"], { env: process.env })));
  const total = outs.map((o) => JSON.parse(o.stdout)).reduce((s, x) => s + x.allowed, 0);
  assert.equal(total, 30, "100 hits across 4 processes -> exactly 30 allowed");
});

test("the window resets after it expires", async () => {
  const p = pol("t-reset", 1, 1);
  assert.equal((await rl.limit(p, "r")).ok, true);
  assert.equal((await rl.limit(p, "r")).ok, false);
  await new Promise((r) => setTimeout(r, 1200));
  assert.equal((await rl.limit(p, "r")).ok, true);
});

test("store failure: sensitive policies fail closed, telemetry policies fail open", async () => {
  rl.setRateLimitStoreForTests({ incr: async () => { throw new Error("connection refused"); } });
  try {
    const closed = await rl.limit(pol("t-down", 100, 60, "deny"), "x");
    assert.equal(closed.ok, false); assert.equal(closed.degraded, true); assert.ok(closed.retryAfterSec > 0);
    const open = await rl.limit(pol("t-down-open", 100, 60, "allow"), "x");
    assert.equal(open.ok, true); assert.equal(open.degraded, true);
    await assert.rejects(rl.enforce(rl.POLICIES.otpSendEmail, "x"), (e: { code?: string; details?: { retryAfterSec?: number } }) => e.code === "RATE_LIMITED" && (e.details?.retryAfterSec ?? 0) > 0);
  } finally { rl.setRateLimitStoreForTests(null); }
});

test("enforce throws RATE_LIMITED with retryAfterSec; tooManyRequests is a 429 with Retry-After", async () => {
  const p = pol("t-enforce", 1);
  await rl.enforce(p, "e");
  await assert.rejects(rl.enforce(p, "e"), (e: { code?: string; details?: { retryAfterSec?: number } }) => e.code === "RATE_LIMITED" && typeof e.details?.retryAfterSec === "number");
  const res = rl.tooManyRequests(42);
  assert.equal(res.status, 429);
  assert.equal(res.headers.get("retry-after"), "42");
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("every built-in policy is sane and sensitive ones fail closed", () => {
  for (const [k, p] of Object.entries(rl.POLICIES)) {
    assert.ok(p.max > 0 && p.windowSec > 0, k);
    if (!["beaconIp", "cspReportIp"].includes(k)) assert.equal(p.onStoreError, "deny", `${k} must fail closed`);
  }
});

test("the memory store (tests only) is refused outside local", async () => {
  const { resetEnvForTests } = await import("../../src/lib/env.ts");
  const prev = process.env.APP_ENV;
  process.env.APP_ENV = "staging"; resetEnvForTests();
  try { assert.throws(() => rl.setRateLimitStoreForTests(rl.memoryStore())); }
  catch (e) { if (!String(e).includes("Invalid environment") && !String(e).includes("local-only")) throw e; }
  finally { process.env.APP_ENV = prev; resetEnvForTests(); }
});

test("pruneRateLimitBuckets removes only expired buckets", async () => {
  const { db } = await import("../../src/lib/db.ts");
  await db().rateLimitBucket.create({ data: { key: "f".repeat(64), count: 1, resetAt: new Date(Date.now() - 3600_000) } });
  const before = await db().rateLimitBucket.count();
  const r = await rl.pruneRateLimitBuckets();
  assert.ok(r.count >= 1);
  assert.equal(await db().rateLimitBucket.count(), before - r.count);
  assert.equal(await db().rateLimitBucket.count({ where: { resetAt: { lt: new Date(Date.now() - 60_000) } } }), 0);
});
