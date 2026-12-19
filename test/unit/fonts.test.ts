// Web font subsets (scripts/fonts-build.ts): the manifest matches the files, unicode-ranges and
// declaration order are as designed, and HarfBuzz shapes every corpus string IDENTICALLY with the
// subset and with the original TTF: same glyph outlines, positions and clusters. The corpus is the
// Gate 1 PoC's synthetic Indic corpus (216 strings: Marathi, Hindi, Gujarati, English), which covers
// conjuncts, matras, reph, half forms, nukta, ZWJ/ZWNJ and native numerals.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import * as hb from "harfbuzzjs";
import { createRequire } from "node:module";
const fontverter = createRequire(import.meta.url)("fontverter") as { convert(buf: Buffer, to: "truetype" | "woff2"): Promise<Buffer> };
import { WEB_FONT_FILES, webFontFaceCss } from "../../src/modules/rendering/fonts.ts";

const FONTS = path.join(process.cwd(), "public", "fonts");
const corpus = (JSON.parse(fs.readFileSync(path.join(process.cwd(), "poc", "rendering", "corpus", "corpus.json"), "utf8")) as { strings: { id: string; lang: string; text: string }[] }).strings;

function parseRange(r: string): [number, number][] {
  return r.split(",").map((p) => p.trim().replace(/^U\+/, "")).map((p) => { const [a, b] = p.split("-"); return [parseInt(a, 16), parseInt(b ?? a, 16)] as [number, number]; });
}
const covers = (rs: [number, number][], cp: number) => rs.some(([a, b]) => cp >= a && cp <= b);

type Shaped = { glyphs: { path: string; ax: number; ay: number; dx: number; dy: number; cl: number }[]; notdef: number };
function shape(bytes: Uint8Array, text: string, script: string, lang: string): Shaped {
  const face = new hb.Face(new hb.Blob(bytes));
  const font = new hb.Font(face);
  const buf = new hb.Buffer();
  buf.addText(text); buf.guessSegmentProperties(); buf.setScript(script); buf.setLanguage(lang);
  hb.shape(font, buf);
  const infos = buf.getGlyphInfos(), pos = buf.getGlyphPositions();
  const glyphs = infos.map((g, i) => ({ path: font.glyphToPath(g.codepoint), ax: pos[i].xAdvance, ay: pos[i].yAdvance, dx: pos[i].xOffset, dy: pos[i].yOffset, cl: g.cluster }));
  return { glyphs, notdef: infos.filter((g) => g.codepoint === 0).length };
}

const SCRIPT_OF: Record<string, { subset: string; script: string; lang: string }> = {
  mr: { subset: "deva", script: "deva", lang: "mr" }, hi: { subset: "deva", script: "deva", lang: "hi" },
  gu: { subset: "gujr", script: "gujr", lang: "gu" }, en: { subset: "latin", script: "latn", lang: "en" },
};

test("manifest: every web font file exists and matches its recorded size and SHA-256", () => {
  assert.ok(WEB_FONT_FILES.length >= 20);
  for (const f of WEB_FONT_FILES) {
    const b = fs.readFileSync(path.join(FONTS, "web", f.file));
    assert.equal(b.length, f.bytes, f.file);
    assert.equal(crypto.createHash("sha256").update(b).digest("hex"), f.sha256, f.file);
    assert.equal(b.subarray(0, 4).toString("latin1"), "wOF2", `${f.file} is WOFF2`);
  }
});

test("declaration order: each Indic family's script subset is declared after its Latin subsets (wins shared characters)", () => {
  for (const fam of new Set(WEB_FONT_FILES.map((f) => `${f.family}|${f.weight}`))) {
    const list = WEB_FONT_FILES.filter((f) => `${f.family}|${f.weight}` === fam).map((f) => f.subset);
    if (list.includes("deva")) assert.equal(list.at(-1), "deva", fam);
    if (list.includes("gujr")) assert.equal(list.at(-1), "gujr", fam);
  }
  const css = webFontFaceCss("swap");
  assert.equal((css.match(/@font-face/g) ?? []).length, WEB_FONT_FILES.length);
  assert.ok(css.includes("unicode-range:") && css.includes("format(\"woff2\")") && css.includes("font-display:swap"));
  assert.ok(!/\.ttf/.test(css), "web CSS references no TTF");
});

