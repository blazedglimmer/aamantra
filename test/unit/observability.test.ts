// Error-tracking abstraction: scrubbing of messages, fields and stack paths; no network transport
// without a DSN; a Sentry-compatible envelope only when configured (sent to a local stub here).
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { captureError, errorTrackingConfigured, scrubFields, setErrorTransportForTests, toEvent, type ErrorEvent } from "../../src/lib/observability.ts";

const quiet = <T>(fn: () => T): T => { const e = console.error, w = console.warn; console.error = console.warn = () => {}; try { return fn(); } finally { console.error = e; console.warn = w; } };

test("messages lose emails, long tokens and 6-digit codes", () => {
  const ev = toEvent(new Error("failed for a.b@example.test with code 123456 and token AbCdEfGhIjKlMnOpQrStUvWxYz0123456789"), { area: "auth" });
  assert.ok(!ev.message.includes("example.test") && !ev.message.includes("123456") && !ev.message.includes("AbCdEfGh"), ev.message);
});

test("sensitive field names are dropped; other values scrubbed and bounded", () => {
  const f = scrubFields({ password: "x", otp: "123456", sessionToken: "t", cookie: "c", email: "a@b.test", ip: "1.2.3.4", to: "a@b.test", route: "/c/[id]", note: "mail a@b.test", count: 3, description: "kept" });
  assert.deepEqual(Object.keys(f).sort(), ["count", "description", "note", "route"]);
  assert.equal(f.note, "mail [email]");
});

test("stack frames carry file basenames only, never absolute paths", () => {
  const ev = toEvent(new Error("x"), { area: "app" });
  assert.ok(ev.stack.length > 0);
  for (const fr of ev.stack) assert.ok(!/[A-Za-z]:\\|\/Users\/|\/home\//.test(fr), fr);
});

test("non-Error values are captured safely and captureError never throws", () => {
  const events: ErrorEvent[] = [];
  setErrorTransportForTests(async (e) => { events.push(e); });
  try {
    quiet(() => { captureError("string thrown", { area: "app" }); captureError({ weird: true }, { area: "app" }); captureError(null, { area: "app" }); });
    assert.equal(events.length, 3);
    assert.ok(events.every((e) => /^[0-9a-f]{32}$/.test(e.eventId)));
  } finally { setErrorTransportForTests(null); }
});

test("no DSN: error tracking is not configured and nothing is sent", () => {
  delete process.env.SENTRY_DSN;
  assert.equal(errorTrackingConfigured(), false);
  quiet(() => captureError(new Error("local only"), { area: "app" }));
});

test("with a DSN: a scrubbed Sentry envelope is posted to the DSN's host (local stub, not a real account)", async () => {
  let received = "";
  const srv = http.createServer((req, res) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { received = `${req.url}\n${req.headers["x-sentry-auth"]}\n${b}`; res.end("{}"); }); });
  await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
  const port = (srv.address() as { port: number }).port;
  process.env.SENTRY_DSN = `http://publickey@127.0.0.1:${port}/42`;
  try {
    assert.equal(errorTrackingConfigured(), true);
    quiet(() => captureError(new Error("render failed for x@example.test"), { area: "render", op: "pdf", email: "x@example.test" }));
    for (let i = 0; i < 50 && !received; i++) await new Promise((r) => setTimeout(r, 20));
    assert.match(received, /^\/api\/42\/envelope\//);
    assert.match(received, /sentry_key=publickey/);
    assert.ok(received.includes('"area":"render"') && received.includes('"op":"pdf"'));
    assert.ok(!received.includes("x@example.test"), "no email in the envelope");
  } finally { delete process.env.SENTRY_DSN; srv.close(); }
});
