"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { approveAction, holdMediaAction, legalHoldAction, liftTakedownAction, rejectAction, takeDownAction } from "../../../_actions/admin";
import { ErrorNote, Spinner, useAction } from "../../../_components/ui";

// The decision names the version on screen: if the creator submitted a newer one meanwhile, the server
// refuses and the admin reloads.
export function Decide({ id, versionId }: { id: string; versionId: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const ap = useAction(approveAction);
  const rj = useAction(rejectAction);
  return (
    <div className="space-y-4">
      <button className="btn btn-primary" disabled={ap.pending} onClick={async () => { const r = await ap.run(id, versionId); if (r.ok) router.push("/admin"); }}>{ap.pending && <Spinner />}Approve and publish</button>
      <div className="space-y-2">
        <textarea className="field" rows={3} aria-label="Reason shown to the creator" placeholder="Reason shown to the creator (required to reject)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        <button className="btn btn-danger" disabled={rj.pending || reason.trim().length < 5} onClick={async () => { const r = await rj.run(id, versionId, reason); if (r.ok) router.push("/admin"); }}>Ask for changes</button>
      </div>
      <ErrorNote error={ap.error || rj.error} />
    </div>
  );
}

export function Moderate({ id, celebrationId, status, held }: { id: string; celebrationId: string; status: string; held: boolean }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [code, setCode] = useState("");
  const [filesLeft, setFilesLeft] = useState(false);
  const td = useAction(takeDownAction);
  const lift = useAction(liftTakedownAction);
  const lh = useAction(legalHoldAction);
  return (
    <div className="space-y-4">
      {status === "TAKEN_DOWN" ? (
        <button className="btn btn-secondary" disabled={lift.pending} onClick={async () => { const r = await lift.run(id); if (r.ok) router.refresh(); }}>Lift takedown (stays offline)</button>
      ) : (
        <div className="space-y-2">
          <textarea className="field" rows={2} aria-label="Internal reason for takedown" placeholder="Internal reason for takedown" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          <input className="field w-48 font-mono" inputMode="numeric" autoComplete="one-time-code" maxLength={11} placeholder="Authenticator code" aria-label="Authenticator code" value={code} onChange={(e) => setCode(e.target.value.trim())} />
          <p className="text-xs text-ink-3">The page goes offline at once. Everything is kept for 180 days as evidence.</p>
          <button className="btn btn-danger" disabled={td.pending || reason.trim().length < 5 || code.length < 6} onClick={async () => { if (confirm("Take this invitation offline now?")) { const r = await td.run(id, reason, code); setCode(""); if (r.ok) { setFilesLeft(!r.data.filesRemoved); router.refresh(); } } }}>Take down</button>
        </div>
      )}
      {filesLeft && <p role="alert" className="notice notice-warn">The page is offline, but some public photo files could not be deleted yet. The system retries within minutes; check System health.</p>}
      {!(held && status === "TAKEN_DOWN") && <button className="btn btn-ghost btn-sm" disabled={lh.pending} onClick={async () => { const r = await lh.run(celebrationId, !held); if (r.ok) router.refresh(); }}>{held ? "Lift legal hold" : "Place legal hold"}</button>}
      <ErrorNote error={td.error || lift.error || lh.error} />
    </div>
  );
}

export function HoldPhoto({ assetId }: { assetId: string }) {
  const router = useRouter();
  const a = useAction(holdMediaAction);
  return <button className="btn btn-ghost btn-sm text-danger" disabled={a.pending} onClick={async () => { const r = await a.run(assetId, "admin-review"); if (r.ok) router.refresh(); }}>Hold photo</button>;
}
