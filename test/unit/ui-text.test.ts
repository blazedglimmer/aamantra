// PRD §3 "UI strings are externalised from day one": screens hold no interface text of their own.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { findText } from "../ui-text.ts";
import * as catalogues from "../../src/ui/text.ts";

const files = [...(fs.readdirSync("app", { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => `app/${f}`), "app/_components/labels.ts", "app/c/[id]/edit/steps.ts", "app/c/[id]/edit/_steps/useSave.ts"].map((f) => f.replace(/\\/g, "/"));

test("no screen component contains interface text", () => {
  assert.ok(files.length > 45, `only ${files.length} files found`);
  assert.deepEqual(files.flatMap((f) => findText(f, fs.readFileSync(f, "utf8")).map((x) => `${f}:${x.line} ${x.text.trim().slice(0, 60)}`)), [], "move these to src/ui/en and use them through src/ui/text.ts");
});

test("the check sees text wherever a screen can hold it, and leaves code alone", () => {
  const texts = (body: string) => findText("x.tsx", body).map((x) => x.text.trim());
  assert.deepEqual(texts(`const a = <p>Hello there</p>;`), ["Hello there"]);
  assert.deepEqual(texts(`const a = <p>नमस्कार</p>;`), ["नमस्कार"]);
  assert.deepEqual(texts(`const a = <input aria-label="Your name" placeholder="Search" />;`), ["Your name", "Search"]);
  assert.deepEqual(texts(`const a = <b>{busy ? "Saving…" : "Save"}</b>;`), ["Saving…", "Save"]);
  assert.deepEqual(texts("const a = <b aria-label={`Move ${x} up`} />;"), ["`Move ${x} up`"]);
  assert.deepEqual(texts("const a = `event ${n}`;"), ["`event ${n}`"]);
  assert.deepEqual(texts(`const a = [{ v: "AREA", d: "Guests see the area." }]; setError("Could not start.");`), ["Guests see the area.", "Could not start."]);
  assert.deepEqual(texts("\"use client\"; import a from \"b c\"; const x = <a className=\"btn btn-primary\" href=\"/c/new\" lang=\"mr\">{y === \"Not ready\" ? null : ` · /i/${s}`}</a>;"), []);
});

test("catalogues: nothing empty, nothing unused; Marathi appears only in the builder's examples and labels", () => {
  const source = files.map((f) => fs.readFileSync(f, "utf8"));
  const all = Object.entries(catalogues).flatMap(([area, c]) => Object.entries(c).map(([k, v]) => ({ area, k, v: v as string | ((...a: string[]) => string) })));
  assert.ok(all.length > 500);
  assert.deepEqual(all.filter((x) => typeof x.v === "string" && !x.v.trim()).map((x) => x.k), []);
  assert.deepEqual(all.filter((x) => !source.some((s) => s.includes(`{ ${x.area} as ui }`) && new RegExp(`\\bui\\.${x.k}\\b`).test(s))).map((x) => `${x.area}.${x.k}`), []);
  const deva = all.filter((x) => typeof x.v === "string" && /\p{Script=Devanagari}/u.test(x.v)).map((x) => x.k);
  assert.deepEqual(deva.filter((k) => !/Mr$/.test(k)), ["familyNamesUsuallyAppearAs"]); // an English sentence that quotes two Marathi headings
  assert.equal(deva.length, 16);
});
