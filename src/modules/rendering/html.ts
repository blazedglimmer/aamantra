// Aamantra HTML builder (D53, ADR-024): the production renderer for every composition surface.
// Ported from the Gate 1 PoC (poc/rendering/src/html.mjs, which stays as the regression reference).
// No React, no react-dom/server. `h(tag, props, ...children)` mirrors React.createElement.
//
// Guarantees:
//   - every text and attribute value is escaped (& < > " ');
//   - only h() creates trusted markup (SafeHtml tracked in a private WeakSet; no raw escape hatch);
//   - on* attributes, style attributes, <script> and <style> elements are refused (M2: no inline code);
//   - URL attributes must be same-origin paths or http(s) URLs on an explicit origin allowlist.
// Changing this file requires the security regression suite (test/rendering/html.test.ts) to pass.

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" };
export const escapeHtml = (v: unknown) => String(v).replace(/[&<>"']/g, (c) => ESC[c]);

const BRAND = Symbol("SafeHtml");
const GENUINE = new WeakSet<object>();

export class SafeHtml {
  readonly s: string;
  constructor(s: string, brand: symbol) {
    if (brand !== BRAND) throw new Error("SafeHtml can only be created by h()");
    this.s = s;
    Object.freeze(this);
    GENUINE.add(this);
  }
  toString() { return this.s; }
}
export const isSafeHtml = (v: unknown): v is SafeHtml => typeof v === "object" && v !== null && GENUINE.has(v);

export const Fragment: unique symbol = Symbol("Fragment");
export type Child = SafeHtml | string | number | null | undefined | false | true | Child[];
export type Props = Record<string, string | number | boolean | null | undefined | SafeHtml>;
export type Component<P> = (p: P & { children?: Child[] }) => SafeHtml;

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const TAG = /^[a-z][a-z0-9]*$/;
const ATTR = /^[a-z][a-z0-9-]*$/;
const RENAME: Record<string, string> = { className: "class", htmlFor: "for" };
const CASED = new Set(["viewBox", "preserveAspectRatio", "pathLength"]);
const BOOLEAN = new Set(["hidden", "disabled", "checked", "selected", "open", "required", "readonly", "multiple", "autofocus", "download", "async", "defer"]);
const URL_ATTRS = new Set(["src", "href", "poster", "action", "formaction", "cite", "data", "srcset", "background", "ping", "xlink:href"]);
// Elements a composition may never contain, even though they are not inline code.
const REFUSED_TAGS = new Set(["script", "style", "iframe", "object", "embed", "base", "form", "frame", "frameset", "meta", "link"]);

export type UrlPolicy = { origins: Set<string>; schemes?: Set<string> };

function checkUrl(policy: UrlPolicy, value: string, attr: string) {
  const s = String(value);
  if (attr === "srcset") {
    for (const part of s.split(",")) { const u = part.trim().split(/\s+/)[0]; if (u) checkUrl(policy, u, "src"); }
    return;
  }
  // Same-origin absolute path; refuse "//" and "/\" (protocol-relative) and control characters.
  if (/^\/(?![/\\])/.test(s) && !/[\u0000-\u001f\u007f]/.test(s)) return;
  // Fragment links within the same document (e.g. "#mr" language anchors).
  if (/^#[A-Za-z0-9_-]+$/.test(s)) return;
  let u: URL;
  try { u = new URL(s); } catch { throw new Error(`URL refused (unparseable): ${JSON.stringify(s).slice(0, 80)}`); }
  if (policy.schemes?.has(u.protocol)) return;
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error(`URL refused (scheme ${u.protocol})`);
  if (!policy.origins.has(u.origin)) throw new Error(`URL refused (origin ${u.origin} not allowed)`);
}

function attrs(policy: UrlPolicy, props: Props | null | undefined) {
  let out = "";
  for (const [k0, v] of Object.entries(props ?? {})) {
    if (k0 === "key" || k0 === "children" || v === undefined || v === null || v === false) continue;
    const k = RENAME[k0] ?? k0;
    if (!ATTR.test(k) && !CASED.has(k)) throw new Error(`attribute name refused: ${JSON.stringify(k0)}`);
    if (k.startsWith("on")) throw new Error(`event-handler attribute refused: ${k}`);
    if (k === "style") throw new Error("style attribute refused (M2)");
    if (k === "srcdoc") throw new Error("srcdoc attribute refused");
    if (typeof v === "function" || (typeof v === "object" && !isSafeHtml(v))) throw new Error(`attribute value refused for ${k}`);
    if (v === true) {
      if (!BOOLEAN.has(k) && !k.startsWith("aria-") && !k.startsWith("data-")) throw new Error(`boolean value refused for ${k}`);
      out += ` ${k}=""`;
      continue;
    }
    if (URL_ATTRS.has(k)) checkUrl(policy, String(v), k);
    out += ` ${k}="${escapeHtml(v)}"`;
  }
  return out;
}

function children(list: Child[]): string {
  let out = "";
  for (const c of list) {
    if (c === null || c === undefined || c === false || c === true) continue;
    if (Array.isArray(c)) out += children(c);
    else if (isSafeHtml(c)) out += c.s;
    else if (typeof c === "string" || typeof c === "number") out += escapeHtml(c);
    else throw new Error(`child refused: ${Object.prototype.toString.call(c)}`);
  }
  return out;
}

export type H = {
  <P>(tag: Component<P>, props: P, ...kids: Child[]): SafeHtml;
  (tag: string | typeof Fragment, props: Props | null, ...kids: Child[]): SafeHtml;
};

// A builder bound to one URL policy. Policies are configuration, never per-request user input.
export function createHtml(policy: UrlPolicy) {
  const h = ((tag: unknown, props: Props | null, ...kids: Child[]) => {
    if (tag === Fragment) return new SafeHtml(children(kids), BRAND);
    if (typeof tag === "function") return (tag as Component<unknown>)({ ...(props ?? {}), children: kids });
    if (typeof tag !== "string" || !TAG.test(tag) || REFUSED_TAGS.has(tag)) throw new Error(`tag refused: ${String(tag)}`);
    const open = `<${tag}${attrs(policy, props)}>`;
    if (VOID.has(tag)) {
      if (kids.some((k) => k !== null && k !== undefined && k !== false)) throw new Error(`void element <${tag}> cannot have children`);
      return new SafeHtml(open, BRAND);
    }
    return new SafeHtml(`${open}${children(kids)}</${tag}>`, BRAND);
  }) as H;
  const render = (el: unknown) => { if (!isSafeHtml(el)) throw new Error("not SafeHtml"); return el.s; };
  return { h, Fragment, render, checkUrl: (v: string) => checkUrl(policy, v, "href") };
}

// Document-level helper for shells: a <head> needs <meta>, <link> and the island <script src>,
// which compositions may never emit. Shells build these from fixed templates with escaped values.
export const headTag = {
  meta: (attrsList: Record<string, string>) => `<meta${Object.entries(attrsList).map(([k, v]) => ` ${k}="${escapeHtml(v)}"`).join("")}>`,
  link: (rel: string, href: string, extra: Record<string, string> = {}) => `<link rel="${escapeHtml(rel)}" href="${escapeHtml(href)}"${Object.entries(extra).map(([k, v]) => ` ${k}="${escapeHtml(v)}"`).join("")}>`,
  moduleScript: (src: string) => `<script type="module" src="${escapeHtml(src)}"></script>`,
};
