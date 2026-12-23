"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/src/client/auth-client.ts";
import { qrSvg } from "@/src/modules/rendering/qr.ts";
import { confirmEnrolmentAction, stepUpAction } from "../../_actions/admin";
import { ErrorNote, Spinner, useAction } from "../../_components/ui";

export function Enrol() {
  const router = useRouter();
  const [uri, setUri] = useState<string | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!uri) return (
    <div className="space-y-3">
      <p className="text-ink-2">Admin access needs an authenticator app (such as Google Authenticator, Microsoft Authenticator or 1Password).</p>
      <ErrorNote error={error} />
      <button className="btn btn-primary" disabled={busy} onClick={async () => { setBusy(true); const r = await authClient.twoFactor.enable({ method: "totp" }); setBusy(false); if (r.error || !r.data || r.data.method !== "totp") setError("Could not start set-up."); else { setUri(r.data.totpURI); setCodes(r.data.backupCodes ?? []); } }}>{busy && <Spinner />}Set up two-step verification</button>
    </div>
  );
  return (
    <div className="space-y-5">
      <p className="text-ink-2">Scan this code with your authenticator app, then enter the 6-digit code it shows.</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- locally generated QR as a data URI */}
      <img alt="Authenticator set-up QR code" className="h-48 w-48 rounded-lg border border-line bg-white p-2" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg(uri))}`} />
      {codes.length > 0 && <details className="rounded-xl border border-line p-3 text-sm"><summary className="cursor-pointer font-semibold">Backup codes (store them safely)</summary><pre className="mt-2 font-mono">{codes.join("\n")}</pre></details>}
      <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(null); const r = await confirmEnrolmentAction(code); setBusy(false); if (!r.ok) setError(r.message); else router.refresh(); }}>
        <input className="field w-40 text-center font-mono text-xl tracking-widest" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-label="6-digit code" />
        <button className="btn btn-primary" disabled={busy || code.length !== 6}>Confirm</button>
      </form>
      <ErrorNote error={error} />
    </div>
  );
}

export function StepUp() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const a = useAction(stepUpAction);
  return (
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const r = await a.run(code); if (r.ok) { router.push("/admin"); router.refresh(); } }}>
      <p className="text-ink-2">Enter the code from your authenticator app. You&apos;ll stay verified for up to 12 hours on this device. Lost your phone? Enter one of your backup codes instead; each works once.</p>
      <input className="field w-60 text-center font-mono text-2xl tracking-widest" autoComplete="one-time-code" autoCapitalize="off" spellCheck={false} maxLength={11} value={code} onChange={(e) => setCode(e.target.value.trim())} aria-label="6-digit code or backup code" autoFocus />
      <ErrorNote error={a.error} />
      <button className="btn btn-primary" disabled={a.pending || !/^(\d{6}|[A-Za-z0-9]{5}-[A-Za-z0-9]{5})$/.test(code)}>{a.pending && <Spinner />}Verify</button>
    </form>
  );
}
