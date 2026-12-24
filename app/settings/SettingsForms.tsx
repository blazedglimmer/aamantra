"use client";
import { useState } from "react";
import { deleteAccountAction, restoreAccountAction, signOutOthersAction, updateNameAction } from "../_actions/account";
import { ErrorNote, Spinner, useAction } from "../_components/ui";
import { settings as ui } from "@/src/ui/text.ts";

export function NameForm({ initial }: { initial: string }) {
  const [name, setName] = useState(initial);
  const [done, setDone] = useState(false);
  const a = useAction(updateNameAction);
  return (
    <form className="flex flex-col gap-2 sm:flex-row" onSubmit={async (e) => { e.preventDefault(); const r = await a.run(name); setDone(r.ok); }}>
      <input className="field" value={name} onChange={(e) => { setName(e.target.value); setDone(false); }} maxLength={80} aria-label={ui.yourName} />
      <button className="btn btn-secondary shrink-0" disabled={a.pending}>{done ? ui.saved : ui.save}</button>
      <ErrorNote error={a.error} />
    </form>
  );
}

export function SignOutOthers() {
  const a = useAction(signOutOthersAction);
  const [n, setN] = useState<number | null>(null);
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2">{ui.usedASharedOrLost}</p>
      <button className="btn btn-secondary btn-sm" disabled={a.pending} onClick={async () => { const r = await a.run(); if (r.ok) setN(r.data); }}>{a.pending && <Spinner />}{ui.signOutOtherDevices}</button>
      <p role="status" className="text-sm text-ink-2">{n === null ? "" : n === 0 ? ui.noOtherDevicesWereSigned : n === 1 ? ui.oneOtherDeviceSignedOut : ui.otherDevicesSignedOut(n)}</p>
      <ErrorNote error={a.error} />
    </div>
  );
}

export function DeleteAccount() {
  const [text, setText] = useState("");
  const a = useAction(deleteAccountAction);
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2">{ui.yourInvitationsGoOfflineImmediately}</p>
      <input className="field" placeholder={ui.typeDeleteToConfirm} value={text} onChange={(e) => setText(e.target.value)} aria-label={ui.confirmDeletion} />
      <ErrorNote error={a.error} />
      <button className="btn btn-danger" disabled={text.trim().toLowerCase() !== "delete" || a.pending} onClick={() => a.run(text)}>{a.pending && <Spinner />}{ui.deleteMyAccount}</button>
    </div>
  );
}

export function RestoreAccount() {
  const a = useAction(restoreAccountAction);
  return (
    <div className="space-y-3">
      <ErrorNote error={a.error} />
      <button className="btn btn-primary" disabled={a.pending} onClick={() => a.run()}>{a.pending && <Spinner />}{ui.restoreMyAccount}</button>
    </div>
  );
}
