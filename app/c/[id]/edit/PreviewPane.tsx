"use client";
import { useEffect, useState } from "react";
import type { Locale } from "@/src/modules/content/locales.ts";
import { LOCALE_LABEL } from "./_steps/common";
import { builder as ui } from "@/src/ui/text.ts";

// Live preview of the saved draft in a sandboxed iframe (no scripts; same composition as guests see).
export function PreviewPane({ id, revision: loaded, locales, primary }: { id: string; revision: number; locales: Locale[]; primary: Locale }) {
  const [lang, setLang] = useState<Locale>(primary);
  // Autosave does not reload the page; the step announces each saved revision (useSave.ts).
  const [autosaved, setAutosaved] = useState(loaded);
  useEffect(() => {
    const h = (e: Event) => setAutosaved((e as CustomEvent<number>).detail);
    addEventListener("aam:saved", h);
    return () => removeEventListener("aam:saved", h);
  }, []);
  const revision = Math.max(loaded, autosaved);
  return (
    <div className="flex h-full w-full flex-col items-center">
      {locales.length > 1 && (
        <div className="mb-3 inline-flex rounded-full border border-line bg-card p-1 text-xs" role="group" aria-label={ui.previewLanguage}>
          {locales.map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} className={`rounded-full px-3 py-1 font-semibold ${lang === l ? "bg-accent text-white" : "text-ink-2"}`} onClick={() => setLang(l)}>{LOCALE_LABEL[l]}</button>
          ))}
        </div>
      )}
      <div className="relative h-[640px] w-[340px] max-w-full overflow-hidden rounded-[2.2rem] border-[10px] border-ink bg-white shadow-lift">
        <iframe loading="lazy" key={`${revision}-${lang}`} title={ui.invitationPreview} src={`/c/${id}/frame?lang=${lang}&r=${revision}`} sandbox="allow-same-origin" className="h-full w-full border-0" />
      </div>
      <p className="mt-3 text-center text-xs text-ink-3">{ui.thePreviewUpdatesWhenYour}</p>
    </div>
  );
}
