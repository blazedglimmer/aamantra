// Guest-page static assets: one stylesheet and one island module, content-hashed and immutable
// (SYSTEM-ARCHITECTURE §6.2 Assets). Served by app/g/[file]/route.ts. No inline code anywhere.
import "server-only";
import crypto from "node:crypto";
import { COMPOSITION_CSS } from "./styles.ts";
import { webFontFaceCss } from "./fonts.ts";

// Chrome stacks follow the page (or element) language, so whitespace and punctuation are drawn by a
// font the page already needs: a Marathi page never fetches Latin files, an English page never
// fetches Devanagari ones (verified by test/e2e/fonts.test.ts).
const CHROME_CSS = `
html{background:#fbf6ee}
:root{--g-font:"Aam Sans","Aam Mukta"}:root:lang(mr),:root:lang(hi){--g-font:"Aam Mukta","Aam Sans"}:root:lang(gu){--g-font:"Aam Sans Gu","Aam Sans"}
.g-body{margin:0;background:var(--paper,#fbf6ee);color:var(--ink,#2a1a16);font-family:var(--g-font);-webkit-tap-highlight-color:transparent}
.g-langs{position:sticky;top:0;z-index:2;display:flex;justify-content:center;gap:6px;padding:10px;background:color-mix(in srgb,var(--paper,#fbf6ee) 88%,transparent);backdrop-filter:blur(6px)}
.g-langs a{padding:6px 14px;border-radius:999px;border:1px solid var(--line,#b78a3f);color:var(--ink,#2a1a16);text-decoration:none;font:700 14px/1.6 "Aam Label",sans-serif;min-height:36px}
.g-langs a[aria-current="true"]{background:var(--accent,#7a1f5c);border-color:var(--accent,#7a1f5c);color:#fff}
.g-share{position:sticky;bottom:0;display:flex;justify-content:center;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(to top,var(--paper,#fbf6ee) 70%,transparent)}
.g-share-btn{display:inline-flex;align-items:center;justify-content:center;min-width:180px;min-height:48px;padding:0 24px;border-radius:999px;background:var(--accent,#7a1f5c);color:#fff;text-decoration:none;font:700 16px/1 var(--g-font);box-shadow:0 6px 18px rgba(0,0,0,.12)}
.g-share-btn:lang(en){font-family:"Aam Sans","Aam Mukta"}.g-share-btn:lang(mr),.g-share-btn:lang(hi){font-family:"Aam Mukta","Aam Sans"}.g-share-btn:lang(gu){font-family:"Aam Sans Gu","Aam Sans"}
.g-foot{display:flex;justify-content:center;gap:18px;padding:18px 16px 28px;font:13px/1.6 var(--g-font)}
.g-foot a{color:var(--muted,#6d5a52)}
.g-state{margin:0;min-height:100svh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;padding:32px;background:#fbf6ee;color:#2a1a16;text-align:center;font-family:var(--g-font)}
.g-state h1{font:400 26px/1.3 "Aam Tiro Mr","Aam Serif";color:#7a1f5c}.g-state h1:lang(en){font-family:"Aam Serif","Aam Tiro Mr"}
.g-state p{margin-top:8px;color:#6d5a52}
@media (prefers-reduced-motion:reduce){.g-langs{backdrop-filter:none}}
`;

// Progressive enhancement only: the page is complete without it (no hydration).
const ISLAND = `
const body = document.body;
const slug = body.dataset.slug;
const arts = [...document.querySelectorAll("article.inv")];
function show(l) {
  let ok = false;
  for (const a of arts) { const on = a.dataset.locale === l; a.hidden = !on; ok ||= on; }
  if (!ok) return false;
  document.documentElement.lang = l;
  for (const a of document.querySelectorAll(".g-langs a")) a.setAttribute("aria-current", String(a.dataset.lang === l));
  for (const b of document.querySelectorAll("[data-share-lang]")) b.hidden = b.dataset.shareLang !== l;
  return true;
}
for (const a of document.querySelectorAll(".g-langs a")) {
  a.addEventListener("click", (ev) => { if (show(a.dataset.lang)) { ev.preventDefault(); history.replaceState(null, "", a.href); } });
}
const today = new Date();
const ymd = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
for (const c of document.querySelectorAll(".countdown[data-countdown]")) {
  const [y, m, d] = c.dataset.countdown.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const days = Math.round((target - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5);
  // Digits follow the invitation's numeral choice (data-digits holds 0-9 in that script).
  const dg = c.dataset.digits || "0123456789";
  if (days > 0) { c.textContent = String(days).replace(/[0-9]/g, (x) => dg[+x]) + " " + c.dataset.lDays; c.hidden = false; }
  else if (days === 0) { c.textContent = c.dataset.lToday; c.hidden = false; }
}
for (const comp of document.querySelectorAll(".companion")) {
  const art = comp.closest("article");
  const evs = [...art.querySelectorAll(".event[data-start]")];
  const now = Date.now();
  let cur = null, next = null;
  for (const e of evs) {
    const s = new Date(e.dataset.start).getTime();
    const end = e.dataset.end ? new Date(e.dataset.end).getTime() : s + 3 * 3600e3;
    if (s <= now && now < end) cur = e;
    else if (s > now && (!next || s < new Date(next.dataset.start).getTime()) && ymd(new Date(s)) === ymd(today)) next = next ?? e;
  }
  const name = (e) => e.querySelector(".ev-name")?.textContent ?? "";
  if (cur) { cur.classList.add("is-now"); comp.textContent = comp.dataset.lNow + ": " + name(cur); comp.hidden = false; }
  else if (next) { comp.textContent = comp.dataset.lNext + ": " + name(next); comp.hidden = false; }
}
for (const b of document.querySelectorAll(".g-share-btn")) {
  b.addEventListener("click", async (ev) => {
    if (!navigator.share) return;
    ev.preventDefault();
    try { await navigator.share({ title: document.title, url: location.href.split("?")[0] }); beacon("share"); } catch {}
  });
}
function beacon(kind, first) {
  if (!slug || !navigator.sendBeacon) return;
  navigator.sendBeacon("/api/beacon", new Blob([JSON.stringify({ s: slug, k: kind, f: !!first })], { type: "application/json" }));
}
if (body.dataset.mode === "guest" && slug) {
  let first = false;
  try { const k = "aam:v:" + slug; first = !sessionStorage.getItem(k); sessionStorage.setItem(k, "1"); } catch {}
  beacon("view", first);
}
`;

function build() {
  const css = `${webFontFaceCss("swap")}\n${COMPOSITION_CSS}\n${CHROME_CSS}`;
  const hash = (s: string) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 16);
  const cssName = `guest.${hash(css)}.css`;
  const jsName = `island.${hash(ISLAND)}.js`;
  // Font faces alone, for the app UI: the same file URLs as the guest CSS, so a page showing both
  // (the landing page's samples, the builder preview) downloads each font file once.
  const fontsCss = webFontFaceCss("swap", new Set(["Aam Sans", "Aam Serif", "Aam Mukta"]));
  const fontsName = `fonts.${hash(fontsCss)}.css`;
  return { css, js: ISLAND, cssName, jsName, cssHref: `/g/${cssName}`, jsHref: `/g/${jsName}`, fontsCss, fontsName, fontsHref: `/g/${fontsName}` };
}

let cached: ReturnType<typeof build> | undefined;
export const guestAssets = () => (cached ??= build());
