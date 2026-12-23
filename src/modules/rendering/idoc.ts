// The invitation document (IDoc): one resolved, immutable description of an invitation that every
// surface renders from (D1; INVITATION-RENDERING-ENGINE §9). Text is fully resolved per locale at
// assembly (dates and times formatted, pack labels applied), so a stored version renders the same
// forever. Media is referenced by asset ID, never by URL.
//
// This module is pure (no Node or framework imports): the server assembles IDocs for previews,
// versions and exports; the browser-only draft (/create) uses the same code for its live preview.
import { formatDate, formatTimeRange, dateParts, DATE_TBA, type Numerals } from "../content/format.ts";
import { tr, type Locale, type LocalizedText, LOCALE_INFO } from "../content/locales.ts";
import { getPack, findOption } from "../content/packs.ts";

export const IDOC_SCHEMA = 1;
export const RENDERER_VERSION = "2027.01-r1";

export type SectionKey = "hero" | "intro" | "events" | "venues" | "family" | "gallery" | "blessing" | "letter" | "rsvp" | "qr";
// Sections a creator may reorder; every design keeps its own spine (hero, events, rsvp, QR) fixed.
export const MOVABLE_SECTIONS = ["family", "gallery", "letter", "blessing"] as const;
export type MovableSection = (typeof MOVABLE_SECTIONS)[number];

export type Source = {
  type: "WEDDING" | "ENGAGEMENT" | "CUSTOM";
  typeLabel: LocalizedText | null;
  traditionPack: string;
  contentLocales: Locale[];
  primaryLocale: Locale;
  designKey: string | null;
  designOptions: { palette?: string; voice?: string; numerals?: Numerals; sections?: { key: SectionKey; visible: boolean }[]; order?: MovableSection[] | null; invocation?: boolean };
  content: { invocation?: LocalizedText; title?: LocalizedText; intro?: LocalizedText; blessing?: LocalizedText; letter?: LocalizedText; rsvpNote?: LocalizedText; contact?: LocalizedText };
  principals: { id: string; name: LocalizedText; honorific: LocalizedText | null; roleLabel: LocalizedText | null; parentName: LocalizedText | null; parentKin: LocalizedText | null; photoId: string | null }[];
  families: { id: string; label: LocalizedText; members: { id: string; name: LocalizedText; honorific: LocalizedText | null; kinLabel: LocalizedText | null; isMemorial: boolean; withFamily: boolean }[] }[];
  venues: { id: string; kind: "VENUE" | "HOME" | "ONLINE" | "OTHER"; name: LocalizedText; address: LocalizedText | null; city: LocalizedText | null; mapsUrl: string | null; precision: "EXACT" | "AREA" | "CITY" | "HIDDEN"; note: LocalizedText | null }[];
  events: { id: string; name: LocalizedText; packKey: string | null; date: string | null; startTime: string | null; endTime: string | null; timePhrase: LocalizedText | null; traditionalDate: LocalizedText | null; venueId: string | null; note: LocalizedText | null }[];
  photos: { cover: { assetId: string; focal: { x: number; y: number }; alt: LocalizedText | null; width: number; height: number } | null; gallery: { assetId: string; focal: { x: number; y: number }; alt: LocalizedText | null; width: number; height: number }[] };
};

// Text in the IDoc is per-locale and already resolved: T = Record<Locale, string> (only the
// celebration's locales are present; an empty string means "not provided in this language").
export type T = Partial<Record<Locale, string>>;

export type IDoc = {
  schema: typeof IDOC_SCHEMA;
  rendererVersion: string;
  type: Source["type"];
  locales: Locale[];
  primaryLocale: Locale;
  numerals: Numerals;
  // order: present only when the creator chose an order, so snapshots made before it render unchanged.
  design: { key: string; palette: string; voice: string; sections: SectionKey[]; invocation: boolean; order?: MovableSection[] };
  typeLabel: T;
  invocation: T;
  title: T;
  intro: T;
  blessing: T;
  letter: T;
  rsvpNote: T;
  contact: T;
  principals: { id: string; name: T; honorific: T; role: T; parentLine: { first: T; second: T } | null; photoAssetId: string | null }[];
  families: { id: string; label: T; members: { id: string; text: T; kin: T; isMemorial: boolean; withFamily: boolean }[] }[];
  events: { id: string; name: T; date: string | null; start: string | null; end: string | null; dateText: T; dateParts: Partial<Record<Locale, { day: string; month: string; year: string; weekday: string }>> | null; timeText: T; traditionalDate: T; venue: { name: T; lines: T; mapsUrl: string | null; kind: string } | null; note: T }[];
  photos: Source["photos"];
  mainEventId: string | null;
  mediaAssetIds: string[];
  shareUrl: string | null;
};

