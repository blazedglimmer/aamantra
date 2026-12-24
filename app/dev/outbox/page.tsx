import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { env, isLocal } from "@/src/lib/env.ts";
import { isLoopbackRequest } from "@/src/lib/loopback.ts";
import { readOutbox } from "@/src/lib/email/send.ts";
import { admin as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.devOutbox };

// Missing or invalid configuration counts as "not local".
const visible = async () => { try { return isLocal() && env().EMAIL_TRANSPORT === "outbox" && isLoopbackRequest(await headers()); } catch { return false; } };

// Local development only: emails are written to .data/outbox instead of being sent.
export default async function Outbox() {
  // Before anything is read: without this the page is prerendered, and `next build` packs the builder's
  // local emails, sign-in codes included, into the output, where no run-time check can hide them.
  await connection();
  if (!(await visible())) notFound();
  const mails = readOutbox(50);
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <p className="eyebrow">{ui.localDevelopment}</p>
      <h1 className="mt-2 text-3xl font-bold">{ui.outbox}</h1>
      <p className="mt-2 text-ink-2">{ui.nothingHereWasSent} {mails.length} {ui.mostRecentMessages}</p>
      <ul className="mt-6 space-y-4">
        {mails.map((m) => (
          <li key={m.id} className="card p-5">
            <div className="flex flex-wrap justify-between gap-2 text-sm text-ink-3"><span>{ui.to} {m.to}</span><span>{new Date(m.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span></div>
            <h2 className="mt-1 font-sans text-lg font-bold">{m.subject}</h2>
            <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-paper-2 p-3 text-sm">{m.text}</pre>
          </li>
        ))}
      </ul>
    </main>
  );
}
