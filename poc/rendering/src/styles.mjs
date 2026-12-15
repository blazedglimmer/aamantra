// Design CSS for the PoC compositions. Web shell: served as an external hashed file.
// Print shell: inlined, with fonts as data URIs. Static font instances only (variable fonts
// were equal in V1, but static builds avoid the known variable-font-in-PDF risk).
import { FONTS, fontDataUri } from './fonts.mjs';
import path from 'node:path';

/** @type {Array<[family: string, fontId: string, weight: number]>} */
export const FACES = [
  ['Disp-mr', 'tiro-mr', 400], ['Body-mr', 'mukta', 400], ['Body-mr', 'mukta-bold', 700],
  ['Disp-hi', 'tiro-hi', 400], ['Body-hi', 'mukta', 400], ['Body-hi', 'mukta-bold', 700],
  ['Disp-gu', 'noto-serif-gu-static', 400], ['Body-gu', 'noto-sans-gu-static', 400], ['Body-gu', 'noto-sans-gu-bold', 700],
  ['Disp-en', 'noto-serif-latin-static', 400], ['Body-en', 'noto-sans-latin-static', 400], ['Body-en', 'noto-sans-latin-bold', 700],
];
const EXTRA = {
  'mukta-bold': { file: 'Mukta-Bold.ttf' },
  'noto-sans-gu-bold': { file: 'static/NotoSansGujarati-Bold.ttf' },
  'noto-sans-latin-bold': { file: 'static/NotoSans-Bold.ttf' },
};
export const faceFile = (id) => (FONTS.find((f) => f.id === id) ?? EXTRA[id]).file;

export function fontCss(mode, urlBase = '/assets/fonts/') {
  return FACES.map(([fam, id, w]) => {
    const file = faceFile(id);
    const src = mode === 'data' ? fontDataUri({ file }) : `${urlBase}${path.basename(file)}`;
    return `@font-face{font-family:"${fam}";src:url("${src}") format("truetype");font-weight:${w};font-style:normal;font-display:block}`;
  }).join('\n');
}

const stacks = (l) => `--disp:"Disp-${l}","Disp-en";--body:"Body-${l}","Body-en";`;
export const DESIGN_CSS = `
:root{--ink:#3b1f14;--accent:#8a2b1a;--paper:#fffaf2}
*{box-sizing:border-box;margin:0;padding:0}
h1,h2,.title,.names,.couple .name,.invocation{font-weight:400}
.inv{font-synthesis:none}
html,body{background:var(--paper);color:var(--ink)}
[hidden]{display:none!important}
.inv:lang(mr){${stacks('mr')}} .inv:lang(hi){${stacks('hi')}} .inv:lang(gu){${stacks('gu')}} .inv:lang(en){${stacks('en')}}
.inv{font-family:var(--body);font-size:16px;line-height:1.6;text-align:center;font-kerning:normal;overflow-wrap:normal;word-break:normal;hyphens:manual}
.inv-head .invocation{font-family:var(--disp);color:var(--accent);font-size:15px;letter-spacing:0}
.title{font-family:var(--disp);font-size:34px;line-height:1.3;color:var(--accent);margin:6px 0 10px}
.photo{margin:12px auto}.photo-img{display:block;width:100%;height:auto;border-radius:4px}
.focal-center{object-position:50% 50%}
.couple .name{font-family:var(--disp);font-size:26px;line-height:1.35}
.couple .parents{font-size:14px}.couple .amp{font-family:var(--disp);font-size:22px;color:var(--accent);margin:4px 0}
.message{margin:14px 0;font-size:15px}
.events ul,.family ul{list-style:none}
.event{margin:10px 0;break-inside:avoid}
.event-name{font-weight:700;color:var(--accent)}
.event-when,.event-venue{font-size:14px}
.family{margin-top:14px}.family h2{font-family:var(--disp);font-size:18px;font-weight:400;color:var(--accent)}
.family li{font-size:13px;break-inside:avoid}
.rsvp{margin-top:14px;font-size:13px}
.qr{margin:12px auto 0;break-inside:avoid}.qr-code{display:block;margin:0 auto;shape-rendering:crispEdges}
.sample-label{margin-top:14px;font-size:12px;font-weight:700;color:#fff;background:var(--accent);display:inline-block;padding:2px 10px;border-radius:10px}
/* surfaces */
.surface-web{max-width:480px;margin:0 auto;padding:24px 20px 40px}
.surface-a5,.surface-a4{padding:0}
.surface-a5{width:auto}.surface-a4{width:auto;font-size:18px}
.surface-a4 .title{font-size:40px}.surface-a4 .couple .name{font-size:30px}
.surface-a5 .photo,.surface-a4 .photo{width:70%}
.surface-a5 section,.surface-a5 header,.surface-a4 section,.surface-a4 header{break-inside:avoid}
.surface-a5 .family,.surface-a4 .family{break-inside:auto}
.surface-story{width:540px;height:960px;padding:56px 36px;overflow:hidden}
.surface-portrait{width:540px;height:675px;padding:40px 36px;overflow:hidden}
.surface-story .photo{width:80%}
.surface-og{width:1200px;height:630px;padding:70px 80px;display:flex;flex-direction:column;justify-content:center;align-items:center;overflow:hidden}
.surface-og .title{font-size:64px}.surface-og .names{font-family:var(--disp);font-size:56px;line-height:1.4}.surface-og .event-when{font-size:30px;margin-top:12px}
.surface-og .sample-label{font-size:24px;padding:4px 20px;border-radius:20px;margin-top:24px}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
@media print{*{animation:none!important;transition:none!important}}
`;
export const PAGE_CSS = { a5: '@page{size:148mm 210mm;margin:16mm 14mm}', a4: '@page{size:210mm 297mm;margin:20mm 18mm}' };
