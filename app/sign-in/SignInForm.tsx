"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/src/client/auth-client.ts";
import { Field, Spinner } from "../_components/ui";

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
    if (r.error) setError(r.error.status === 429 ? "Too many attempts. Please wait a few minutes." : "We couldn't send a code. Check the address and try again.");
    else setStage("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const r = await authClient.signIn.emailOtp({ email: email.trim(), otp: code.trim() });
    if (r.error) {
      setBusy(false);
      setError(r.error.status === 403 ? "Aamantra is invite-only during the closed beta." : r.error.status === 429 ? "Too many attempts. Please wait a few minutes." : "That code didn't work. Check it, or ask for a new one.");
      return;
    }
    router.push(`/welcome?next=${encodeURIComponent(next)}`);
    router.refresh();
  }

  return stage === "email" ? (
    <form onSubmit={sendCode} className="space-y-5" noValidate>
      <Field label="Email address" htmlFor="email" hint="We'll email you a 6-digit code. No password needed.">
        <input id="email" type="email" autoComplete="email" inputMode="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </Field>
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      <button className="btn btn-primary w-full py-3" disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())}>{busy && <Spinner />}Email me a code</button>
    </form>
  ) : (
    <form onSubmit={verify} className="space-y-5" noValidate>
      <p className="text-sm text-ink-2">If <strong className="text-ink">{email}</strong> is on the beta list, a code is on its way. It expires in 10 minutes.</p>
      <Field label="6-digit code" htmlFor="code">
        <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="field text-center font-mono text-2xl tracking-[0.5em]" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
      </Field>
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      <button className="btn btn-primary w-full py-3" disabled={busy || code.length !== 6}>{busy && <Spinner />}Sign in</button>
      <button type="button" className="btn btn-ghost w-full" onClick={() => { setStage("email"); setCode(""); setError(null); }}>Use a different email</button>
    </form>
  );
}
