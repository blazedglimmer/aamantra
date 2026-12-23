"use client";
import { useState } from "react";
import type { Locale } from "@/src/modules/content/locales.ts";
import type { PackOption } from "@/src/modules/content/packs.ts";
import { saveEventsAction } from "../../../../_actions/celebrations";
import { ErrorNote, Field, SaveBar, RestoreNote } from "../../../../_components/ui";
import { LTInput, move, newId, RowTools, type LT } from "./common";
import { useSave } from "./useSave";

type Venue = { id: string; kind: "VENUE" | "HOME" | "ONLINE" | "OTHER"; name: LT; address: LT | null; city: LT | null; mapsUrl: string | null; precision: "EXACT" | "AREA" | "CITY" | "HIDDEN"; note: LT | null };
type Ev = { id: string; name: LT; packKey: string | null; date: string | null; startTime: string | null; endTime: string | null; timePhrase: LT | null; traditionalDate: LT | null; venueId: string | null; note: LT | null };

const PRECISION = [
  { v: "EXACT", t: "Full address and map", d: "Guests see the street address and a map link." },
  { v: "AREA", t: "Area only", d: "Guests see the name, area and city, but no street address. Good for homes." },
  { v: "CITY", t: "City only", d: "Only the area and city are shown, not the name of the place." },
  { v: "HIDDEN", t: "Don't show", d: "No location on the invitation." },
] as const;

