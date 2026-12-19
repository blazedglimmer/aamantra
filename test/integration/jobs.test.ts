// Scheduled-job runner, job health, OG retries, and the email outbox: idempotency, retries with
// backoff, failure after the attempt limit, sign-in codes never stored, safe links. Synthetic
// recipients only; delivery goes to a test transport or the local outbox, never to a provider.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { setupTestDb, teardown } from "./setup.ts";

type Jobs = typeof import("../../src/modules/maintenance/jobs.ts");
type Send = typeof import("../../src/lib/email/send.ts");
type T = typeof import("../../src/lib/email/templates.ts");
let jobs: Jobs, send: Send, tpl: T;
let db: typeof import("../../src/lib/db.ts").db;

before(async () => {
  await setupTestDb();
  jobs = await import("../../src/modules/maintenance/jobs.ts");
  send = await import("../../src/lib/email/send.ts");
  tpl = await import("../../src/lib/email/templates.ts");
  db = (await import("../../src/lib/db.ts")).db;
});
after(teardown);

const APP = () => process.env.APP_URL!;

test("runJob records a SUCCEEDED run with its counts and releases the lease", async () => {
  const r = await jobs.runJob("t-ok", async () => ({ done: 3 }));
  assert.equal(r.status, "SUCCEEDED");
  const row = await db().jobRun.findUnique({ where: { id: r.runId } });
  assert.equal(row!.status, "SUCCEEDED"); assert.deepEqual(row!.result, { done: 3 }); assert.ok(row!.finishedAt);
  assert.equal(await db().jobLease.count({ where: { job: "t-ok" } }), 0);
});

test("overlapping runs of one job: the second is SKIPPED while the first holds the lease", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  const first = jobs.runJob("t-overlap", async () => { await gate; return { n: 1 }; });
  await new Promise((r) => setTimeout(r, 100));
  const second = await jobs.runJob("t-overlap", async () => ({ n: 2 }));
  assert.equal(second.status, "SKIPPED");
  release();
  assert.equal((await first).status, "SUCCEEDED");
  assert.equal((await jobs.runJob("t-overlap", async () => ({ n: 3 }))).status, "SUCCEEDED", "runs again once released");
});

test("an expired lease (crashed run) does not block the next run", async () => {
  await db().jobLease.create({ data: { job: "t-crashed", holder: "dead", expiresAt: new Date(Date.now() - 60_000) } });
  assert.equal((await jobs.runJob("t-crashed", async () => ({}))).status, "SUCCEEDED");
});

test("a failing job is recorded as FAILED with a scrubbed error (no emails, tokens or codes)", async () => {
  const r = await jobs.runJob("t-fail", async () => { throw new Error("boom for person@example.test code 482913 token abcdefghijklmnopqrstuvwxyz0123456789ABCD"); });
  assert.equal(r.status, "FAILED");
  const row = await db().jobRun.findUnique({ where: { id: r.runId } });
  assert.equal(row!.status, "FAILED");
  assert.ok(!row!.error!.includes("person@example.test") && !row!.error!.includes("482913") && !row!.error!.includes("abcdefghijklmnop"), row!.error!);
  assert.equal(await db().jobLease.count({ where: { job: "t-fail" } }), 0, "lease released after failure");
});

test("job health: unhealthy before any run; healthy after a recent success; unhealthy after a failure", async () => {
  let h = await jobs.jobHealth();
  assert.deepEqual(h.map((j) => j.job).sort(), ["prune", "purge", "sweeper"]);
  assert.ok(h.every((j) => !j.healthy && j.lastStatus === "NEVER"));
  assert.equal((await jobs.sweeper()).status, "SUCCEEDED");
  h = await jobs.jobHealth();
  assert.equal(h.find((j) => j.job === "sweeper")!.healthy, true);
  await db().jobRun.create({ data: { job: "sweeper", status: "FAILED", finishedAt: new Date(), error: "synthetic" } });
  h = await jobs.jobHealth();
  const s = h.find((j) => j.job === "sweeper")!;
  assert.equal(s.healthy, false); assert.equal(s.lastStatus, "FAILED"); assert.equal(s.failures24h, 1);
});

test("email: idempotent per key; body cleared once sent; outbox delivery only", async () => {
  const e = tpl.invitationApproved("family@example.test", `${APP()}/i/demo`, `${APP()}/c/x/share`);
  const a = await send.sendEmail(e, { key: "approve:v1:family" });
  const b = await send.sendEmail(e, { key: "approve:v1:family" });
  assert.equal(a.status, "SENT"); assert.equal(b.status, "DUPLICATE");
  const rows = await db().emailMessage.findMany({ where: { tag: "publish.approved" } });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].html, null); assert.equal(rows[0].text, null);
  assert.match(rows[0].providerId!, /^outbox:/);
});

test("email: sign-in codes are never stored (no address, subject, body) and are not retried", async () => {
  const r = await send.sendEmail(tpl.signInCode("someone@example.test", "731942"), { key: "otp-1", retry: false });
  assert.equal(r.status, "SENT");
  const row = await db().emailMessage.findUnique({ where: { id: r.id } });
  assert.equal(row!.to, "[not stored]"); assert.equal(row!.subject, "[not stored]"); assert.equal(row!.html, null);
  assert.ok(!JSON.stringify(row).includes("731942"));
  send.setEmailTransportForTests(async () => { throw new Error("provider down"); });
  try {
    await assert.rejects(send.sendEmail(tpl.signInCode("someone@example.test", "111222"), { key: "otp-2", retry: false }));
    const failed = await db().emailMessage.findFirst({ where: { tag: "auth.otp", status: "FAILED" } });
    assert.ok(failed && failed.nextAttemptAt === null && failed.html === null);
  } finally { send.setEmailTransportForTests(null); }
});

