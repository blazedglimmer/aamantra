"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { completeUploadAction, initiateUploadAction, removePhotoAction, reorderAction, setCoverAction, setPhotoMetaAction } from "../../../../_actions/media";
import type { Locale } from "@/src/modules/content/locales.ts";
import { LTInput, type LT } from "./common";
import { ErrorNote, Spinner, useAction } from "../../../../_components/ui";
import { builder as ui } from "@/src/ui/text.ts";

type Photo = { id: string; status: string; failureCode: string | null; isCover: boolean; focal: { x: number; y: number }; alt: LT | null };
const MAX_BYTES = 15 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIDE = 3600;

// Browser-side convenience (MEDIA §3): photos larger than 3600 px, or in a format the server does not
// accept but this browser can decode (e.g. HEIC on Safari), are redrawn to a JPEG at most 3600 px a
// side. Re-encoding also drops camera metadata. The server still validates everything itself.
async function prepareImage(f: File): Promise<Blob | null> {
  const accepted = ACCEPTED.includes(f.type);
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(f); } catch { return accepted ? f : null; }
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    if (accepted && scale === 1) return f;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.9));
  } finally { bmp.close(); }
}

async function sendBytes(t: { assetId: string; uploadKey: string; mode: "local" | "blob"; uploadUrl: string | null }, body: Blob) {
  if (t.mode === "blob") {
    const { upload } = await import("@vercel/blob/client");
    await upload(t.uploadKey, body, { access: "private", handleUploadUrl: "/api/media/blob", clientPayload: t.assetId, contentType: body.type || "image/jpeg" });
    return null;
  }
  const r = await fetch(t.uploadUrl!, { method: "PUT", body });
  return r.ok ? null : ((await r.json().catch(() => ({}))) as { message?: string }).message ?? ui.uploadFailed;
}
const REASONS: Record<string, string> = { UNSUPPORTED_TYPE: ui.useAJpegPngOr, TOO_LARGE_DIMENSIONS: ui.thisPhotoIsTooLarge, TOO_MANY_PIXELS: ui.thisPhotoIsTooLargeMax, UNREADABLE: ui.thisFileCouldntBeRead, ANIMATED: ui.animatedImagesArentSupported, PROCESSING_FAILED: ui.thisPhotoCouldntBeProcessed, DUPLICATE: ui.thisPhotoIsAlreadyIn, TOO_LARGE: ui.photosCanBeUpTo, STALE_UPLOAD: ui.thisUploadDidntFinishPlease, UPLOAD_MISSING: ui.thisUploadDidntArrivePlease };

