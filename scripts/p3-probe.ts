// P3 investigation (continued from poc/rendering/experiments/p3): does any Chromium print path on this
// machine produce an ISO page box within ±0.1 pt? Measures the MediaBox for every way of asking for
// A5 and A4, on both local engines: full Chromium (new headless) and chrome-headless-shell (the
// separate old-headless binary, a different print pipeline). Read-only experiment: renders a blank
// test page, never a product PDF, and changes nothing in the renderer. Tolerance is never relaxed.
//   node scripts/p3-probe.ts            -> .data/p3-probe.json and a console table
import fs from "node:fs";
import path from "node:path";
import puppeteer, { type PDFOptions } from "puppeteer-core";

const ROOT = path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const pick = (re: RegExp, rel: string) => { const d = fs.readdirSync(ROOT).filter((x) => re.test(x)).sort().reverse()[0]; return d ? path.join(ROOT, d, rel) : null; };
const ENGINES = [
  { name: "chromium (new headless)", exe: pick(/^chromium-\d+$/, "chrome-win64/chrome.exe"), headless: true as const },
  { name: "chrome-headless-shell", exe: pick(/^chromium_headless_shell-\d+$/, "chrome-headless-shell-win64/chrome-headless-shell.exe"), headless: "shell" as const },
].filter((e) => e.exe && fs.existsSync(e.exe));

const ISO = { A5: [148, 210], A4: [210, 297] } as const;
const PT = 72 / 25.4;
const html = (pageCss: string) => `<!DOCTYPE html><html><head><style>${pageCss} html,body{margin:0} div{width:10mm;height:10mm;background:#000}</style></head><body><div></div></body></html>`;
const METHODS = (w: number, h: number): { label: string; css: string; opts: PDFOptions }[] => [
  { label: "css @page mm", css: `@page{size:${w}mm ${h}mm;margin:0}`, opts: { preferCSSPageSize: true } },
  { label: "css @page pt (exact)", css: `@page{size:${(w * PT).toFixed(3)}pt ${(h * PT).toFixed(3)}pt;margin:0}`, opts: { preferCSSPageSize: true } },
  { label: "css @page named", css: `@page{size:${w === 148 ? "A5" : "A4"};margin:0}`, opts: { preferCSSPageSize: true } },
  { label: "pdf width/height mm", css: "@page{margin:0}", opts: { width: `${w}mm`, height: `${h}mm` } },
  { label: "pdf width/height in", css: "@page{margin:0}", opts: { width: `${(w / 25.4).toFixed(5)}in`, height: `${(h / 25.4).toFixed(5)}in` } },
  { label: "pdf format", css: "@page{margin:0}", opts: { format: w === 148 ? "a5" : "a4" } },
];

const mediaBox = (pdf: Uint8Array) => {
  const m = /\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/.exec(Buffer.from(pdf).toString("latin1"));
  return m ? [Number(m[3]) - Number(m[1]), Number(m[4]) - Number(m[2])] : [NaN, NaN];
};

const rows: Record<string, unknown>[] = [];
for (const eng of ENGINES) {
  const browser = await puppeteer.launch({ executablePath: eng.exe!, headless: eng.headless, args: ["--no-first-run"] });
  const version = await browser.version();
  for (const [size, [w, h]] of Object.entries(ISO)) for (const m of METHODS(w, h)) {
    const page = await browser.newPage();
    await page.setContent(html(m.css));
    let box = [NaN, NaN], error: string | undefined;
    try { box = mediaBox(await page.pdf({ printBackground: true, ...m.opts })); } catch (e) { error = (e as Error).message.slice(0, 120); }
    await page.close();
    const spec = [w * PT, h * PT];
    const dw = box[0] - spec[0], dh = box[1] - spec[1];
    rows.push({ engine: eng.name, version, size, method: m.label, width: +box[0].toFixed(3), height: +box[1].toFixed(3), dw: +dw.toFixed(3), dh: +dh.toFixed(3), within01: Math.abs(dw) <= 0.1 && Math.abs(dh) <= 0.1, ...(error ? { error } : {}) });
  }
  await browser.close();
}
fs.mkdirSync(".data", { recursive: true });
fs.writeFileSync(".data/p3-probe.json", JSON.stringify({ at: new Date().toISOString(), tolerancePt: 0.1, rows }, null, 2));
for (const r of rows) console.log(`${String(r.engine).padEnd(24)} ${String(r.size)} ${String(r.method).padEnd(22)} ${String(r.width).padStart(8)} x ${String(r.height).padEnd(8)} d=${r.dw}/${r.dh} ${r.within01 ? "WITHIN ±0.1" : "outside"}${r.error ? " ERR " + r.error : ""}`);
console.log(ENGINES.length, "engines;", rows.filter((r) => r.within01).length, "of", rows.length, "within ±0.1 pt");
