// Composition stylesheet (both designs, every surface). Web shell: served as one external,
// content-hashed, immutable file. Print shell: inlined with fonts as data URIs. No inline style
// attributes anywhere: palettes, voices, focal points and text-fit use classes (M2).
// Print rules (INVITATION-RENDERING-ENGINE §9): exact page boxes, >= 6 mm safe zone, text >= 9 pt,
// hairlines >= 0.25 pt, no bleed, motion off.
import { PALETTES } from "./theme.ts";
import { STACKS } from "./fonts.ts";
import { LOCALES } from "../content/locales.ts";

const palettes = PALETTES.map((p) => `.pal-${p.key}{--paper:${p.paper};--ink:${p.ink};--accent:${p.accent};--accent2:${p.accent2};--muted:${p.muted};--line:${p.line}}`).join("\n");

const voices = LOCALES.flatMap((l) => (["classical", "contemporary"] as const).map((v) =>
  `.voice-${v}:lang(${l}){--disp:${STACKS[l][v].disp};--body:${STACKS[l][v].body};--disp-w:${v === "contemporary" ? 700 : 400}}`)).join("\n");

const focal = Array.from({ length: 11 }, (_, i) => `.fx-${i}{--fx:${i * 10}%}.fy-${i}{--fy:${i * 10}%}`).join("");

