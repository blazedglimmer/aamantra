// Builds the WEB font files: per-script WOFF2 subsets of the OFL TTFs in public/fonts, with every
// OpenType layout feature kept (HarfBuzz hb-subset, --layout-features=*), so conjuncts, matras,
// reph, half forms and nukta forms shape exactly as in the original fonts.
//   npm run fonts:build   -> public/fonts/web/*.woff2 + src/modules/rendering/web-fonts.json
// Browsers download a subset only when a page contains characters in its unicode-range, so a page
// pays only for the scripts it uses. The PDF/print path keeps embedding the original TTFs (Chromium
// subsets them inside the PDF); see docs/FONT-BUDGET.md.
// Deterministic: same inputs give byte-identical outputs (checked by test/unit/fonts.test.ts).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import subsetFont from "subset-font";
import { LOCALE_INFO } from "../src/modules/content/locales.ts";

type Range = [number, number];
const R = (a: number, b = a): Range => [a, b];

// Characters shared by every script's text (space, ASCII punctuation and digits, typographic
// punctuation, the rupee sign). Included in each script subset so a Marathi-only page never needs the
// Latin file just for spaces and commas.
const COMMON: Range[] = [R(0x20, 0x40), R(0x5b, 0x60), R(0x7b, 0x7e), R(0xa0), R(0xab), R(0xbb), R(0x2010, 0x2027), R(0x2030, 0x203a), R(0x20b9), R(0x200b, 0x200d), R(0x25cc), R(0xfeff)];
export const SUBSETS: Record<string, Range[]> = {
  // Devanagari block, Vedic extensions, Devanagari Extended, plus shared characters.
  deva: [R(0x0900, 0x097f), R(0x1cd0, 0x1cff), R(0xa8e0, 0xa8ff), ...COMMON],
  gujr: [R(0x0a80, 0x0aff), R(0xa830, 0xa839), ...COMMON],
  // Google Fonts' "latin" and "latin-ext" ranges (IAST transliteration lives in latin-ext).
  latin: [R(0x0000, 0x00ff), R(0x0131), R(0x0152, 0x0153), R(0x02bb, 0x02bc), R(0x02c6), R(0x02da), R(0x02dc), R(0x0304), R(0x0308), R(0x0329), R(0x2000, 0x206f), R(0x20ac), R(0x20b9), R(0x2122), R(0x2191), R(0x2193), R(0x2212), R(0x2215), R(0xfeff), R(0xfffd)],
  "latin-ext": [R(0x0100, 0x02af), R(0x0300, 0x036f), R(0x1e00, 0x1eff), R(0x2020), R(0x20a0, 0x20c0), R(0x2113), R(0x2c60, 0x2c7f), R(0xa720, 0xa7ff)],
};

// Which subsets each source font is split into, and the family/weight it serves (fonts.ts FACES).
export const SOURCES: { file: string; family: string; weight: 400 | 700; subsets: (keyof typeof SUBSETS)[] }[] = [
  { file: "TiroDevanagariMarathi-Regular.ttf", family: "Aam Tiro Mr", weight: 400, subsets: ["latin", "latin-ext", "deva"] },
  { file: "TiroDevanagariHindi-Regular.ttf", family: "Aam Tiro Hi", weight: 400, subsets: ["latin", "latin-ext", "deva"] },
  { file: "Mukta-Regular.ttf", family: "Aam Mukta", weight: 400, subsets: ["latin", "latin-ext", "deva"] },
  { file: "Mukta-Bold.ttf", family: "Aam Mukta", weight: 700, subsets: ["latin", "latin-ext", "deva"] },
  { file: "NotoSerif-Regular.ttf", family: "Aam Serif", weight: 400, subsets: ["latin-ext", "latin"] },
  { file: "NotoSerif-Bold.ttf", family: "Aam Serif", weight: 700, subsets: ["latin-ext", "latin"] },
  { file: "NotoSans-Regular.ttf", family: "Aam Sans", weight: 400, subsets: ["latin-ext", "latin"] },
  { file: "NotoSans-Bold.ttf", family: "Aam Sans", weight: 700, subsets: ["latin-ext", "latin"] },
  { file: "NotoSerifGujarati-Regular.ttf", family: "Aam Serif Gu", weight: 400, subsets: ["latin", "gujr"] },
  { file: "NotoSansGujarati-Regular.ttf", family: "Aam Sans Gu", weight: 400, subsets: ["latin", "gujr"] },
  { file: "NotoSansGujarati-Bold.ttf", family: "Aam Sans Gu", weight: 700, subsets: ["latin", "gujr"] },
];

