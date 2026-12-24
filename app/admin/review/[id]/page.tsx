import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/src/modules/auth/session.ts";
import { lookup, reviewItem } from "@/src/modules/admin/service.ts";
import { webShell } from "@/src/modules/rendering/shells.ts";
import { guestAssets } from "@/src/modules/rendering/guest-assets.ts";
import { db } from "@/src/lib/db.ts";
import type { IDoc } from "@/src/modules/rendering/idoc.ts";
import { SiteHeader } from "../../../_components/SiteHeader";
import { AdminNav } from "../../AdminNav";
import { Decide, HoldPhoto, Moderate } from "./ReviewActions";
import { admin as ui } from "@/src/ui/text.ts";

export const maxDuration = 60; // approving renders the link preview

export const metadata: Metadata = { title: ui.review };

function Frame({ idoc, title }: { idoc: IDoc; title: string }) {
  const html = webShell({ idoc, active: idoc.primaryLocale, mode: "preview", cssHref: guestAssets().cssHref, asset: (id, w) => `/admin/media/${id}/${w}` });
  return <iframe title={title} srcDoc={html} sandbox="allow-same-origin" className="h-[640px] w-[340px] rounded-[2rem] border-[10px] border-ink bg-white" />;
}

export default async function ReviewPage({ params }: PageProps<"/admin/review/[id]">) {
  await requireAdminPage();
  const { id: raw } = await params;
  const id = await lookup(raw);
  if (!id) notFound();
  const r = await reviewItem(id);
  const c = await db().celebration.findUnique({ where: { id: r.celebrationId }, select: { legalHoldUntil: true, deletedAt: true } });
  const photos = r.pendingIdoc?.mediaAssetIds ?? r.liveIdoc?.mediaAssetIds ?? [];
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><Link href="/admin" className="text-sm text-ink-3">← {ui.queue}</Link><AdminNav current="queue" /></div>
        <h1 className="mt-4 text-2xl font-bold">{ui.invitation} <span className="font-mono text-lg">{r.id.slice(0, 8)}</span></h1>
        <p className="mt-1 text-sm text-ink-2">{ui.status} {r.status} · {ui.reviewState} {r.reviewState}{r.slugs[0] ? ` · /i/${r.slugs[0].slug}` : ""}{r.reports.length ? ui.openReportCount(r.reports.length) : ""}{c?.legalHoldUntil ? ui.legalHold : ""}{c?.deletedAt ? ui.deletedByOwner : ""}</p>
        <div className="mt-8 grid gap-10 lg:grid-cols-[auto_auto_1fr]">
          {r.pendingIdoc && <div><h2 className="mb-2 font-bold">{ui.submittedV(r.pendingVersion?.versionNo ?? "")}</h2><Frame idoc={r.pendingIdoc} title={ui.submittedVersion} /></div>}
          {r.liveIdoc && <div><h2 className="mb-2 font-bold">{ui.liveNowV(r.liveVersion?.versionNo ?? "")}</h2><Frame idoc={r.liveIdoc} title={ui.liveVersion} /></div>}
          <div className="space-y-8">
            {r.pendingIdoc && r.pendingVersion && <section className="card p-5"><h2 className="mb-3 font-bold">{ui.decision}</h2><Decide key={r.pendingVersion.id} id={r.id} versionId={r.pendingVersion.id} /></section>}
            <section className="card p-5"><h2 className="mb-3 font-bold">{ui.moderation}</h2><Moderate id={r.id} celebrationId={r.celebrationId} status={r.status} held={!!c?.legalHoldUntil && c.legalHoldUntil > new Date()} /></section>
            {photos.length > 0 && (
              <section className="card p-5">
                <h2 className="mb-3 font-bold">{ui.photosTitle}</h2>
                <ul className="grid grid-cols-3 gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin-gated private variant */}
                  {photos.map((p) => <li key={p}><img src={`/admin/media/${p}/480`} alt="" className="aspect-square w-full rounded object-cover" /><HoldPhoto assetId={p} /></li>)}
                </ul>
              </section>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
