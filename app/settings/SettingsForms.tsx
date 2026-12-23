"use client";
import { useState } from "react";
import { deleteAccountAction, restoreAccountAction, signOutOthersAction, updateNameAction } from "../_actions/account";
import { ErrorNote, Spinner, useAction } from "../_components/ui";

export function NameForm({ initial }: { initial: string }) {
  const [name, setName] = useState(initial);
  const [done, setDone] = useState(false);
  const a = useAction(updateNameAction);
  return (
    <form className="flex flex-col gap-2 sm:flex-row" onSubmit={async (e) => { e.preventDefault(); const r = await a.run(name); setDone(r.ok); }}>
      <input className="field" value={name} onChange={(e) => { setName(e.target.value); setDone(false); }} maxLength={80} aria-label="Your name" />
      <button className="btn btn-secondary shrink-0" disabled={a.pending}>{done ? "Saved" : "Save"}</button>
      <ErrorNote error={a.error} />
    </form>
  );
}

export function SignOutOthers() {
  const a = useAction(signOutOthersAction);
  const [n, setN] = useState<number | null>(null);
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2">Used a shared or lost phone? Sign out everywhere except on this device.</p>
      <button className="btn btn-secondary btn-sm" disabled={a.pending} onClick={async () => { const r = await a.run(); if (r.ok) setN(r.data); }}>{a.pending && <Spinner />}Sign out other devices</button>
      <p role="status" className="text-sm text-ink-2">{n === null ? "" : n === 0 ? "No other devices were signed in." : n === 1 ? "1 other device signed out." : `${n} other devices signed out.`}</p>
      <ErrorNote error={a.error} />
    </div>
  );
}

export function DeleteAccount() {
  const [text, setText] = useState("");
  const a = useAction(deleteAccountAction);
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2">Your invitations go offline immediately. Everything is deleted after 30 days; signing in before then lets you restore your account.</p>
      <input className="field" placeholder='Type "delete" to confirm' value={text} onChange={(e) => setText(e.target.value)} aria-label="Confirm deletion" />
      <ErrorNote error={a.error} />
      <button className="btn btn-danger" disabled={text.trim().toLowerCase() !== "delete" || a.pending} onClick={() => a.run(text)}>{a.pending && <Spinner />}Delete my account</button>
    </div>
  );
}

export function RestoreAccount() {
  const a = useAction(restoreAccountAction);
  return (
    <div className="space-y-3">
      <ErrorNote error={a.error} />
      <button className="btn btn-primary" disabled={a.pending} onClick={() => a.run()}>{a.pending && <Spinner />}Restore my account</button>
    </div>
  );
}
