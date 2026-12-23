"use client";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ActionResult } from "@/src/lib/errors.ts";
import { useAction } from "../../../../_components/ui";

export const AUTOSAVE_MS = 2500;

// Section save with optimistic concurrency: the step keeps the revision it loaded; a stale revision
// comes back as CONFLICT with a "Reload latest" action (D8).
// Autosave (UX §6, D8): edits are saved quietly AUTOSAVE_MS after the last change. While edits are
// unsaved, a copy is kept on this device (localStorage) and offered back after a reload or a failed
// save, but only if the invitation has not changed on the server since (same revision). Leaving the
// page with unsaved edits asks for confirmation. A manual save waits for any autosave in flight.
export function useSave<I>(
  id: string,
  initialRevision: number,
  action: (id: string, rev: number, input: I) => Promise<ActionResult<number>>,
  opts?: { step: string; input: I; restore?: (input: I) => void; unsavedDefault?: boolean },
) {
  const router = useRouter();
  const [rev, setRev] = useState(initialRevision);
  const revRef = useRef(initialRevision);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [auto, setAuto] = useState<"idle" | "saving" | "invalid" | "failed">("idle");
  const [autoConflict, setAutoConflict] = useState(false);
  const [backup, setBackup] = useState<{ rev: number; input: I; at: number } | null>(null);
  const inflight = useRef<Promise<unknown> | null>(null);
  const a = useAction(action);
  const key = opts ? `aam.unsaved:${id}:${opts.step}` : null;
  const json = opts ? JSON.stringify(opts.input) : "";
  const jsonRef = useRef(json);
  useLayoutEffect(() => { jsonRef.current = json; }, [json]);

  // True if nothing was typed while the save was on its way.
  const markSaved = (newRev: number, sentJson: string) => {
    setRev(newRev); revRef.current = newRev;
    dispatchEvent(new CustomEvent("aam:saved", { detail: newRev })); // the preview reloads
    const clean = jsonRef.current === sentJson;
    if (clean) { setDirty(false); setSaved(true); if (key) try { localStorage.removeItem(key); } catch { /* storage unavailable */ } }
    return clean;
  };

  // Offer back an unsaved local copy, only when it was made against the revision we loaded. Read after
  // mount (deferred) so the first client render matches the server render.
  useEffect(() => {
    if (!key) return;
    let live = true;
    void Promise.resolve().then(() => {
      try {
        const b = JSON.parse(localStorage.getItem(key) ?? "null");
        if (b && b.rev === initialRevision && JSON.stringify(b.input) !== jsonRef.current) { if (live) setBackup(b); }
        else localStorage.removeItem(key);
      } catch { /* storage unavailable or corrupt */ }
    });
    return () => { live = false; };
  }, [key, initialRevision]);

  // Keep a local copy while there are unsaved edits.
  useEffect(() => {
    if (!key || !dirty) return;
    try { localStorage.setItem(key, JSON.stringify({ rev: revRef.current, input: JSON.parse(json), at: Date.now() })); } catch { /* full or unavailable */ }
  }, [key, dirty, json]);

  // Debounced autosave.
  useEffect(() => {
    if (!opts || !dirty || a.pending || a.conflict || autoConflict) return;
    const t = setTimeout(() => {
      if (inflight.current) return;
      const sent = jsonRef.current;
      setAuto("saving");
      const p = action(id, revRef.current, JSON.parse(sent) as I).then((r) => {
        if (r.ok) { markSaved(r.data, sent); setAuto("idle"); }
        else if (r.code === "CONFLICT") { setAutoConflict(true); setAuto("failed"); }
        else setAuto(r.code === "INVALID" ? "invalid" : "failed");
      }).catch(() => setAuto("failed")).finally(() => { inflight.current = null; });
      inflight.current = p;
    }, AUTOSAVE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- json stands for opts.input
  }, [dirty, json, a.pending, a.conflict, autoConflict]);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    addEventListener("beforeunload", h);
    return () => removeEventListener("beforeunload", h);
  }, [dirty]);

  const save = async (input: I, then?: string) => {
    if (inflight.current) await inflight.current;
    // unsavedDefault: the step shows a preselected choice that is not stored yet, so accepting it as it is
    // must save it too.
    if (!dirty && !(opts?.unsavedDefault && !saved) && then) { router.push(then); return true; }
    const sent = JSON.stringify(input);
    const r = await a.run(id, revRef.current, input);
    // Edits typed during the save stay unsaved: autosave takes them, and we do not leave the step.
    if (r.ok) { const clean = opts ? markSaved(r.data, sent) : (setDirty(false), setSaved(true), true); if (then && clean) router.push(then); else router.refresh(); }
    return r.ok;
  };

  const restoreBackup = () => {
    if (!backup || !opts?.restore) return;
    opts.restore(backup.input); setBackup(null); setDirty(true); setSaved(false);
  };
  const discardBackup = () => { setBackup(null); if (key) try { localStorage.removeItem(key); } catch { /* storage unavailable */ } };

  const conflict = a.conflict || autoConflict;
  const error = a.error ?? (autoConflict ? "This invitation was changed somewhere else, so your latest edits were not saved. Reload to see the latest version." : null);
  const status = a.pending || auto === "saving" ? "Saving…"
    : dirty ? (auto === "invalid" ? "Not saved yet: finish the fields above" : auto === "failed" ? "Not saved: kept on this device" : "Unsaved changes")
    : saved ? "All changes saved" : "";
  return {
    save, pending: a.pending, error, conflict, dirty, saved, rev, status,
    backup: backup && opts?.restore ? { at: backup.at, restore: restoreBackup, discard: discardBackup } : null,
    touch: () => { setDirty(true); setSaved(false); if (auto !== "saving") setAuto("idle"); },
  };
}
