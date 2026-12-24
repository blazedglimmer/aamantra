import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/src/modules/auth/session.ts";
import { listReports } from "@/src/modules/admin/service.ts";
import { SiteHeader } from "../../_components/SiteHeader";
import { AdminNav } from "../AdminNav";
import { ResolveButtons } from "./ReportRow";
import { admin as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.reports };

export default async function Reports() {
  await requireAdminPage();
  const rows = await listReports("OPEN");
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-3xl font-bold">{ui.openReports}</h1><AdminNav current="reports" /></div>
        {rows.length === 0 ? <p className="mt-6 text-ink-3">{ui.noOpenReports}</p> : (
          <ul className="card mt-6 divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="space-y-2 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm"><span className="chip chip-alert">{r.category}</span> <span className="text-ink-3">{r.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span></span>
                  <span className="flex gap-2">{r.invitationId && <Link className="btn btn-secondary btn-sm" href={`/admin/review/${r.invitationId}`}>{ui.openInvitation}</Link>}<ResolveButtons id={r.id} /></span>
                </div>
                {r.details && <p className="whitespace-pre-wrap text-sm text-ink-2">{r.details}</p>}
                {r.reporterEmail && <p className="text-xs text-ink-3">{ui.reporter} {r.reporterEmail}</p>}
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
