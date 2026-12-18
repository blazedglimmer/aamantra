"use client";
import { useState } from "react";
import { reportAction } from "./actions";
import { ErrorNote, Spinner, useAction } from "../../_components/ui";

const CATS = [["impersonation", "Pretends to be someone else"], ["private-information", "Shares private information"], ["harassment", "Harassment or hate"], ["spam-or-scam", "Spam or a scam"], ["copyright", "Uses my photo or work without permission"], ["other", "Something else"]] as const;

export function ReportForm({ slug }: { slug: string }) {
  const [cat, setCat] = useState("");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const a = useAction(reportAction);
  if (done) return <p className="notice notice-ok">Thank you. Our team will look at this invitation. If you left an email address, we may contact you.</p>;
  return (
    <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); const r = await a.run(slug, { category: cat, details, email }); if (r.ok) setDone(true); }}>
      <fieldset className="space-y-2">
        <legend className="label">What&apos;s wrong?</legend>
        {CATS.map(([v, t]) => <label key={v} className="flex items-center gap-3 text-sm"><input type="radio" name="cat" className="accent-accent" checked={cat === v} onChange={() => setCat(v)} />{t}</label>)}
      </fieldset>
      <div><label className="label" htmlFor="details">Details (optional)</label><textarea id="details" rows={4} className="field" maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} /></div>
      <div><label className="label" htmlFor="email">Your email (optional)</label><input id="email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} /><p className="hint">Only used to follow up on this report.</p></div>
      <ErrorNote error={a.error} />
      <button className="btn btn-primary" disabled={!cat || a.pending}>{a.pending && <Spinner />}Send report</button>
    </form>
  );
}
