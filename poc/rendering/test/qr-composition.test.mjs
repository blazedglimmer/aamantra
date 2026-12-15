// Unit tests for the QR model (src/qr.mjs) and composition invariants (src/composition.mjs). Run: npm run test:unit
// Decoding from real print PDFs is covered by scripts/qr-checks.mjs; the lang/font rules on every surface by
// scripts/indic-checks.mjs. These tests check the same rules at module level, without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate, correction } from 'lean-qr';
import { qrModel, QR_POLICY } from '../src/qr.mjs';
import { renderComposition as renderRaw, INTERNAL_ASSET_ORIGIN } from '../src/composition.mjs';
import { SURFACE_SECTIONS } from '../src/composition-core.mjs';

// Same arguments as the print shell (src/shells.mjs): one locale, assets from the private store origin.
const renderComposition = ({ idoc, locale, surface, assetUrl = (id) => `${INTERNAL_ASSET_ORIGIN}/${id}` }) =>
  renderRaw({ idoc, locales: [locale], surface, assetUrl });
import { FIXTURES } from '../fixtures/fixtures.mjs';

test('QR policy is error correction Q, a 20 mm minimum symbol and a 4-module quiet zone (PO, 14 Dec 2026)', () => {
  assert.deepEqual({ ...QR_POLICY }, { ecc: 'Q', minSymbolMm: 20, quietZoneModules: 4 });
  assert.ok(Object.isFrozen(QR_POLICY));
});

test('QR model: the symbol is never below 20 mm and output is deterministic', () => {
  for (const url of ['https://share.example/i/f1-sample', 'https://share.example/i/' + 'x'.repeat(120)]) {
    const m = qrModel(url);
    const symbolMm = (m.totalMm * m.size) / m.totalModules;
    assert.ok(symbolMm >= QR_POLICY.minSymbolMm, `symbol ${symbolMm} mm`);
    assert.equal(m.quietZone, 4);
    assert.equal(m.totalModules, m.size + 8);
    assert.deepEqual(qrModel(url), m);
  }
});

test('QR path draws exactly the dark modules of the lean-qr symbol', () => {
  const url = 'https://share.example/i/f2-sample';
  const m = qrModel(url);
  const code = generate(url, { minCorrectionLevel: correction.Q, maxCorrectionLevel: correction.Q });
  const grid = Array.from({ length: m.size }, () => new Array(m.size).fill(false));
  for (const [, x, y, len] of m.path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < +len; i++) grid[+y][+x + i] = true;
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) assert.equal(grid[y][x], code.get(x, y), `module ${x},${y}`);
});

test('composition: every fixture, locale and surface renders deterministically with no inline code or styles', () => {
  for (const fx of Object.values(FIXTURES)) for (const locale of fx.locales) for (const surface of Object.keys(SURFACE_SECTIONS)) {
    const a = renderComposition({ idoc: fx, locale, surface });
    assert.equal(renderComposition({ idoc: fx, locale, surface }), a, `${fx.id} ${locale} ${surface}`);
    assert.doesNotMatch(a, /<script|<style|\sstyle=|\son[a-z]+=/i, `${fx.id} ${locale} ${surface}`);
  }
});

test('composition: every element that directly holds text declares the invitation locale', () => {
  for (const fx of Object.values(FIXTURES)) for (const locale of fx.locales) {
    const out = renderComposition({ idoc: fx, locale, surface: 'a5' });
    // Each opening tag immediately followed by text (not another tag) must carry lang="<locale>".
    for (const [, tag, attrs] of out.matchAll(/<([a-z][a-z0-9]*)([^>]*)>(?=[^<\s])/g)) {
      assert.match(attrs, new RegExp(` lang="${locale}"`), `${fx.id} ${locale}: <${tag}${attrs}>`);
    }
  }
});

test('composition: hostile share URLs and text are escaped, and hostile image URLs fail closed', () => {
  const fx = structuredClone(FIXTURES.F1);
  fx.shareUrl = '"><img src=x onerror=alert(1)>';
  const out = renderComposition({ idoc: fx, locale: 'en', surface: 'a5' });
  // An injected element needs a raw '<'; the payload's text (escaped) may legitimately contain "onerror=".
  assert.doesNotMatch(out, /<img src=x/);
  assert.equal(out.match(/<img\b/g).length, 1, 'only the fixture photo is an <img>');
  assert.match(out, /&quot;&gt;&lt;img src=x onerror=alert\(1\)&gt;/);
  for (const bad of ['javascript:alert(1)', '//evil.example/p.png', 'https://evil.example/p.png']) {
    assert.throws(() => renderComposition({ idoc: FIXTURES.F1, locale: 'en', surface: 'a5', assetUrl: () => bad }), /URL refused/, bad);
  }
});
