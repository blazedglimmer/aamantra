// Downloads the OFL candidate fonts from google/fonts at a pinned commit,
// verifies/records SHA-256, and stores licences. INVITATION-RENDERING-ENGINE §3.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const COMMIT = '97b86ff6f36da243cc5de16185f9e82eebec2970'; // google/fonts main, 2026-12-11
const DIR = path.resolve(import.meta.dirname, '../assets/fonts');
const FONTS = {
  tirodevanagarimarathi: ['TiroDevanagariMarathi-Regular.ttf'],
  tirodevanagarihindi: ['TiroDevanagariHindi-Regular.ttf'],
  notoserifdevanagari: ['NotoSerifDevanagari[wdth,wght].ttf'],
  notosansdevanagari: ['NotoSansDevanagari[wdth,wght].ttf'],
  mukta: ['Mukta-Regular.ttf', 'Mukta-Bold.ttf'],
  hind: ['Hind-Regular.ttf', 'Hind-Bold.ttf'],
  notoserifgujarati: ['NotoSerifGujarati[wght].ttf'],
  notosansgujarati: ['NotoSansGujarati[wdth,wght].ttf'],
  // hindvadodara removed from the Gujarati candidates (PO decision 14 Dec 2026: no Gujarati digits).
  rasa: ['Rasa[wght].ttf'],
  notoserif: ['NotoSerif[wdth,wght].ttf'],
  notosans: ['NotoSans[wdth,wght].ttf'],
};
const lockPath = path.join(DIR, 'fonts.lock.json');
const lock = fs.existsSync(lockPath) ? JSON.parse(fs.readFileSync(lockPath, 'utf8')) : { commit: COMMIT, files: {} };
fs.mkdirSync(path.join(DIR, 'licences'), { recursive: true });
for (const [family, files] of Object.entries(FONTS)) {
  for (const f of [...files, 'OFL.txt']) {
    const url = `https://raw.githubusercontent.com/google/fonts/${COMMIT}/ofl/${family}/${encodeURIComponent(f)}`;
    const res = await fetch(url); if (!res.ok) throw new Error(`${res.status} ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    const out = f === 'OFL.txt' ? path.join(DIR, 'licences', `${family}-OFL.txt`) : path.join(DIR, f);
    const key = path.relative(DIR, out).replaceAll('\\', '/');
    if (lock.files[key] && lock.files[key] !== sha) throw new Error(`checksum mismatch ${key}`);
    lock.files[key] = sha; fs.writeFileSync(out, buf);
    console.log(sha.slice(0, 12), key, buf.length);
  }
}
fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n');
