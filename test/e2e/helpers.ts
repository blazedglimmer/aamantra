// Shared helpers for browser journeys against a RUNNING local server. Synthetic accounts only.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Page } from "puppeteer-core";
import "../../scripts/load-env.ts";

export const BASE = process.env.BASE_URL ?? "http://localhost:3000";
export const DATA = process.env.LOCAL_DATA_DIR || path.join(process.cwd(), ".data");
export const SHOTS = path.join(process.cwd(), ".data", "screens");
const OUTBOX = path.join(DATA, "outbox");

type Mail = { to: string; tag: string; text: string; at: string };
export const mails = (to: string): Mail[] => (fs.existsSync(OUTBOX) ? fs.readdirSync(OUTBOX) : []).map((f) => JSON.parse(fs.readFileSync(path.join(OUTBOX, f), "utf8")) as Mail).filter((m) => m.to === to).sort((a, b) => (a.at < b.at ? 1 : -1));
const until = async <T>(fn: () => T | undefined | false | null, ms = 15_000): Promise<T> => { for (const end = Date.now() + ms; ;) { const v = fn(); if (v) return v; if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 100)); } };

export const shot = (p: Page, name: string) => { fs.mkdirSync(SHOTS, { recursive: true }); return p.screenshot({ path: path.join(SHOTS, `${name}.png`) as `${string}.png`, fullPage: true }); };
export const text = (p: Page) => p.evaluate(() => document.body.innerText);
export const goto = (p: Page, u: string) => p.goto(BASE + u, { waitUntil: "networkidle0" });
/** Lets prefetches finish. Bounded: Puppeteer never reports requests that a navigation abandoned, so after
 *  a client-side navigation "idle" may never come. What the page shows is always asserted separately. */
export const settle = (p: Page) => p.waitForNetworkIdle({ idleTime: 300, timeout: 4000 }).catch(() => {});
export const at = (p: Page, re: RegExp, timeout = 30_000) => p.waitForFunction((s) => new RegExp(s).test(location.pathname), { timeout }, re.source);
export const sees = (p: Page, re: RegExp, timeout = 30_000) => p.waitForFunction((s) => new RegExp(s).test(document.body.innerText), { timeout }, re.source);

/** Clicks the first visible, enabled button or link whose text matches; waits for it to appear. */
export async function click(p: Page, re: RegExp) {
  const h = await p.waitForFunction((s) => [...document.querySelectorAll<HTMLElement>("main button, main a, main summary, form button")].find((e) => new RegExp(s).test((e.textContent ?? "").trim()) && !(e as HTMLButtonElement).disabled && e.getClientRects().length > 0), { timeout: 20_000 }, re.source);
  await (h.asElement() as unknown as { click(): Promise<void> }).click();
}
/** Replaces the value of a field found by its accessible name. */
export async function fill(p: Page, label: string, value: string, nth = 0) {
  const els = await p.$$(`[aria-label="${label}"]`);
  if (!els[nth]) throw new Error(`no field "${label}" #${nth}`);
  await els[nth].click({ count: 3 });
  await p.keyboard.press("Delete");
  await els[nth].type(value);
}

export async function signIn(p: Page, email: string) {
  const before = mails(email).length;
  await goto(p, "/sign-in");
  await p.type("#email", email);
  await p.click("main form button.btn-primary");
  await p.waitForSelector("#code", { timeout: 15_000 });
  const m = await until(() => { const l = mails(email); return l.length > before && l[0]; });
  await p.type("#code", /\b(\d{6})\b/.exec(m.text)![1]);
  await p.click("main form button.btn-primary");
  await p.waitForFunction(() => location.pathname === "/dashboard" || document.querySelector("main input[type=checkbox]"), { timeout: 30_000 });
  if (await p.$("main input[type=checkbox]")) {
    for (const cb of await p.$$('main input[type=checkbox]:not([name="languageInterest"])')) await cb.click();
    await p.click("main form button.btn-primary");
    await at(p, /^\/dashboard$/);
  }
  await settle(p);
}

export function totp(secret: string, t = Date.now()) {
  const bits = [...secret.replace(/=+$/, "")].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(t / 30_000)));
  const h = crypto.createHmac("sha1", key).update(msg).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
