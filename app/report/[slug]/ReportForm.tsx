"use client";
import { useState } from "react";
import { reportAction } from "./actions";
import { ErrorNote, Spinner, useAction } from "../../_components/ui";
import { report as ui } from "@/src/ui/text.ts";

const CATS = [["impersonation", ui.pretendsToBeSomeoneElse], ["private-information", ui.sharesPrivateInformation], ["harassment", ui.harassmentOrHate], ["spam-or-scam", ui.spamOrAScam], ["copyright", ui.usesMyPhotoOrWork], ["other", ui.somethingElse]] as const;

export function ReportForm({ slug }: { slug: string }) {
  const [cat, setCat] = useState("");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const a = useAction(reportAction);
  if (done) return <p className="notice notice-ok">{ui.thankYouOurTeamWill}</p>;
  return (
    <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); const r = await a.run(slug, { category: cat, details, email }); if (r.ok) setDone(true); }}>
      <fieldset className="space-y-2">
        <legend className="label">{ui.whatsWrong}</legend>
        {CATS.map(([v, t]) => <label key={v} className="flex items-center gap-3 text-sm"><input type="radio" name="cat" className="accent-accent" checked={cat === v} onChange={() => setCat(v)} />{t}</label>)}
      </fieldset>
      <div><label className="label" htmlFor="details">{ui.detailsOptional}</label><textarea id="details" rows={4} className="field" maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} /></div>
      <div><label className="label" htmlFor="email">{ui.yourEmailOptional}</label><input id="email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} /><p className="hint">{ui.onlyUsedToFollowUp}</p></div>
      <ErrorNote error={a.error} />
      <button className="btn btn-primary" disabled={!cat || a.pending}>{a.pending && <Spinner />}{ui.sendReport}</button>
    </form>
  );
}