// The ceremony that leads the hero date: the pack's main ceremony if present, else the first dated event.
const MAIN_KEYS = ["mr.lagna", "mr.sakharpuda", "mr.ring", "custom.main"];

export const DEFAULT_SECTIONS: SectionKey[] = ["hero", "intro", "events", "venues", "family", "gallery", "blessing", "letter", "rsvp", "qr"];

const MEMORIAL: Record<Locale, string> = { en: "in loving memory", mr: "कै.", hi: "स्व.", gu: "સ્વ." };
const WITH_FAMILY: Record<Locale, string> = { en: "and family", mr: "सहकुटुंब", hi: "सपरिवार", gu: "સહપરિવાર" };

function per(locales: Locale[], f: (l: Locale) => string): T {
  const out: T = {};
  for (const l of locales) out[l] = f(l);
  return out;
}

const join = (...parts: string[]) => parts.filter(Boolean).join(" ");

export type AssembleOptions = { shareUrl?: string | null; defaultDesign?: string };

export function assembleIdoc(src: Source, opts: AssembleOptions = {}): IDoc {
  const L = src.contentLocales;
  const pack = getPack(src.traditionPack);
  const numerals: Numerals = src.designOptions.numerals ?? "native";
  const t = (v: LocalizedText | null | undefined) => per(L, (l) => tr(v, l));
  const order = pack.parentLineOrder;

  const sections = (src.designOptions.sections?.length ? src.designOptions.sections : DEFAULT_SECTIONS.map((key) => ({ key, visible: true })))
    .filter((s) => s.visible).map((s) => s.key);

  const venues = new Map(src.venues.map((v) => [v.id, v]));
  const venueBlock = (id: string | null) => {
    const v = id ? venues.get(id) : undefined;
    if (!v) return null;
    // Address precision (D15): only EXACT shows the street address and a map link.
    const lines = per(L, (l) => {
      if (v.precision === "EXACT") return [tr(v.address, l), tr(v.city, l)].filter(Boolean).join(", ");
      if (v.precision === "AREA" || v.precision === "CITY") return tr(v.city, l);
      return "";
    });
    // The builder promises "Only the city is shown" and "No location on the invitation": then the place's
    // name (often a family's home) is left out too.
    if (v.precision === "HIDDEN") return null;
    return { name: v.precision === "CITY" ? per(L, () => "") : t(v.name), lines, mapsUrl: v.precision === "EXACT" ? v.mapsUrl : null, kind: v.kind };
  };

  const events = src.events.map((e) => ({
    id: e.id,
    name: t(e.name),
    date: e.date,
    start: e.startTime,
    end: e.endTime,
    dateText: per(L, (l) => (e.date ? formatDate(e.date, l, numerals) : DATE_TBA[l])),
    dateParts: e.date ? Object.fromEntries(L.map((l) => [l, dateParts(e.date as string, l, numerals)])) : null,
    timeText: per(L, (l) => tr(e.timePhrase, l) || formatTimeRange(e.startTime, e.endTime, l, numerals)),
    traditionalDate: t(e.traditionalDate),
    venue: venueBlock(e.venueId),
    note: t(e.note),
  }));

  const principals = src.principals.map((p) => {
    const parentLine = p.parentName && L.some((l) => tr(p.parentName, l))
      ? per(L, (l) => tr(p.parentName, l)) : null;
    return {
      id: p.id,
      name: t(p.name),
      honorific: t(p.honorific),
      role: t(p.roleLabel),
      parentLine: parentLine ? {
        first: per(L, (l) => ((order[l] ?? "kin-first") === "kin-first" ? tr(p.parentKin, l) : parentLine[l] ?? "")),
        second: per(L, (l) => ((order[l] ?? "kin-first") === "kin-first" ? parentLine[l] ?? "" : tr(p.parentKin, l))),
      } : null,
      photoAssetId: p.photoId,
    };
  });

  const families = src.families.map((g) => ({
    id: g.id,
    label: t(g.label),
    members: g.members.map((m) => ({
      id: m.id,
      text: per(L, (l) => {
        const name = tr(m.name, l);
        if (!name) return "";
        const hon = tr(m.honorific, l);
        if (m.isMemorial && l !== "en") return join(MEMORIAL[l], name);
        return join(hon, name, m.isMemorial ? `(${MEMORIAL.en})` : "", m.withFamily ? WITH_FAMILY[l] : "");
      }),
      kin: t(m.kinLabel),
      isMemorial: m.isMemorial,
      withFamily: m.withFamily,
    })).filter((m) => L.some((l) => m.text[l])),
  })).filter((g) => g.members.length > 0);

  const media = new Set<string>();
  if (src.photos.cover) media.add(src.photos.cover.assetId);
  for (const g of src.photos.gallery) media.add(g.assetId);
  for (const p of principals) if (p.photoAssetId) media.add(p.photoAssetId);

  const typeLabel = per(L, (l) => tr(src.typeLabel, l) || tr(pack.typeLabel, l));
  const wantsInvocation = src.designOptions.invocation ?? pack.invocations.length > 0;
  const invocation = wantsInvocation ? per(L, (l) => tr(src.content.invocation, l) || tr(findOption(pack.invocations, pack.invocations[0]?.key)?.label, l)) : per(L, () => "");

  return {
    schema: IDOC_SCHEMA,
    rendererVersion: RENDERER_VERSION,
    type: src.type,
    locales: [...L],
    primaryLocale: src.primaryLocale,
    numerals,
    design: {
      key: src.designKey ?? opts.defaultDesign ?? "akshar",
      palette: src.designOptions.palette ?? "paithani",
      voice: src.designOptions.voice ?? "classical",
      sections,
      invocation: wantsInvocation,
      ...(src.designOptions.order?.length ? { order: [...src.designOptions.order, ...MOVABLE_SECTIONS.filter((k) => !src.designOptions.order!.includes(k))] } : {}),
    },
    typeLabel,
    invocation,
    title: per(L, (l) => tr(src.content.title, l) || tr(pack.title, l)),
    intro: t(src.content.intro),
    blessing: t(src.content.blessing),
    letter: t(src.content.letter),
    rsvpNote: t(src.content.rsvpNote),
    contact: t(src.content.contact),
    principals,
    families,
    events,
    photos: src.photos,
    mainEventId: (src.events.find((e) => e.packKey && MAIN_KEYS.includes(e.packKey) && e.date) ?? src.events.find((e) => e.date) ?? src.events[0])?.id ?? null,
    mediaAssetIds: [...media].sort(),
    shareUrl: opts.shareUrl ?? null,
  };
}

