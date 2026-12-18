"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteAction, duplicateAction, restoreAction } from "../_actions/celebrations";
import { useAction } from "../_components/ui";

export function CardActions({ id }: { id: string }) {
  const router = useRouter();
  const dup = useAction(duplicateAction);
  const del = useAction(deleteAction);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn btn-ghost btn-sm" disabled={dup.pending} onClick={async () => { const r = await dup.run(id); if (r.ok) router.push(`/c/${r.data}/edit/names`); }}>Duplicate</button>
      {confirming ? (
        <>
          <span className="text-xs text-ink-2">Delete? You can restore it for 30 days.</span>
          <button className="btn btn-danger btn-sm" disabled={del.pending} onClick={async () => { const r = await del.run(id); if (r.ok) router.refresh(); }}>Delete</button>
          <button className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>Cancel</button>
        </>
      ) : (
        <button className="btn btn-ghost btn-sm text-danger" onClick={() => setConfirming(true)}>Delete</button>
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
      <button className="btn btn-secondary btn-sm" disabled={a.pending} onClick={async () => { const r = await a.run(id); if (r.ok) router.refresh(); }}>Restore</button>
      {a.error && <span role="alert" className="text-xs text-danger">{a.error}</span>}
    </span>
  );
}
