// docs/CONSENT-MATRIX.md must name every way into the product, so that a new one cannot appear without
// somebody deciding whether it needs consent.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const doc = fs.readFileSync("docs/CONSENT-MATRIX.md", "utf8"), named = new Set([...doc.matchAll(/`([^`]+)`/g)].map((m) => m[1]));
const files = (fs.readdirSync("app", { recursive: true }) as string[]).map((f) => f.replace(/\\/g, "/"));
const exported = (f: string) => [...fs.readFileSync(f, "utf8").matchAll(/^export (?:async )?(?:function\*? |const )(\w+)(?: = async)?/gm)].map((m) => m[1]);

test("every page and route is in the matrix", () => {
  const urls = files.filter((f) => /(^|\/)(page\.tsx|route\.ts)$/.test(f)).map((f) => `/${f.replace(/\/?(page\.tsx|route\.ts)$/, "")}`);
  assert.ok(urls.length > 35);
  assert.deepEqual(urls.filter((u) => !named.has(u)), []);
});

test("every server action is in the matrix", () => {
  const actions = files.filter((f) => /\.ts$/.test(f) && /^"use server";/.test(fs.readFileSync(`app/${f}`, "utf8"))).flatMap((f) => exported(`app/${f}`));
  assert.ok(actions.length > 35);
  assert.deepEqual(actions.filter((a) => !named.has(a)), []);
});

test("every service that acts for a user or an admin is in the matrix", () => {
  const services = ["celebrations/service", "media/service", "exports/service", "exports/archive", "publishing/service", "admin/service", "auth/account"].flatMap((m) =>
    [...fs.readFileSync(`src/modules/${m}.ts`, "utf8").matchAll(/^export async function (\w+)\((?:userId|adminId|actor|by|rawSlug|token)\b/gm)].map((x) => x[1]));
  assert.ok(services.length > 45);
  assert.deepEqual(services.filter((s) => !named.has(s)), []);
});
