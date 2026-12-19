"use client";
import { useState } from "react";
import type { Locale } from "@/src/modules/content/locales.ts";
import type { PackOption } from "@/src/modules/content/packs.ts";
import { saveFamiliesAction } from "../../../../_actions/celebrations";
import { ErrorNote, SaveBar, RestoreNote } from "../../../../_components/ui";
import { LTInput, move, newId, RowTools, type LT } from "./common";
import { useSave } from "./useSave";

type Member = { id: string; name: LT; honorific: LT | null; kinLabel: LT | null; isMemorial: boolean; withFamily: boolean };
type Group = { id: string; label: LT; members: Member[] };

export function FamilyStep({ id, revision, initial, locales, groupOptions, kinOptions, honorifics, next }: { id: string; revision: number; initial: Group[]; locales: Locale[]; groupOptions: PackOption[]; kinOptions: PackOption[]; honorifics: PackOption[]; next: string }) {
  const [groups, setGroups] = useState<Group[]>(initial);
  const s = useSave(id, revision, saveFamiliesAction, { step: "family", input: { groups }, restore: (x) => setGroups(x.groups) });
  const set = (g: Group[]) => { setGroups(g); s.touch(); };
  const updG = (i: number, p: Partial<Group>) => set(groups.map((g, j) => (j === i ? { ...g, ...p } : g)));
  const total = groups.reduce((n, g) => n + g.members.length, 0);
  return (
    <div>
      <p className="mb-6 text-ink-2">Family names usually appear as “आमंत्रक” (hosts) and “स्वागतोत्सुक” (awaiting your presence). Everything here is optional.</p>
      <ol className="space-y-6">
        {groups.map((g, gi) => (
          <li key={g.id} className="card p-5">
            <div className="mb-3 flex items-center justify-between"><span className="font-semibold text-ink-2">Group {gi + 1}</span><RowTools i={gi} n={groups.length} label={`group ${gi + 1}`} onMove={(d) => set(move(groups, gi, d))} onRemove={() => set(groups.filter((_, j) => j !== gi))} /></div>
            <LTInput label="Group heading" required value={g.label} onChange={(label) => updG(gi, { label })} locales={locales} max={80} options={groupOptions} />
            <ul className="mt-5 space-y-4">
              {g.members.map((m, mi) => {
                const updM = (p: Partial<Member>) => updG(gi, { members: g.members.map((x, j) => (j === mi ? { ...x, ...p } : x)) });
                return (
                  <li key={m.id} className="rounded-xl border border-line p-4">
                    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
                      <LTInput label="Name(s)" required value={m.name} onChange={(name) => updM({ name })} locales={locales} max={240} />
                      <LTInput label="Relation (optional)" value={m.kinLabel} onChange={(kinLabel) => updM({ kinLabel })} locales={locales} max={80} options={kinOptions.slice(0, 8)} />
                    </div>
                    <div className="mt-3"><LTInput label="Honorific (optional)" value={m.honorific} onChange={(honorific) => updM({ honorific })} locales={locales} max={80} options={honorifics} /></div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-4 text-sm">
                        <label className="flex items-center gap-2"><input type="checkbox" className="accent-accent" checked={m.withFamily} onChange={(e) => updM({ withFamily: e.target.checked })} />with family (<span lang="mr">सहकुटुंब</span>)</label>
                        <label className="flex items-center gap-2"><input type="checkbox" className="accent-accent" checked={m.isMemorial} onChange={(e) => updM({ isMemorial: e.target.checked })} />In memory (<span lang="mr">कै.</span>)</label>
                      </div>
                      <RowTools i={mi} n={g.members.length} label={`member ${mi + 1}`} onMove={(d) => updG(gi, { members: move(g.members, mi, d) })} onRemove={() => updG(gi, { members: g.members.filter((_, j) => j !== mi) })} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <button type="button" className="btn btn-secondary btn-sm mt-3" disabled={total >= 200} onClick={() => updG(gi, { members: [...g.members, { id: newId(), name: {}, honorific: null, kinLabel: null, isMemorial: false, withFamily: false }] })}>+ Add a name</button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn btn-secondary mt-4" disabled={groups.length >= 20} onClick={() => set([...groups, { id: newId(), label: {}, members: [{ id: newId(), name: {}, honorific: null, kinLabel: null, isMemorial: false, withFamily: false }] }])}>+ Add a family group</button>
      <div className="mt-6"><ErrorNote error={s.error} conflict={s.conflict} /></div>
      <RestoreNote backup={s.backup} />
      <SaveBar pending={s.pending} dirty={s.dirty} saved={s.saved} onSave={() => s.save({ groups }, next)} status={s.status} label="Save and continue" />
    </div>
  );
}