test("shaping: every corpus string shapes identically with the subset and the original font (outlines, positions, clusters)", async (t) => {
  const sources = [...new Set(WEB_FONT_FILES.map((f) => f.source))];
  let compared = 0;
  for (const source of sources) {
    const entries = WEB_FONT_FILES.filter((f) => f.source === source);
    const original = new Uint8Array(fs.readFileSync(path.join(FONTS, source)));
    const subsets = new Map<string, Uint8Array>();
    for (const e of entries) subsets.set(e.subset, new Uint8Array(await fontverter.convert(fs.readFileSync(path.join(FONTS, "web", e.file)), "truetype")));
    for (const s of corpus) {
      const m = SCRIPT_OF[s.lang];
      const entry = entries.find((e) => e.subset === m.subset);
      if (!entry) continue; // this family does not serve this script
      const range = parseRange(entry.unicodeRange);
      const cps = [...s.text].map((c) => c.codePointAt(0)!);
      if (!cps.every((cp) => covers(range, cp))) continue; // mixed-script string: other subsets serve parts
      const a = shape(original, s.text, m.script, m.lang);
      const b = shape(subsets.get(m.subset)!, s.text, m.script, m.lang);
      assert.equal(b.notdef, a.notdef, `${source} ${s.id}: missing glyphs in subset`);
      assert.equal(b.glyphs.length, a.glyphs.length, `${source} ${s.id}: glyph count`);
      a.glyphs.forEach((g, i) => assert.deepEqual(b.glyphs[i], g, `${source} ${s.id} glyph ${i}`));
      compared++;
    }
  }
  t.diagnostic(`compared ${compared} string/font pairs`);
  assert.ok(compared >= 500, `compared ${compared} string/font pairs`);
});

test("shaping: IAST transliteration (latin-ext) shapes identically in the Latin families", async () => {
  const text = "Śrī Gaṇeśāya Namaḥ · Kṛṣṇa · Ḍombivalī · Ṭhāṇe · Jñāneśvara";
  for (const e of WEB_FONT_FILES.filter((f) => f.subset === "latin-ext" && f.family.startsWith("Aam S"))) {
    const original = new Uint8Array(fs.readFileSync(path.join(FONTS, e.source)));
    const latin = WEB_FONT_FILES.find((f) => f.source === e.source && f.subset === "latin")!;
    // A browser draws each character from whichever subset covers it; shape per subset-run.
    const ext = parseRange(e.unicodeRange);
    const runs: { text: string; sub: string }[] = [];
    for (const ch of text) { const sub = covers(ext, ch.codePointAt(0)!) && !covers(parseRange(latin.unicodeRange), ch.codePointAt(0)!) ? "latin-ext" : "latin"; if (runs.at(-1)?.sub === sub) runs.at(-1)!.text += ch; else runs.push({ text: ch, sub }); }
    for (const r of runs) {
      const file = r.sub === "latin-ext" ? e.file : latin.file;
      const sub = new Uint8Array(await fontverter.convert(fs.readFileSync(path.join(FONTS, "web", file)), "truetype"));
      const a = shape(original, r.text, "latn", "en"), b = shape(sub, r.text, "latn", "en");
      assert.equal(b.notdef, 0, `${e.source} "${r.text}"`);
      assert.deepEqual(b.glyphs.map((g) => [g.path, g.ax]), a.glyphs.map((g) => [g.path, g.ax]), `${e.source} "${r.text}"`);
    }
  }
});

test("budget inputs: no single web file exceeds 120 KB, and the whole web set is under 1.1 MB", () => {
  for (const f of WEB_FONT_FILES) assert.ok(f.bytes <= 120 * 1024, `${f.file} ${f.bytes}`);
  assert.ok(WEB_FONT_FILES.some((f) => f.subset === "label"));
  assert.ok(WEB_FONT_FILES.reduce((t, f) => t + f.bytes, 0) < 1.1 * 1024 * 1024);
});

test("label subsets: the language names shape identically and need nothing else", async () => {
  const names: Record<string, { text: string; script: string; lang: string }[]> = {
    "Mukta-Bold.ttf": [{ text: "मराठी", script: "deva", lang: "mr" }, { text: "हिन्दी", script: "deva", lang: "hi" }],
    "NotoSansGujarati-Bold.ttf": [{ text: "ગુજરાતી", script: "gujr", lang: "gu" }],
    "NotoSans-Bold.ttf": [{ text: "English", script: "latn", lang: "en" }],
  };
  for (const e of WEB_FONT_FILES.filter((f) => f.subset === "label")) {
    assert.equal(e.family, "Aam Label");
    assert.ok(e.bytes < 8 * 1024, `${e.file} ${e.bytes}`);
    const original = new Uint8Array(fs.readFileSync(path.join(FONTS, e.source)));
    const sub = new Uint8Array(await fontverter.convert(fs.readFileSync(path.join(FONTS, "web", e.file)), "truetype"));
    for (const n of names[e.source]) {
      for (const ch of n.text) assert.ok(covers(parseRange(e.unicodeRange), ch.codePointAt(0)!), `${e.file} covers ${ch}`);
      const a = shape(original, n.text, n.script, n.lang), b = shape(sub, n.text, n.script, n.lang);
      assert.equal(b.notdef, 0);
      assert.deepEqual(b.glyphs, a.glyphs, `${e.file} ${n.text}`);
    }
  }
});

test("the label font covers every locale's native name (the switcher falls back to nothing else)", async () => {
  const { LOCALE_INFO } = await import("../../src/modules/content/locales.ts");
  const ranges = WEB_FONT_FILES.filter((f) => f.subset === "label").flatMap((f) => parseRange(f.unicodeRange));
  for (const [l, info] of Object.entries(LOCALE_INFO)) for (const ch of info.native.replace(/\s/g, "")) assert.ok(covers(ranges, ch.codePointAt(0)!), `${l}: ${ch}`);
});
