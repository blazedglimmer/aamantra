// Zod schemas for every builder section (SECURITY-AND-PRIVACY §2: Zod on every Server Action).
// LocalizedText values are NFC-normalised, trimmed and length-limited; their keys must be a subset
// of the celebration's content locales (checked in the service against the stored celebration).
import { z } from "zod";
import { LOCALES, cleanText } from "../content/locales.ts";
import { LIMITS } from "../../lib/limits.ts";
import { DESIGN_KEYS } from "../rendering/designs/registry.ts";
import { PALETTES } from "../rendering/theme.ts";
import { PACKS } from "../content/packs.ts";

export const LocaleZ = z.enum(LOCALES);

export const lt = (max: number) => z.partialRecord(LocaleZ, z.string().max(max * 2)).transform((v, ctx) => {
  const out: Partial<Record<(typeof LOCALES)[number], string>> = {};
  for (const [k, raw] of Object.entries(v)) {
    const s = cleanText(String(raw ?? ""));
    if ([...s].length > max) { ctx.addIssue({ code: "custom", message: `Too long (max ${max} characters)`, path: [k] }); continue; }
    if (s) out[k as keyof typeof out] = s;
  }
  return out;
});
export const ltPara = (max: number) => z.partialRecord(LocaleZ, z.string().max(max * 2)).transform((v, ctx) => {
  const out: Partial<Record<(typeof LOCALES)[number], string>> = {};
  for (const [k, raw] of Object.entries(v)) {
    // Paragraphs keep line breaks (normalised), nothing else.
    const s = String(raw ?? "").normalize("NFC").replace(/\r\n?/g, "\n").split("\n").map(cleanText).join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if ([...s].length > max) { ctx.addIssue({ code: "custom", message: `Too long (max ${max} characters)`, path: [k] }); continue; }
    if (s) out[k as keyof typeof out] = s;
  }
  return out;
});

const T = LIMITS.text;
const uuid = z.uuid();
const clientId = z.string().regex(/^(new-[a-z0-9]{4,24}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), "Invalid date");
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");

// Map links: https only, on the map-host allow-list (D15, D32).
export const MAP_HOSTS = ["maps.google.com", "www.google.com", "google.com", "maps.app.goo.gl", "goo.gl", "www.openstreetmap.org", "osm.org", "maps.apple.com"];
export const mapsUrl = z.string().trim().max(600).refine((s) => {
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" || !MAP_HOSTS.includes(u.hostname) || u.username || u.password || u.port) return false;
    if ((u.hostname === "www.google.com" || u.hostname === "google.com") && !u.pathname.startsWith("/maps")) return false;
    if (u.hostname === "goo.gl" && !u.pathname.startsWith("/maps")) return false;
    return true;
  } catch { return false; }
}, "Paste a Google Maps, Apple Maps or OpenStreetMap link (https)").transform((s) => new URL(s).toString());

export const BasicsInput = z.object({
  type: z.enum(["WEDDING", "ENGAGEMENT", "CUSTOM"]),
  typeLabel: lt(T.label).nullable(),
  traditionPack: z.string().refine((k) => k in PACKS, "Unknown tradition"),
  contentLocales: z.array(LocaleZ).min(1).max(2).refine((a) => new Set(a).size === a.length, "Duplicate language"),
  primaryLocale: LocaleZ,
  numerals: z.enum(["native", "latin"]).default("native"),
}).refine((b) => b.contentLocales.includes(b.primaryLocale), { message: "The primary language must be one of the chosen languages", path: ["primaryLocale"] })
  .refine((b) => PACKS[b.traditionPack].type === b.type || b.traditionPack === "custom@1", { message: "This tradition does not match the celebration type", path: ["traditionPack"] });

export const PrincipalInput = z.object({
  id: clientId.optional(),
  name: lt(T.name),
  honorific: lt(T.label).nullable().default(null),
  roleLabel: lt(T.label).nullable().default(null),
  parentName: lt(T.line).nullable().default(null),
  parentKin: lt(T.label).nullable().default(null),
  photoId: uuid.nullable().default(null),
});
export const PrincipalsInput = z.object({ principals: z.array(PrincipalInput).min(1).max(6) });

