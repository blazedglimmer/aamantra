// Email transport (D11: Resend). Local development uses an outbox on disk (.data/outbox), shown at
// /dev/outbox; it never sends anything. Staging must use Resend in test mode with its own sender;
// production sending is not authorised until the PO approves it (env() refuses "outbox" outside local).
import "server-only";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { env } from "../env.ts";
import { logError, logInfo } from "../logger.ts";
import type { Email } from "./templates.ts";

const outboxDir = () => path.join(process.env.LOCAL_DATA_DIR || path.join(process.cwd(), ".data"), "outbox");

export async function sendEmail(e: Email): Promise<void> {
  const cfg = env();
  if (cfg.EMAIL_TRANSPORT === "outbox") {
    fs.mkdirSync(outboxDir(), { recursive: true });
    const id = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    fs.writeFileSync(path.join(outboxDir(), `${id}.json`), JSON.stringify({ id, at: new Date().toISOString(), from: cfg.EMAIL_FROM, ...e }, null, 2));
    logInfo("email.outbox", { tag: e.tag });
    return;
  }
  const { Resend } = await import("resend");
  const resend = new Resend(cfg.RESEND_API_KEY);
  const res = await resend.emails.send({ from: cfg.EMAIL_FROM, to: e.to, subject: e.subject, html: e.html, text: e.text, tags: [{ name: "kind", value: e.tag.replace(/[^a-zA-Z0-9_-]/g, "_") }] });
  if (res.error) {
    logError("email.send_failed", new Error(res.error.message), { tag: e.tag });
    throw new Error("Email could not be sent");
  }
  logInfo("email.sent", { tag: e.tag });
}

export function readOutbox(limit = 50) {
  if (!fs.existsSync(outboxDir())) return [];
  return fs.readdirSync(outboxDir()).filter((f) => f.endsWith(".json")).sort().reverse().slice(0, limit)
    .map((f) => JSON.parse(fs.readFileSync(path.join(outboxDir(), f), "utf8")) as Email & { id: string; at: string; from: string });
}
