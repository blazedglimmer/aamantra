"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteAction, duplicateAction, restoreAction } from "../_actions/celebrations";
import { useAction } from "../_components/ui";
import { dashboard as ui } from "@/src/ui/text.ts";

export function CardActions({ id }: { id: string }) {
  const router = useRouter();
  const dup = useAction(duplicateAction);
  const del = useAction(deleteAction);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn btn-ghost btn-sm" disabled={dup.pending} onClick={async () => { const r = await dup.run(id); if (r.ok) router.push(`/c/${r.data}/edit/names`); }}>{ui.duplicate}</button>
      {confirming ? (
        <>
          <span className="text-xs text-ink-2">{ui.deleteYouCanRestoreIt}</span>
          <button className="btn btn-danger btn-sm" disabled={del.pending} onClick={async () => { const r = await del.run(id); if (r.ok) router.refresh(); }}>{ui.delete}</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>{ui.cancel}</button>
        </>
      ) : (
        <button className="btn btn-ghost btn-sm text-danger" onClick={() => setConfirming(true)}>{ui.delete}</button>
      )}
      {(dup.error || del.error) && <span role="alert" className="text-xs text-danger">{dup.error || del.error}</span>}
    </div>
  );
}

export function RestoreButton({ id }: { id: string }) {
  const router = useRouter();
  const a = useAction(restoreAction);
  return (
    <span className="flex items-center gap-2">
      <button className="btn btn-secondary btn-sm" disabled={a.pending} onClick={async () => { const r = await a.run(id); if (r.ok) router.refresh(); }}>{ui.restore}</button>
      {a.error && <span role="alert" className="text-xs text-danger">{a.error}</span>}
    </span>
  );
}
