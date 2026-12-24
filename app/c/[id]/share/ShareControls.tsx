"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import { changeSlugAction, republishAction, resubmitVersionAction, reviewLinkAction, revokeReviewLinksAction, submitAction, unpublishAction, withdrawAction } from "../../../_actions/publishing";
import { ErrorNote, Spinner, useAction } from "../../../_components/ui";
import { share as ui } from "@/src/ui/text.ts";

function Statement({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex gap-3 text-sm text-ink-2">
      <input type="checkbox" className="mt-1 accent-accent" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{ui.thePeopleNamedHaveAgreed}</span>
    </label>
  );
}

export function SubmitPanel({ id, canSubmit, pending, liveExists }: { id: string; canSubmit: boolean; pending: boolean; liveExists: boolean }) {
  const router = useRouter();
  const [ok, setOk] = useState(false);
  const a = useAction(submitAction);
  const w = useAction(withdrawAction);
  if (pending) return (
    <div className="space-y-3">
      <p className="notice notice-warn">{ui.waitingForReviewMostInvitations}</p>
      <button className="btn btn-secondary btn-sm" disabled={w.pending} onClick={async () => { const r = await w.run(id); if (r.ok) router.refresh(); }}>{ui.withdrawSubmission}</button>
      <ErrorNote error={w.error} />
    </div>
  );
  return (
    <div className="space-y-4">
      <Statement checked={ok} onChange={setOk} />
      <ErrorNote error={a.error} />
      <button className="btn btn-primary" disabled={!canSubmit || !ok || a.pending} onClick={async () => { const r = await a.run(id, ok); if (r.ok) router.refresh(); }}>
        {a.pending && <Spinner />}{liveExists ? ui.submitChangesForReview : ui.submitForReview}
      </button>
    </div>
  );
}

export function CopyLink({ url }: { url: string }) {
  const [state, setState] = useState<"" | "copied" | "manual">("");
  const input = useRef<HTMLInputElement>(null);
  // Clipboard access can be refused (permissions, in-app browsers): then the link is selected to copy by hand.
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setState("copied"); setTimeout(() => setState(""), 2000); }
    catch { input.current?.focus(); input.current?.select(); setState("manual"); }
  };
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input ref={input} readOnly value={url} className="field font-mono text-sm" aria-label={ui.invitationLink} onFocus={(e) => e.currentTarget.select()} />
      <button className="btn btn-secondary shrink-0" onClick={copy}>{state === "copied" ? ui.copied : ui.copyLink}</button>
      <span role="status" className={state === "manual" ? "self-center text-sm text-ink-2" : "sr-only"}>{state === "copied" ? ui.linkCopied : state === "manual" ? ui.theLinkIsSelectedPress : ""}</span>
    </div>
  );
}

// Browser capability read through useSyncExternalStore: the server snapshot (false) is used for the
// server render and hydration, so the markup matches; the client then re-renders with the real value.
const noSubscribe = () => () => {};
export function NativeShare({ url, title }: { url: string; title: string }) {
  const can = useSyncExternalStore(noSubscribe, () => typeof navigator.share === "function", () => false);
  if (!can) return null;
  return <button className="btn btn-secondary" onClick={() => navigator.share({ title, url }).catch(() => {})}>{ui.moreSharingOptions}</button>;
}

export function OwnerControls({ id, status, versions }: { id: string; status: string; versions: { id: string; versionNo: number; createdAt: string; live: boolean; pending: boolean }[] }) {
  const router = useRouter();
  const un = useAction(unpublishAction);
  const re = useAction(republishAction);
  const rv = useAction(resubmitVersionAction);
  const sl = useAction(changeSlugAction);
  const [slug, setSlug] = useState("");
  const [back, setBack] = useState(false);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {status === "PUBLISHED" && <button className="btn btn-danger btn-sm" disabled={un.pending} onClick={async () => { if (confirm(ui.takeTheInvitationOfflineGuests)) { const r = await un.run(id); if (r.ok) router.refresh(); } }}>{ui.takeOffline}</button>}
        {status === "UNPUBLISHED" && <button className="btn btn-primary btn-sm" disabled={re.pending} onClick={async () => { const r = await re.run(id); if (r.ok) router.refresh(); }}>{ui.putBackOnline}</button>}
      </div>
      {status === "PUBLISHED" && (
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={async (e) => { e.preventDefault(); const r = await sl.run(id, slug); if (r.ok) { setSlug(""); router.refresh(); } }}>
          <input className="field" placeholder={ui.newLinkNameExample} value={slug} onChange={(e) => setSlug(e.target.value)} aria-label={ui.newLinkName} />
          <button className="btn btn-secondary shrink-0" disabled={sl.pending || slug.trim().length < 2}>{ui.changeLink}</button>
        </form>
      )}
      <ErrorNote error={un.error || re.error || sl.error || rv.error} />
      {versions.length > 1 && (
        <details className="rounded-xl border border-line bg-card p-4">
          <summary className="cursor-pointer font-semibold">{ui.versionHistory}</summary>
          <ul className="mt-3 divide-y divide-line text-sm">
            {versions.map((v) => (
              <li key={v.id} className="flex items-center justify-between py-2">
                <span>{ui.version} {v.versionNo} · {new Date(v.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })} {v.live && <span className="chip chip-live ml-2">{ui.live}</span>}{v.pending && <span className="chip chip-pending ml-2">{ui.inReview}</span>}</span>
                {!v.live && !v.pending && <button className="btn btn-ghost btn-sm" disabled={rv.pending || !back} onClick={async () => { const r = await rv.run(id, v.id, back); if (r.ok) router.refresh(); }}>{ui.bringBack}</button>}
              </li>
            ))}
          </ul>
          <p className="mb-3 mt-2 text-xs text-ink-3">{ui.bringingBackAnOlderVersion}</p>
          <Statement checked={back} onChange={setBack} />
        </details>
      )}
    </div>
  );
}

export function ReviewLinkPanel({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const mk = useAction(reviewLinkAction);
  const rv = useAction(revokeReviewLinksAction);
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2">{ui.sendAPrivateReadOnly}</p>
      {url ? <CopyLink url={url} /> : <button className="btn btn-secondary btn-sm" disabled={mk.pending} onClick={async () => { const r = await mk.run(id); if (r.ok) setUrl(r.data); }}>{ui.createReviewLink}</button>}
      <button className="btn btn-ghost btn-sm" disabled={rv.pending} onClick={async () => { const r = await rv.run(id); if (r.ok) setUrl(null); }}>{ui.turnOffAllReviewLinks}</button>
      <ErrorNote error={mk.error || rv.error} />
    </div>
  );
}
