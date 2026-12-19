// Design registry and the Mudra seal (UX §2.D, §4.1). Candidates only: nothing here may mark a design
// approved or pick the final two (PENDING PRODUCT OWNER DECISION #20).
import { test } from "node:test";
import assert from "node:assert/strict";
import { FIXTURES, F1, F2 } from "../../src/fixtures/celebrations.ts";
import { assembleIdoc, type Source } from "../../src/modules/rendering/idoc.ts";
import { composeHtml } from "../../src/modules/rendering/compose.ts";
import { DESIGNS, DESIGN_KEYS, offeredDesigns } from "../../src/modules/rendering/designs/registry.ts";
import { sealSpec, sealSvg, petalCount } from "../../src/modules/rendering/seal.ts";
import { createHtml } from "../../src/modules/rendering/html.ts";

const { h } = createHtml({ origins: new Set() });
const asset = (id: string, w: number) => `/media/${id}/${w}`;
const idocOf = (src: Source, over: Partial<Source> = {}) => assembleIdoc({ ...src, designKey: "mudra", ...over }, { shareUrl: "https://s.example/i/t-abc123" });

test("every design is a Gate 2 candidate; none is approved; the study candidates are hidden by default", () => {
  for (const d of Object.values(DESIGNS)) assert.equal(d.status, "CANDIDATE_PENDING_GATE_2", d.key);
  assert.deepEqual(DESIGN_KEYS, ["akshar", "utsav", "mudra", "patrika"]);
  assert.deepEqual(offeredDesigns(false).map((d) => d.key), ["akshar", "utsav"]);
  assert.deepEqual(offeredDesigns(true).map((d) => d.key), ["akshar", "utsav", "mudra", "patrika"]);
  assert.deepEqual(Object.values(DESIGNS).map((d) => d.role), ["typography-led", "itinerary-led", "generative identity", "control"]);
});

test("seal: the same invitation always draws the same seal; different celebrations differ", () => {
  for (const src of Object.values(FIXTURES)) {
    const a = sealSvg(h, sealSpec(idocOf(src))).toString();
    assert.equal(a, sealSvg(h, sealSpec(idocOf(src))).toString(), "deterministic");
  }
  const seeds = new Set(Object.values(FIXTURES).map((src) => sealSpec(idocOf(src)).seed));
  assert.equal(seeds.size, Object.keys(FIXTURES).length, "each fixture celebration has its own seed");
  const other = idocOf(F1, { principals: F1.principals.map((p, i) => ({ ...p, id: `00000000-0000-4000-8000-00000000000${i}` })) });
  assert.notEqual(sealSvg(h, sealSpec(other)).toString(), sealSvg(h, sealSpec(idocOf(F1))).toString());
});

test("seal encodes the data: events -> petals, families -> rings, date -> turn, voice -> stroke grammar", () => {
  // Smallest multiple of the event count that is at least 6; events beyond 8 count as 8.
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 20].map(petalCount), [6, 6, 6, 6, 8, 10, 6, 7, 8, 8, 8]);
  const base = idocOf(F1);
  const spec = sealSpec(base);
  assert.equal(spec.petals, petalCount(F1.events.length));
  assert.equal(spec.rings, Math.min(Math.max(F1.families.filter((g) => g.members.length).length, 1), 4));
  assert.ok(spec.rotation >= 0 && spec.rotation < 360 / spec.petals, `rotation ${spec.rotation} within one petal step`);
  const svg = sealSvg(h, spec).toString();
  assert.equal((svg.match(/class="st ring/g) ?? []).length, spec.rings);
  assert.equal(spec.pattern, "rangoli");
  assert.equal(sealSpec(idocOf(F1, { designOptions: { ...F1.designOptions, voice: "contemporary" } })).pattern, "geometric");
  // Moving the date turns the seal; nothing else changes the turn.
  const at = (date: string) => sealSpec(idocOf(F1, { events: F1.events.map((e) => ({ ...e, date })) }));
  assert.equal(at("2027-01-01").rotation, Math.round((1 / 366) * (360 / spec.petals) * 100) / 100);
  assert.ok(at("2027-12-31").rotation > at("2027-06-15").rotation && at("2027-06-15").rotation > at("2027-01-01").rotation);
  const undated = sealSpec(idocOf(F1, { events: F1.events.map((e) => ({ ...e, date: null })) }));
  assert.equal(undated.rotation, 0);
});

test("seal is achiral by construction: every petal is mirror-symmetric, only circles and paths are drawn", () => {
  for (const voice of ["classical", "contemporary"] as const) for (const src of Object.values(FIXTURES)) {
    const svg = sealSvg(h, sealSpec(idocOf(src, { designOptions: { ...src.designOptions, voice } }))).toString();
    const tags = new Set([...svg.matchAll(/<([a-z]+)[\s>]/g)].map((m) => m[1]));
    assert.deepEqual([...tags].sort(), ["circle", "g", "path", "svg"]);
    assert.match(svg, /^<svg [^>]*aria-hidden="true"/);
    for (const [, d] of svg.matchAll(/ d="([^"]+)"/g)) {
      const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
      const pts = new Set<string>(); for (let i = 0; i < nums.length; i += 2) pts.add(`${nums[i]},${nums[i + 1]}`);
      for (let i = 0; i < nums.length; i += 2) assert.ok(pts.has(`${nums[i] === 0 ? 0 : -nums[i]},${nums[i + 1]}`), `mirror point for ${d}`);
    }
    // Rotations are evenly spaced (rotational symmetry); no element is skewed, scaled or translated.
    assert.doesNotMatch(svg, /skew|scale|translate|matrix/);
  }
});

