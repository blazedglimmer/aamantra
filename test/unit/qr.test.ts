// QR model and encoders (D23): policy, geometry, determinism, and an independent decode with the
// test-only zxing-wasm decoder (never imported by application code).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { generate, correction } from "lean-qr";
import { qrModel, qrSvg, qrPixels, QR_POLICY } from "../../src/modules/rendering/qr.ts";

const zx = await import("zxing-wasm/reader");
const wasm = fs.readFileSync(path.join(process.cwd(), "node_modules/zxing-wasm/dist/reader/zxing_reader.wasm"));
zx.prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) as ArrayBuffer }, fireImmediately: true });
const decode = async (png: Buffer) => (await zx.readBarcodes(new Uint8Array(png), { formats: ["QRCode"], tryHarder: true })).map((r) => ({ text: r.text, ecLevel: r.ecLevel }));

const URLS = ["https://share.example/i/f1-k7m2pq", "https://share.example/i/" + "x".repeat(120), "https://share.example/i/मराठी-k7m2pq"];

test("QR policy is error correction Q, a 20 mm minimum symbol and a 4-module quiet zone (PO, 14 Dec 2026)", () => {
  assert.deepEqual({ ...QR_POLICY }, { ecc: "Q", minSymbolMm: 20, quietZoneModules: 4 });
  assert.ok(Object.isFrozen(QR_POLICY));
});

test("the symbol is never below 20 mm and output is deterministic", () => {
  for (const url of URLS) {
    const m = { ...qrModel(url), get: undefined };
    const symbolMm = (m.totalMm * m.size) / m.totalModules;
    assert.ok(symbolMm >= QR_POLICY.minSymbolMm, `symbol ${symbolMm} mm`);
    assert.equal(m.quietZone, 4);
    assert.equal(m.totalModules, m.size + 8);
    assert.deepEqual({ ...qrModel(url), get: undefined }, m);
    assert.equal(qrSvg(url), qrSvg(url));
  }
});

test("the SVG path draws exactly the dark modules of the lean-qr symbol", () => {
  const url = URLS[0];
  const m = qrModel(url);
  const code = generate(url, { minCorrectionLevel: correction.Q, maxCorrectionLevel: correction.Q });
  const grid = Array.from({ length: m.size }, () => new Array(m.size).fill(false));
  for (const [, x, y, len] of m.path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < +len; i++) grid[+y][+x + i] = true;
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) assert.equal(grid[y][x], code.get(x, y), `module ${x},${y}`);
});

test("the SVG download has the physical size, quiet zone and black-on-white colours", () => {
  const m = qrModel(URLS[0]);
  const svg = qrSvg(URLS[0]);
  assert.match(svg, new RegExp(`width="${m.totalMm}mm" height="${m.totalMm}mm"`));
  assert.match(svg, /viewBox="-4 -4 /);
  assert.match(svg, /fill="#ffffff"/);
  assert.match(svg, /fill="#000000"/);
  assert.doesNotMatch(svg, /<script|on[a-z]+=/i);
});

test("raster and SVG both decode to the exact URL at ECC Q (zxing-wasm, test-only)", async () => {
  for (const url of URLS) {
    const { width, height, pixels } = qrPixels(url, 8);
    const png = await sharp(Buffer.from(pixels), { raw: { width, height, channels: 1 } }).png().toBuffer();
    assert.deepEqual(await decode(png), [{ text: url, ecLevel: "Q" }]);
    const fromSvg = await sharp(Buffer.from(qrSvg(url)), { density: 300 }).png().toBuffer();
    assert.deepEqual(await decode(fromSvg), [{ text: url, ecLevel: "Q" }]);
  }
});

test("the raster has the quiet zone: the outer 4 modules are white", () => {
  const scale = 4;
  const { width, pixels } = qrPixels(URLS[0], scale);
  for (let i = 0; i < 4 * scale; i++) for (let j = 0; j < width; j++) {
    assert.equal(pixels[i * width + j], 255);
    assert.equal(pixels[j * width + i], 255);
  }
});
