import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocal } from "@/src/lib/env.ts";
import { readOutbox } from "@/src/lib/email/send.ts";

export const metadata: Metadata = { title: "Dev outbox" };

// Local development only: emails are written to .data/outbox instead of being sent.
export default function Outbox() {
  if (!isLocal()) notFound();
  const mails = readOutbox(50);
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <p className="eyebrow">Local development</p>
      <h1 className="mt-2 text-3xl font-bold">Outbox</h1>
      <p className="mt-2 text-ink-2">Nothing here was sent. {mails.length} most recent messages.</p>
      <ul className="mt-6 space-y-4">
        {mails.map((m) => (
          <li key={m.id} className="card p-5">
            <div className="flex flex-wrap justify-between gap-2 text-sm text-ink-3"><span>To: {m.to}</span><span>{new Date(m.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span></div>
            <h2 className="mt-1 font-sans text-lg font-bold">{m.subject}</h2>
            <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-paper-2 p-3 text-sm">{m.text}</pre>
          </li>
        ))}
      </ul>
    </main>
  );
}
