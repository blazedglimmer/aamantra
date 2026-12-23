import type { Metadata } from "next";
import { env } from "@/src/lib/env.ts";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUserPage } from "@/src/modules/auth/session.ts";
import { getForEdit, customerLocales } from "@/src/modules/celebrations/service.ts";
import { listPhotos, uploadsEnabled } from "@/src/modules/media/service.ts";
import { getPack } from "@/src/modules/content/packs.ts";
import { designOf, offeredDesigns } from "@/src/modules/rendering/designs/registry.ts";
import { PALETTES } from "@/src/modules/rendering/theme.ts";
import { bilingualRows, completenessIssues, blockingIssues, fitIssues, DEFAULT_SECTIONS, type SectionKey, type MovableSection } from "@/src/modules/rendering/idoc.ts";
import { LIMITS } from "@/src/lib/limits.ts";
import { AppError } from "@/src/lib/errors.ts";
import type { Locale } from "@/src/modules/content/locales.ts";
import { SiteHeader } from "../../../../_components/SiteHeader";
import { nameLine, statusChip } from "../../../../_components/labels";
import { BilingualCheck } from "../BilingualCheck";
import { PreviewPane } from "../PreviewPane";
import { STEPS, nextStep, type StepKey } from "../steps";
import { BasicsStep } from "../_steps/BasicsStep";
import { NamesStep } from "../_steps/NamesStep";
import { EventsStep } from "../_steps/EventsStep";
import { FamilyStep } from "../_steps/FamilyStep";
import { WordsStep } from "../_steps/WordsStep";
import { DesignStep } from "../_steps/DesignStep";
import { PhotosStep } from "../_steps/PhotosStep";

export const metadata: Metadata = { title: "Edit invitation" };

