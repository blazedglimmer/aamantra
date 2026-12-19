"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { consentAction } from "../_actions/account";
import { importDraftAction } from "../_actions/celebrations";
import { DRAFT_KEY } from "../create/draft";
import { ErrorNote, Spinner, useAction } from "../_components/ui";

export function WelcomeFlow({ needsConsent, next, name }: { needsConsent: boolean; next: string; name: string }) {
  const router = useRouter();
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [age, setAge] = useState(false);
  const [displayName, setDisplayName] = useState(name);
  const [langs, setLangs] = useState<string[]>([]);
  const toggle = (k: string, on: boolean) => setLangs((cur) => (k === "none" ? (on ? ["none"] : []) : on ? [...cur.filter((x) => x !== "none"), k] : cur.filter((x) => x !== k)));
  const consent = useAction(consentAction);
  const imp = useAction(importDraftAction);
  const [phase, setPhase] = useState<"consent" | "import" | "done">(needsConsent ? "consent" : "import");
  const started = useRef(false);

  useEffect(() => {
    if (phase !== "import" || started.current) return;
    started.current = true;
    (async () => {
      let draft: unknown = null;
      try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null"); } catch { draft = null; }
      if (!draft) { router.replace(next); return; }
      const r = await imp.run(draft);
      if (r.ok) { localStorage.removeItem(DRAFT_KEY); router.replace(`/c/${r.data.id}/edit/names?imported=1`); }
      else setPhase("done");
    })();
  }, [phase, imp, next, router]);

  if (phase === "consent") return (
    <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); const r = await consent.run({ terms, privacy, age, name: displayName, languageInterest: langs }); if (r.ok) setPhase("import"); }}>
      <div>
        <label className="label" htmlFor="name">Your name <span className="font-normal text-ink-3">(optional)</span></label>
        <input id="name" className="field" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} autoComplete="name" />
      </div>
      <fieldset className="space-y-2">
        <legend className="label">Other languages <span className="font-normal text-ink-3">(optional)</span></legend>
        <p className="text-sm text-ink-3">Invitations are in English and Marathi. Would your family also want one of these? This only helps us decide what to add next.</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {([["hi", "Hindi"], ["gu", "Gujarati"], ["other", "Another language"], ["none", "No, these are enough"]] as const).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-sm text-ink-2"><input type="checkbox" className="accent-accent" name="languageInterest" value={k} checked={langs.includes(k)} onChange={(e) => toggle(k, e.target.checked)} />{label}</label>
          ))}
        </div>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="label">Before you start</legend>
        <label className="flex gap-3 text-sm text-ink-2"><input type="checkbox" className="mt-1 accent-accent" checked={terms} onChange={(e) => setTerms(e.target.checked)} /><span>I agree to the <Link href="/terms" className="font-semibold text-accent underline" target="_blank">Terms</Link>.</span></label>
        <label className="flex gap-3 text-sm text-ink-2"><input type="checkbox" className="mt-1 accent-accent" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} /><span>I have read the <Link href="/privacy" className="font-semibold text-accent underline" target="_blank">Privacy notice</Link>.</span></label>
        <label className="flex gap-3 text-sm text-ink-2"><input type="checkbox" className="mt-1 accent-accent" checked={age} onChange={(e) => setAge(e.target.checked)} /><span>I am 18 or older.</span></label>
      </fieldset>
      <ErrorNote error={consent.error} />
      <button className="btn btn-primary w-full py-3" disabled={!terms || !privacy || !age || consent.pending}>{consent.pending && <Spinner />}Continue</button>
    </form>
  );
  if (phase === "import") return <p className="flex items-center gap-3 text-ink-2"><Spinner /> Getting things ready…</p>;
  return (
    <div className="space-y-4">
      <ErrorNote error={imp.error} />
      <button className="btn btn-primary" onClick={() => router.replace("/dashboard")}>Go to my invitations</button>
    </div>
  );
}
