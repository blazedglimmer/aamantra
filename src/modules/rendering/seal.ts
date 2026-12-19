// Mudra seal generator (UX §2.D): a deterministic emblem drawn from the celebration's own data.
//   events   -> petals (the petal count is a multiple of the number of events, kept between 6 and 16)
//   families -> rings (one ring per family group, up to 4)
//   date     -> rotation (day of the year turns the whole seal within one petal step)
//   pattern  -> stroke grammar: "rangoli" (curved lens petals, tip dots, on a dot grid) or
//               "geometric" (straight rhombus petals and spokes)
// The seed adds small, stable variations (petal length and width, ring style) so two celebrations with
// the same counts still differ. Same IDoc in, same SVG out, forever (D1: stored versions never change).
//
// Cultural safety by construction: every motif is a circle, a dot or a petal that is mirror-symmetric
// about its own axis, repeated with rotational symmetry. The whole figure is therefore achiral
// (dihedral symmetry), so chiral sacred symbols such as the swastika cannot be generated, and no
// letterform or figurative symbol (Om, Shree, Ganesha, Kalash) is among the primitives. Sacred
// symbols appear only as an optional invocation from a tradition pack, never from this generator.
// Pattern families still need cultural-adviser review before any launch (PENDING SPECIALIST VALIDATION).
//
// Pure module (no Node or framework imports): runs on the server, in the PDF renderer and in /create.
import type { H, SafeHtml } from "./html.ts";
import type { IDoc } from "./idoc.ts";

export type SealPattern = "rangoli" | "geometric";

export type SealSpec = {
  seed: number;
  pattern: SealPattern;
  events: number;
  families: number;
  petals: number;
  rings: number;
  rotation: number; // degrees
  petalOuter: number;
  petalWidth: number; // 0..1 of the available half-sector at mid radius
  ringStyle: "solid" | "dotted";
  innerLayer: boolean;
};

const R = 92; // drawing radius inside a -100..100 viewBox

// FNV-1a (32-bit) and mulberry32: tiny, dependency-free, identical in every runtime.
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function petalCount(events: number): number {
  const e = Math.min(Math.max(events, 1), 8);
  let n = e;
  while (n < 6) n += e;
  return Math.min(n, 16);
}

function dayOfYear(date: string | null): number | null {
  const m = date && /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return Math.floor((t - Date.UTC(+m[1], 0, 1)) / 86_400_000) + 1;
}

// The pattern family is the creator's voice choice until the study defines its own control:
// classical -> rangoli, contemporary -> geometric (UX §2.D: "a modern geometric family for secular").
export function sealSpec(idoc: IDoc): SealSpec {
  const main = idoc.events.find((e) => e.id === idoc.mainEventId) ?? idoc.events.find((e) => e.date) ?? null;
  const events = Math.max(idoc.events.length, 1);
  const families = idoc.families.filter((g) => g.members.length).length;
  const seed = fnv1a([idoc.principals.map((p) => p.id).join(","), main?.date ?? "", idoc.events.length, idoc.families.length].join("|"));
  const rnd = mulberry32(seed);
  const petals = petalCount(events);
  const doy = dayOfYear(main?.date ?? null);
  return {
    seed,
    pattern: idoc.design.voice === "contemporary" ? "geometric" : "rangoli",
    events: idoc.events.length,
    families,
    petals,
    rings: Math.min(Math.max(families, 1), 4),
    rotation: doy === null ? 0 : round((doy / 366) * (360 / petals)),
    petalOuter: round(54 + rnd() * 12),
    petalWidth: round(0.42 + rnd() * 0.3),
    ringStyle: rnd() < 0.5 ? "solid" : "dotted",
    innerLayer: rnd() < 0.7,
  };
}

const round = (n: number) => Math.round(n * 100) / 100;

function petalPath(pattern: SealPattern, r0: number, r1: number, w: number): string {
  const mid = round((r0 + r1) / 2);
  return pattern === "rangoli"
    ? `M0 ${-r0}Q${w} ${-mid} 0 ${-r1}Q${-w} ${-mid} 0 ${-r0}Z`
    : `M0 ${-r0}L${w} ${-mid}L0 ${-r1}L${-w} ${-mid}Z`;
}

// Returns the seal as SVG built only with h() (escaped, no inline code). Decorative: aria-hidden;
// the text explanation is rendered separately by the design (sealKey). Stroke-only, single colour
// (currentColor), so print can map it to one spot colour.
export function sealSvg(h: H, spec: SealSpec, cls = "seal"): SafeHtml {
  const { petals: n, pattern } = spec;
  const step = 360 / n;
  const r0 = 15;
  const r1 = spec.petalOuter;
  const halfSector = Math.PI * ((r0 + r1) / 2) / n;
  const w = round(halfSector * spec.petalWidth * 1.6);
  const outer = petalPath(pattern, r0, r1, w);
  const inner = petalPath(pattern, r0 + 4, round(r0 + (r1 - r0) * 0.55), round(w * 0.55));
  const rot = (i: number, offset = 0) => `rotate(${round(spec.rotation + i * step + offset)})`;

  const grid: SafeHtml[] = [];
  if (pattern === "rangoli") {
    for (let x = -80; x <= 80; x += 20) for (let y = -80; y <= 80; y += 20) if (x * x + y * y <= 84 * 84) grid.push(h("circle", { className: "sd", cx: x, cy: y, r: 1.3 }));
  }
  const rings: SafeHtml[] = [];
  for (let k = 0; k < spec.rings; k++) {
    const r = round(R - k * 6);
    rings.push(h("circle", { className: `st ring${spec.ringStyle === "dotted" && k > 0 ? " dotted" : ""}`, cx: 0, cy: 0, r, pathLength: 1 }));
  }
  const petalEls: SafeHtml[] = [];
  for (let i = 0; i < n; i++) {
    petalEls.push(h("path", { className: "st", d: outer, transform: rot(i), pathLength: 1 }));
    if (spec.innerLayer) petalEls.push(h("path", { className: "st thin", d: inner, transform: rot(i, step / 2), pathLength: 1 }));
    if (pattern === "rangoli") petalEls.push(h("circle", { className: "sd", cx: 0, cy: round(-(r1 + 5)), r: 2, transform: rot(i) }));
    else petalEls.push(h("path", { className: "st thin", d: `M0 ${-(r1 + 3)}L0 ${-(R - spec.rings * 6 - 2)}`, transform: rot(i), pathLength: 1 }));
  }
  return h("svg", {
    className: cls, viewBox: "-100 -100 200 200", "aria-hidden": "true", focusable: "false", xmlns: "http://www.w3.org/2000/svg",
    "data-seal": spec.seed.toString(36), "data-pattern": pattern,
  },
  h("g", { fill: "none", stroke: "currentColor", "stroke-linecap": "round", "stroke-linejoin": "round" },
    grid, rings, petalEls,
    h("circle", { className: "st", cx: 0, cy: 0, r: 11, pathLength: 1 }),
    h("circle", { className: "sd", cx: 0, cy: 0, r: 3.2 })));
}
