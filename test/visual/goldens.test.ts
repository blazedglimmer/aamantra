// D34: typography goldens per language and one snapshot per design surface.
//   npm run test:visual       compares; a difference fails and leaves the three images in .data/visual-diff
//   npm run goldens:update    accepts the current drawing as the new reference: look at every changed image
//                             first, and have Marathi text changes read by a native reader
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Locale } from "../../src/modules/content/locales.ts";
import { CHROME_VERSION, closeBrowser, compare, DIR, openBrowser, PLATFORM, readManifest, sha256, sheetShot, SHOTS, take, type SheetChange } from "./harness.ts";

const OUT = path.join(process.cwd(), ".data", "visual-diff");
// The same build draws the same pixels, so the limit is only there for a different graphics stack.
const LIMIT = 12;
const golden = (name: string) => fs.readFileSync(path.join(DIR, `${name}.png`));

before(async () => {
  const b = await openBrowser();
  assert.deepEqual(b, { version: CHROME_VERSION, platform: PLATFORM }, "Goldens are drawn by one pinned browser build on Windows. Install it with: npx browsers install chrome@" + CHROME_VERSION + ", and set CHROMIUM_PATH");
  fs.rmSync(OUT, { recursive: true, force: true });
});
after(closeBrowser);

test("the set is complete: every language and every design surface, no strays, nothing edited by hand", () => {
  const m = readManifest(), names = SHOTS.map((s) => s.name).sort();
  assert.equal(names.length, 4 + 4 * 6);
  assert.deepEqual(Object.keys(m.images).sort(), names);
  assert.deepEqual(fs.readdirSync(DIR).filter((f) => f.endsWith(".png")).map((f) => f.slice(0, -4)).sort(), names);
  assert.deepEqual([m.chrome, m.platform], [CHROME_VERSION, PLATFORM]);
  for (const n of names) assert.equal(sha256(golden(n)), m.images[n], `${n}.png is not the image that was accepted`);
});

// One at a time: Chrome can stall when several pages are captured at once on a busy machine.
describe("goldens", { concurrency: 1 }, () => {
  for (const s of SHOTS) test(s.name, async () => {
    const actual = await take(s), d = await compare(golden(s.name), actual);
    if (d.size || d.pixels > LIMIT) {
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(path.join(OUT, `${s.name}.expected.png`), golden(s.name)); fs.writeFileSync(path.join(OUT, `${s.name}.actual.png`), actual);
      if (d.image) fs.writeFileSync(path.join(OUT, `${s.name}.diff.png`), d.image);
    }
    assert.equal(d.size, null, "the page changed size");
    assert.ok(d.pixels <= LIMIT, `${d.pixels} pixels differ (limit ${LIMIT}); see .data/visual-diff/${s.name}.*.png`);
  });
});

// The comparison must notice the mistakes that matter in Marathi. Each control breaks one thing on purpose.
describe("controls: a broken sheet is always noticed", { concurrency: 1 }, () => {
  const broken: [string, Locale, SheetChange][] = [
    ["Hindi letterforms in Marathi text (lang lost)", "mr", { lang: "hi" }],
    ["conjuncts not joined", "mr", { text: (s) => s.replace(/्(?=\p{L})/gu, "्\u200c") }],
    ["one vowel sign missing", "mr", { text: (s) => s.replace("विठ्ठल", "वठ्ठल") }],
    ["dot of an anusvara missing", "mr", { text: (s) => s.replace("कुंकू", "कुकू") }],
    ["reph missing", "mr", { text: (s) => s.replace("सिद्धार्थ", "सिद्धाथ") }],
    ["fallback font", "mr", { css: 'p{font-family:"Nirmala UI",sans-serif!important}' }],
    ["wrong weight", "en", { css: "p{font-weight:400!important}" }],
    ["ligatures and kerning off", "en", { css: "p{font-variant-ligatures:none;font-kerning:none}" }],
    ["text 1 px larger", "en", { css: "p{font-size:31px!important}" }],
  ];
  for (const [what, l, change] of broken) test(what, async () => {
    const d = await compare(golden(`type-${l}`), await take(sheetShot(l, change)));
    assert.ok(d.size || d.pixels > LIMIT * 2, `only ${d.pixels} pixels differ (limit ${LIMIT})`);
  });
});