export const MemberInput = z.object({
  id: clientId.optional(),
  name: lt(T.line),
  honorific: lt(T.label).nullable().default(null),
  kinLabel: lt(T.label).nullable().default(null),
  isMemorial: z.boolean().default(false),
  withFamily: z.boolean().default(false),
});
export const FamiliesInput = z.object({
  groups: z.array(z.object({ id: clientId.optional(), label: lt(T.label), members: z.array(MemberInput).max(LIMITS.peoplePerCelebration) })).max(LIMITS.groupsPerCelebration),
}).refine((f) => f.groups.reduce((n, g) => n + g.members.length, 0) <= LIMITS.peoplePerCelebration, "Too many people");

export const VenueInput = z.object({
  id: clientId,
  kind: z.enum(["VENUE", "HOME", "ONLINE", "OTHER"]),
  name: lt(T.short),
  address: lt(T.line).nullable().default(null),
  city: lt(T.short).nullable().default(null),
  mapsUrl: mapsUrl.nullable().or(z.literal("").transform(() => null)).default(null),
  precision: z.enum(["EXACT", "AREA", "CITY", "HIDDEN"]),
  note: lt(T.line).nullable().default(null),
});
export const EventInput = z.object({
  id: clientId.optional(),
  name: lt(T.short),
  packKey: z.string().max(60).nullable().default(null),
  date: isoDate.nullable().default(null),
  startTime: hhmm.nullable().default(null),
  endTime: hhmm.nullable().default(null),
  timePhrase: lt(T.short).nullable().default(null),
  traditionalDate: lt(T.short).nullable().default(null),
  venueId: clientId.nullable().default(null),
  note: lt(T.line).nullable().default(null),
}).refine((e) => !e.endTime || e.startTime, { message: "Add a start time before an end time", path: ["endTime"] });
export const EventsInput = z.object({
  venues: z.array(VenueInput).max(LIMITS.venuesPerCelebration),
  events: z.array(EventInput).max(LIMITS.eventsPerCelebration),
}).refine((x) => x.events.every((e) => !e.venueId || x.venues.some((v) => v.id === e.venueId)), "An event refers to a venue that does not exist");

export const WordsInput = z.object({
  invocation: lt(T.short).nullable().default(null),
  title: lt(T.short).nullable().default(null),
  intro: ltPara(T.paragraph).nullable().default(null),
  blessing: ltPara(600).nullable().default(null),
  letter: ltPara(T.paragraph).nullable().default(null),
  rsvpNote: ltPara(400).nullable().default(null),
  contact: lt(T.line).nullable().default(null),
  showInvocation: z.boolean().default(true),
});

export const SectionKeyZ = z.enum(["hero", "intro", "events", "venues", "family", "gallery", "blessing", "letter", "rsvp", "qr"]);
export const DesignInput = z.object({
  designKey: z.enum(DESIGN_KEYS as [string, ...string[]]),
  palette: z.enum(PALETTES.map((p) => p.key) as [string, ...string[]]),
  voice: z.enum(["classical", "contemporary"]),
  sections: z.array(z.object({ key: SectionKeyZ, visible: z.boolean() })).max(12).optional(),
  // Order of the movable sections (UX §6: "reordered within the design's rules"); null = the design's own order.
  order: z.array(z.enum(["family", "gallery", "letter", "blessing"])).max(4).refine((a) => new Set(a).size === a.length, "Each section once").nullable().optional(),
});

export const PhotoMetaInput = z.object({
  assetId: uuid,
  focal: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
  alt: lt(T.line).nullable().default(null),
});

// The browser-only draft from /create (D44), imported once at sign-in.
export const LocalDraftInput = z.object({
  clientDraftId: uuid,
  basics: BasicsInput,
  principals: z.array(PrincipalInput).max(6),
  designKey: z.enum(DESIGN_KEYS as [string, ...string[]]).nullable(),
  palette: z.string().max(40).nullable(),
  voice: z.enum(["classical", "contemporary"]).nullable(),
});
export type LocalDraft = z.infer<typeof LocalDraftInput>;

// Parses input and turns a validation failure into a typed INVALID error carrying the first issue
// (field path and message), so Server Actions return a usable message instead of a generic failure.
import { invalid } from "../../lib/errors.ts";
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const r = schema.safeParse(input);
  if (r.success) return r.data;
  const i = r.error.issues[0];
  throw invalid(i?.message ?? "Please check the form.", { path: i?.path.join(".") ?? "" });
}
