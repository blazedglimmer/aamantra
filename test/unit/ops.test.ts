// Correlation IDs, metrics, calendar files and the ZIP writer.
import { test } from "node:test";
import assert from "node:assert/strict";
import zlib from "node:zlib";
import { requestIdFrom, withRequestId } from "../../src/lib/request-context.ts";
import { captureError } from "../../src/lib/observability.ts";
import { setMetricSink, timed, type Metric } from "../../src/lib/metrics.ts";
import { eventIcs } from "../../src/modules/publishing/ics.ts";
import { zipStream, type ZipEntry } from "../../src/lib/zip.ts";
import type { IDoc } from "../../src/modules/rendering/idoc.ts";

test("log lines carry the ID of the request they belong to, also after awaits and side by side", async () => {
  const lines: { rid?: string; op?: string }[] = [];
  const orig = console.error; console.error = (l: string) => { lines.push(JSON.parse(l)); };
  try {
    const one = (rid: string, ms: number) => withRequestId(rid, async () => { await new Promise((r) => setTimeout(r, ms)); captureError(new Error("x"), { area: "app", op: rid }); });
    await Promise.all([one("aaaaaaaaaaaa", 15), one("bbbbbbbbbbbb", 5)]);
    captureError(new Error("outside"), { area: "app", op: "none" });
  } finally { console.error = orig; }
  assert.deepEqual(lines.map((l) => [l.op, l.rid]), [["bbbbbbbbbbbb", "bbbbbbbbbbbb"], ["aaaaaaaaaaaa", "aaaaaaaaaaaa"], ["none", undefined]]);
});

test("a malformed incoming request ID is replaced, never logged", () => {
  assert.equal(requestIdFrom(new Headers({ "x-request-id": "abc-12345678" })), "abc-12345678");
  for (const bad of ["short", "a b c d e f g h", "x".repeat(65), '{"level":"error"}']) assert.match(requestIdFrom(new Headers({ "x-request-id": bad })), /^[0-9a-f]{20}$/);
});

test("timed() records success and failure, and a broken sink never breaks the work", async () => {
  const seen: Metric[] = [];
  setMetricSink((m) => { seen.push(m); });
  try {
    assert.equal(await timed("t", { k: "v" }, async () => 7), 7);
    await assert.rejects(timed("t", {}, async () => { throw new Error("no"); }), /no/);
    assert.deepEqual(seen.map((m) => m.tags.outcome), ["ok", "error"]);
    setMetricSink(() => { throw new Error("sink down"); });
    assert.equal(await timed("t", {}, async () => 8), 8);
  } finally { setMetricSink(null); }
});

const doc = (start: string | null, end: string | null) => ({ primaryLocale: "en", locales: ["en"], principals: [{ name: { en: "A; B" } }], events: [{ id: "e1", name: { en: "Dinner, dance; music" }, date: "2027-12-31", start, end, venue: null }] }) as unknown as IDoc;
test("calendar file: separators are escaped and an event past midnight ends the next day", () => {
  const ics = eventIcs(doc("20:00", "01:30"), "e1", "en", null, "x.test")!;
  assert.match(ics, /DTSTART;TZID=Asia\/Kolkata:20271231T200000/);
  assert.match(ics, /DTEND;TZID=Asia\/Kolkata:20280101T013000/);
  assert.match(ics, /SUMMARY:Dinner\\, dance\\; music — A\\; B/);
  assert.match(eventIcs(doc("10:00", "12:00"), "e1", "en", null, "x.test")!, /DTEND;TZID=Asia\/Kolkata:20271231T120000/);
});

test("ZIP stream: sizes, checksums and directory are right; unsafe or repeated names are refused", async () => {
  const collect = async (e: ZipEntry[]) => { const out: Buffer[] = []; for await (const c of zipStream(e)) out.push(c); return Buffer.concat(out); };
  const z = await collect([{ name: "a/b.txt", data: Buffer.from("hello") }, { name: "c.txt", data: Buffer.alloc(0) }]);
  const end = z.length - 22;
  assert.equal(z.readUInt32LE(end), 0x06054b50);
  assert.equal(z.readUInt16LE(end + 10), 2);
  let p = z.readUInt32LE(end + 16);
  assert.equal(z.readUInt32LE(p), 0x02014b50);
  assert.equal(z.readUInt32LE(p + 16), zlib.crc32(Buffer.from("hello")) >>> 0);
  p += 46 + z.readUInt16LE(p + 28);
  const local = z.readUInt32LE(p + 42);
  assert.equal(z.subarray(local + 30, local + 35).toString(), "c.txt");
  for (const name of ["../x", "/x", "a//b", "a\\b", ".hidden", "a/../b"]) await assert.rejects(collect([{ name, data: Buffer.alloc(0) }]), /bad zip entry name/, name);
  await assert.rejects(collect([{ name: "a", data: Buffer.alloc(0) }, { name: "a", data: Buffer.alloc(0) }]), /bad zip/);
});
