// IDoc assembly and composition invariants: privacy of addresses (D15), no fallback mixing (D45),
// language tagging (F), no inline code (M2), determinism, and the review-step completeness rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FIXTURES, F1, F2, F4 } from "../../src/fixtures/celebrations.ts";
import { assembleIdoc, bilingualRows, completenessIssues, blockingIssues, fitIssues, type Source } from "../../src/modules/rendering/idoc.ts";
import { composeHtml } from "../../src/modules/rendering/compose.ts";
import { SURFACES } from "../../src/modules/rendering/designs/common.ts";
import { DESIGN_KEYS } from "../../src/modules/rendering/designs/registry.ts";
import { printShell, webShell } from "../../src/modules/rendering/shells.ts";

const asset = (id: string, w: number) => `/media/${id}/${w}`;

test("assembly is deterministic", () => {
  for (const src of Object.values(FIXTURES)) assert.deepEqual(assembleIdoc(src, { shareUrl: "https://s.example/x" }), assembleIdoc(src, { shareUrl: "https://s.example/x" }));
});

test("address precision: only EXACT venues expose the street address and the map link (D15)", () => {
  const idoc = assembleIdoc(F1);
  const home = idoc.events.find((e) => e.venue?.kind === "HOME")!;
  assert.equal(home.venue!.mapsUrl, null);
  assert.equal(home.venue!.lines.en, "Kothrud, Pune");
  const html = composeHtml(idoc, { surface: "web", locales: ["en"], asset });
  assert.doesNotMatch(html, /Gulmohar/, "AREA venue street address must never be rendered");
  assert.match(html, /Karve Road/);
  const hidden: Source = { ...F1, venues: F1.venues.map((v) => ({ ...v, precision: "HIDDEN" as const })) };
  const h2 = composeHtml(assembleIdoc(hidden), { surface: "web", locales: ["en", "mr"], asset });
  assert.doesNotMatch(h2, /Karve|Gulmohar|Baner|maps\.google/);
  assert.ok(assembleIdoc(hidden).events.every((e) => e.venue === null), "HIDDEN: not even the name of the place");
  const city = assembleIdoc({ ...F1, venues: F1.venues.map((v) => ({ ...v, precision: "CITY" as const })) });
  for (const e of city.events) if (e.venue) { assert.equal(e.venue.name.en, ""); assert.ok(e.venue.lines.en); }
  const names = F1.venues.map((v) => v.name.en!).filter(Boolean);
  const h3 = composeHtml(city, { surface: "web", locales: ["en"], asset });
  for (const n of names) assert.ok(!h3.includes(n), "CITY: the name of the place is not shown");
});

test("side-by-side check: every text in both languages, with gaps marked (PRD §3)", () => {
  const src: Source = { ...F1, contentLocales: ["mr", "en"], content: { intro: { en: "Only English" } } };
  const rows = bilingualRows(src);
  const intro = rows.find((r) => r.field === "c.intro")!;
  assert.deepEqual([intro.values.en, intro.values.mr, intro.missing], ["Only English", "", ["mr"]]);
  assert.equal(rows.filter((r) => /^p\d\.name$/.test(r.field)).length, src.principals.length);
  assert.ok(!rows.some((r) => r.field === "c.letter"), "texts empty in both languages are left out");
});

test("fit warnings count characters per language and never block publishing", () => {
  const fit = { name: 10, eventName: 100, venueName: 100, paragraph: 20, familyMembersA5: 0 };
  const src: Source = { ...F1, content: { letter: { en: "x".repeat(21), mr: "अ".repeat(20) } } };
  const found = fitIssues(src, fit);
  assert.deepEqual(found.filter((i) => i.field === "content.letter").map((i) => i.locale), ["en"]);
  assert.ok(found.some((i) => i.field === "families"));
  assert.equal(blockingIssues(found).length, 0);
});

test("no fallback mixing: a field missing in one language stays empty there (D45)", () => {
  const src: Source = { ...F2, content: { intro: { en: "Only English" } } };
  const html = composeHtml(assembleIdoc(src), { surface: "web", locales: ["mr"], asset });
  assert.doesNotMatch(html, /Only English/);
  const both = composeHtml(assembleIdoc(src), { surface: "web", locales: ["en"], asset });
  assert.match(both, /Only English/);
});