const BASE = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
[hidden]{display:none!important}
.inv{font-family:var(--body);color:var(--ink);background:var(--paper);font-synthesis:none;font-kerning:normal;text-rendering:optimizeLegibility;overflow-wrap:break-word;word-break:normal;hyphens:manual;line-height:1.55;-webkit-text-size-adjust:100%}
.inv h1,.inv h2,.inv h3{font-weight:var(--disp-w,400)}
.inv a{color:var(--accent)}
.inv ol,.inv ul{list-style:none}
.inv img{display:block;max-width:100%;height:auto}
.sec-title{font-family:var(--disp);font-weight:var(--disp-w,400);color:var(--accent);letter-spacing:.02em}
.invocation{font-family:var(--disp);color:var(--accent);letter-spacing:.04em}
.type-label{font-family:var(--disp);color:var(--accent2);letter-spacing:.08em}
.inv:lang(en) .type-label{text-transform:uppercase;font-family:var(--body);font-weight:700;letter-spacing:.24em}
.names{font-family:var(--disp);font-weight:var(--disp-w,400);line-height:1.18;color:var(--ink)}
.names .pname{display:block}
.names .hon{display:block;font-family:var(--body);font-weight:400;color:var(--muted);letter-spacing:.06em}
.names .amp{display:block;font-family:var(--disp);color:var(--accent)}
.parents{display:grid;gap:.9em}
.parent span{display:block}.parent .pl-name{font-family:var(--disp);color:var(--accent)}.parent .pl-1,.parent .pl-2{color:var(--muted)}
.ev-name{font-family:var(--disp);font-weight:var(--disp-w,400);color:var(--accent)}
.ev-date{font-weight:700}
.ev-venue{font-weight:700;color:var(--ink)}
.ev-addr,.ev-note,.ev-trad{color:var(--muted)}
.ev-links{margin:.5em -.25em 0}
.btn-link{margin:0 .25em .5em;display:inline-block;padding:.45em .9em;border:1px solid var(--line);border-radius:999px;text-decoration:none;font-size:.86em;font-weight:700;min-height:44px;line-height:1.9}
.fgroup+.fgroup{margin-top:1em}
.fg-label{font-family:var(--disp);color:var(--accent2);font-size:1.02em}
.fg-list li{break-inside:avoid}
.fm-kin{display:block;color:var(--muted);font-size:.86em}
.memorial .fm-name{color:var(--muted)}
.cover img,.g-item img{width:100%;object-fit:cover;object-position:var(--fx,50%) var(--fy,50%)}
.qr{text-align:center;break-inside:avoid}
.qr-code{display:block;margin:0 auto;shape-rendering:crispEdges}
.qr-cap{font-size:9pt;color:var(--muted);margin-top:2mm}
.len-m{font-size:.9em}.len-l{font-size:.78em}.len-xl{font-size:.66em}
${focal}
${palettes}
${voices}
`;

const AKSHAR = `
.d-akshar{text-align:center}
.d-akshar .thread{display:block;width:1px;margin:0 auto;background:var(--line)}
.d-akshar .lockup{position:relative}
.d-akshar .hero-date{font-weight:700;letter-spacing:.02em}
.d-akshar .panel+.panel,.d-akshar .family{margin-top:1.6em}
.d-akshar .events .event{padding:.9em 0;border-top:.75pt solid color-mix(in srgb,var(--line) 55%,transparent)}
.d-akshar .events .event:first-child{border-top:0}
.d-akshar .fg-list{display:grid;gap:.35em}
`;

const UTSAV = `
.d-utsav{text-align:left}
.d-utsav .hero{text-align:left}
.d-utsav .date-block{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:.4em;align-items:end;color:var(--accent)}
.d-utsav .db-day{grid-row:1/3;font-family:var(--disp);font-weight:var(--disp-w,400);line-height:.9}
.d-utsav .db-month{font-family:var(--disp);font-weight:var(--disp-w,400);line-height:1.1}
.d-utsav .db-meta{color:var(--muted);font-weight:700;letter-spacing:.04em}
.d-utsav .line{position:relative;margin-left:.6em;padding-left:1.6em;border-left:2px solid var(--line)}
.d-utsav .line .event{position:relative;padding:.2em 0 1.2em}
.d-utsav .line .dot{position:absolute;left:calc(-1.6em - 7px);top:.45em;width:12px;height:12px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px var(--paper)}
.d-utsav .ev-c1 .dot{background:var(--accent2)}.d-utsav .ev-c2 .dot{background:var(--line)}.d-utsav .ev-c3 .dot{background:var(--muted)}
.d-utsav .event.is-now .dot{box-shadow:0 0 0 3px var(--paper),0 0 0 6px var(--accent2)}
.d-utsav .companion{font-weight:700;color:var(--accent2)}
.d-utsav .fg-list{display:grid;gap:.35em}
.d-utsav .family,.d-utsav .blessing,.d-utsav .letter,.d-utsav .rsvp{margin-top:1.6em}
`;

// Candidate D, Mudra: the seal is single-colour (accent), stroke-only; details sit in quiet bands.
const MUDRA = `
.d-mudra{text-align:center}
.seal{display:block;width:100%;height:100%;color:var(--accent);overflow:visible}
.seal .st{stroke-width:1.6}.seal .thin{stroke-width:1}
.seal .dotted{stroke-dasharray:0 .025;stroke-width:2.4}
.seal .sd{fill:currentColor;stroke:none}
.seal circle.sd[r="1.3"]{fill:var(--line)}
.d-mudra .seal-wrap{margin:0 auto}
.d-mudra .hero-date{font-weight:700;letter-spacing:.02em}
.d-mudra .hero-venue{color:var(--muted)}
.d-mudra .band{border-top:.75pt solid color-mix(in srgb,var(--line) 55%,transparent);padding-top:1.2em;margin-top:1.4em}
.d-mudra .events .event{padding:.7em 0}
.d-mudra .family{margin-top:1.4em}
.d-mudra .fg-list{display:grid;gap:.35em}
.d-mudra .seal-key{margin-top:14px;font-size:14px;color:var(--muted)}
.d-mudra .seal-key summary{cursor:pointer;color:var(--accent);font-weight:700;list-style-position:inside}
.d-mudra .seal-key p{margin-top:6px;max-width:34em;margin-inline:auto}
`;

// G, the control: the familiar patrika. Double border and corner marks are CSS only.
const PATRIKA = `
.d-patrika{text-align:center}
.d-patrika .frame{position:relative;border:2px solid var(--accent);outline:1px solid var(--line);outline-offset:-7px;padding:1.6em 1.2em}
.d-patrika .corner{position:absolute;width:14px;height:14px;border:2px solid var(--accent2)}
.d-patrika .c1{top:10px;left:10px;border-right:0;border-bottom:0}.d-patrika .c2{top:10px;right:10px;border-left:0;border-bottom:0}
.d-patrika .c3{bottom:10px;left:10px;border-right:0;border-top:0}.d-patrika .c4{bottom:10px;right:10px;border-left:0;border-top:0}
.d-patrika .rule{display:block;width:40%;height:0;margin:.7em auto;border-top:1px solid var(--line)}
.d-patrika .invocation{color:var(--accent)}
.d-patrika .intro{margin:.6em 0 .8em}
.d-patrika .hero-date{font-weight:700;color:var(--accent)}
.d-patrika .sec-title{color:var(--accent)}
.d-patrika .muhurta,.d-patrika .family,.d-patrika .letter,.d-patrika .blessing,.d-patrika .rsvp{margin-top:1.4em}
.d-patrika .events .event{padding:.6em 0}
.d-patrika .events .event+.event{border-top:1px dotted var(--line)}
.d-patrika .fg-list{display:grid;gap:.3em}
.d-patrika .parents{margin-top:.4em}
`;

const WEB = `
.s-web{min-height:100svh;max-width:560px;margin:0 auto;padding:clamp(28px,8vw,56px) 22px 40px;font-size:17px}
.s-web .invocation{font-size:15px;margin-bottom:14px}
.s-web .type-label{font-size:14px;margin-bottom:18px}
.s-web .names{font-size:clamp(38px,11vw,56px)}
.s-web .names .hon{font-size:14px;margin-bottom:2px}
.s-web .names .amp{font-size:.55em;margin:.15em 0}
.s-web.d-akshar .hero{min-height:calc(88svh - 40px);display:flex;flex-direction:column;justify-content:center;gap:4px}
.s-web.d-akshar .thread{height:56px;margin:18px auto}
.s-web .hero-date{font-size:17px}
.s-web .countdown{margin-top:10px;font-size:14px;color:var(--accent2);font-weight:700}
.s-web .parents{margin:8px 0 20px;font-size:15px}
.s-web .cover{margin:24px -22px 0}
.s-web .cover img{max-height:72svh}
.s-web .sec-title{font-size:24px;margin-bottom:10px}
.s-web .intro,.s-web .blessing,.s-web .letter{font-size:17px}
.s-web .intro p+p,.s-web .letter p+p{margin-top:.8em}
.s-web .ev-name{font-size:22px}
.s-web .ev-date,.s-web .ev-time{font-size:16px}
.s-web .ev-venue{font-size:16px;margin-top:4px}
.s-web .ev-addr,.s-web .ev-note{font-size:15px}
.s-web .family{font-size:16px}
.s-web .g-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.s-web .g-item img{aspect-ratio:1;border-radius:6px}
.s-web .rsvp{font-size:15px;color:var(--muted)}
.s-web.d-utsav .names{font-size:clamp(30px,8.5vw,44px);margin-top:14px}
.s-web.d-utsav .names .pname{display:inline}
.s-web.d-utsav .names .hon{display:inline;margin-right:.3em}
.s-web.d-utsav .names .amp{display:inline;margin:0 .25em}
.s-web .db-day{font-size:96px}.s-web .db-month{font-size:30px}.s-web .db-meta{font-size:14px}
.s-web.d-utsav .route{margin-top:28px}
@media (prefers-reduced-motion:no-preference){
  .s-web.d-akshar .names .pname{animation:aam-reveal 1.1s cubic-bezier(.2,.7,.2,1) both}
  .s-web.d-akshar .names .pname+.amp+.pname{animation-delay:.18s}
  .s-web.d-akshar .thread{animation:aam-thread 1.2s .2s ease-out both;transform-origin:top}
  .s-web.d-utsav .line .event{animation:aam-rise .6s ease-out both}
  .s-web.d-utsav .line .event:nth-child(2){animation-delay:.08s}.s-web.d-utsav .line .event:nth-child(3){animation-delay:.16s}.s-web.d-utsav .line .event:nth-child(n+4){animation-delay:.24s}
}
/* Negative insets: vowel signs and reph rise above the line box, and the last frame stays applied. */
@keyframes aam-reveal{from{clip-path:inset(-1em -1em 100% -1em);opacity:.001;transform:translateY(8px)}to{clip-path:inset(-1em);opacity:1;transform:none}}
@keyframes aam-thread{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes aam-rise{from{opacity:.001;transform:translateY(10px)}to{opacity:1;transform:none}}
`;

// Print: sizes in pt so the PDF matches the design regardless of viewport.
const PRINT = `
.s-a5,.s-a4{font-size:10.5pt;line-height:1.42;background:#fff}
.s-a5.d-akshar .events,.s-a4.d-akshar .events{display:grid;grid-template-columns:1fr 1fr;column-gap:7mm}
.s-a5.d-akshar .events .event,.s-a4.d-akshar .events .event{border-top:.5pt solid var(--line)}
.s-a5.d-akshar .events .event:nth-child(2),.s-a4.d-akshar .events .event:nth-child(2){border-top:0}
.s-a5 .fg-list,.s-a4 .fg-list{grid-template-columns:1fr 1fr;column-gap:5mm}
.s-a5.d-akshar .events .event:only-child,.s-a4.d-akshar .events .event:only-child{grid-column:1/-1}
.s-a4{font-size:12pt}
.s-a5 .invocation{font-size:10pt;margin-bottom:3mm}.s-a4 .invocation{font-size:12pt;margin-bottom:4mm}
.s-a5 .type-label{font-size:10pt;margin-bottom:4mm}.s-a4 .type-label{font-size:12pt;margin-bottom:5mm}
.s-a5 .names{font-size:30pt}.s-a4 .names{font-size:40pt}
.s-a5 .names .hon,.s-a4 .names .hon{font-size:9.5pt}
.s-a5 .names .amp,.s-a4 .names .amp{font-size:.5em;margin:1mm 0}
.s-a5.d-akshar .thread{height:6mm;margin:2.5mm auto}.s-a4.d-akshar .thread{height:12mm;margin:4mm auto}
.s-a5 .hero-date{font-size:11pt}.s-a4 .hero-date{font-size:13pt}
.s-a5 .parents,.s-a4 .parents{margin:4mm 0;font-size:9.5pt}.s-a4 .parents{font-size:11pt}
.s-a5 .sec-title{font-size:13pt;margin:5mm 0 2mm}.s-a4 .sec-title{font-size:16pt;margin:7mm 0 3mm}
.s-a5 .intro,.s-a5 .blessing,.s-a5 .letter{margin-top:4mm}.s-a4 .intro,.s-a4 .blessing,.s-a4 .letter{margin-top:6mm}
.s-a5 .ev-name{font-size:12pt}.s-a4 .ev-name{font-size:14pt}
.s-a5 .ev-addr,.s-a5 .ev-note,.s-a5 .ev-trad{font-size:9.5pt}
.s-a5 .events .event,.s-a4 .events .event{break-inside:avoid;padding:1.6mm 0}
.s-a5 .fg-label{font-size:10.5pt}.s-a5 .fg-list{font-size:9.5pt}.s-a5 .fm-kin{font-size:9pt}
.s-a5 .fgroup,.s-a4 .fgroup{break-inside:avoid-page}
.s-a5 .rsvp,.s-a4 .rsvp{margin-top:5mm;font-size:9.5pt;color:var(--muted)}
.s-a5 .cover,.s-a4 .cover{width:62%;margin:5mm auto}
.s-a5 .qr,.s-a4 .qr{margin-top:6mm}
.s-a5 header,.s-a4 header,.s-a5 .intro,.s-a4 .intro,.s-a5 .parents,.s-a4 .parents{break-inside:avoid}
.s-a5.d-utsav .names,.s-a4.d-utsav .names{font-size:24pt;margin-top:3mm}
.s-a4.d-utsav .names{font-size:32pt}
.s-a5 .db-day{font-size:54pt}.s-a5 .db-month{font-size:16pt}.s-a5 .db-meta{font-size:9.5pt}
.s-a4 .db-day{font-size:72pt}.s-a4 .db-month{font-size:20pt}.s-a4 .db-meta{font-size:11pt}
.s-a5 .line .event,.s-a4 .line .event{padding-bottom:3mm}
.s-a5 .line .dot,.s-a4 .line .dot{box-shadow:none}
`;

// Images: story 1080x1920 and portrait 1080x1350 rendered at DPR 2 from 540-px-wide layouts.
const IMAGE = `
.s-story,.s-portrait{width:540px;overflow:hidden;display:flex;flex-direction:column;justify-content:center;padding:56px 40px;font-size:16px}
.s-story{height:960px}.s-portrait{height:675px;padding:40px 36px}
.s-story .invocation,.s-portrait .invocation{font-size:14px;margin-bottom:10px}
.s-story .type-label,.s-portrait .type-label{font-size:13px;margin-bottom:14px}
.s-story .names{font-size:52px}.s-portrait .names{font-size:44px}
.s-story .names .hon,.s-portrait .names .hon{font-size:13px}
.s-story .names .amp,.s-portrait .names .amp{font-size:.5em}
.s-story.d-akshar .thread{height:64px;margin:18px auto}.s-portrait.d-akshar .thread{height:36px;margin:12px auto}
.s-story .hero-date,.s-portrait .hero-date{font-size:18px;font-weight:700}
.s-story .hero-time,.s-portrait .hero-time,.s-story .hero-venue,.s-portrait .hero-venue{font-size:15px;color:var(--muted);margin-top:4px}
.s-story .cover{margin-top:28px}.s-story .cover img{max-height:330px;border-radius:6px}
.s-story.d-utsav .names,.s-portrait.d-utsav .names{font-size:38px;margin:14px 0 10px}
.s-story .db-day{font-size:120px}.s-story .db-month{font-size:34px}.s-story .db-meta{font-size:14px}
.s-portrait .db-day{font-size:84px}.s-portrait .db-month{font-size:26px}.s-portrait .db-meta{font-size:13px}
.s-story .route,.s-portrait .route{margin-top:22px}
.s-story .ev-name,.s-portrait .ev-name{font-size:19px}.s-story .ev-date,.s-portrait .ev-date{font-size:14px}
.s-story .ev-time,.s-portrait .ev-time,.s-story .ev-venue,.s-portrait .ev-venue,.s-story .ev-addr,.s-portrait .ev-addr{font-size:13px}
.s-og{width:1200px;height:630px;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:60px 90px}
.s-og .og-wrap{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;width:100%}
.s-og .type-label{font-size:24px;margin-bottom:18px}
.s-og .names{font-size:76px}.s-og .names .hon{font-size:20px}.s-og .names .amp{font-size:.45em}
.s-og.d-akshar .thread{height:40px;margin:16px auto}
.s-og .hero-date{font-size:28px;font-weight:700}
.s-og.d-utsav .og-wrap{flex-direction:row;gap:56px;text-align:left;justify-content:flex-start}
.s-og.d-utsav .names{font-size:60px}.s-og.d-utsav .names .pname{display:block}
.s-og .db-day{font-size:180px}.s-og .db-month{font-size:46px}.s-og .db-meta{font-size:20px}
.s-og .hero-venue{font-size:24px;color:var(--muted);margin-top:12px}
@media print{*{animation:none!important;transition:none!important}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

// Surface sizes for the study candidates (kept together so the two original designs stay untouched).
const STUDY_SURFACES = `
.s-web.d-mudra .seal-wrap{width:min(62vw,240px);height:min(62vw,240px);margin-bottom:22px}
.s-web.d-mudra .hero{min-height:calc(88svh - 40px);display:flex;flex-direction:column;justify-content:center;gap:4px}
.s-web.d-mudra .hero-venue{font-size:15px;margin-top:2px}
.s-a5.d-mudra .seal-wrap{width:30mm;height:30mm;margin-bottom:4mm}.s-a4.d-mudra .seal-wrap{width:44mm;height:44mm;margin-bottom:6mm}
.s-a5.d-mudra .band,.s-a4.d-mudra .band{margin-top:4mm;padding-top:3mm;border-top-width:.5pt}
.s-a5 .hero-venue,.s-a4 .hero-venue{font-size:9.5pt;color:var(--muted)}
.s-story.d-mudra .seal-wrap{width:300px;height:300px;margin-bottom:30px}.s-portrait.d-mudra .seal-wrap{width:190px;height:190px;margin-bottom:18px}
.s-og.d-mudra .og-wrap{flex-direction:row;gap:64px;text-align:left;justify-content:flex-start}
.s-og.d-mudra .seal-wrap{flex:none;width:420px;height:420px;margin:0}
.s-og.d-mudra .names{font-size:62px}.s-og.d-mudra .names .pname{display:block}
.s-web.d-patrika{padding-top:22px}
.s-web.d-patrika .frame{padding:40px 22px 32px}
.s-web.d-patrika .names{font-size:clamp(34px,10vw,50px)}
.s-a5.d-patrika .frame,.s-a4.d-patrika .frame{border-width:1.2pt;outline-width:.5pt;outline-offset:-2.2mm;padding:6mm 5mm}
.s-a5.d-patrika .corner,.s-a4.d-patrika .corner{width:4mm;height:4mm;border-width:1pt}
.s-a5.d-patrika .c1,.s-a5.d-patrika .c2,.s-a4.d-patrika .c1,.s-a4.d-patrika .c2{top:3.2mm}
.s-a5.d-patrika .c3,.s-a5.d-patrika .c4,.s-a4.d-patrika .c3,.s-a4.d-patrika .c4{bottom:3.2mm}
.s-a5.d-patrika .c1,.s-a5.d-patrika .c3,.s-a4.d-patrika .c1,.s-a4.d-patrika .c3{left:3.2mm}
.s-a5.d-patrika .c2,.s-a5.d-patrika .c4,.s-a4.d-patrika .c2,.s-a4.d-patrika .c4{right:3.2mm}
.s-a5.d-patrika .names{font-size:26pt}.s-a4.d-patrika .names{font-size:34pt}
.s-a5.d-patrika .frame,.s-a4.d-patrika .frame{box-decoration-break:clone;margin:0 1mm}
.s-story.d-patrika .frame,.s-portrait.d-patrika .frame{width:100%}
.s-story.d-patrika .frame,.s-portrait.d-patrika .frame{padding:44px 28px}
.s-og.d-patrika{padding:28px 40px}.s-og.d-patrika .frame{width:100%;height:100%;display:flex;align-items:center;justify-content:center}
.s-og.d-patrika .names{font-size:66px}
@media (prefers-reduced-motion:no-preference){
  .s-web.d-mudra .seal .st:not(.dotted){stroke-dasharray:1;stroke-dashoffset:1;animation:aam-draw 1.8s cubic-bezier(.4,.1,.2,1) .1s forwards}
  .s-web.d-mudra .seal .thin{animation-delay:.5s}
  .s-web.d-mudra .seal .sd{opacity:0;animation:aam-fade .6s ease-out .9s forwards}
  .s-web.d-patrika .hero>*{animation:aam-rise .7s ease-out both}
}
@keyframes aam-draw{to{stroke-dashoffset:0}}
@keyframes aam-fade{to{opacity:1}}
`;

export const COMPOSITION_CSS = [BASE, AKSHAR, UTSAV, MUDRA, PATRIKA, WEB, PRINT, IMAGE, STUDY_SURFACES].join("\n");

// Page boxes for the print shell. Chromium quantises these (Gate 1 P3: A5 420 x 594.96 pt,
// A4 594.96 x 841.92 pt against ±0.1 pt): P3 remains FAIL and is tracked, never post-processed.
export const PAGE_CSS: Record<string, string> = {
  a5: "@page{size:148mm 210mm;margin:12mm 11mm}",
  a4: "@page{size:210mm 297mm;margin:16mm 15mm}",
};
