"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { approveAction, holdMediaAction, legalHoldAction, liftTakedownAction, rejectAction, takeDownAction } from "../../../_actions/admin";
import { ErrorNote, Spinner, useAction } from "../../../_components/ui";

export function Decide({ id }: { id: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const ap = useAction(approveAction);
  const rj = useAction(rejectAction);
  return (
    <div className="space-y-4">
      <button className="btn btn-primary" disabled={ap.pending} onClick={async () => { const r = await ap.run(id); if (r.ok) router.push("/admin"); }}>{ap.pending && <Spinner />}Approve and publish</button>
      <div className="space-y-2">
        <textarea className="field" rows={3} placeholder="Reason shown to the creator (required to reject)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        <button className="btn btn-danger" disabled={rj.pending || reason.trim().length < 5} onClick={async () => { const r = await rj.run(id, reason); if (r.ok) router.push("/admin"); }}>Ask for changes</button>
      </div>
      <ErrorNote error={ap.error || rj.error} />
    </div>
  );
}

export function Moderate({ id, celebrationId, status, held }: { id: string; celebrationId: string; status: string; held: boolean }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [hold, setHold] = useState(false);
  const td = useAction(takeDownAction);
  const lift = useAction(liftTakedownAction);
  const lh = useAction(legalHoldAction);
  return (
    <div className="space-y-4">
      {status === "TAKEN_DOWN" ? (
        <button className="btn btn-secondary" disabled={lift.pending} onClick={async () => { const r = await lift.run(id); if (r.ok) router.refresh(); }}>Lift takedown (stays offline)</button>
      ) : (
        <div className="space-y-2">
          <textarea className="field" rows={2} placeholder="Internal reason for takedown" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-accent" checked={hold} onChange={(e) => setHold(e.target.checked)} />Also place a legal hold (180 days)</label>
          <button className="btn btn-danger" disabled={td.pending || reason.trim().length < 5} onClick={async () => { if (confirm("Take this invitation offline now?")) { const r = await td.run(id, reason, hold); if (r.ok) router.refresh(); } }}>Take down</button>
        </div>
      )}
      <button className="btn btn-ghost btn-sm" disabled={lh.pending} onClick={async () => { const r = await lh.run(celebrationId, !held); if (r.ok) router.refresh(); }}>{held ? "Lift legal hold" : "Place legal hold"}</button>
      <ErrorNote error={td.error || lift.error || lh.error} />
    </div>
  );
}

export function HoldPhoto({ assetId }: { assetId: string }) {
  const router = useRouter();
  const a = useAction(holdMediaAction);
  return <button className="btn btn-ghost btn-sm text-danger" disabled={a.pending} onClick={async () => { const r = await a.run(assetId, "admin-review"); if (r.ok) router.refresh(); }}>Hold photo</button>;
}
