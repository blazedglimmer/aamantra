// Aamantra HTML builder (M1 Option B, approved by the PO 14 Dec 2026). No React, no react-dom/server.
// Used for every surface: guest page (web shell), print shell, host-A render route and the draft
// (builder preview) path. React is kept only as a test oracle (src/react-oracle.mjs).
// `h(tag, props, ...children)` has the same call shape as React.createElement, so the composition
// keeps its structure. Output is a SafeHtml value; only h() can create one, so user text can never
// be passed through unescaped (there is deliberately no public "raw" escape hatch).
//
// Escaping matches react-dom/server's escapeTextForBrowser (& < > " ') so the output can be compared
// byte for byte with the React composition. Policy is stricter than React in three places:
//   - URL attributes are allowlisted (React 19 only neutralises javascript:);
//   - on* event-handler attributes are refused (M2: no inline code);
//   - style attributes are refused (M2: no style="").

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#x27;' };
export const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ESC[c]);

// Genuine values are tracked in a private WeakSet, not by instanceof: an object made with
// Object.create(SafeHtml.prototype) or a JSON look-alike can never pass as trusted markup.
const BRAND = Symbol('SafeHtml');
const GENUINE = new WeakSet();
class SafeHtml {
  constructor(s, brand) { if (brand !== BRAND) throw new Error('SafeHtml can only be created by h()'); this.s = s; Object.freeze(this); GENUINE.add(this); }
  toString() { return this.s; }
}
export const isSafeHtml = (v) => typeof v === 'object' && v !== null && GENUINE.has(v);

export const Fragment = Symbol('Fragment');
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const TAG = /^[a-z][a-z0-9]*$/;
const ATTR = /^[a-z][a-z0-9-]*$/;
const RENAME = { className: 'class', htmlFor: 'for' };
// Inline SVG needs one case-sensitive attribute; it is allowed by exact name only.
const CASED = new Set(['viewBox']);
const BOOLEAN = new Set(['hidden', 'disabled', 'checked', 'selected', 'open', 'required', 'readonly', 'multiple', 'autofocus']);
const URL_ATTRS = new Set(['src', 'href', 'poster', 'action', 'formaction', 'cite', 'data', 'srcset', 'background', 'ping', 'xlink:href']);

// URL policy: same-origin absolute paths, or an http(s) URL whose origin is explicitly allowed.
// The allowlist is process configuration, set once at module load (src/composition.mjs), never per request.
// Parsing uses the WHATWG URL parser (the same normalisation browsers apply: tabs/newlines are
// stripped, schemes lower-cased), so obfuscations like "java\tscript:" are judged as the browser would.
let allowedOrigins = new Set();
export function setAllowedUrlOrigins(origins) { allowedOrigins = new Set(origins.map((o) => new URL(o).origin)); }
export function assertSafeUrl(value) {
  const s = String(value);
  // A leading "/" but not "//" or "/\" (both are protocol-relative in browsers).
  // eslint-disable-next-line no-control-regex -- refusing control characters in URLs is the point of this check
  if (/^\/(?![/\\])/.test(s) && !/[\u0000-\u001f\u007f]/.test(s)) return s;
  let u; try { u = new URL(s); } catch { throw new Error(`URL refused (unparseable): ${JSON.stringify(s)}`); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error(`URL refused (scheme ${u.protocol})`);
  if (!allowedOrigins.has(u.origin)) throw new Error(`URL refused (origin ${u.origin} not allowed)`);
  return s;
}

function attrs(props) {
  let out = '';
  for (const [k0, v] of Object.entries(props ?? {})) {
    if (k0 === 'key' || k0 === 'children' || v === undefined || v === null || v === false) continue;
    const k = RENAME[k0] ?? k0;
    if (!ATTR.test(k) && !CASED.has(k)) throw new Error(`attribute name refused: ${JSON.stringify(k0)}`);
    if (k.startsWith('on')) throw new Error(`event-handler attribute refused: ${k}`);
    if (k === 'style') throw new Error('style attribute refused (M2)');
    if (typeof v === 'function' || (typeof v === 'object' && !isSafeHtml(v))) throw new Error(`attribute value refused for ${k}`);
    if (v === true) { if (!BOOLEAN.has(k) && !k.startsWith('aria-') && !k.startsWith('data-')) throw new Error(`boolean value refused for ${k}`); out += ` ${k}=""`; continue; }
    if (URL_ATTRS.has(k)) assertSafeUrl(v);
    out += ` ${k}="${escapeHtml(v)}"`;
  }
  return out;
}

function children(list) {
  let out = '';
  for (const c of list) {
    if (c === null || c === undefined || c === false || c === true) continue;
    if (Array.isArray(c)) out += children(c);
    else if (isSafeHtml(c)) out += c.s;
    else if (typeof c === 'string' || typeof c === 'number' || typeof c === 'bigint') out += escapeHtml(c);
    else throw new Error(`child refused: ${Object.prototype.toString.call(c)}`);
  }
  return out;
}

export function h(tag, props, ...kids) {
  if (tag === Fragment) return new SafeHtml(children(kids), BRAND);
  if (typeof tag === 'function') return tag({ ...(props ?? {}), children: kids });
  if (typeof tag !== 'string' || !TAG.test(tag) || tag === 'script' || tag === 'style') throw new Error(`tag refused: ${String(tag)}`);
  const open = `<${tag}${attrs(props)}>`;
  if (VOID.has(tag)) { if (kids.some((k) => k !== null && k !== undefined && k !== false)) throw new Error(`void element <${tag}> cannot have children`); return new SafeHtml(open, BRAND); }
  return new SafeHtml(`${open}${children(kids)}</${tag}>`, BRAND);
}

// Same role as react-dom/server's renderToStaticMarkup for this builder.
export const renderToStaticMarkup = (el) => { if (!isSafeHtml(el)) throw new Error('not SafeHtml'); return el.s; };
