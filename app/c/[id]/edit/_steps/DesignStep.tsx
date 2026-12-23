"use client";
import { useState } from "react";
import { saveDesignAction } from "../../../../_actions/celebrations";
import { ErrorNote, SaveBar, RestoreNote } from "../../../../_components/ui";
import { useSave } from "./useSave";

export type DesignMeta = { key: string; name: string; lead: string; description: string };
export type PaletteMeta = { key: string; name: string; inspiration: string; paper: string; accent: string; accent2: string; ink: string };
type SectionKey = "hero" | "intro" | "events" | "venues" | "family" | "gallery" | "blessing" | "letter" | "rsvp" | "qr";
type Movable = "family" | "gallery" | "letter" | "blessing";
type Design = { designKey: string; palette: string; voice: "classical" | "contemporary"; sections: { key: SectionKey; visible: boolean }[]; order: Movable[] | null };

// Sections a creator may hide (the names, date and events always show), and the ones they may reorder.
const OPTIONAL: [SectionKey, string][] = [["intro", "Opening words"], ["family", "Family"], ["gallery", "Photos"], ["letter", "Letter"], ["blessing", "Blessing"], ["rsvp", "Contact and RSVP note"], ["qr", "QR code on the printed card"]];
const MOVABLE_DEFAULT: Movable[] = ["family", "gallery", "letter", "blessing"];
const LABEL = Object.fromEntries(OPTIONAL) as Record<SectionKey, string>;

function Sections({ d, set }: { d: Design; set: (p: Partial<Design>) => void }) {
  const visible = (k: SectionKey) => d.sections.find((x) => x.key === k)?.visible ?? true;
  const toggle = (k: SectionKey, on: boolean) => set({ sections: d.sections.map((x) => (x.key === k ? { ...x, visible: on } : x)) });
  const order = d.order ?? MOVABLE_DEFAULT;
  const move = (i: number, by: -1 | 1) => { const o = [...order]; [o[i], o[i + by]] = [o[i + by], o[i]]; set({ order: o }); };
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <fieldset>
        <legend className="label">Sections to show</legend>
        <p className="mb-2 text-xs text-ink-3">Names, the date and the events always show.</p>
        <div className="space-y-2">
          {OPTIONAL.map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-sm text-ink-2"><input type="checkbox" className="accent-accent" checked={visible(k)} onChange={(e) => toggle(k, e.target.checked)} />{label}</label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label">Order after the events</legend>
        <ol className="space-y-2" aria-label="Section order">
          {order.map((k, i) => (
            <li key={k} className={`flex items-center justify-between gap-2 rounded-lg border border-line bg-card px-3 py-2 text-sm ${visible(k) ? "" : "text-ink-3"}`}>
              <span>{i + 1}. {LABEL[k]}{visible(k) ? "" : " (hidden)"}</span>
              <span className="flex gap-1">
                <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${LABEL[k]} up`}>↑</button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={i === order.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${LABEL[k]} down`}>↓</button>
              </span>
            </li>
          ))}
        </ol>
        {d.order && <button type="button" className="mt-2 text-sm font-semibold text-accent underline" onClick={() => set({ order: null })}>Use the design&apos;s order</button>}
      </fieldset>
    </div>
  );
}

// Swatches are SVG fills (no inline style attributes: the app CSP forbids them).
function Swatch({ p }: { p: PaletteMeta }) {
  return (
    <svg viewBox="0 0 60 24" className="h-6 w-16 rounded" aria-hidden="true">
      <rect width="60" height="24" fill={p.paper} /><rect x="6" y="6" width="14" height="12" rx="3" fill={p.accent} /><rect x="23" y="6" width="14" height="12" rx="3" fill={p.accent2} /><rect x="40" y="6" width="14" height="12" rx="3" fill={p.ink} />
    </svg>
  );
}

export function DesignStep({ chosen, id, revision, initial, designs, palettes, next }: { chosen: boolean; id: string; revision: number; initial: Design; designs: DesignMeta[]; palettes: PaletteMeta[]; next: string }) {
  const [d, setD] = useState(initial);
  const s = useSave(id, revision, saveDesignAction, { step: "design", input: d, restore: setD, unsavedDefault: !chosen });
  const set = (p: Partial<Design>) => { setD({ ...d, ...p }); s.touch(); };
  return (
    <div className="space-y-8">
      <p className="notice notice-warn">These designs are beta candidates. The final design set is being chosen with families and designers; your invitation will keep working if designs change.</p>
      <fieldset>
        <legend className="label">Layout</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {designs.map((x) => (
            <label key={x.key} className={`card cursor-pointer p-5 transition ${d.designKey === x.key ? "border-accent ring-4 ring-accent/10" : "hover:border-line-2"}`}>
              <input type="radio" name="design" className="sr-only" checked={d.designKey === x.key} onChange={() => set({ designKey: x.key })} />
              <span className="eyebrow">{x.lead}</span>
              <span className="mt-1 block font-serif text-2xl font-bold">{x.name}</span>
              <span className="mt-2 block text-sm text-ink-2">{x.description}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label">Colours</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {palettes.map((p) => (
            <label key={p.key} className={`flex cursor-pointer items-center gap-4 rounded-xl border bg-card p-3 ${d.palette === p.key ? "border-accent ring-4 ring-accent/10" : "border-line"}`}>
              <input type="radio" name="palette" className="sr-only" checked={d.palette === p.key} onChange={() => set({ palette: p.key })} />
              <Swatch p={p} />
              <span><span className="block font-semibold">{p.name}</span><span className="text-xs text-ink-3">{p.inspiration}</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label">Lettering</legend>
        <div className="flex flex-wrap gap-3">
          {(["classical", "contemporary"] as const).map((v) => (
            <label key={v} className={`cursor-pointer rounded-xl border px-4 py-3 ${d.voice === v ? "border-accent bg-accent-soft/40" : "border-line bg-card"}`}>
              <input type="radio" name="voice" className="sr-only" checked={d.voice === v} onChange={() => set({ voice: v })} />
              <span className={`text-lg ${v === "classical" ? "font-serif" : "font-sans font-bold"}`}><span lang="mr">शुभविवाह</span> · Wedding</span>
              <span className="block text-xs capitalize text-ink-3">{v}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Sections d={d} set={set} />
      <ErrorNote error={s.error} conflict={s.conflict} />
      <RestoreNote backup={s.backup} />
      <SaveBar pending={s.pending} dirty={s.dirty} saved={s.saved} onSave={() => s.save(d, next)} status={s.status} label="Save and continue" />
    </div>
  );
}
