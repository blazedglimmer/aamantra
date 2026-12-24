"use client";
import { useState, useTransition, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import type { ActionResult } from "@/src/lib/errors.ts";
import { common as ui } from "@/src/ui/text.ts";

export function useAction<A extends unknown[], T>(fn: (...a: A) => Promise<ActionResult<T>>) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const run = (...a: A) => new Promise<ActionResult<T>>((resolve) => {
    setError(null); setConflict(false);
    start(async () => {
      let r: ActionResult<T>;
      try { r = await fn(...a); } catch (e) {
        unstable_rethrow(e); // a redirect from the server
        r = { ok: false, code: "INVALID", message: ui.weCouldntReachAamantraCheck };
      }
      if (!r.ok) { setError(r.message); setConflict(r.code === "CONFLICT"); }
      resolve(r);
    });
  });
  return { run, pending, error, conflict, setError };
}

export function ErrorNote({ error, conflict }: { error: string | null; conflict?: boolean }) {
  if (!error) return null;
  return (
    <div role="alert" className="notice notice-error flex items-center justify-between gap-3">
      <span>{error}</span>
      {conflict && <button type="button" className="btn btn-secondary btn-sm" onClick={() => location.reload()}>{ui.reloadLatest}</button>}
    </div>
  );
}

export function Field({ label, hint, children, htmlFor }: { label: ReactNode; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function Spinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />;
}

// With autosave the primary button stays enabled: when everything is saved it just moves on.
export function SaveBar({ pending, dirty, saved, onSave, label = ui.save, status }: { pending: boolean; dirty: boolean; saved: boolean; onSave: () => void; label?: string; status?: string }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-8 flex items-center justify-end gap-3 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      <span className="text-sm text-ink-3" role="status" aria-live="polite">{status ?? (pending ? ui.saving : dirty ? ui.unsavedChanges : saved ? ui.allChangesSaved : "")}</span>
      <button type="button" className="btn btn-primary" disabled={pending || (status === undefined && !dirty)} onClick={onSave}>{pending && <Spinner />}{label}</button>
    </div>
  );
}

// Offer back edits that were kept on this device but never reached the server.
export function RestoreNote({ backup }: { backup: { at: number; restore: () => void; discard: () => void } | null }) {
  if (!backup) return null;
  return (
    <div role="status" className="notice notice-warn flex flex-wrap items-center justify-between gap-3">
      <span>{ui.youHaveUnsavedEditsFrom} {new Date(backup.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} {ui.keptOnThisDevice}</span>
      <span className="flex gap-2">
        <button type="button" className="btn btn-secondary btn-sm" onClick={backup.restore}>{ui.restoreThem}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={backup.discard}>{ui.discard}</button>
      </span>
    </div>
  );
}
