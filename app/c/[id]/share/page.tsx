import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole, requireUserPage } from "@/src/modules/auth/session.ts";
import { loadCelebration, toSource } from "@/src/modules/celebrations/service.ts";
import { listVersions, shareUrlFor, shareUrlIsProvisional } from "@/src/modules/publishing/service.ts";
import { blockingIssues, completenessIssues } from "@/src/modules/rendering/idoc.ts";
import { EXPORT_LABEL } from "@/src/modules/exports/kinds.ts";
import { LOCALE_INFO, type Locale } from "@/src/modules/content/locales.ts";
import { AppError } from "@/src/lib/errors.ts";
import { db } from "@/src/lib/db.ts";
import { SiteHeader } from "../../../_components/SiteHeader";
import { nameLine, statusChip } from "../../../_components/labels";
import { ArchivePanel } from "./ArchivePanel";
import { CopyLink, NativeShare, OwnerControls, ReviewLinkPanel, SubmitPanel } from "./ShareControls";

export const maxDuration = 60; // Server Actions here can render one file

export const metadata: Metadata = { title: "Share & publish" };

export default async function SharePage({ params }: PageProps<"/c/[id]/share">) {
  const { id } = await params;
  const s = await requireUserPage(`/c/${id}/share`);
  let role;
  try { role = (await requireRole(s.user.id, id, ["OWNER", "EDITOR", "VIEWER"])).role; } catch (e) { if (e instanceof AppError) notFound(); throw e; }
  const c = await loadCelebration(id);
  const src = toSource(c);
  const inv = c.invitation;
  const slug = inv?.slugs[0]?.slug ?? null;
  const url = slug ? shareUrlFor(slug) : null;
  const live = inv?.status === "PUBLISHED";
  const blocking = blockingIssues(completenessIssues(src));
  const canSubmit = role === "OWNER" && blocking.length === 0 && !!c.designKey && inv?.status !== "TAKEN_DOWN";
  const versions = (await listVersions(s.user.id, id)).map((v) => ({ ...v, createdAt: v.createdAt.toISOString() }));
  const chip = statusChip(inv?.status ?? "DRAFT", inv?.reviewState ?? "NONE");
  const locales = src.contentLocales;
  const title = nameLine(src.principals.map((p) => p.name), src.primaryLocale as Locale);
  const stats = inv ? await db().dailyInvitationStats.aggregate({ where: { invitationId: inv.id }, _sum: { views: true, sessions: true, shares: true, downloads: true } }) : null;
  // One WhatsApp message per language (UX §6), primary language first.
  const messages = url ? [src.primaryLocale, ...locales.filter((l) => l !== src.primaryLocale)].map((l) => ({ l, href: `https://wa.me/?text=${encodeURIComponent(`${nameLine(src.principals.map((p) => p.name), l)}\n${url}`)}` })) : [];

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <Link href={`/c/${id}/edit/review`} className="text-sm text-ink-3 hover:text-ink">← Back to editing</Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold" lang={src.primaryLocale}>{title}</h1>
          <span className={chip.cls}>{chip.text}</span>
        </div>

        {inv?.status === "TAKEN_DOWN" && <p className="notice notice-error mt-6">This invitation was taken offline after a report. Reply to our email if you think this is a mistake.</p>}
        {inv?.reviewState === "REJECTED" && inv.reviewReason && <div className="notice notice-error mt-6"><strong>Our team asked for a change:</strong> {inv.reviewReason}</div>}

        {live && url && (
          <section className="card mt-8 p-6">
            <h2 className="text-xl font-bold">Share your invitation</h2>
            {shareUrlIsProvisional() && <p className="notice notice-warn mt-3">Local development link. The final share address hasn&apos;t been chosen yet, so this link and its QR code only work on this computer. Don&apos;t print them.</p>}
            <div className="mt-4"><CopyLink url={url} /></div>
            <div className="mt-4 flex flex-wrap gap-2">
              {messages.map((m, i) => <a key={m.l} className={`btn ${i ? "btn-secondary" : "btn-primary"}`} href={m.href} target="_blank" rel="noopener noreferrer">{messages.length > 1 ? `WhatsApp in ${LOCALE_INFO[m.l].label}` : "Share on WhatsApp"}</a>)}
              <NativeShare url={url} title={title} />
              <a className="btn btn-secondary" href={url} target="_blank" rel="noopener">Open as a guest</a>
            </div>
            {stats && <p className="mt-5 text-sm text-ink-3">{stats._sum.views ?? 0} views · {stats._sum.sessions ?? 0} visits · {stats._sum.shares ?? 0} shares · {stats._sum.downloads ?? 0} downloads <span className="text-ink-3">(counts only; we never track who your guests are)</span></p>}
          </section>
        )}

        {live && url && (
          <section className="card mt-6 p-6">
            <h2 className="text-xl font-bold">Downloads</h2>
            <p className="mt-1 text-sm text-ink-2">The PDFs include the QR code for your link. The images are for sharing on a phone.</p>
            <p className="notice notice-warn mt-3">Print check in progress: PDF page sizes are not yet verified with print shops. Ask your printer for a proof before a large run.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {locales.map((l) => (
                <div key={l} className="rounded-xl border border-line p-4">
                  <h3 className="font-semibold" lang={l}>{LOCALE_INFO[l].native}</h3>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {(["PDF_A5", "PDF_A4", "PNG_STORY", "PNG_PORTRAIT"] as const).map((k) => <li key={k}><a className="font-semibold text-accent hover:underline" href={`/c/${id}/download?what=published&kind=${k}&locale=${l}`}>{EXPORT_LABEL[k]}</a></li>)}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <a className="btn btn-secondary btn-sm" href={`/c/${id}/download?what=qr&format=svg`}>QR code (SVG, for print)</a>
              <a className="btn btn-secondary btn-sm" href={`/c/${id}/download?what=qr&format=png`}>QR code (PNG)</a>
            </div>
          </section>
        )}

        {role === "OWNER" && inv?.status !== "TAKEN_DOWN" && (
          <section className="card mt-6 p-6">
            <h2 className="text-xl font-bold">{live ? "Publish changes" : "Publish"}</h2>
            <p className="mt-1 text-sm text-ink-2">{live ? "Edits stay private until you submit them. Guests keep seeing the current version until the update is approved." : "Our team checks every invitation before it goes live. Your link and QR code are created when it is approved."}</p>
            {blocking.length > 0 && <p className="notice notice-warn mt-4">Finish the missing details first. <Link href={`/c/${id}/edit/review`} className="font-semibold underline">See what&apos;s missing</Link></p>}
            {!c.designKey && <p className="notice notice-warn mt-4">Choose a design first. <Link href={`/c/${id}/edit/design`} className="font-semibold underline">Choose a design</Link></p>}
            <div className="mt-4"><SubmitPanel id={id} canSubmit={canSubmit} pending={inv?.reviewState === "PENDING"} liveExists={!!inv?.liveVersionId} /></div>
          </section>
        )}

        {role === "OWNER" && (
          <section className="card mt-6 p-6">
            <h2 className="text-xl font-bold">Family review link</h2>
            <div className="mt-3"><ReviewLinkPanel id={id} /></div>
          </section>
        )}

        {role === "OWNER" && inv?.status !== "TAKEN_DOWN" && (
          <section className="card mt-6 p-6">
            <h2 className="text-xl font-bold">Keepsake archive</h2>
            <div className="mt-3"><ArchivePanel id={id} /></div>
          </section>
        )}

        {role === "OWNER" && inv && inv.status !== "DRAFT" && inv.status !== "TAKEN_DOWN" && (
          <section className="card mt-6 p-6">
            <h2 className="text-xl font-bold">Manage</h2>
            <div className="mt-4"><OwnerControls id={id} status={inv.status} versions={versions} /></div>
          </section>
        )}
      </main>
    </>
  );
}
