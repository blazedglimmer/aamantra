"use client";
import { useState } from "react";
import { saveDesignAction } from "../../../../_actions/celebrations";
import { ErrorNote, SaveBar } from "../../../../_components/ui";
import { useSave } from "./useSave";

export type DesignMeta = { key: string; name: string; lead: string; description: string };
export type PaletteMeta = { key: string; name: string; inspiration: string; paper: string; accent: string; accent2: string; ink: string };
type Design = { designKey: string; palette: string; voice: "classical" | "contemporary" };

// Swatches are SVG fills (no inline style attributes: the app CSP forbids them).
function Swatch({ p }: { p: PaletteMeta }) {
  return (
    <svg viewBox="0 0 60 24" className="h-6 w-16 rounded" aria-hidden="true">
      <rect width="60" height="24" fill={p.paper} /><rect x="6" y="6" width="14" height="12" rx="3" fill={p.accent} /><rect x="23" y="6" width="14" height="12" rx="3" fill={p.accent2} /><rect x="40" y="6" width="14" height="12" rx="3" fill={p.ink} />
    </svg>
  );
}

export function DesignStep({ id, revision, initial, designs, palettes, next }: { id: string; revision: number; initial: Design; designs: DesignMeta[]; palettes: PaletteMeta[]; next: string }) {
  const [d, setD] = useState(initial);
  const s = useSave(id, revision, saveDesignAction);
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
      <ErrorNote error={s.error} conflict={s.conflict} />
      <SaveBar pending={s.pending} dirty={s.dirty} saved={s.saved} onSave={() => s.save(d, next)} label="Save and continue" />
    </div>
  );
}