test("every surface, design and locale composes with no inline code and correct lang tagging", () => {
  for (const src of Object.values(FIXTURES)) for (const key of DESIGN_KEYS) for (const surface of SURFACES) for (const l of src.contentLocales) {
    const idoc = assembleIdoc({ ...src, designKey: key }, { shareUrl: "https://s.example/i/t-abc123" });
    const html = composeHtml(idoc, { surface, locales: [l], asset });
    const where = `${key}/${surface}/${l}`;
    assert.doesNotMatch(html, /<script|<style|\sstyle=|\son[a-z]+=|javascript:/i, where);
    assert.match(html, new RegExp(`^<article [^>]*lang="${l}"`), where);
    // No element is tagged with a language the composition was not asked for.
    for (const [, tag] of html.matchAll(/ lang="([a-z]+)"/g)) assert.equal(tag, l, where);
  }
});

test("Devanagari text is tagged mr, never en (shaping and font selection depend on it)", () => {
  const html = composeHtml(assembleIdoc(F1), { surface: "a5", locales: ["mr", "en"], asset });
  const en = html.slice(html.indexOf('lang="en"'));
  assert.doesNotMatch(en.slice(0, en.indexOf("</article>")), /[ऀ-ॿ]/, "Devanagari inside the English article");
});

test("the QR block appears only on print surfaces with a share URL, never on draft exports", () => {
  const withUrl = assembleIdoc(F1, { shareUrl: "https://s.example/i/f1-abc123" });
  const draft = assembleIdoc(F1, { shareUrl: null });
  assert.match(composeHtml(withUrl, { surface: "a5", locales: ["mr"], asset }), /<svg[^>]*class="qr/);
  assert.doesNotMatch(composeHtml(draft, { surface: "a5", locales: ["mr"], asset }), /class="qr/);
  assert.doesNotMatch(composeHtml(withUrl, { surface: "web", locales: ["mr"], asset }), /class="qr/);
});

test("hostile text is escaped everywhere it appears", () => {
  const evil = `<img src=x onerror=alert(1)>"'&`;
  const src: Source = { ...F4, principals: [{ ...F4.principals[0], name: { en: evil } }], content: { intro: { en: evil } } };
  const idoc = assembleIdoc(src, { shareUrl: "https://s.example/i/t" });
  for (const surface of SURFACES) {
    const html = composeHtml(idoc, { surface, locales: ["en"], asset });
    assert.doesNotMatch(html, /<img src=x/, surface);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;&quot;&#x27;&amp;/, surface);
  }
  const shell = webShell({ idoc, active: "en", mode: "guest", cssHref: "/g/a.css", jsHref: "/g/b.js", asset, canonical: "https://s.example/i/t", langHref: (l) => `/i/t/${l}`, reportHref: "/report/t", privacyHref: "/privacy", shareText: { en: evil }, slug: "t" });
  assert.doesNotMatch(shell, /<img src=x/);
  assert.doesNotMatch(printShell({ idoc, locale: "en", surface: "a5", fontSrc: () => "data:font/ttf;base64," }), /<img src=x/);
});

test("the guest shell is noindex and has a single same-origin module script", () => {
  const idoc = assembleIdoc(F2, { shareUrl: "https://s.example/i/f2" });
  const shell = webShell({ idoc, active: "en", mode: "guest", cssHref: "/g/a.css", jsHref: "/g/b.js", asset, canonical: "https://s.example/i/f2", langHref: (l) => `/i/f2/${l}`, reportHref: "/report/f2", privacyHref: "/privacy", shareText: { en: "x", mr: "y" }, slug: "f2" });
  assert.match(shell, /<meta name="robots" content="noindex, nofollow/);
  assert.equal((shell.match(/<script/g) ?? []).length, 1);
  assert.match(shell, /<script type="module" src="\/g\/b\.js"><\/script>/);
  assert.doesNotMatch(shell, /\son[a-z]+=|\sstyle=/i);
});

test("completeness: missing names and labels per language block publishing; date TBA only warns", () => {
  assert.deepEqual(blockingIssues(completenessIssues(F1)), []);
  const missing: Source = { ...F1, principals: [{ ...F1.principals[0], name: { mr: "अनुश्री" } }] };
  const issues = completenessIssues(missing);
  assert.ok(blockingIssues(issues).some((i) => i.locale === "en" && i.step === "names"));
  const tba = completenessIssues(F4);
  assert.ok(tba.some((i) => /no date yet/.test(i.message)));
  assert.deepEqual(blockingIssues(tba), []);
});

test("the hero date follows the main ceremony, not the first event", () => {
  const idoc = assembleIdoc(F1);
  assert.equal(idoc.events.find((e) => e.id === idoc.mainEventId)?.date, "2027-02-13");
});
