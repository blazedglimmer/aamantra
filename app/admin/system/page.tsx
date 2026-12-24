import type { Metadata } from "next";
import { requireAdminPage } from "@/src/modules/auth/session.ts";
import { jobHealth } from "@/src/modules/maintenance/jobs.ts";
import { emailHealth } from "@/src/lib/email/send.ts";
import { errorTrackingConfigured } from "@/src/lib/observability.ts";
import { env } from "@/src/lib/env.ts";
import { db } from "@/src/lib/db.ts";
import { SiteHeader } from "../../_components/SiteHeader";
import { AdminNav } from "../AdminNav";
import { admin as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.systemHealth };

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
    [ui.environment, cfg.APP_ENV],
    [ui.emailDelivery, cfg.EMAIL_TRANSPORT === "outbox" ? ui.localOutboxNothingIsSent : ui.resend],
    [ui.storage, cfg.STORAGE_DRIVER === "local" ? ui.localDiskDevelopmentOnly : ui.vercelBlob],
    [ui.photoUploads, cfg.PHOTO_UPLOADS_ENABLED ? ui.on : ui.offPoDecision19],
    [ui.adminApprovalBeforePublishing, cfg.PUBLICATION_REQUIRES_APPROVAL ? ui.required : ui.offLocalOnly],
    [ui.shareDomain, cfg.SHARE_BASE_URL || ui.notSetPoDecision1],
    [ui.errorTracking, errorTrackingConfigured() ? ui.configured : ui.logsOnlyNoDsn],
  ];
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-3xl font-bold">{ui.systemHealth}</h1><AdminNav current="system" /></div>

        <h2 className="mt-10 text-xl font-bold">{ui.scheduledJobs}</h2>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{ui.scheduledJobHealth}</caption>
            <thead className="text-xs text-ink-3"><tr><th scope="col" className="px-4 py-2">{ui.job}</th><th scope="col" className="px-4 py-2">{ui.scheduleUtc}</th><th scope="col" className="px-4 py-2">{ui.health}</th><th scope="col" className="px-4 py-2">{ui.lastRun}</th><th scope="col" className="px-4 py-2">{ui.lastSuccess}</th><th scope="col" className="px-4 py-2">{ui.failures24H}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {jobs.map((j) => (
                <tr key={j.job}>
                  <td className="px-4 py-2 font-mono">{j.job}</td>
                  <td className="px-4 py-2 font-mono text-xs">{j.cron}</td>
                  <td className="px-4 py-2"><span className={`chip ${j.healthy ? "chip-live" : "chip-alert"}`}>{j.healthy ? ui.healthy : ui.needsAttention}</span></td>
                  <td className="px-4 py-2">{j.lastStatus} · {when(j.lastStartedAt)}{j.lastError && <span className="block text-xs text-danger">{j.lastError}</span>}</td>
                  <td className="px-4 py-2">{when(j.lastSuccessAt)}</td>
                  <td className="px-4 py-2">{j.failures24h}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-ink-3">{ui.theScheduleIsDeclaredIn}</p>

        <h2 className="mt-10 text-xl font-bold">{ui.emailOutbox}</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          {([[ui.waitingToRetry, email.pending], [ui.failed24H, email.failed24h], [ui.sent24H, email.sent24h], [ui.oldestWaiting, when(email.oldestPendingAt)]] as const).map(([k, v]) => (
            <div key={k} className="card p-4"><dt className="text-xs text-ink-3">{k}</dt><dd className="font-serif text-2xl font-bold">{v}</dd></div>
          ))}
        </dl>
        {email.recentFailures.length > 0 && (
          <ul className="card mt-4 divide-y divide-line text-sm">
            {email.recentFailures.map((f) => <li key={f.id} className="px-4 py-2"><span className="font-mono">{f.tag}</span> · {f.attempts} {ui.attempts} · {when(f.createdAt)} · <span className="text-ink-3">{f.lastError}</span></li>)}
          </ul>
        )}

        <h2 className="mt-10 text-xl font-bold">{ui.recentJobRuns}</h2>
        {recentRuns.length === 0 ? <p className="mt-3 text-ink-3">{ui.noRunsRecordedYet}</p> : (
          <ul className="card mt-4 divide-y divide-line text-sm">
            {recentRuns.map((r) => <li key={r.id} className="px-4 py-2"><span className="font-mono">{r.job}</span> · {r.status} · {when(r.startedAt)} · <span className="font-mono text-xs text-ink-3">{r.error ?? (r.result ? JSON.stringify(r.result) : "")}</span></li>)}
          </ul>
        )}

        <h2 className="mt-10 text-xl font-bold">{ui.configuration}</h2>
        <dl className="card mt-4 divide-y divide-line text-sm">
          {switches.map(([k, v]) => <div key={k} className="flex flex-wrap justify-between gap-2 px-4 py-2"><dt className="text-ink-3">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
        </dl>
      </main>
    </>
  );
}
