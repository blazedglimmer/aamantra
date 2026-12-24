// After `npm run build`: checks what each server function would ship (Next's file traces).
//   - no local data, env files, tests, documents or repository internals;
//   - under the host's 250 MB uncompressed limit (Vercel Functions; verify when the plan is chosen);
//   - every route that renders has the print fonts and Chromium;
//   - no prerendered page contains the local outbox (emails and sign-in codes).
//   npm run check:bundle
import fs from "node:fs";
import path from "node:path";

const root = process.cwd(), base = path.join(root, ".next", "server", "app");
if (!fs.existsSync(base)) { console.error("No build found: run npm run build first."); process.exit(2); }
const FORBIDDEN = /^(\.data|\.git|docs|test|poc|scripts)\/|(^|\/)\.env/;
const RENDERS = ["c/[id]/download/route", "c/[id]/share/page", "admin/review/[id]/page", "api/cron/[job]/route"];
const LIMIT_MB = 250;
const problems: string[] = [], sizes: [string, number][] = [];
const seen = new Set<string>();

for (const f of fs.readdirSync(base, { recursive: true }) as string[]) {
  if (!f.endsWith(".js.nft.json")) continue;
  const route = f.replace(/\\/g, "/").replace(/\.js\.nft\.json$/, ""), full = path.join(base, f);
  seen.add(route);
  const files = [...new Set((JSON.parse(fs.readFileSync(full, "utf8")) as { files: string[] }).files.map((x) => path.resolve(path.dirname(full), x)))];
  const rel = files.map((x) => path.relative(root, x).replace(/\\/g, "/"));
  const bad = rel.filter((x) => FORBIDDEN.test(x));
  if (bad.length) problems.push(`${route}: ${bad.length} files that must not ship, e.g. ${bad[0]}`);
  const mb = files.reduce((n, x) => n + (fs.existsSync(x) ? fs.statSync(x).size : 0), 0) / 1e6;
  sizes.push([route, mb]);
  if (mb > LIMIT_MB) problems.push(`${route}: ${mb.toFixed(0)} MB is over ${LIMIT_MB} MB`);
  if (RENDERS.includes(route)) {
    if (!rel.some((x) => x.endsWith("@sparticuz/chromium/bin/chromium.br"))) problems.push(`${route}: Chromium is missing`);
    if (rel.filter((x) => /^public\/fonts\/[^/]+\.ttf$/.test(x)).length < 11) problems.push(`${route}: print fonts are missing`);
  }
}
// Prerendered output is served as it is, whatever the run-time configuration says. The local outbox must
// not be in it: neither its page text (also checked where the outbox is empty) nor any synthetic address.
for (const f of fs.readdirSync(base, { recursive: true }) as string[]) {
  if (!/\.(rsc|html|body|meta)$/.test(f)) continue;
  const text = fs.readFileSync(path.join(base, f), "utf8");
  if (/Nothing here was sent|@example\.test/.test(text)) problems.push(`${f.replace(/\\/g, "/")}: prerendered local emails`);
}
for (const r of RENDERS) if (!seen.has(r)) problems.push(`${r}: no trace found`);
for (const [r, mb] of sizes.sort((a, b) => b[1] - a[1]).slice(0, 6)) console.log(`${mb.toFixed(1).padStart(7)} MB  ${r}`);
if (problems.length) { console.error(`\n${problems.join("\n")}`); process.exit(1); }
console.log(`\nOK: ${sizes.length} functions checked`);
