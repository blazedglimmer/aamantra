"use client";
import { useState } from "react";
import type { Locale } from "@/src/modules/content/locales.ts";
import { saveBasicsAction } from "../../../../_actions/celebrations";
import { ErrorNote, SaveBar, RestoreNote } from "../../../../_components/ui";
import { LOCALE_LABEL, LTInput, type LT } from "./common";
import { useSave } from "./useSave";

type Basics = { type: "WEDDING" | "ENGAGEMENT" | "CUSTOM"; typeLabel: LT | null; traditionPack: string; contentLocales: Locale[]; primaryLocale: Locale; numerals: "native" | "latin" };

export const TYPE_INFO = [
  { type: "WEDDING", pack: "mr-wedding@1", title: "Wedding", sub: "लग्न · शुभविवाह" },
  { type: "ENGAGEMENT", pack: "mr-engagement@1", title: "Engagement", sub: "साखरपुडा" },
  { type: "CUSTOM", pack: "custom@1", title: "Another celebration", sub: "Birthday, anniversary, puja, housewarming…" },
] as const;

export function BasicsFields({ v, set, available }: { v: Basics; set: (v: Basics) => void; available: Locale[] }) {
  const toggle = (l: Locale) => {
    const has = v.contentLocales.includes(l);
    const next = has ? v.contentLocales.filter((x) => x !== l) : [...v.contentLocales, l].slice(-2);
    if (next.length === 0) return;
    set({ ...v, contentLocales: next, primaryLocale: next.includes(v.primaryLocale) ? v.primaryLocale : next[0] });
  };
  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="label">What are you celebrating?</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          {TYPE_INFO.map((t) => (
            <label key={t.type} className={`card cursor-pointer p-4 transition ${v.type === t.type ? "border-accent ring-4 ring-accent/10" : "hover:border-line-2"}`}>
              <input type="radio" name="type" className="sr-only" checked={v.type === t.type} onChange={() => set({ ...v, type: t.type, traditionPack: t.pack, typeLabel: t.type === "CUSTOM" ? v.typeLabel : null })} />
              <span className="block font-serif text-lg font-bold">{t.title}</span>
              <span className="mt-1 block text-sm text-ink-3" lang={t.type === "CUSTOM" ? "en" : "mr"}>{t.sub}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label">Languages on the invitation <span className="font-normal text-ink-3">(one or two)</span></legend>
        <div className="flex flex-wrap gap-2">
          {available.map((l) => (
            <button key={l} type="button" aria-pressed={v.contentLocales.includes(l)} onClick={() => toggle(l)} className={`rounded-full border px-4 py-2 text-sm font-semibold ${v.contentLocales.includes(l) ? "border-accent bg-accent-soft text-accent" : "border-line-2 bg-card text-ink-2"}`}>
              <span lang={l}>{LOCALE_LABEL[l]}</span>
            </button>
          ))}
        </div>
        {v.contentLocales.length > 1 && (
          <div className="mt-4">
            <span className="label">Shown first to guests</span>
            <div className="flex gap-2">
              {v.contentLocales.map((l) => (
                <label key={l} className="flex items-center gap-2 text-sm"><input type="radio" className="accent-accent" checked={v.primaryLocale === l} onChange={() => set({ ...v, primaryLocale: l })} /><span lang={l}>{LOCALE_LABEL[l]}</span></label>
              ))}
            </div>
          </div>
        )}
      </fieldset>
      {v.type === "CUSTOM" && <LTInput label="Name of the celebration" required value={v.typeLabel} onChange={(x) => set({ ...v, typeLabel: x })} locales={v.contentLocales} max={80} placeholder={{ en: "75th birthday", mr: "अमृत महोत्सव" }} />}
      {v.contentLocales.some((l) => l !== "en") && (
        <fieldset>
          <legend className="label">Numbers in dates and times</legend>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" className="accent-accent" checked={v.numerals === "native"} onChange={() => set({ ...v, numerals: "native" })} /><span lang="mr">१३ फेब्रुवारी</span></label>
            <label className="flex items-center gap-2"><input type="radio" className="accent-accent" checked={v.numerals === "latin"} onChange={() => set({ ...v, numerals: "latin" })} /><span lang="mr">13 फेब्रुवारी</span></label>
          </div>
        </fieldset>
      )}
    </div>
  );
}

export function BasicsStep({ id, revision, initial, available, next }: { id: string; revision: number; initial: Basics; available: Locale[]; next: string }) {
  const [v, setV] = useState(initial);
  const s = useSave(id, revision, saveBasicsAction, { step: "basics", input: v, restore: setV });
  return (
    <div>
      <BasicsFields v={v} set={(x) => { setV(x); s.touch(); }} available={available} />
      <div className="mt-6"><ErrorNote error={s.error} conflict={s.conflict} /></div>
      <RestoreNote backup={s.backup} />
      <SaveBar pending={s.pending} dirty={s.dirty} saved={s.saved} onSave={() => s.save(v, next)} status={s.status} label="Save and continue" />
    </div>
  );
}
