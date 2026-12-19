import type { Metadata } from "next";
import { requireAdminPage } from "@/src/modules/auth/session.ts";
import { jobHealth } from "@/src/modules/maintenance/jobs.ts";
import { emailHealth } from "@/src/lib/email/send.ts";
import { errorTrackingConfigured } from "@/src/lib/observability.ts";
import { env } from "@/src/lib/env.ts";
import { db } from "@/src/lib/db.ts";
import { SiteHeader } from "../../_components/SiteHeader";
import { AdminNav } from "../AdminNav";

export const metadata: Metadata = { title: "System health" };

const when = (d: Date | null) => (d ? d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "—");

// Operational health: scheduled jobs, the email outbox, and configuration switches. Counts and
// codes only: no addresses, content or secrets are shown.
export default async function SystemPage() {
  await requireAdminPage();
  const [jobs, email, recentRuns] = await Promise.all([
    jobHealth(), emailHealth(),
    db().jobRun.findMany({ orderBy: { startedAt: "desc" }, take: 15, select: { id: true, job: true, status: true, startedAt: true, finishedAt: true, result: true, error: true } }),
  ]);
  const cfg = env();
  const switches: [string, string][] = [
    ["Environment", cfg.APP_ENV],
    ["Email delivery", cfg.EMAIL_TRANSPORT === "outbox" ? "Local outbox (nothing is sent)" : "Resend"],
    ["Storage", cfg.STORAGE_DRIVER === "local" ? "Local disk (development only)" : "Vercel Blob"],
    ["Photo uploads", cfg.PHOTO_UPLOADS_ENABLED ? "On" : "Off (PO decision #19)"],
    ["Admin approval before publishing", cfg.PUBLICATION_REQUIRES_APPROVAL ? "Required" : "Off (local only)"],
    ["Share domain", cfg.SHARE_BASE_URL || "Not set (PO decision #1)"],
    ["Error tracking", errorTrackingConfigured() ? "Configured" : "Logs only (no DSN)"],
  ];
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-3xl font-bold">System health</h1><AdminNav current="system" /></div>

        <h2 className="mt-10 text-xl font-bold">Scheduled jobs</h2>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Scheduled job health</caption>
            <thead className="text-xs text-ink-3"><tr><th scope="col" className="px-4 py-2">Job</th><th scope="col" className="px-4 py-2">Schedule (UTC)</th><th scope="col" className="px-4 py-2">Health</th><th scope="col" className="px-4 py-2">Last run</th><th scope="col" className="px-4 py-2">Last success</th><th scope="col" className="px-4 py-2">Failures (24 h)</th></tr></thead>
            <tbody className="divide-y divide-line">
              {jobs.map((j) => (
                <tr key={j.job}>
                  <td className="px-4 py-2 font-mono">{j.job}</td>
                  <td className="px-4 py-2 font-mono text-xs">{j.cron}</td>
                  <td className="px-4 py-2"><span className={`chip ${j.healthy ? "chip-live" : "chip-alert"}`}>{j.healthy ? "Healthy" : "Needs attention"}</span></td>
                  <td className="px-4 py-2">{j.lastStatus} · {when(j.lastStartedAt)}{j.lastError && <span className="block text-xs text-danger">{j.lastError}</span>}</td>
                  <td className="px-4 py-2">{when(j.lastSuccessAt)}</td>
                  <td className="px-4 py-2">{j.failures24h}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-ink-3">The schedule is declared in vercel.json. Nothing runs on its own until the app is deployed; locally, call /api/cron/&lt;job&gt; with the cron secret.</p>

        <h2 className="mt-10 text-xl font-bold">Email outbox</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          {([["Waiting to retry", email.pending], ["Failed (24 h)", email.failed24h], ["Sent (24 h)", email.sent24h], ["Oldest waiting", when(email.oldestPendingAt)]] as const).map(([k, v]) => (
            <div key={k} className="card p-4"><dt className="text-xs text-ink-3">{k}</dt><dd className="font-serif text-2xl font-bold">{v}</dd></div>
          ))}
        </dl>
        {email.recentFailures.length > 0 && (
          <ul className="card mt-4 divide-y divide-line text-sm">
            {email.recentFailures.map((f) => <li key={f.id} className="px-4 py-2"><span className="font-mono">{f.tag}</span> · {f.attempts} attempts · {when(f.createdAt)} · <span className="text-ink-3">{f.lastError}</span></li>)}
          </ul>
        )}

        <h2 className="mt-10 text-xl font-bold">Recent job runs</h2>
        {recentRuns.length === 0 ? <p className="mt-3 text-ink-3">No runs recorded yet.</p> : (
          <ul className="card mt-4 divide-y divide-line text-sm">
            {recentRuns.map((r) => <li key={r.id} className="px-4 py-2"><span className="font-mono">{r.job}</span> · {r.status} · {when(r.startedAt)} · <span className="font-mono text-xs text-ink-3">{r.error ?? (r.result ? JSON.stringify(r.result) : "")}</span></li>)}
          </ul>
        )}

        <h2 className="mt-10 text-xl font-bold">Configuration</h2>
        <dl className="card mt-4 divide-y divide-line text-sm">
          {switches.map(([k, v]) => <div key={k} className="flex flex-wrap justify-between gap-2 px-4 py-2"><dt className="text-ink-3">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
        </dl>
      </main>
    </>
  );
}
