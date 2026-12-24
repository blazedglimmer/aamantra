"use client";
import { LOCALE_INFO, type Locale, type LocalizedText } from "@/src/modules/content/locales.ts";
import type { PackOption } from "@/src/modules/content/packs.ts";
import { builder as ui } from "@/src/ui/text.ts";

export const LOCALE_LABEL: Record<Locale, string> = { en: LOCALE_INFO.en.native, mr: LOCALE_INFO.mr.native, hi: LOCALE_INFO.hi.native, gu: LOCALE_INFO.gu.native };
export type LT = LocalizedText;

export function newId() { return `new-${Math.random().toString(36).slice(2, 10)}`; }

// One input per chosen language, side by side; each carries its lang attribute for correct shaping
// and keyboard hints. Missing translations are allowed while drafting and flagged on Review (D45).
export function LTInput({ label, value, onChange, locales, multiline, max, placeholder, options, hint, required }: {
  label: string; value: LT | null | undefined; onChange: (v: LT) => void; locales: Locale[]; multiline?: boolean; max?: number;
  placeholder?: Partial<Record<Locale, string>>; options?: PackOption[]; hint?: string; required?: boolean;
}) {
  const v = value ?? {};
  return (
    <fieldset className="min-w-0">
      <legend className="label">{label}{required && <span className="ml-1 text-accent" aria-hidden="true">*</span>}</legend>
      <div className={`grid gap-2 ${locales.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {locales.map((l) => {
          const common = {
            lang: l, value: v[l] ?? "", maxLength: max, placeholder: placeholder?.[l],
            "aria-label": `${label} (${LOCALE_LABEL[l]})`,
            className: `field ${l === "mr" || l === "hi" ? "font-deva text-[17px]" : ""}`,
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...v, [l]: e.target.value }),
          };
          return (
            <div key={l} className="relative">
              {locales.length > 1 && <span className="pointer-events-none absolute right-3 top-2 text-[11px] font-semibold text-ink-3">{LOCALE_LABEL[l]}</span>}
              {multiline ? <textarea rows={4} {...common} /> : <input {...common} />}
            </div>
          );
        })}
      </div>
      {options && options.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-label={ui.suggestionsFor(label)}>
          {options.map((o) => (
            <button key={o.key} type="button" className="rounded-full border border-line bg-paper px-2.5 py-1 text-xs text-ink-2 hover:border-accent hover:text-accent" onClick={() => onChange(Object.fromEntries(locales.map((l) => [l, o.label[l] ?? v[l] ?? ""])))}>
              {locales.map((l) => o.label[l]).filter(Boolean).join(" · ")}
            </button>
          ))}
        </div>
      )}
      {hint && <p className="hint">{hint}</p>}
    </fieldset>
  );
}

export function move<T>(list: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const c = [...list];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
}

export function RowTools({ i, n, onMove, onRemove, label }: { i: number; n: number; onMove: (d: -1 | 1) => void; onRemove: () => void; label: string }) {
  return (
    <div className="flex items-center gap-1">
      <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => onMove(-1)} aria-label={ui.moveUp(label)}>↑</button>
      <button type="button" className="btn btn-ghost btn-sm" disabled={i === n - 1} onClick={() => onMove(1)} aria-label={ui.moveDown(label)}>↓</button>
      <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={onRemove} aria-label={ui.removeItem(label)}>{ui.remove}</button>
    </div>
  );
}
