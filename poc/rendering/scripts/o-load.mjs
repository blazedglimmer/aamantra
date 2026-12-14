// O1/O2 against a deployed render endpoint (host A). Guarded: refuses to run unless the
// ledger total + this run's estimate stays below the $40 stop line (INFRA §14.1).
// Usage: POC_RENDER_BASE=https://... POC_INTERNAL_TOKEN=... POC_LEDGER_USD=12.40 POC_EST_USD=1.00 node scripts/o-load.mjs [total=300] [concurrency=20]
import fs from 'node:fs'; import path from 'node:path';
const base = process.env.POC_RENDER_BASE, token = process.env.POC_INTERNAL_TOKEN;
const ledger = Number(process.env.POC_LEDGER_USD), est = Number(process.env.POC_EST_USD);
if (!base || !token) throw new Error('POC_RENDER_BASE and POC_INTERNAL_TOKEN required');
if (!(ledger >= 0) || !(est >= 0)) throw new Error('POC_LEDGER_USD and POC_EST_USD required (spending guard)');
if (ledger + est >= 40) throw new Error(`Stop line: ledger $${ledger} + estimate $${est} >= $40. Ask the PO.`);
const total = Number(process.argv[2] ?? 300), conc = Number(process.argv[3] ?? 20), memLimitMb = Number(process.env.POC_FN_MEMORY_MB ?? 3009);
const jobs = Array.from({ length: total }, (_, i) => ({ preset: ['a5', 'story', 'og', 'a4'][i % 4], fx: ['F1', 'F2', 'F3'][i % 3], locale: ['mr', 'en'][i % 2] }));
const res = []; let next = 0;
await Promise.all(Array.from({ length: conc }, async () => { while (next < jobs.length) { const j = jobs[next++]; const t0 = performance.now();
  try { const r = await fetch(`${base}/internal/render/${j.preset}?fx=${j.fx}&locale=${j.locale}`, { headers: { authorization: `Bearer ${token}` } }); await r.arrayBuffer();
    res.push({ ...j, ok: r.ok, status: r.status, wallMs: performance.now() - t0, renderMs: +r.headers.get('x-poc-render-ms'), cold: r.headers.get('x-poc-cold') === 'true', rssMb: +r.headers.get('x-poc-rss-mb') }); }
  catch (e) { res.push({ ...j, ok: false, error: String(e), wallMs: performance.now() - t0 }); } } }));
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const warm = res.filter((r) => r.ok && !r.cold).map((r) => r.wallMs), cold = res.filter((r) => r.ok && r.cold).map((r) => r.wallMs);
const maxRss = Math.max(...res.map((r) => r.rssMb || 0));
const out = { at: new Date().toISOString(), base: new URL(base).host, total, conc, failures: res.filter((r) => !r.ok).length, failureRate: res.filter((r) => !r.ok).length / total,
  p95WarmMs: warm.length ? pct(warm, 0.95) : null, p95ColdMs: cold.length ? pct(cold, 0.95) : null, coldCount: cold.length, maxRssMb: maxRss, memHeadroom: 1 - maxRss / memLimitMb,
  pass: { warm: pct(warm, 0.95) < 8000, cold: !cold.length || pct(cold, 0.95) < 15000, failures: res.filter((r) => !r.ok).length / total < 0.01, headroom: 1 - maxRss / memLimitMb >= 0.25 } };
fs.mkdirSync('report/data', { recursive: true }); fs.writeFileSync(path.join('report/data', `o1-${Date.now()}.json`), JSON.stringify({ summary: out, res }, null, 1));
console.log(JSON.stringify(out, null, 1));
console.log('Record the dashboard cost of this run in budget-ledger.md before the next cloud run (O3 = cost / renders × 1000).');
