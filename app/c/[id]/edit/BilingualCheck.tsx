import Link from "next/link";
import { LOCALE_INFO, type Locale } from "@/src/modules/content/locales.ts";
import type { BilingualRow } from "@/src/modules/rendering/idoc.ts";

// Side-by-side check for celebrations in two languages (PRD §3): every text the family wrote, both
// languages next to each other, with gaps marked. Nothing is translated or filled in automatically.
export function BilingualCheck({ id, rows, locales }: { id: string; rows: BilingualRow[]; locales: Locale[] }) {
  const gaps = rows.filter((r) => r.missing.length).length;
  return (
    <section className="card p-5" aria-labelledby="bilingual-title">
      <h3 id="bilingual-title" className="font-bold">Check both languages</h3>
      <p className="mt-1 text-sm text-ink-2">{gaps ? `${gaps} text${gaps === 1 ? " is" : "s are"} in one language only. Guests reading the other language will not see ${gaps === 1 ? "it" : "them"}.` : "Every text is filled in for both languages. Read them side by side once more."}</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-xs text-ink-3"><tr><th scope="col" className="py-2 pr-3">Where</th>{locales.map((l) => <th key={l} scope="col" className="py-2 pr-3">{LOCALE_INFO[l].label}</th>)}</tr></thead>
          <tbody className="divide-y divide-line align-top">
            {rows.map((r) => (
              <tr key={r.field}>
                <th scope="row" className="w-36 py-2 pr-3 font-normal text-ink-3"><Link className="underline hover:text-ink" href={`/c/${id}/edit/${r.step}`}>{r.label}</Link></th>
                {locales.map((l) => <td key={l} className="whitespace-pre-line break-words py-2 pr-3" lang={r.values[l] ? l : undefined}>{r.values[l] || <span className="chip chip-pending">Not filled in</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
