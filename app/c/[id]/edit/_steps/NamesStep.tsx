"use client";
import { useState } from "react";
import type { Locale } from "@/src/modules/content/locales.ts";
import type { PackOption } from "@/src/modules/content/packs.ts";
import { savePrincipalsAction } from "../../../../_actions/celebrations";
import { ErrorNote, SaveBar, RestoreNote } from "../../../../_components/ui";
import { LTInput, move, newId, RowTools, type LT } from "./common";
import { useSave } from "./useSave";

export type Principal = { id: string; name: LT; honorific: LT | null; roleLabel: LT | null; parentName: LT | null; parentKin: LT | null; photoId: string | null };
type Opts = { roles: PackOption[]; honorifics: PackOption[]; parentKin: PackOption[] };

export function PrincipalEditor({ p, set, locales, opts, n }: { p: Principal; set: (p: Principal) => void; locales: Locale[]; opts: Opts; n: number }) {
  const [showParents, setShowParents] = useState(!!p.parentName && Object.values(p.parentName).some(Boolean));
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <LTInput label={`Name ${n}`} required value={p.name} onChange={(name) => set({ ...p, name })} locales={locales} max={120} placeholder={{ en: "Anushree", mr: "अनुश्री" }} />
        <LTInput label="Role" value={p.roleLabel} onChange={(roleLabel) => set({ ...p, roleLabel })} locales={locales} max={80} options={opts.roles} />
      </div>
      <LTInput label="Honorific (optional)" value={p.honorific} onChange={(honorific) => set({ ...p, honorific })} locales={locales} max={80} options={opts.honorifics} />
      {showParents ? (
        <div className="grid gap-5 rounded-xl bg-paper-2/60 p-4 lg:grid-cols-[2fr_1fr]">
          <LTInput label="Parents' names" value={p.parentName} onChange={(parentName) => set({ ...p, parentName })} locales={locales} max={240} placeholder={{ en: "Sudhir & Madhavi Kulkarni", mr: "श्री. सुधीर व सौ. माधवी कुलकर्णी" }} />
          <LTInput label="Relationship" value={p.parentKin} onChange={(parentKin) => set({ ...p, parentKin })} locales={locales} max={80} options={opts.parentKin} />
        </div>
      ) : (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowParents(true)}>+ Add parents&apos; line</button>
      )}
    </div>
  );
}

const blank = (): Principal => ({ id: newId(), name: {}, honorific: null, roleLabel: null, parentName: null, parentKin: null, photoId: null });

// A wedding or an engagement starts with two people, like the try-it builder; either can be removed.
export function NamesStep({ id, revision, initial, locales, opts, next, imported, couple }: { couple: boolean; id: string; revision: number; initial: Principal[]; locales: Locale[]; opts: Opts; next: string; imported?: boolean }) {
  const [list, setList] = useState<Principal[]>(initial.length ? initial : couple ? [blank(), blank()] : [blank()]);
  const s = useSave(id, revision, savePrincipalsAction, { step: "names", input: { principals: list }, restore: (x) => setList(x.principals) });
  const set = (l: Principal[]) => { setList(l); s.touch(); };
  return (
    <div>
      {imported && <p className="notice notice-ok mb-6">Your draft from this device was saved to your account.</p>}
      <ol className="space-y-6">
        {list.map((p, i) => (
          <li key={p.id} className="card p-5">
            <div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-bold">Person {i + 1}</h3>{list.length > 1 && <RowTools i={i} n={list.length} label={`person ${i + 1}`} onMove={(d) => set(move(list, i, d))} onRemove={() => set(list.filter((_, j) => j !== i))} />}</div>
            <PrincipalEditor p={p} n={i + 1} locales={locales} opts={opts} set={(np) => set(list.map((x, j) => (j === i ? np : x)))} />
          </li>
        ))}
      </ol>
      {list.length < 6 && <button type="button" className="btn btn-secondary mt-4" onClick={() => set([...list, blank()])}>+ Add another name</button>}
      <div className="mt-6"><ErrorNote error={s.error} conflict={s.conflict} /></div>
      <RestoreNote backup={s.backup} />
      <SaveBar pending={s.pending} dirty={s.dirty} saved={s.saved} onSave={() => s.save({ principals: list }, next)} status={s.status} label="Save and continue" />
    </div>
  );
}
