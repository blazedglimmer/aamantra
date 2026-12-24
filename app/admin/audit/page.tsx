import type { Metadata } from "next";
import { requireAdminPage } from "@/src/modules/auth/session.ts";
import { recentAudit } from "@/src/modules/admin/service.ts";
import { SiteHeader } from "../../_components/SiteHeader";
import { AdminNav } from "../AdminNav";
import { admin as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.auditLog };

export default async function Audit({ searchParams }: PageProps<"/admin/audit">) {
  await requireAdminPage();
  const sp = await searchParams;
  const rows = await recentAudit({ targetId: typeof sp.target === "string" ? sp.target : undefined, action: typeof sp.action === "string" ? sp.action : undefined });
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-3xl font-bold">{ui.auditLog}</h1><AdminNav current="audit" /></div>
        <form className="mt-6 flex flex-wrap gap-2" action="/admin/audit">
          <input name="target" className="field max-w-sm" placeholder={ui.targetId} defaultValue={typeof sp.target === "string" ? sp.target : ""} />
          <input name="action" className="field max-w-xs" placeholder={ui.actionPrefix} defaultValue={typeof sp.action === "string" ? sp.action : ""} />
          <button className="btn btn-secondary">{ui.filter}</button>
        </form>
        <div className="card mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase text-ink-3"><tr><th className="px-4 py-2">{ui.when}</th><th className="px-4 py-2">{ui.actor}</th><th className="px-4 py-2">{ui.action}</th><th className="px-4 py-2">{ui.target}</th><th className="px-4 py-2">{ui.meta}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.id}><td className="whitespace-nowrap px-4 py-2">{r.at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</td><td className="px-4 py-2">{r.actorType} <span className="font-mono text-xs text-ink-3">{r.actorId?.slice(0, 8)}</span></td><td className="px-4 py-2 font-mono">{r.action}</td><td className="px-4 py-2">{r.targetType} <span className="font-mono text-xs text-ink-3">{r.targetId.slice(0, 8)}</span></td><td className="px-4 py-2 font-mono text-xs">{r.meta ? JSON.stringify(r.meta) : ""}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
