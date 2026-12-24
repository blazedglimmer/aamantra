import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole, requireUserPage } from "@/src/modules/auth/session.ts";
import { loadCelebration } from "@/src/modules/celebrations/service.ts";
import { AppError } from "@/src/lib/errors.ts";
import type { Locale } from "@/src/modules/content/locales.ts";
import { SiteHeader } from "../../../_components/SiteHeader";
import { PreviewPane } from "../edit/PreviewPane";
import { builder as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.preview };

export default async function PreviewPage({ params }: PageProps<"/c/[id]/preview">) {
  const { id } = await params;
  const s = await requireUserPage(`/c/${id}/preview`);
  try { await requireRole(s.user.id, id, ["OWNER", "EDITOR", "VIEWER"]); } catch (e) { if (e instanceof AppError) notFound(); throw e; }
  const c = await loadCelebration(id);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`/c/${id}/edit/review`} className="text-sm text-ink-3 hover:text-ink">← {ui.backToEditing}</Link>
          <Link href={`/c/${id}/share`} className="btn btn-primary btn-sm">{ui.sharePublish}</Link>
        </div>
        <h1 className="sr-only">{ui.preview}</h1>
        <div className="mt-6 flex justify-center"><PreviewPane id={id} revision={c.revision} locales={c.contentLocales as Locale[]} primary={c.primaryLocale as Locale} /></div>
        <p className="mt-4 text-center text-sm text-ink-3">{ui.thisIsHowGuestsWill}</p>
      </main>
    </>
  );
}
