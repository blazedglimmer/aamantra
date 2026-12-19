// CSP report intake (SEC-3): both formats parse; capability URLs never survive into the log summary.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCspReports, pageShape, blockedShape } from "../../src/modules/security/csp-report.ts";

test("legacy report-uri format is summarised without the guest slug, query or blocked path", () => {
  const body = JSON.stringify({ "csp-report": { "document-uri": "https://share.example/i/anushree-siddharth-k7m2pq?lang=mr#when", "violated-directive": "script-src-elem", "effective-directive": "script-src-elem", "blocked-uri": "https://evil.example/x.js?token=abcdef123456", disposition: "enforce", "script-sample": "alert(1)" } });
  const [r] = parseCspReports("application/csp-report", body);
  assert.deepEqual(r, { directive: "script-src-elem", blocked: "https://evil.example", page: "/i/[slug]", disposition: "enforce", sample: true });
  assert.doesNotMatch(JSON.stringify(r), /k7m2pq|token|alert|lang=mr/);
});

test("Reporting API format: only csp-violation entries, at most 20", () => {
  const one = { type: "csp-violation", url: "https://app.example/review/0123456789abcdef0123456789abcdef", body: { documentURL: "https://app.example/review/0123456789abcdef0123456789abcdef", effectiveDirective: "img-src", blockedURL: "inline", disposition: "report" } };
  const list = [...Array.from({ length: 25 }, () => one), { type: "deprecation", body: {} }];
  const out = parseCspReports("application/reports+json", JSON.stringify(list));
  assert.equal(out.length, 20);
  assert.deepEqual(out[0], { directive: "img-src", blocked: "inline", page: "/review/[token]", disposition: "report", sample: false });
});

test("route shapes and identifiers are reduced; junk input yields nothing", () => {
  assert.equal(pageShape("https://a.example/c/7b9c1a52-1b0e-4c39-9d7e-2f1d5e0c9a11/edit/names"), "/c/[id]/edit/names");
  assert.equal(pageShape("https://a.example/settings/x9f8e7d6c5b4a3928170654321"), "/settings/[id]");
  assert.equal(pageShape("/dashboard"), "/dashboard");
  assert.equal(blockedShape("data:image/png;base64,AAAA"), "data");
  assert.equal(blockedShape("not a url"), "[other]");
  assert.deepEqual(parseCspReports("application/csp-report", "{not json"), []);
  assert.deepEqual(parseCspReports("application/json", JSON.stringify({ hello: 1 })), []);
});
