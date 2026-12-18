import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdminPage } from "@/src/modules/auth/session.ts";
import { lookup, overview, reviewQueue } from "@/src/modules/admin/service.ts";
import { SiteHeader } from "../_components/SiteHeader";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  await requireAdminPage();
  const q = (await searchParams).q;
  if (typeof q === "string" && q.trim()) {
    const id = await lookup(q);
    if (id) redirect(`/admin/review/${id}`);
  }
  const [o, queue] = await Promise.all([overview(), reviewQueue()]);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-3xl font-bold">Admin</h1><AdminNav current="queue" /></div>
        <dl className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-5">
          {([["Waiting for review", o.pending], ["Open reports", o.openReports], ["Live invitations", o.live], ["Accounts", o.users], ["Held photos", o.held]] as const).map(([k, v]) => (
            <div key={k} className="card p-4"><dt className="text-xs text-ink-3">{k}</dt><dd className="font-serif text-3xl font-bold">{v}</dd></div>
          ))}
        </dl>
        <form className="mt-8 flex gap-2" action="/admin">
          <input name="q" className="field" placeholder="Find by invitation link, invitation ID or celebration ID" defaultValue={typeof q === "string" ? q : ""} aria-label="Lookup" />
          <button className="btn btn-secondary shrink-0">Find</button>
        </form>
        {typeof q === "string" && q.trim() && <p className="notice notice-info mt-3">Nothing matched.</p>}
        <h2 className="mt-10 text-xl font-bold">Review queue</h2>
        {queue.length === 0 ? <p className="mt-3 text-ink-3">Nothing waiting. </p> : (
          <ul className="card mt-4 divide-y divide-line">
            {queue.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <span className="text-sm"><span className="font-mono text-xs text-ink-3">{r.id.slice(0, 8)}</span> · version {r.pendingVersion?.versionNo} · {r.pendingVersion?.designKey} · {r.pendingVersion?.mediaAssetIds.length ?? 0} photos · {r.firstPublishedAt ? "update to a live invitation" : "first publication"}</span>
                <Link href={`/admin/review/${r.id}`} className="btn btn-primary btn-sm">Review</Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
