import Link from "next/link";
import { SiteHeader } from "./_components/SiteHeader";
import { SiteFooter } from "./_components/SiteFooter";
import { SampleInvitation } from "./_components/SampleInvitation";
import { F1, F2 } from "@/src/fixtures/celebrations.ts";

const FEATURES = [
  { title: "Marathi, set properly", body: "Real Devanagari typefaces, correct conjuncts, Marathi numerals and dates, and traditional wording you can edit — never machine-translated." },
  { title: "One invitation, every way to share", body: "A private link for WhatsApp, a QR code for the printed card, story images and a PDF — all from the same details." },
  { title: "Your family's privacy first", body: "Invitations are never listed or indexed. Show a home address only if you choose, and guests are never tracked." },
];

const STEPS = [
  ["Tell us about the celebration", "Names, ceremonies, dates and venues — in Marathi, English or both."],
  ["Choose a design", "See it update as you type, on a phone-sized preview."],
  ["Share it", "After a quick review by our team, send the link, the QR code or the PDF."],
];

export default function Home() {
  return (
    <>
      <SiteHeader variant="marketing" />
      <main>
        <section className="relative overflow-hidden">
          <div className="motif absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
            <div>
              <p className="eyebrow">Closed beta · by invitation</p>
              <h1 className="mt-4 text-4xl leading-[1.1] font-bold sm:text-5xl lg:text-6xl">Invitations in your family&apos;s language.</h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-2">
                Create a beautiful wedding or celebration invitation in <span lang="mr" className="font-deva">मराठी</span> and English. Share it as a link, a QR code or a PDF — in minutes, from your phone.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/create" className="btn btn-primary px-6 py-3 text-base">Start your invitation</Link>
                <Link href="/sign-in" className="btn btn-secondary px-6 py-3 text-base">I have an invite</Link>
              </div>
              <p className="mt-4 text-sm text-ink-3">You can try the builder without an account. Saving needs a beta invitation.</p>
            </div>
            <div className="relative mx-auto w-full max-w-md">
              <div className="absolute -left-10 top-10 hidden h-[460px] w-[250px] -rotate-6 overflow-hidden rounded-[2rem] border-8 border-ink/90 bg-white shadow-lift sm:block">
                <SampleInvitation source={F2} locale="en" title="Sample engagement invitation in English" />
              </div>
              <div className="relative ml-auto h-[560px] w-[290px] overflow-hidden rounded-[2.2rem] border-[10px] border-ink shadow-lift">
                <SampleInvitation source={F1} locale="mr" title="Sample wedding invitation in Marathi" />
              </div>
              <p className="mt-3 text-right text-xs text-ink-3">Samples use made-up names.</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="card p-6">
                <h2 className="text-xl font-bold">{f.title}</h2>
                <p className="mt-3 leading-relaxed text-ink-2">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y border-line/70 bg-paper-2/60">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="text-3xl font-bold">How it works</h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {STEPS.map(([t, b], i) => (
                <li key={t} className="flex gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent font-serif text-lg font-bold text-white">{i + 1}</span>
                  <div><h3 className="text-lg font-bold">{t}</h3><p className="mt-1 text-ink-2">{b}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="card flex flex-col items-start gap-5 p-8 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold">We&apos;re in a small, careful beta.</h2>
              <p className="mt-2 max-w-2xl text-ink-2">Designs, wording and print output are still being reviewed with native speakers and print shops. Invitations are checked by our team before they go live.</p>
            </div>
            <Link href="/create" className="btn btn-primary shrink-0">Try the builder</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