export function EventsStep({ id, revision, initial, locales, ceremonies, next }: { id: string; revision: number; initial: { venues: Venue[]; events: Ev[] }; locales: Locale[]; ceremonies: PackOption[]; next: string }) {
  const [venues, setVenues] = useState<Venue[]>(initial.venues);
  const [events, setEvents] = useState<Ev[]>(initial.events.length ? initial.events : [{ id: newId(), name: {}, packKey: null, date: null, startTime: null, endTime: null, timePhrase: null, traditionalDate: null, venueId: null, note: null }]);
  const s = useSave(id, revision, saveEventsAction, { step: "events", input: { venues, events }, restore: (x) => { setVenues(x.venues); setEvents(x.events); } });
  const setV = (v: Venue[]) => { setVenues(v); s.touch(); };
  const setE = (e: Ev[]) => { setEvents(e); s.touch(); };
  const upd = (i: number, p: Partial<Ev>) => setE(events.map((e, j) => (j === i ? { ...e, ...p } : e)));
  const updV = (i: number, p: Partial<Venue>) => setV(venues.map((v, j) => (j === i ? { ...v, ...p } : v)));
  const vname = (v: Venue) => locales.map((l) => v.name[l]).filter(Boolean).join(" · ") || "Unnamed place";
  const addVenue = (kind: Venue["kind"]) => { const v: Venue = { id: newId(), kind, name: {}, address: null, city: null, mapsUrl: null, precision: kind === "HOME" ? "AREA" : "EXACT", note: null }; setV([...venues, v]); return v.id; };

  return (
    <div className="space-y-10">
      <section>
        <h3 className="text-lg font-bold">Places</h3>
        <p className="text-sm text-ink-3">Add each venue once and pick it for every ceremony held there.</p>
        <ul className="mt-4 space-y-4">
          {venues.map((v, i) => (
            <li key={v.id} className="card space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select className="field w-auto" aria-label="Kind of place" value={v.kind} onChange={(e) => updV(i, { kind: e.target.value as Venue["kind"] })}>
                  <option value="VENUE">Hall or venue</option><option value="HOME">Home</option><option value="ONLINE">Online</option><option value="OTHER">Other</option>
                </select>
                <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => { setV(venues.filter((_, j) => j !== i)); setE(events.map((e) => (e.venueId === v.id ? { ...e, venueId: null } : e))); }}>Remove place</button>
              </div>
              <LTInput label="Name" required value={v.name} onChange={(name) => updV(i, { name })} locales={locales} max={120} placeholder={{ en: "Shrikrishna Mangal Karyalay", mr: "श्रीकृष्ण मंगल कार्यालय" }} />
              <div className="grid gap-4 lg:grid-cols-2">
                <LTInput label="Street address" value={v.address} onChange={(address) => updV(i, { address })} locales={locales} max={240} />
                <LTInput label="Area and city" value={v.city} onChange={(city) => updV(i, { city })} locales={locales} max={120} />
              </div>
              <Field label="Map link (optional)" htmlFor={`map-${v.id}`} hint="Paste a Google Maps, Apple Maps or OpenStreetMap link.">
                <input id={`map-${v.id}`} type="url" inputMode="url" className="field" value={v.mapsUrl ?? ""} onChange={(e) => updV(i, { mapsUrl: e.target.value || null })} placeholder="https://maps.google.com/…" />
              </Field>
              <fieldset>
                <legend className="label">What guests can see</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {PRECISION.map((p) => (
                    <label key={p.v} className={`flex cursor-pointer gap-3 rounded-xl border p-3 text-sm ${v.precision === p.v ? "border-accent bg-accent-soft/40" : "border-line"}`}>
                      <input type="radio" className="mt-0.5 accent-accent" checked={v.precision === p.v} onChange={() => updV(i, { precision: p.v })} />
                      <span><span className="font-semibold">{p.t}</span><span className="block text-ink-3">{p.d}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => addVenue("VENUE")}>+ Add a venue</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => addVenue("HOME")}>+ Add home</button>
        </div>
      </section>

      <section>
        <h3 className="text-lg font-bold">Ceremonies and events</h3>
        <ol className="mt-4 space-y-4">
          {events.map((e, i) => (
            <li key={e.id} className="card space-y-4 p-5">
              <div className="flex items-center justify-between"><span className="font-semibold text-ink-2">Event {i + 1}</span><RowTools i={i} n={events.length} label={`event ${i + 1}`} onMove={(d) => setE(move(events, i, d))} onRemove={() => setE(events.filter((_, j) => j !== i))} /></div>
              <LTInput label="Name" required value={e.name} onChange={(name) => upd(i, { name, packKey: ceremonies.find((o) => locales.every((l) => (o.label[l] ?? "") === (name[l] ?? "")))?.key ?? null })} locales={locales} max={120} options={ceremonies} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Date" htmlFor={`d-${e.id}`} hint="Leave empty if not fixed yet."><input id={`d-${e.id}`} type="date" className="field" value={e.date ?? ""} onChange={(x) => upd(i, { date: x.target.value || null })} /></Field>
                <Field label="Starts" htmlFor={`s-${e.id}`}><input id={`s-${e.id}`} type="time" className="field" value={e.startTime ?? ""} onChange={(x) => upd(i, { startTime: x.target.value || null })} /></Field>
                <Field label="Ends (optional)" htmlFor={`e-${e.id}`} hint={e.startTime && e.endTime && e.endTime <= e.startTime ? "Ends the next day." : undefined}><input id={`e-${e.id}`} type="time" className="field" value={e.endTime ?? ""} onChange={(x) => upd(i, { endTime: x.target.value || null })} disabled={!e.startTime} /></Field>
              </div>
              <LTInput label="Time in words (optional)" value={e.timePhrase} onChange={(timePhrase) => upd(i, { timePhrase })} locales={locales} max={120} placeholder={{ mr: "शुभमुहूर्त सकाळी ११:३५", en: "Auspicious time 11:35 am" }} hint="Replaces the start and end time on the invitation." />
              <LTInput label="Traditional date (optional)" value={e.traditionalDate} onChange={(traditionalDate) => upd(i, { traditionalDate })} locales={locales} max={120} placeholder={{ mr: "माघ शुद्ध सप्तमी" }} />
              <Field label="Place" htmlFor={`v-${e.id}`}>
                <select id={`v-${e.id}`} className="field" value={e.venueId ?? ""} onChange={(x) => { if (x.target.value === "__new") upd(i, { venueId: addVenue("VENUE") }); else upd(i, { venueId: x.target.value || null }); }}>
                  <option value="">No place yet</option>
                  {venues.map((v) => <option key={v.id} value={v.id}>{vname(v)}</option>)}
                  <option value="__new">+ New venue…</option>
                </select>
              </Field>
              <LTInput label="Note (optional)" value={e.note} onChange={(note) => upd(i, { note })} locales={locales} max={240} placeholder={{ en: "Dinner follows", mr: "त्यानंतर स्नेहभोजन" }} hint="Shown under this event." />
            </li>
          ))}
        </ol>
        {events.length < 20 && <button type="button" className="btn btn-secondary mt-4" onClick={() => setE([...events, { id: newId(), name: {}, packKey: null, date: null, startTime: null, endTime: null, timePhrase: null, traditionalDate: null, venueId: null, note: null }])}>+ Add an event</button>}
      </section>
      <ErrorNote error={s.error} conflict={s.conflict} />
      <RestoreNote backup={s.backup} />
      <SaveBar pending={s.pending} dirty={s.dirty} saved={s.saved} onSave={() => s.save({ venues, events }, next)} status={s.status} label="Save and continue" />
    </div>
  );
}