export default async function EditPage({ params, searchParams }: PageProps<"/c/[id]/edit/[step]">) {
  const { id, step } = await params;
  if (!STEPS.some((s) => s.key === step)) notFound();
  const k = step as StepKey;
  const session = await requireUserPage(`/c/${id}/edit/${k}`);
  let data;
  try { data = await getForEdit(session.user.id, id); } catch (e) { if (e instanceof AppError && e.code === "NOT_FOUND") notFound(); throw e; }
  const { celebration: c, source: src } = data;
  const locales = src.contentLocales;
  const pack = getPack(c.traditionPack);
  const next = `/c/${id}/edit/${nextStep(k)}`;
  const opts = (c.designOptions ?? {}) as { numerals?: "native" | "latin"; palette?: string; voice?: "classical" | "contemporary"; invocation?: boolean; sections?: { key: SectionKey; visible: boolean }[]; order?: MovableSection[] | null };
  const sectionState = DEFAULT_SECTIONS.map((key) => ({ key, visible: opts.sections?.find((x) => x.key === key)?.visible ?? true }));
  const missing = completenessIssues(src);
  const blocking = blockingIssues(missing);
  const issues = [...missing, ...(c.designKey ? fitIssues(src, designOf(c.designKey).fit) : [])];
  const chip = statusChip(c.invitation?.status ?? "DRAFT", c.invitation?.reviewState ?? "NONE");
  const imported = (await searchParams).imported === "1";

  let body: React.ReactNode;
  switch (k) {
    case "basics":
      body = <BasicsStep id={id} revision={c.revision} next={next} available={customerLocales()} initial={{ type: c.type, typeLabel: src.typeLabel, traditionPack: c.traditionPack, contentLocales: locales, primaryLocale: src.primaryLocale, numerals: opts.numerals ?? "native" }} />;
      break;
    case "names":
      body = <NamesStep couple={c.type !== "CUSTOM"} id={id} revision={c.revision} next={next} locales={locales} imported={imported} initial={src.principals} opts={{ roles: pack.principalRoles, honorifics: pack.honorifics, parentKin: pack.parentKin }} />;
      break;
    case "events":
      body = <EventsStep id={id} revision={c.revision} next={next} locales={locales} ceremonies={pack.ceremonies} initial={{ venues: src.venues, events: src.events }} />;
      break;
    case "family":
      body = <FamilyStep id={id} revision={c.revision} next={next} locales={locales} groupOptions={pack.familyGroups} kinOptions={pack.kinTerms} honorifics={pack.honorifics} initial={src.families.map((g) => ({ ...g, members: g.members.map((m) => ({ ...m, honorific: m.honorific ?? null, kinLabel: m.kinLabel ?? null })) }))} />;
      break;
    case "words": {
      const ct = src.content;
      body = <WordsStep id={id} revision={c.revision} next={next} locales={locales} opts={{ invocations: pack.invocations, intro: pack.intro, blessing: pack.blessing, rsvpNote: pack.rsvpNote }} initial={{ invocation: ct.invocation ?? null, title: ct.title ?? null, intro: ct.intro ?? null, blessing: ct.blessing ?? null, letter: ct.letter ?? null, rsvpNote: ct.rsvpNote ?? null, contact: ct.contact ?? null, showInvocation: opts.invocation ?? pack.invocations.length > 0 }} />;
      break;
    }
    case "design":
      body = <DesignStep chosen={!!c.designKey} id={id} revision={c.revision} next={next} designs={offeredDesigns(env().DESIGN_STUDY_ENABLED).map(({ key, name, lead, description }) => ({ key, name, lead, description }))} palettes={PALETTES.map(({ key, name, inspiration, paper, accent, accent2, ink }) => ({ key, name, inspiration, paper, accent, accent2, ink }))} initial={{ designKey: c.designKey ?? "akshar", palette: opts.palette ?? "paithani", voice: opts.voice ?? "classical", sections: sectionState, order: opts.order ?? null }} />;
      break;
    case "photos": {
      const photos = await listPhotos(session.user.id, id);
      body = <PhotosStep id={id} enabled={uploadsEnabled()} max={LIMITS.photosPerCelebration} initial={photos.map((p) => ({ id: p.id, status: p.status, failureCode: p.failureCode, isCover: p.isCover, focal: (p.focalPoint as { x: number; y: number } | null) ?? { x: 0.5, y: 0.5 }, alt: (p.alt as Record<string, string> | null) ?? null }))} locales={locales} />;
      break;
    }
    case "review":
      body = (
        <div className="space-y-6">
          {blocking.length === 0 ? <p className="notice notice-ok">Everything needed is filled in{c.designKey ? "" : " — choose a design to continue"}.</p> : <p className="notice notice-warn">A few things are missing before you can publish.</p>}
          {issues.length > 0 && (
            <ul className="card divide-y divide-line">
              {issues.map((i, n) => (
                <li key={n} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <span><span className={`chip mr-2 ${blocking.includes(i) ? "chip-alert" : "chip-pending"}`}>{blocking.includes(i) ? "Needed" : "Check"}</span>{i.message}</span>
                  <Link href={`/c/${id}/edit/${i.step}`} className="btn btn-ghost btn-sm" aria-label={`Fix: ${i.message}`}>Fix</Link>
                </li>
              ))}
            </ul>
          )}
          {locales.length > 1 && <BilingualCheck id={id} rows={bilingualRows(src)} locales={locales} />}
          <div className="card p-5">
            <h3 className="font-bold">Download a draft</h3>
            <p className="mt-1 text-sm text-ink-2">Draft files have no QR code and are marked as drafts in the file name. Share them with family for a check.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {locales.map((l) => (
                <span key={l} className="flex flex-wrap gap-2">
                  <a className="btn btn-secondary btn-sm" href={`/c/${id}/download?what=draft&kind=PDF_A5&locale=${l}`}>A5 PDF · {l.toUpperCase()}</a>
                  <a className="btn btn-secondary btn-sm" href={`/c/${id}/download?what=draft&kind=PNG_STORY&locale=${l}`}>Story image · {l.toUpperCase()}</a>
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {blocking.length === 0 && c.designKey
              ? <Link href={`/c/${id}/share`} className="btn btn-primary">Continue to publish</Link>
              : <button type="button" className="btn btn-primary" disabled>Continue to publish</button>}
            <Link href={`/c/${id}/preview`} className="btn btn-secondary">Full preview</Link>
          </div>
        </div>
      );
      break;
  }

  const idx = STEPS.findIndex((s) => s.key === k);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <Link href="/dashboard" className="text-sm text-ink-3 hover:text-ink">← My invitations</Link>
            <h1 className="mt-1 truncate text-2xl font-bold" lang={src.primaryLocale}>{nameLine(src.principals.map((p) => p.name), src.primaryLocale as Locale)}</h1>
          </div>
          <div className="flex items-center gap-2"><span className={chip.cls}>{chip.text}</span><Link href={`/c/${id}/share`} className="btn btn-secondary btn-sm">Share</Link></div>
        </div>
        <nav aria-label="Builder steps" className="mt-5 overflow-x-auto">
          <ol className="flex min-w-max gap-1 rounded-full border border-line bg-card p-1">
            {STEPS.map((s, i) => (
              <li key={s.key}>
                <Link href={`/c/${id}/edit/${s.key}`} aria-current={s.key === k ? "step" : undefined} className={`block rounded-full px-3.5 py-1.5 text-sm font-semibold ${s.key === k ? "bg-accent text-white" : i < idx ? "text-ink" : "text-ink-3 hover:text-ink"}`}>
                  <span className="mr-1 opacity-60">{i + 1}</span>{s.label}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
        <details className="mt-4 rounded-xl border border-line bg-card lg:hidden">
          <summary className="cursor-pointer px-4 py-3 font-semibold">Show the preview</summary>
          <div className="px-2 pb-4"><PreviewPane id={id} revision={c.revision} locales={locales} primary={src.primaryLocale} /></div>
        </details>
        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section aria-labelledby="step-title" className="min-w-0">
            <h2 id="step-title" className="mb-6 text-xl font-bold">{STEPS[idx].label}</h2>
            {body}
          </section>
          <aside className="hidden lg:block"><div className="sticky top-24"><PreviewPane id={id} revision={c.revision} locales={locales} primary={src.primaryLocale} /></div></aside>
        </div>
      </main>
    </>
  );
}