test("mudra and patrika compose on every surface; the seal key is localised and only on the web", () => {
  for (const key of ["mudra", "patrika"]) for (const surface of ["web", "a5", "a4", "story", "portrait", "og"] as const) {
    const idoc = assembleIdoc({ ...F1, designKey: key }, { shareUrl: "https://s.example/i/t-abc123" });
    const html = composeHtml(idoc, { surface, locales: ["mr"], asset });
    assert.match(html, new RegExp(`class="inv d-${key} `), `${key}/${surface}`);
    if (key === "mudra") {
      assert.match(html, /<svg class="seal"/);
      assert.equal(/class="seal-key"/.test(html), surface === "web", `${key}/${surface} seal key`);
    } else assert.match(html, /class="frame"/);
  }
  const mr = composeHtml(assembleIdoc({ ...F1, designKey: "mudra" }), { surface: "web", locales: ["mr"], asset });
  assert.match(mr, /<summary lang="mr">या मुद्रेचा अर्थ<\/summary>/);
  assert.match(mr, /[०-९]/, "native digits in the Marathi seal key");
  const en = composeHtml(assembleIdoc({ ...F2, designKey: "mudra" }), { surface: "web", locales: ["en"], asset });
  assert.match(en, /What this seal means/);
});

test("sections: hidden ones disappear; a chosen order applies; snapshots without an order render as before", () => {
  const SRC: Source = { ...F1, content: { ...F1.content, letter: { mr: "प्रिय आप्तेष्ट, सप्रेम नमस्कार.", en: "Dear family and friends." } } };
  const base = assembleIdoc({ ...SRC, designKey: "akshar" });
  assert.equal("order" in base.design, false, "no order key unless the creator chose one");
  const pos = (html: string, sec: string) => html.indexOf(`data-section="${sec}"`);
  const def = composeHtml(base, { surface: "web", locales: ["mr"], asset });
  assert.ok(pos(def, "family") < pos(def, "letter") && pos(def, "letter") < pos(def, "blessing"), "design default order");
  for (const key of DESIGN_KEYS) {
    const idoc = assembleIdoc({ ...SRC, designKey: key, designOptions: { ...SRC.designOptions, order: ["blessing", "family"], sections: [{ key: "letter", visible: false }, ...["hero", "intro", "events", "venues", "family", "gallery", "blessing", "rsvp", "qr"].map((k) => ({ key: k as never, visible: true }))] } });
    assert.deepEqual(idoc.design.order, ["blessing", "family", "gallery", "letter"]);
    const html = composeHtml(idoc, { surface: "web", locales: ["mr"], asset });
    assert.ok(pos(html, "blessing") > 0 && pos(html, "blessing") < pos(html, "family"), `${key}: chosen order`);
    assert.equal(pos(html, "letter"), -1, `${key}: hidden section omitted`);
  }
});

test("design input: the order lists each movable section at most once", async () => {
  const { DesignInput } = await import("../../src/modules/celebrations/schemas.ts");
  assert.equal(DesignInput.safeParse({ designKey: "akshar", palette: "paithani", voice: "classical", order: ["family", "family"] }).success, false);
  assert.equal(DesignInput.safeParse({ designKey: "akshar", palette: "paithani", voice: "classical", order: ["hero"] }).success, false);
  assert.equal(DesignInput.safeParse({ designKey: "akshar", palette: "paithani", voice: "classical", order: null }).success, true);
});
