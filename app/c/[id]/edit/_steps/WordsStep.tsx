"use client";
import { useState } from "react";
import type { Locale } from "@/src/modules/content/locales.ts";
import type { PackOption } from "@/src/modules/content/packs.ts";
import { saveWordsAction } from "../../../../_actions/celebrations";
import { ErrorNote, SaveBar, RestoreNote } from "../../../../_components/ui";
import { LTInput, type LT } from "./common";
import { useSave } from "./useSave";
import { builder as ui } from "@/src/ui/text.ts";

type Words = { invocation: LT | null; title: LT | null; intro: LT | null; blessing: LT | null; letter: LT | null; rsvpNote: LT | null; contact: LT | null; showInvocation: boolean };

export function WordsStep({ id, revision, initial, locales, opts, next }: { id: string; revision: number; initial: Words; locales: Locale[]; opts: { invocations: PackOption[]; intro: PackOption[]; blessing: PackOption[]; rsvpNote: PackOption[] }; next: string }) {
  const [w, setW] = useState(initial);
  const s = useSave(id, revision, saveWordsAction, { step: "words", input: w, restore: setW });
  const set = (p: Partial<Words>) => { setW({ ...w, ...p }); s.touch(); };
  return (
    <div className="space-y-7">
      <p className="notice notice-info">{ui.suggestedWordingIsAStarting}</p>
      <div className="card space-y-4 p-5">
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="accent-accent" checked={w.showInvocation} onChange={(e) => set({ showInvocation: e.target.checked })} />{ui.showAnInvocationAtThe}</label>
        {w.showInvocation && <LTInput label={ui.invocation} value={w.invocation} onChange={(invocation) => set({ invocation })} locales={locales} max={120} options={opts.invocations} hint={ui.leaveEmptyToUseThe} />}
      </div>
      <LTInput label={ui.invitationMessage} multiline value={w.intro} onChange={(intro) => set({ intro })} locales={locales} max={1200} options={opts.intro} />
      <LTInput label={ui.blessingLineOptional} multiline value={w.blessing} onChange={(blessing) => set({ blessing })} locales={locales} max={600} options={opts.blessing} />
      <LTInput label={ui.aPersonalNoteOptional} multiline value={w.letter} onChange={(letter) => set({ letter })} locales={locales} max={1200} />
      <LTInput label={ui.noteForGuestsOptional} multiline value={w.rsvpNote} onChange={(rsvpNote) => set({ rsvpNote })} locales={locales} max={400} options={opts.rsvpNote} />
      <LTInput label={ui.contactLineOptional} value={w.contact} onChange={(contact) => set({ contact })} locales={locales} max={240} hint={ui.anythingYouWriteHereIs} />
      <ErrorNote error={s.error} conflict={s.conflict} />
      <RestoreNote backup={s.backup} />
      <SaveBar pending={s.pending} dirty={s.dirty} saved={s.saved} onSave={() => s.save(w, next)} status={s.status} label={ui.saveAndContinue} />
    </div>
  );
}
