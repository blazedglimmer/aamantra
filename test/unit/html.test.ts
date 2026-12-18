// Security regression suite for the production HTML builder (src/modules/rendering/html.ts).
// Ported from the Gate 1 PoC suite (poc/rendering/test/html.test.mjs); assertions are not weakened.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHtml, Fragment, escapeHtml, isSafeHtml, SafeHtml, type Component } from "../../src/modules/rendering/html.ts";
import { builderFor } from "../../src/modules/rendering/compose.ts";

const { h, render } = createHtml({ origins: new Set(["https://assets.invalid"]) });

test("escapes the five HTML-significant characters in text", () => {
  assert.equal(escapeHtml(`&<>"'`), "&amp;&lt;&gt;&quot;&#x27;");
  assert.equal(render(h("p", null, "<script>alert(1)</script>")), "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
  assert.equal(render(h("p", null, 1, " ", 2)), "<p>1 2</p>");
});

test("escapes attribute values, so a value cannot close its quotes", () => {
  assert.equal(render(h("p", { title: `" onmouseover="x` })), '<p title="&quot; onmouseover=&quot;x"></p>');
  assert.equal(render(h("p", { className: "a", "data-x": `'` })), `<p class="a" data-x="&#x27;"></p>`);
});

test("refuses script, style and other dangerous elements and invalid tag names", () => {
  for (const tag of ["script", "style", "iframe", "object", "embed", "base", "form", "frame", "frameset", "meta", "link", "Script", "img onerror", "svg/onload", "", "1p"]) {
    assert.throws(() => h(tag, null), /tag refused/, tag);
  }
});

test("refuses event handlers, style, srcdoc and invalid attribute names", () => {
  assert.throws(() => h("p", { onclick: "x" }), /event-handler attribute refused/);
  assert.throws(() => h("p", { onerror: "x" }), /event-handler attribute refused/);
  assert.throws(() => h("p", { style: "color:red" }), /style attribute refused/);
  assert.throws(() => h("p", { srcdoc: "<p>" }), /srcdoc attribute refused/);
  for (const k of ["onClick", "x y", 'a"b', "a=b", "viewbox x", ">"]) assert.throws(() => h("p", { [k]: "1" }), /refused/, k);
});

test("allows only the exact case-sensitive SVG attributes", () => {
  assert.equal(render(h("svg", { viewBox: "0 0 1 1" })), '<svg viewBox="0 0 1 1"></svg>');
  assert.throws(() => h("svg", { viewBOX: "0" }), /attribute name refused/);
});

test("refuses object and function attribute values, and boolean values outside the allowed set", () => {
  assert.throws(() => h("p", { title: {} as never }), /attribute value refused/);
  assert.throws(() => h("p", { title: (() => 1) as never }), /attribute value refused/);
  assert.throws(() => h("a", { href: true }), /boolean value refused/);
  assert.equal(render(h("p", { hidden: true, "aria-hidden": true })), '<p hidden="" aria-hidden=""></p>');
});

test("URL attributes accept same-origin paths, fragments and allowlisted origins only", () => {
  assert.equal(render(h("img", { src: "/assets/a.png", alt: "" })), '<img src="/assets/a.png" alt="">');
  assert.equal(render(h("img", { src: "https://assets.invalid/a.png", alt: "" })), '<img src="https://assets.invalid/a.png" alt="">');
  assert.equal(render(h("a", { href: "#mr" })), '<a href="#mr"></a>');
  const hostile = [
    "javascript:alert(1)", "JAVASCRIPT:alert(1)", "java\tscript:alert(1)", " javascript:alert(1)", "data:text/html,<p>",
    "vbscript:x", "//evil.example/x.png", "/\\evil.example/x.png", "\\\\evil.example", "https://evil.example/a.png",
    "http://assets.invalid.evil.example/a", "https://assets.invalid@evil.example/", "/ok\u0000", "/ok\n", "file:///etc/passwd",
    "#a b", "#\"x",
  ];
  for (const u of hostile) {
    assert.throws(() => h("a", { href: u }), /URL refused/, JSON.stringify(u));
    assert.throws(() => h("img", { src: u, alt: "" }), /URL refused/, JSON.stringify(u));
  }
});

test("every srcset candidate is checked", () => {
  assert.equal(render(h("img", { srcset: "/a.jpg 480w, https://assets.invalid/b.jpg 960w", alt: "" })), '<img srcset="/a.jpg 480w, https://assets.invalid/b.jpg 960w" alt="">');
  assert.throws(() => h("img", { srcset: "/a.jpg 480w, https://evil.example/b.jpg 960w", alt: "" }), /URL refused/);
  assert.throws(() => h("img", { srcset: "javascript:x 1x", alt: "" }), /URL refused/);
});

test("void elements cannot have children", () => {
  assert.throws(() => h("img", { alt: "" }, "x"), /void element/);
  assert.equal(render(h("br", null)), "<br>");
});

test("trusted markup cannot be forged or passed as a plain object", () => {
  const genuine = h("b", null, "x");
  assert.ok(isSafeHtml(genuine));
  const lookalike = { s: "<img src=x onerror=alert(1)>" };
  const viaProto = Object.create(Object.getPrototypeOf(genuine)); Object.assign(viaProto, lookalike);
  for (const fake of [lookalike, viaProto, JSON.parse(JSON.stringify(genuine))]) {
    assert.equal(isSafeHtml(fake), false);
    assert.throws(() => h("p", null, fake as never), /child refused/);
  }
  assert.throws(() => new SafeHtml("<x>", Symbol("SafeHtml")), /only be created by h\(\)/);
  assert.throws(() => render("<p>raw</p>"), /not SafeHtml/);
});

test("fragments, arrays and components compose without double escaping", () => {
  const C: Component<{ name: string }> = ({ name, children }) => h("span", { "data-n": name }, children);
  const el = h(Fragment, null, [h(C, { name: "<n>" }, "a&b"), null, false, "x<y"]);
  assert.equal(render(el), '<span data-n="&lt;n&gt;">a&amp;b</span>x&lt;y');
});

test("the composition builder allows the map and WhatsApp link origins and the configured media origin only", () => {
  const b = builderFor("https://media.example");
  assert.doesNotThrow(() => b.h("a", { href: "https://maps.google.com/?q=x" }));
  assert.doesNotThrow(() => b.h("a", { href: "https://wa.me/?text=x" }));
  assert.doesNotThrow(() => b.h("img", { src: "https://media.example/a.webp", alt: "" }));
  assert.throws(() => b.h("img", { src: "https://other.example/a.webp", alt: "" }), /URL refused/);
  assert.throws(() => builderFor().h("img", { src: "https://media.example/a.webp", alt: "" }), /URL refused/);
});
