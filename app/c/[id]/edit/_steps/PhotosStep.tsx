"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { removePhotoAction, reorderAction, setCoverAction, setPhotoMetaAction } from "../../../../_actions/media";
import { ErrorNote, Spinner, useAction } from "../../../../_components/ui";

type Photo = { id: string; status: string; failureCode: string | null; isCover: boolean; focal: { x: number; y: number } };
const REASONS: Record<string, string> = { UNSUPPORTED_TYPE: "Use a JPEG, PNG or WebP photo.", TOO_LARGE_DIMENSIONS: "This photo is too large (max 12,000 px a side).", TOO_MANY_PIXELS: "This photo is too large (max 40 megapixels).", UNREADABLE: "This file couldn't be read as a photo.", ANIMATED: "Animated images aren't supported.", PROCESSING_FAILED: "This photo couldn't be processed." };

export function PhotosStep({ id, enabled, initial, max }: { id: string; enabled: boolean; initial: Photo[]; max: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cover = useAction(setCoverAction);
  const remove = useAction(removePhotoAction);
  const reorder = useAction(reorderAction);
  const meta = useAction(setPhotoMetaAction);
  const ready = initial.filter((p) => p.status === "READY");

  if (!enabled) return (
    <div className="card p-8 text-center">
      <h3 className="text-xl font-bold">Photos are coming later</h3>
      <p className="mx-auto mt-2 max-w-md text-ink-2">During the closed beta, invitations are text-only while we set up careful review of uploaded photos. Your invitation looks complete without them.</p>
    </div>
  );

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError(null);
    for (const f of Array.from(files)) {
      if (f.size > 15 * 1024 * 1024) { setError(`${f.name}: photos can be up to 15 MB.`); continue; }
      const r = await fetch(`/api/media/upload?c=${encodeURIComponent(id)}`, { method: "POST", body: f, headers: { "Content-Type": "application/octet-stream" } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setError(j.message ?? "Upload failed.");
      else if (j.status !== "READY") setError(REASONS[j.failureCode] ?? "This photo couldn't be used.");
    }
    setBusy(false);
    router.refresh();
  }

  const ids = ready.map((p) => p.id);
  return (
    <div className="space-y-6">
      <div className="notice notice-info">Photos are stripped of location and camera data. They are only shown to guests after our team approves the invitation.</div>
      <label className={`card flex cursor-pointer flex-col items-center gap-2 border-dashed p-8 text-center ${busy ? "opacity-60" : "hover:border-accent"}`}>
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={busy || initial.length >= max} onChange={(e) => upload(e.target.files)} />
        {busy ? <Spinner /> : <span className="font-serif text-lg font-bold">Add photos</span>}
        <span className="text-sm text-ink-3">JPEG, PNG or WebP, up to 15 MB each · {initial.length}/{max}</span>
      </label>
      <ErrorNote error={error || cover.error || remove.error || reorder.error || meta.error} />
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {initial.map((p) => (
          <li key={p.id} className="card overflow-hidden">
            {p.status === "READY" ? (
              // eslint-disable-next-line @next/next/no-img-element -- private, auth-gated variant
              <img src={`/media/${p.id}/480`} alt="" className="aspect-[4/3] w-full object-cover" />
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center bg-paper-2 p-3 text-center text-xs text-ink-3">{p.status === "HELD" ? "Held by moderation" : REASONS[p.failureCode ?? ""] ?? p.status.toLowerCase()}</div>
            )}
            <div className="space-y-2 p-3">
              {p.status === "READY" && (
                <>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs"><input type="radio" name="cover" className="accent-accent" checked={p.isCover} onChange={async () => { const r = await cover.run(id, p.id); if (r.ok) router.refresh(); }} />Cover</label>
                    <span className="flex gap-1">
                      <button type="button" className="btn btn-ghost btn-sm" aria-label="Move earlier" disabled={ids.indexOf(p.id) === 0} onClick={async () => { const i = ids.indexOf(p.id); const n = [...ids]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; const r = await reorder.run(id, n); if (r.ok) router.refresh(); }}>←</button>
                      <button type="button" className="btn btn-ghost btn-sm" aria-label="Move later" disabled={ids.indexOf(p.id) === ids.length - 1} onClick={async () => { const i = ids.indexOf(p.id); const n = [...ids]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; const r = await reorder.run(id, n); if (r.ok) router.refresh(); }}>→</button>
                    </span>
                  </div>
                  <label className="block text-xs text-ink-3">Focus point
                    <select className="field mt-1 py-1.5 text-xs" value={`${p.focal.x},${p.focal.y}`} onChange={async (e) => { const [x, y] = e.target.value.split(",").map(Number); const r = await meta.run({ assetId: p.id, focal: { x, y }, alt: null }); if (r.ok) router.refresh(); }}>
                      <option value="0.5,0.5">Centre</option><option value="0.5,0.25">Top</option><option value="0.5,0.75">Bottom</option><option value="0.25,0.5">Left</option><option value="0.75,0.5">Right</option>
                    </select>
                  </label>
                </>
              )}
              <button type="button" className="btn btn-ghost btn-sm w-full text-danger" onClick={async () => { const r = await remove.run(p.id); if (r.ok) router.refresh(); }}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