// "Aam Label": the language switcher's native names only (मराठी, हिंदी, ગુજરાતી, English), so an
// English page that offers "मराठी" does not download a whole Devanagari face for five letters.
// Derived from LOCALE_INFO so a renamed or added language cannot be missed.
const LABEL_SOURCE: Record<string, string> = { Deva: "Mukta-Bold.ttf", Gujr: "NotoSansGujarati-Bold.ttf", Latn: "NotoSans-Bold.ttf" };
export const LABELS: { source: string; text: string }[] = Object.entries(LABEL_SOURCE).map(([script, source]) => ({ source, text: Object.values(LOCALE_INFO).filter((l) => l.script === script).map((l) => l.native).join(" ") }));

const hex = (n: number) => n.toString(16).toUpperCase().padStart(4, "0");
export const unicodeRange = (rs: Range[]) => rs.map(([a, b]) => (a === b ? `U+${hex(a)}` : `U+${hex(a)}-${hex(b)}`)).join(", ");
const textOf = (rs: Range[]) => rs.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i))).join("");

export type WebFontEntry = { family: string; weight: 400 | 700; subset: string; file: string; source: string; unicodeRange: string; bytes: number; sha256: string };

async function main() {
  const root = process.cwd();
  const srcDir = path.join(root, "public", "fonts");
  const outDir = path.join(srcDir, "web");
  fs.mkdirSync(outDir, { recursive: true });
  const manifest: WebFontEntry[] = [];
  // Declaration order matters: for overlapping ranges the LAST matching @font-face wins, so each
  // source's script subset comes last and serves the shared characters on pages in that script.
  for (const s of SOURCES) {
    const ttf = fs.readFileSync(path.join(srcDir, s.file));
    for (const sub of s.subsets) {
      const out = await subsetFont(ttf, textOf(SUBSETS[sub]), { targetFormat: "woff2" });
      const file = `${s.file.replace(/\.ttf$/, "")}.${sub}.woff2`;
      fs.writeFileSync(path.join(outDir, file), out);
      manifest.push({ family: s.family, weight: s.weight, subset: sub, file, source: s.file, unicodeRange: unicodeRange(SUBSETS[sub]), bytes: out.length, sha256: crypto.createHash("sha256").update(out).digest("hex") });
    }
  }
  for (const l of LABELS) {
    const cps = [...new Set([...l.text.replace(/\s/g, "")].map((c) => c.codePointAt(0)!))].sort((a, b) => a - b);
    const out = await subsetFont(fs.readFileSync(path.join(srcDir, l.source)), l.text, { targetFormat: "woff2" });
    const file = `${l.source.replace(/\.ttf$/, "")}.label.woff2`;
    fs.writeFileSync(path.join(outDir, file), out);
    manifest.push({ family: "Aam Label", weight: 700, subset: "label", file, source: l.source, unicodeRange: unicodeRange(cps.map((c) => R(c))), bytes: out.length, sha256: crypto.createHash("sha256").update(out).digest("hex") });
  }
  fs.writeFileSync(path.join(root, "src", "modules", "rendering", "web-fonts.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  const total = manifest.reduce((t, m) => t + m.bytes, 0);
  for (const m of manifest) console.log(`${m.file.padEnd(48)} ${String(m.bytes).padStart(8)} B`);
  console.log(`${manifest.length} files, ${total} bytes total (sources: ${SOURCES.reduce((t, s) => t + fs.statSync(path.join(srcDir, s.file)).size, 0)} bytes of TTF)`);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) await main();
