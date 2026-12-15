// Unit tests for the Aamantra HTML builder (src/html.mjs, ADR-024). Run: npm run test:unit
// These complement the end-to-end security suite (scripts/b-security.mjs, React as oracle).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { h, Fragment, escapeHtml, isSafeHtml, renderToStaticMarkup, setAllowedUrlOrigins, assertSafeUrl } from '../src/html.mjs';

setAllowedUrlOrigins(['https://assets.invalid']);
const html = (el) => renderToStaticMarkup(el);

test('escapes the five HTML-significant characters in text, as React does', () => {
  assert.equal(escapeHtml(`&<>"'`), '&amp;&lt;&gt;&quot;&#x27;');
  assert.equal(html(h('p', null, '<script>alert(1)</script>')), '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  assert.equal(html(h('p', null, 1, ' ', 2n)), '<p>1 2</p>');
});

test('escapes attribute values, so a value cannot close its quotes', () => {
  assert.equal(html(h('p', { title: `" onmouseover="x` })), '<p title="&quot; onmouseover=&quot;x"></p>');
  assert.equal(html(h('p', { className: 'a', 'data-x': `'` })), `<p class="a" data-x="&#x27;"></p>`);
});

test('refuses <script> and <style> elements and invalid tag names', () => {
  for (const tag of ['script', 'style', 'Script', 'img onerror', 'svg/onload', '', '1p']) {
    assert.throws(() => h(tag, null), /tag refused/, tag);
  }
});

test('refuses event handlers, style attributes and invalid attribute names', () => {
  assert.throws(() => h('p', { onclick: 'x' }), /event-handler attribute refused/);
  assert.throws(() => h('p', { onerror: 'x' }), /event-handler attribute refused/);
  assert.throws(() => h('p', { style: 'color:red' }), /style attribute refused/);
  for (const k of ['onClick', 'x y', 'a"b', 'a=b', 'viewbox x', '>']) assert.throws(() => h('p', { [k]: '1' }), /refused/, k);
});

test('allows only the exact case-sensitive attribute viewBox', () => {
  assert.equal(html(h('svg', { viewBox: '0 0 1 1' })), '<svg viewBox="0 0 1 1"></svg>');
  assert.throws(() => h('svg', { viewBOX: '0' }), /attribute name refused/);
  assert.throws(() => h('svg', { preserveAspectRatio: 'none' }), /attribute name refused/);
});

test('refuses object and function attribute values, and boolean values outside the allowed set', () => {
  assert.throws(() => h('p', { title: {} }), /attribute value refused/);
  assert.throws(() => h('p', { title: () => 1 }), /attribute value refused/);
  assert.throws(() => h('a', { href: true }), /boolean value refused/);
  assert.equal(html(h('p', { hidden: true, 'aria-hidden': true })), '<p hidden="" aria-hidden=""></p>');
});

test('URL attributes accept same-origin paths and allowlisted origins only', () => {
  assert.equal(html(h('img', { src: '/assets/a.png', alt: '' })), '<img src="/assets/a.png" alt="">');
  assert.equal(html(h('img', { src: 'https://assets.invalid/a.png', alt: '' })), '<img src="https://assets.invalid/a.png" alt="">');
  const hostile = [
    'javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'java\tscript:alert(1)', ' javascript:alert(1)', 'data:text/html,<p>',
    'vbscript:x', '//evil.example/x.png', '/\\evil.example/x.png', '\\\\evil.example', 'https://evil.example/a.png',
    'http://assets.invalid.evil.example/a', 'https://assets.invalid@evil.example/', '/ok\u0000', '/ok\n', 'file:///etc/passwd',
  ];
  for (const u of hostile) {
    assert.throws(() => assertSafeUrl(u), /URL refused/, JSON.stringify(u));
    assert.throws(() => h('a', { href: u }), /URL refused/, JSON.stringify(u));
  }
});

test('void elements cannot have children', () => {
  assert.throws(() => h('img', { alt: '' }, 'x'), /void element/);
  assert.equal(html(h('br', null)), '<br>');
});

test('trusted markup cannot be forged or passed as a plain object', () => {
  const genuine = h('b', null, 'x');
  assert.ok(isSafeHtml(genuine));
  const lookalike = { s: '<img src=x onerror=alert(1)>' };
  const viaProto = Object.create(Object.getPrototypeOf(genuine)); Object.assign(viaProto, lookalike);
  for (const fake of [lookalike, viaProto, JSON.parse(JSON.stringify(genuine))]) {
    assert.equal(isSafeHtml(fake), false);
    assert.throws(() => h('p', null, fake), /child refused/);
  }
  assert.throws(() => new (Object.getPrototypeOf(genuine).constructor)('<x>'), /only be created by h\(\)/);
  assert.throws(() => renderToStaticMarkup('<p>raw</p>'), /not SafeHtml/);
});

test('fragments, arrays and components compose without double escaping', () => {
  const C = ({ name, children }) => h('span', { 'data-n': name }, children);
  const el = h(Fragment, null, [h(C, { name: '<n>' }, 'a&b'), null, false, 'x<y']);
  assert.equal(html(el), '<span data-n="&lt;n&gt;">a&amp;b</span>x&lt;y');
});
