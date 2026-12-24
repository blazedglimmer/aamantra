"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Locale } from "@/src/modules/content/locales.ts";
import type { PackOption } from "@/src/modules/content/packs.ts";
import { assembleIdoc, type Source } from "@/src/modules/rendering/idoc.ts";
import { webShell } from "@/src/modules/rendering/shells.ts";
import { BasicsFields } from "../c/[id]/edit/_steps/BasicsStep";
import { PrincipalEditor, type Principal } from "../c/[id]/edit/_steps/NamesStep";
import { newId } from "../c/[id]/edit/_steps/common";
import { DRAFT_KEY } from "./draft";

type Basics = { type: "WEDDING" | "ENGAGEMENT" | "CUSTOM"; typeLabel: Record<string, string> | null; traditionPack: string; contentLocales: Locale[]; primaryLocale: Locale; numerals: "native" | "latin" };
type Draft = { clientDraftId: string; basics: Basics; principals: Principal[]; designKey: string | null; palette: string | null; voice: "classical" | "contemporary" | null };

const empty = (): Principal => ({ id: newId(), name: {}, honorific: null, roleLabel: null, parentName: null, parentKin: null, photoId: null });

export function LocalBuilder({ cssHref, available, opts, designs }: { cssHref: string; available: Locale[]; opts: Record<string, { roles: PackOption[]; honorifics: PackOption[]; parentKin: PackOption[] }>; designs: { key: string; name: string }[] }) {
  const [d, setD] = useState<Draft | null>(null);
  const [edited, setEdited] = useState(false);
  useEffect(() => {
    let saved: Draft | null = null;
    try { saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null"); } catch { saved = null; }
    const mr = available.includes("mr");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser-only storage after mount
    setD(saved ?? { clientDraftId: crypto.randomUUID(), basics: { type: "WEDDING", typeLabel: null, traditionPack: "mr-wedding@1", contentLocales: mr ? ["mr", "en"] : [available[0]], primaryLocale: mr ? "mr" : available[0], numerals: "native" }, principals: [empty(), empty()], designKey: "akshar", palette: "paithani", voice: "classical" });
  }, [available]);
  // Kept only once something was changed: a draft is saved to the account at sign-in, and looking around
  // must not leave an empty invitation there.
  useEffect(() => { if (d && edited) try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...d, principals: d.principals.map((p) => ({ ...p, id: p.id.startsWith("new-") ? p.id : newId() })) })); } catch { /* storage full or unavailable: the draft lasts as long as the page */ } }, [d, edited]);

  const preview = useMemo(() => {
    if (!d) return "";
    const src: Source = {
      type: d.basics.type, typeLabel: d.basics.typeLabel, traditionPack: d.basics.traditionPack, contentLocales: d.basics.contentLocales, primaryLocale: d.basics.primaryLocale, designKey: d.designKey,
      designOptions: { palette: d.palette ?? "paithani", voice: d.voice ?? "classical", numerals: d.basics.numerals }, content: {},
      principals: d.principals, families: [], venues: [], events: [], photos: { cover: null, gallery: [] },
    };
    try { return webShell({ idoc: assembleIdoc(src), active: d.basics.primaryLocale, mode: "preview", cssHref, asset: () => "/" }); } catch { return ""; }
  }, [d, cssHref]);

  if (!d) return <p className="text-ink-3">Loading…</p>;
  const o = opts[d.basics.traditionPack] ?? opts["custom@1"];
  const set = (p: Partial<Draft>) => { setD({ ...d, ...p }); setEdited(true); };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-8">
        <p className="notice notice-info">This draft is saved only in this browser. Sign in with your beta invitation to keep it and finish your invitation.</p>
        <div className="card p-6"><BasicsFields v={d.basics} set={(b) => set({ basics: b })} available={available} /></div>
        {d.principals.map((p, i) => (
          <div key={p.id} className="card p-6"><PrincipalEditor p={p} n={i + 1} locales={d.basics.contentLocales} opts={o} set={(np) => set({ principals: d.principals.map((x, j) => (j === i ? np : x)) })} /></div>
        ))}
        <div className="card p-6">
          <span className="label">Design</span>
          <div className="flex flex-wrap gap-2">{designs.map((x) => <button key={x.key} type="button" aria-pressed={d.designKey === x.key} className={`rounded-full border px-4 py-2 text-sm font-semibold ${d.designKey === x.key ? "border-accent bg-accent-soft text-accent" : "border-line-2 bg-card"}`} onClick={() => set({ designKey: x.key })}>{x.name}</button>)}</div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/sign-in?next=/welcome" className="btn btn-primary px-6 py-3">Sign in to save</Link>
          <button type="button" className="btn btn-ghost" onClick={() => { localStorage.removeItem(DRAFT_KEY); setD(null); location.reload(); }}>Start over</button>
        </div>
      </div>
      <aside>
        <div className="sticky top-24 mx-auto h-[640px] w-[340px] max-w-full overflow-hidden rounded-[2.2rem] border-[10px] border-ink bg-white shadow-lift">
          <iframe title="Live preview" srcDoc={preview} sandbox="allow-same-origin" className="h-full w-full border-0" />
        </div>
      </aside>
    </div>
  );
}
