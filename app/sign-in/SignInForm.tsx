"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/src/client/auth-client.ts";
import { Field, Spinner } from "../_components/ui";
import { signIn as ui } from "@/src/ui/text.ts";

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const r = await authClient.emailOtp.sendVerificationOtp({ email: email.trim(), type: "sign-in" });
    setBusy(false);
    if (r.error) setError(r.error.status === 429 ? ui.tooManyAttemptsPleaseWait : ui.weCouldntSendACode);
    else setStage("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const r = await authClient.signIn.emailOtp({ email: email.trim(), otp: code.trim() });
    if (r.error) {
      setBusy(false);
      setError(r.error.status === 403 ? ui.aamantraIsInviteOnlyDuring : r.error.status === 429 ? ui.tooManyAttemptsPleaseWait : ui.thatCodeDidntWorkCheck);
      return;
    }
    router.push(`/welcome?next=${encodeURIComponent(next)}`);
    router.refresh();
  }

  return stage === "email" ? (
    <form onSubmit={sendCode} className="space-y-5" noValidate>
      <Field label={ui.emailAddress} htmlFor="email" hint={ui.wellEmailYouA6}>
        <input id="email" type="email" autoComplete="email" inputMode="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </Field>
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      <button className="btn btn-primary w-full py-3" disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())}>{busy && <Spinner />}{ui.emailMeACode}</button>
    </form>
  ) : (
    <form onSubmit={verify} className="space-y-5" noValidate>
      <p className="text-sm text-ink-2">{ui.if} <strong className="text-ink">{email}</strong> {ui.isOnTheBetaList}</p>
      <Field label={ui.sixDigitCode} htmlFor="code">
        <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="field text-center font-mono text-2xl tracking-[0.5em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
      </Field>
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      <button className="btn btn-primary w-full py-3" disabled={busy || code.length !== 6}>{busy && <Spinner />}{ui.signIn}</button>
      <button type="button" className="btn btn-ghost w-full" onClick={() => { setStage("email"); setCode(""); setError(null); }}>{ui.useADifferentEmail}</button>
    </form>
  );
}