// Required fields in every chosen language (D45). Returns human-readable problems for the review step.
export type Issue = { field: string; locale?: Locale; message: string; step: string; soft?: boolean };

export function completenessIssues(src: Source): Issue[] {
  const out: Issue[] = [];
  const need = (v: LocalizedText | null | undefined, field: string, label: string, step: string) => {
    for (const l of src.contentLocales) if (!tr(v, l)) out.push({ field, locale: l, message: `${label} is missing in ${LOCALE_INFO[l].label}`, step });
  };
  if (src.principals.length === 0) out.push({ field: "principals", message: "Add at least one name", step: "names" });
  src.principals.forEach((p, i) => need(p.name, `principals.${i}.name`, `Name ${i + 1}`, "names"));
  if (src.type === "CUSTOM") need(src.typeLabel, "typeLabel", "The celebration name", "basics");
  if (src.events.length === 0) out.push({ field: "events", message: "Add at least one event", step: "events" });
  src.events.forEach((e, i) => {
    need(e.name, `events.${i}.name`, `Event ${i + 1} name`, "events");
    if (!e.date) out.push({ field: `events.${i}.date`, message: `Event ${i + 1} has no date yet (it will show "date to be announced")`, step: "events", soft: true });
    if (!e.venueId) out.push({ field: `events.${i}.venue`, message: `Event ${i + 1} has no venue`, step: "events", soft: true });
  });
  src.venues.forEach((v, i) => need(v.name, `venues.${i}.name`, `Venue ${i + 1} name`, "events"));
  return out;
}

// Issues that block publishing (warnings like "date TBA" do not).
export const blockingIssues = (issues: Issue[]) => issues.filter((i) => !i.soft);

/** The document without the photos that may not be shown (held by moderation, or without a copy). */
export function keepPhotos(idoc: IDoc, ok: (assetId: string) => boolean): IDoc {
  const { cover, gallery } = idoc.photos;
  return { ...idoc, photos: { cover: cover && ok(cover.assetId) ? cover : null, gallery: gallery.filter((g) => ok(g.assetId)) }, principals: idoc.principals.map((p) => ({ ...p, photoAssetId: p.photoAssetId && ok(p.photoAssetId) ? p.photoAssetId : null })) };
}

