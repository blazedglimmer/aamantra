// `npm run goldens:update`: accepts what the product draws now as the reference images (D34). Never run by
// CI. Look at every image this lists before committing it.
import fs from "node:fs";
import path from "node:path";
import { CHROME_VERSION, closeBrowser, compare, DIR, MANIFEST, openBrowser, PLATFORM, sha256, SHOTS, take, type Manifest } from "../test/visual/harness.ts";

if (process.env.CI) { console.error("Reference images are accepted by a person, not by CI."); process.exit(2); }
const b = await openBrowser();
try {
  if (b.version !== CHROME_VERSION || b.platform !== PLATFORM) throw new Error(`This is Chrome ${b.version} on ${b.platform}; the goldens are drawn by ${CHROME_VERSION} on ${PLATFORM}.`);
  fs.mkdirSync(DIR, { recursive: true });
  const m: Manifest = { chrome: b.version, platform: b.platform, review: "Not reviewed by a native reader or the designer. The images record the current drawing, not an approval.", images: {} };
  for (const s of SHOTS) {
    const f = path.join(DIR, `${s.name}.png`), old = fs.existsSync(f) ? fs.readFileSync(f) : null, now = await take(s);
    const d = old ? await compare(old, now) : null;
    if (!d || d.size || d.pixels) { fs.writeFileSync(f, now); console.log(`${s.name}: ${!d ? "new" : d.size ?? `${d.pixels} pixels changed`}`); }
    m.images[s.name] = sha256(fs.readFileSync(f));
  }
  fs.writeFileSync(MANIFEST, `${JSON.stringify(m, null, 2)}\n`);
} finally { await closeBrowser(); }
