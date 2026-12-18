import type { Metadata } from "next";
import Link from "next/link";
import { requireUserPage } from "@/src/modules/auth/session.ts";
import { hasCurrentConsents } from "@/src/modules/auth/account.ts";
import { listCelebrations, listDeleted } from "@/src/modules/celebrations/service.ts";
import { redirect } from "next/navigation";
import { SiteHeader } from "../_components/SiteHeader";
import { SiteFooter } from "../_components/SiteFooter";
import { nameLine, shortDate, statusChip } from "../_components/labels";
import { CardActions, RestoreButton } from "./CardActions";
import { LOCALE_INFO, type Locale } from "@/src/modules/content/locales.ts";

export const metadata: Metadata = { title: "My invitations" };

export default async function Dashboard() {
  const s = await requireUserPage("/dashboard");
  if (!(await hasCurrentConsents(s.user.id))) redirect("/welcome");
  const [items, deleted] = await Promise.all([listCelebrations(s.user.id), listDeleted(s.user.id)]);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Namaskar{s.user.name ? `, ${s.user.name}` : ""}</p>
            <h1 className="mt-2 text-3xl font-bold">My invitations</h1>
          </div>
          <Link href="/c/new" className="btn btn-primary">New invitation</Link>
        </div>

        {items.length === 0 ? (
          <div className="card mt-10 flex flex-col items-center px-6 py-16 text-center">
            <div className="motif mb-6 h-20 w-20 rounded-full border border-line" aria-hidden="true" />
            <h2 className="text-2xl font-bold">Let&apos;s create your first invitation</h2>
            <p className="mt-2 max-w-md text-ink-2">It takes about ten minutes. You can save at any point and come back later.</p>
            <Link href="/c/new" className="btn btn-primary mt-6">Start an invitation</Link>
          </div>
        ) : (
          <ul className="mt-8 grid gap-5 md:grid-cols-2">
            {items.map((c) => {
              const chip = statusChip(c.status, c.reviewState);
              const l = c.primaryLocale as Locale;
              return (
                <li key={c.id} className="card flex flex-col p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">{c.typeLabel?.en ?? c.typeLabel?.[l] ?? c.type}</p>
                      <h2 className="mt-1 truncate text-xl font-bold" lang={l}>{nameLine(c.names, l)}</h2>
                      <p className="mt-1 text-sm text-ink-2">{shortDate(c.firstDate)} · {c.locales.map((x) => LOCALE_INFO[x as Locale].label).join(" + ")}</p>
                    </div>
                    <span className={chip.cls}>{chip.text}</span>
                  </div>
                  {c.reviewState === "REJECTED" && c.reviewReason && <p className="notice notice-error mt-4">{c.reviewReason}</p>}
                  {c.status === "PUBLISHED" && (
                    <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-paper-2/70 p-3 text-center">
                      <div><dt className="text-xs text-ink-3">Views</dt><dd className="font-serif text-lg font-bold">{c.stats.views}</dd></div>
                      <div><dt className="text-xs text-ink-3">Shares</dt><dd className="font-serif text-lg font-bold">{c.stats.shares}</dd></div>
                      <div><dt className="text-xs text-ink-3">Downloads</dt><dd className="font-serif text-lg font-bold">{c.stats.downloads}</dd></div>
                    </dl>
                  )}
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link href={`/c/${c.id}/edit/names`} className="btn btn-secondary btn-sm">Edit</Link>
                    <Link href={`/c/${c.id}/preview`} className="btn btn-secondary btn-sm">Preview</Link>
                    <Link href={`/c/${c.id}/share`} className="btn btn-primary btn-sm">{c.status === "PUBLISHED" ? "Share & download" : "Publish"}</Link>
                  </div>
                  <div className="mt-3 border-t border-line pt-3"><CardActions id={c.id} /></div>
                </li>
              );
            })}
          </ul>
        )}

        {deleted.length > 0 && (
          <section className="mt-14">
            <h2 className="text-lg font-bold">Recently deleted</h2>
            <p className="text-sm text-ink-3">Restore within 30 days. After that they are removed for good.</p>
            <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-card">
              {deleted.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <span className="truncate">{nameLine(d.people.map((p) => (p.name ?? {}) as Record<string, string>), "en")}</span>
                  <RestoreButton id={d.id} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