export function PhotosStep({ id, enabled, initial, max, locales }: { id: string; enabled: boolean; initial: Photo[]; max: number; locales: Locale[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [alts, setAlts] = useState<Record<string, LT | null>>(() => Object.fromEntries(initial.map((p) => [p.id, p.alt])));
  const cover = useAction(setCoverAction);
  const remove = useAction(removePhotoAction);
  const reorder = useAction(reorderAction);
  const meta = useAction(setPhotoMetaAction);
  const ready = initial.filter((p) => p.status === "READY");

  if (!enabled) return (
    <div className="card p-8 text-center">
      <h3 className="text-xl font-bold">{ui.photosAreComingLater}</h3>
      <p className="mx-auto mt-2 max-w-md text-ink-2">{ui.duringTheClosedBetaInvitations}</p>
    </div>
  );

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError(null);
    const list = Array.from(files);
    const problems: string[] = [];
    for (const [i, f] of list.entries()) {
      setProgress(ui.uploadingOf(i + 1, list.length));
      const name = f.name.slice(0, 60);
      try {
        const body = await prepareImage(f);
        if (!body) { problems.push(ui.fileWrongType(name)); continue; }
        if (body.size > MAX_BYTES) { problems.push(ui.fileTooLarge(name)); continue; }
        const t = await initiateUploadAction(id, { size: body.size, type: ACCEPTED.includes(body.type) ? body.type : "image/jpeg" });
        if (!t.ok) { problems.push(`${name}: ${t.message}`); if (t.code === "RATE_LIMITED") break; continue; }
        const sendError = await sendBytes(t.data, body);
        if (sendError) { problems.push(`${name}: ${sendError}`); continue; }
        const done = await completeUploadAction(t.data.assetId);
        if (!done.ok) problems.push(`${name}: ${done.message}`);
        else if (done.data.status !== "READY") problems.push(`${name}: ${REASONS[done.data.failureCode ?? ""] ?? ui.thisPhotoCouldntBeUsed}`);
      } catch { problems.push(ui.fileUploadFailed(name)); }
    }
    setProgress(null);
    setError(problems.length ? problems.join(" ") : null);
    setBusy(false);
    router.refresh();
  }

  const ids = ready.map((p) => p.id);
  return (
    <div className="space-y-6">
      <div className="notice notice-info">{ui.photosAreStrippedOfLocation}</div>
      <label className={`card flex cursor-pointer flex-col items-center gap-2 border-dashed p-8 text-center ${busy ? "opacity-60" : "hover:border-accent"}`}>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={busy || initial.length >= max} onChange={(e) => upload(e.target.files)} />
        {busy ? <><Spinner /><span className="text-sm" role="status">{progress}</span></> : <span className="font-serif text-lg font-bold">{ui.addPhotos}</span>}
        <span className="text-sm text-ink-3">{ui.jpegPngOrWebpUp} · {initial.length}/{max}</span>
      </label>
      <ErrorNote error={error || cover.error || remove.error || reorder.error || meta.error} />
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {initial.map((p) => (
          <li key={p.id} className="card overflow-hidden">
            {p.status === "READY" ? (
              // eslint-disable-next-line @next/next/no-img-element -- private, auth-gated variant
              <img src={`/media/${p.id}/480`} alt={p.alt ? Object.values(p.alt)[0] ?? "" : ""} className="aspect-[4/3] w-full object-cover" />
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center bg-paper-2 p-3 text-center text-xs text-ink-3">{p.status === "HELD" ? ui.heldByModeration : REASONS[p.failureCode ?? ""] ?? p.status.toLowerCase()}</div>
            )}
            <div className="space-y-2 p-3">
              {p.status === "READY" && (
                <>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs"><input type="radio" name="cover" className="accent-accent" checked={p.isCover} onChange={async () => { const r = await cover.run(id, p.id); if (r.ok) router.refresh(); }} />{ui.cover}</label>
                    <span className="flex gap-1">
                      <button type="button" className="btn btn-ghost btn-sm" aria-label={ui.moveEarlier} disabled={ids.indexOf(p.id) === 0} onClick={async () => { const i = ids.indexOf(p.id); const n = [...ids]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; const r = await reorder.run(id, n); if (r.ok) router.refresh(); }}>←</button>
                      <button type="button" className="btn btn-ghost btn-sm" aria-label={ui.moveLater} disabled={ids.indexOf(p.id) === ids.length - 1} onClick={async () => { const i = ids.indexOf(p.id); const n = [...ids]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; const r = await reorder.run(id, n); if (r.ok) router.refresh(); }}>→</button>
                    </span>
                  </div>
                  <label className="block text-xs text-ink-3">{ui.focusPoint}
                    <select className="field mt-1 py-1.5 text-xs" value={`${p.focal.x},${p.focal.y}`} onChange={async (e) => { const [x, y] = e.target.value.split(",").map(Number); const r = await meta.run({ assetId: p.id, focal: { x, y }, alt: alts[p.id] ?? null }); if (r.ok) router.refresh(); }}>
                      <option value="0.5,0.5">{ui.centre}</option><option value="0.5,0.25">{ui.top}</option><option value="0.5,0.75">{ui.bottom}</option><option value="0.25,0.5">{ui.left}</option><option value="0.75,0.5">{ui.right}</option>
                    </select>
                  </label>
                  <LTInput label={ui.describeThisPhotoForScreen} locales={locales} max={160} value={alts[p.id]} onChange={(v) => setAlts((a) => ({ ...a, [p.id]: v }))} />
                  <button type="button" className="btn btn-secondary btn-sm w-full" disabled={meta.pending} onClick={async () => { const r = await meta.run({ assetId: p.id, focal: p.focal, alt: alts[p.id] ?? null }); if (r.ok) router.refresh(); }}>{ui.saveDescription}</button>
                </>
              )}
              <button type="button" className="btn btn-ghost btn-sm w-full text-danger" onClick={async () => { const r = await remove.run(p.id); if (r.ok) router.refresh(); }}>{ui.remove}</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
