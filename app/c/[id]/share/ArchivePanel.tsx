"use client";
import { useState } from "react";
import { archivePlanAction, prepareArchiveFileAction } from "../../../_actions/publishing";
import { Spinner } from "../../../_components/ui";
import { share as ui } from "@/src/ui/text.ts";

type Item = { kind: string; locale: string; label: string; state: "waiting" | "working" | "ready" | "failed" };

// Makes the missing files one after the other (one browser render at a time on the server), then offers
// the ZIP. A failed file can be tried again without redoing the others.
export function ArchivePanel({ id }: { id: string }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [photos, setPhotos] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function prepare() {
    setBusy(true); setError(null);
    try {
      const plan = await archivePlanAction(id);
      if (!plan.ok) { setError(plan.message); return; }
      const list: Item[] = plan.data.files.map((f) => ({ kind: f.kind, locale: f.locale, label: f.label, state: f.ready ? "ready" : "waiting" }));
      const show = (i: number, state: Item["state"]) => { list[i] = { ...list[i], state }; setItems([...list]); };
      setPhotos(plan.data.photos); setItems([...list]);
      for (let i = 0; i < list.length; i++) {
        if (list[i].state === "ready") continue;
        show(i, "working");
        const r = await prepareArchiveFileAction(id, list[i].kind, list[i].locale);
        show(i, r.ok ? "ready" : "failed");
        if (!r.ok) { setError(r.message); if (r.code === "RATE_LIMITED") return; }
      }
    } catch { setError(ui.weCouldntReachAamantraCheck); }
    finally { setBusy(false); }
  }

  const ready = items?.filter((i) => i.state === "ready").length ?? 0;
  const done = items !== null && !busy && ready === items.length;
  const TEXT = { waiting: ui.waiting, working: ui.making, ready: ui.ready, failed: ui.failed } as const;
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2">{ui.keepEverythingInOneZip}</p>
      {items && items.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line text-sm" aria-label={ui.filesInTheArchive}>
          {items.map((i) => <li key={i.kind + i.locale} className="flex justify-between gap-3 px-4 py-2"><span>{i.label}</span><span className={i.state === "failed" ? "font-semibold text-danger" : "text-ink-3"}>{TEXT[i.state]}</span></li>)}
        </ul>
      )}
      <p role="status" className="text-sm text-ink-2">{busy ? (items ? ui.makingYourFilesOfReady(ready, items.length) : ui.checkingYourFiles) : done ? ui.archiveReady(photos) : ""}</p>
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      {done
        ? <a className="btn btn-primary" href={`/c/${id}/download?what=archive`}>{ui.downloadTheArchiveZip}</a>
        : <button type="button" className="btn btn-secondary" disabled={busy} onClick={prepare}>{busy && <Spinner />}{items && !busy ? ui.tryTheMissingFilesAgain : ui.prepareTheArchive}</button>}
    </div>
  );
}