export type BilingualRow = { field: string; label: string; step: string; values: Partial<Record<Locale, string>>; missing: Locale[] };
/** Every text written in at least one of the celebration's languages, for the side-by-side check. */
export function bilingualRows(src: Source): BilingualRow[] {
  const out: BilingualRow[] = [];
  const add = (field: string, label: string, step: string, v: LocalizedText | null | undefined) => {
    const values = Object.fromEntries(src.contentLocales.map((l) => [l, tr(v, l)])) as Partial<Record<Locale, string>>;
    if (Object.values(values).some(Boolean)) out.push({ field, label, step, values, missing: src.contentLocales.filter((l) => !values[l]) });
  };
  if (src.type === "CUSTOM") add("typeLabel", "Celebration", "basics", src.typeLabel);
  src.principals.forEach((p, i) => {
    const n = src.principals.length > 1 ? ` ${i + 1}` : "";
    add(`p${i}.honorific`, `Title${n}`, "names", p.honorific); add(`p${i}.name`, `Name${n}`, "names", p.name); add(`p${i}.role`, `Role${n}`, "names", p.roleLabel);
    add(`p${i}.kin`, `Relation${n}`, "names", p.parentKin); add(`p${i}.parent`, `Parents${n}`, "names", p.parentName);
  });
  src.events.forEach((e, i) => {
    add(`e${i}.name`, `Event ${i + 1}`, "events", e.name); add(`e${i}.time`, `Event ${i + 1} time`, "events", e.timePhrase);
    add(`e${i}.trad`, `Event ${i + 1} traditional date`, "events", e.traditionalDate); add(`e${i}.note`, `Event ${i + 1} note`, "events", e.note);
  });
  src.venues.forEach((v, i) => { add(`v${i}.name`, `Place ${i + 1}`, "events", v.name); add(`v${i}.address`, `Place ${i + 1} address`, "events", v.address); add(`v${i}.city`, `Place ${i + 1} area and city`, "events", v.city); });
  src.families.forEach((g, i) => {
    add(`g${i}`, `Family group ${i + 1}`, "family", g.label);
    g.members.forEach((m, j) => { add(`g${i}.${j}.h`, "Family title", "family", m.honorific); add(`g${i}.${j}.n`, "Family name", "family", m.name); add(`g${i}.${j}.k`, "Family relation", "family", m.kinLabel); });
  });
  for (const [k, label] of [["invocation", "Invocation"], ["title", "Title"], ["intro", "Opening words"], ["blessing", "Blessing"], ["letter", "Letter"], ["rsvpNote", "Reply note"], ["contact", "Contact"]] as const) add(`c.${k}`, label, "words", src.content[k]);
  return out;
}

export type FitLimits = { name: number; eventName: number; venueName: number; paragraph: number; familyMembersA5: number };
/** Texts longer than the chosen design holds comfortably. A warning, never a block: print still wraps. */
export function fitIssues(src: Source, fit: FitLimits): Issue[] {
  const out: Issue[] = [];
  const check = (v: LocalizedText | null | undefined, max: number, field: string, label: string, step: string) => {
    for (const l of src.contentLocales) { const n = [...tr(v, l)].length; if (n > max) out.push({ field, locale: l, step, soft: true, message: `${label} is long for this design (${n} characters; up to ${max} fit well${src.contentLocales.length > 1 ? `, ${LOCALE_INFO[l].label}` : ""})` }); }
  };
  src.principals.forEach((p, i) => check(p.name, fit.name, `principals.${i}.name`, `Name ${i + 1}`, "names"));
  src.events.forEach((e, i) => check(e.name, fit.eventName, `events.${i}.name`, `Event ${i + 1} name`, "events"));
  src.venues.forEach((v, i) => check(v.name, fit.venueName, `venues.${i}.name`, `Place ${i + 1} name`, "events"));
  check(src.content.intro, fit.paragraph, "content.intro", "The opening text", "words");
  check(src.content.letter, fit.paragraph, "content.letter", "The letter", "words");
  check(src.content.blessing, fit.paragraph, "content.blessing", "The blessing", "words");
  const members = src.families.reduce((n, g) => n + g.members.length, 0);
  if (members > fit.familyMembersA5) out.push({ field: "families", step: "family", soft: true, message: `${members} family members is a lot for the A5 card (up to ${fit.familyMembersA5} fit well). The A4 card has more room.` });
  return out;
}
