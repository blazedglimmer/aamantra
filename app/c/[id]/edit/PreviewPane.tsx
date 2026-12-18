"use client";
import { useState } from "react";
import type { Locale } from "@/src/modules/content/locales.ts";
import { LOCALE_LABEL } from "./_steps/common";

// Live preview of the saved draft in a sandboxed iframe (no scripts; same composition as guests see).
export function PreviewPane({ id, revision, locales, primary }: { id: string; revision: number; locales: Locale[]; primary: Locale }) {
  const [lang, setLang] = useState<Locale>(primary);
  return (
    <div className="flex h-full flex-col items-center">
      {locales.length > 1 && (
        <div className="mb-3 inline-flex rounded-full border border-line bg-card p-1 text-xs" role="tablist" aria-label="Preview language">
          {locales.map((l) => (
            <button key={l} role="tab" aria-selected={lang === l} className={`rounded-full px-3 py-1 font-semibold ${lang === l ? "bg-accent text-white" : "text-ink-2"}`} onClick={() => setLang(l)}>{LOCALE_LABEL[l]}</button>
          ))}
        </div>
      )}
      <div className="relative h-[640px] w-[340px] overflow-hidden rounded-[2.2rem] border-[10px] border-ink bg-white shadow-lift">
        <iframe key={`${revision}-${lang}`} title="Invitation preview" src={`/c/${id}/frame?lang=${lang}&r=${revision}`} sandbox="allow-same-origin" className="h-full w-full border-0" />
      </div>
      <p className="mt-3 text-center text-xs text-ink-3">Preview updates when you save.</p>
    </div>
  );
}