test("email: a failed delivery is retried with backoff and SENT when the provider recovers", async () => {
  send.setEmailTransportForTests(async () => { throw new Error("temporary"); });
  let id: string | undefined;
  try {
    const r = await send.sendEmail(tpl.invitationRejected("family2@example.test", "Please add the venue.", `${APP()}/c/y/edit/review`), { key: "reject:1" });
    assert.equal(r.status, "PENDING"); id = r.id;
    const row = await db().emailMessage.findUnique({ where: { id } });
    assert.equal(row!.attempts, 1);
    const wait = row!.nextAttemptAt!.getTime() - Date.now();
    assert.ok(wait > 50_000 && wait <= 61_000, `first backoff ≈ 1 min (${wait})`);
  } finally { send.setEmailTransportForTests(null); }
  await db().emailMessage.update({ where: { id }, data: { nextAttemptAt: new Date(Date.now() - 1000) } });
  const out = await send.retryDueEmails();
  assert.equal(out.sent, 1);
  const done = await db().emailMessage.findUnique({ where: { id } });
  assert.equal(done!.status, "SENT"); assert.equal(done!.attempts, 2); assert.equal(done!.html, null);
});

test("email: after the attempt limit a message is FAILED, its body cleared, and it shows in outbox health", async () => {
  send.setEmailTransportForTests(async () => { throw new Error("permanent"); });
  try {
    const r = await send.sendEmail(tpl.invitationTakenDown("family3@example.test", "Reviewed."), { key: "takedown:1" });
    for (let i = 0; i < send.MAX_ATTEMPTS; i++) {
      await db().emailMessage.update({ where: { id: r.id }, data: { nextAttemptAt: new Date(Date.now() - 1000) } });
      await send.retryDueEmails();
    }
    const row = await db().emailMessage.findUnique({ where: { id: r.id } });
    assert.equal(row!.status, "FAILED"); assert.equal(row!.attempts, send.MAX_ATTEMPTS); assert.equal(row!.html, null);
    const h = await send.emailHealth();
    assert.ok(h.failed24h >= 1);
    assert.ok(h.recentFailures.every((f) => !("to" in f) && !("html" in f)), "health exposes no addresses or bodies");
  } finally { send.setEmailTransportForTests(null); }
});

test("email: concurrent retry runs never double-send a message", async () => {
  let deliveries = 0;
  send.setEmailTransportForTests(async () => { throw new Error("down"); });
  const r = await send.sendEmail(tpl.submissionReceived("family4@example.test", `${APP()}/c/z/share`), { key: "submitted:1" });
  send.setEmailTransportForTests(async () => { deliveries++; await new Promise((x) => setTimeout(x, 50)); return {}; });
  try {
    await db().emailMessage.update({ where: { id: r.id }, data: { nextAttemptAt: new Date(Date.now() - 1000) } });
    await Promise.all([send.retryDueEmails(), send.retryDueEmails(), send.retryDueEmails()]);
    assert.equal(deliveries, 1);
  } finally { send.setEmailTransportForTests(null); }
});

test("email: links must point at the app origin", async () => {
  assert.throws(() => send.assertSafeLinks(`<a href="https://evil.example/x">x</a>`, ""));
  assert.throws(() => send.assertSafeLinks("", "Go to https://evil.example/phish"));
  assert.throws(() => send.assertSafeLinks(`<a href="javascript:alert(1)">x</a>`, ""));
  assert.throws(() => send.assertSafeLinks(`<a href="${APP().replace("://", "://user:pw@")}/x">x</a>`, ""));
  send.assertSafeLinks(`<a href="${APP()}/c/1/share">ok</a>`, `${APP()}/sign-in`);
  await assert.rejects(send.sendEmail({ ...tpl.invitationRestored("f@example.test", `${APP()}/c/1/share`), html: `<a href="https://evil.example">x</a>` }, { key: "evil" }));
  assert.equal(await db().emailMessage.count({ where: { idempotencyKey: { contains: "evil" } } }), 0, "nothing queued");
});

test("templates escape user-provided text (rejection reasons)", () => {
  const e = tpl.invitationRejected("f@example.test", `<img src=x onerror=alert(1)>`, `${APP()}/c/1/edit/review`);
  assert.ok(!e.html.includes("<img src=x"));
  assert.ok(e.html.includes("&lt;img"));
});

test("pruneEmails removes only old SENT/FAILED rows", async () => {
  const old = await db().emailMessage.create({ data: { idempotencyKey: "old-1", tag: "t", to: "x", subject: "s", status: "SENT", createdAt: new Date(Date.now() - 40 * 864e5) } });
  const oldPending = await db().emailMessage.create({ data: { idempotencyKey: "old-2", tag: "t", to: "x", subject: "s", status: "PENDING", html: "h", createdAt: new Date(Date.now() - 40 * 864e5) } });
  await send.pruneEmails();
  assert.equal(await db().emailMessage.findUnique({ where: { id: old.id } }), null);
  assert.ok(await db().emailMessage.findUnique({ where: { id: oldPending.id } }));
});
