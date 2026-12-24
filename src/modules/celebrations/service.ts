// Celebrations: the family's editable source of truth (DATABASE-DESIGN §1). Every function takes the
// acting user's id and checks membership first (object-level access control). Section saves carry
// the client's baseRevision; a stale revision is a CONFLICT ("reload latest", D8). References are
// checked twice: here (everything inside one celebration) and by the database triggers.
import "server-only";
import type { z } from "zod";
import { Prisma } from "../../generated/prisma/client.ts";
import { db, type Tx } from "../../lib/db.ts";
import { AppError, invalid } from "../../lib/errors.ts";
import { LIMITS, POLICY_VERSION } from "../../lib/limits.ts";
import { audit, auditCommitted } from "../../lib/audit.ts";
import { env } from "../../lib/env.ts";
import { requireRole } from "../auth/access.ts";
import { requireConsent } from "../auth/consent.ts";
import { NO_REVIEW, settlePublicState, withCelebrationLock } from "../publishing/lifecycle.ts";
import type { Locale, LocalizedText } from "../content/locales.ts";
import { getPack } from "../content/packs.ts";
import type { Source } from "../rendering/idoc.ts";
import { parseInput, BasicsInput, PrincipalsInput, FamiliesInput, EventsInput, WordsInput, DesignInput, LocalDraftInput } from "./schemas.ts";

type J = LocalizedText | null;
const asLT = (v: unknown): J => (v && typeof v === "object" ? (v as LocalizedText) : null);

export function customerLocales(): Locale[] {
  const c = env().CUSTOMER_LOCALES as Locale[];
  return c.length ? c : ["en", "mr"];
}

function assertLocales(locales: Locale[], ...values: (LocalizedText | null | undefined)[]) {
  for (const v of values) for (const k of Object.keys(v ?? {})) if (!locales.includes(k as Locale)) throw invalid(`Text in a language this celebration does not use (${k})`);
}

async function bumpRevision(tx: Tx, id: string, baseRevision: number) {
  const r = await tx.celebration.updateMany({ where: { id, revision: baseRevision, deletedAt: null }, data: { revision: { increment: 1 } } });
  if (r.count !== 1) throw new AppError("CONFLICT", "This invitation was changed somewhere else. Reload to get the latest version.");
  return baseRevision + 1;
}

// ---- Create, import, list ---------------------------------------------------------------------

export async function createCelebration(userId: string, input: z.input<typeof BasicsInput>) {
  await requireConsent(userId);
  const b = parseInput(BasicsInput, input);
  const allowed = customerLocales();
  if (!b.contentLocales.every((l) => allowed.includes(l))) throw invalid("That language is not available yet.");
  const count = await db().membership.count({ where: { userId, celebration: { deletedAt: null } } });
  if (count >= LIMITS.celebrationsPerUser) throw new AppError("RATE_LIMITED", `You can have up to ${LIMITS.celebrationsPerUser} celebrations.`);
  return db().$transaction(async (tx) => {
    const c = await tx.celebration.create({
      data: {
        type: b.type, typeLabel: b.typeLabel ?? undefined, traditionPack: b.traditionPack, contentLocales: b.contentLocales, primaryLocale: b.primaryLocale,
        designOptions: { numerals: b.numerals, palette: "paithani", voice: "classical" }, policyVersion: POLICY_VERSION, createdById: userId,
        memberships: { create: { userId, role: "OWNER" } },
      },
    });
    await audit({ type: "USER", id: userId }, { action: "celebration.create", targetType: "Celebration", targetId: c.id }, tx);
    return c;
  });
}

// One-time, idempotent import of the browser-only draft (D44): always a NEW celebration, never a merge.
export async function importLocalDraft(userId: string, input: z.input<typeof LocalDraftInput>) {
  await requireConsent(userId);
  const d = parseInput(LocalDraftInput, input);
  const existing = await db().celebration.findUnique({ where: { clientDraftId: d.clientDraftId }, include: { memberships: true } });
  if (existing) {
    if (!existing.memberships.some((m) => m.userId === userId)) throw new AppError("CONFLICT", "This draft was already saved to another account.");
    return { id: existing.id, imported: false };
  }
  const allowed = customerLocales();
  if (!d.basics.contentLocales.every((l) => allowed.includes(l))) throw invalid("That language is not available yet.");
  for (const p of d.principals) assertLocales(d.basics.contentLocales, p.name, p.honorific, p.roleLabel, p.parentName, p.parentKin);
  try {
    return await db().$transaction(async (tx) => {
      const c = await tx.celebration.create({
        data: {
          type: d.basics.type, typeLabel: d.basics.typeLabel ?? undefined, traditionPack: d.basics.traditionPack, contentLocales: d.basics.contentLocales, primaryLocale: d.basics.primaryLocale,
          designKey: d.designKey, designOptions: { numerals: d.basics.numerals, palette: d.palette ?? "paithani", voice: d.voice ?? "classical" },
          policyVersion: POLICY_VERSION, createdById: userId, clientDraftId: d.clientDraftId, memberships: { create: { userId, role: "OWNER" } },
        },
      });
      await writePrincipals(tx, c.id, d.principals.map((p) => ({ ...p, id: undefined, photoId: null })));
      await audit({ type: "USER", id: userId }, { action: "celebration.import_draft", targetType: "Celebration", targetId: c.id }, tx);
      return { id: c.id, imported: true };
    });
  } catch (e) {
    // A concurrent import of the same draft lost the race on the unique clientDraftId: return the winner.
    const again = await db().celebration.findUnique({ where: { clientDraftId: d.clientDraftId }, include: { memberships: true } });
    if (again?.memberships.some((m) => m.userId === userId)) return { id: again.id, imported: false };
    throw e;
  }
}

export async function listCelebrations(userId: string) {
  await requireConsent(userId);
  const rows = await db().celebration.findMany({
    where: { memberships: { some: { userId } }, deletedAt: null },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true, type: true, typeLabel: true, contentLocales: true, primaryLocale: true, designKey: true, createdAt: true, updatedAt: true, traditionPack: true,
      people: { where: { principalOrder: { not: null } }, orderBy: { principalOrder: "asc" }, select: { name: true } },
      events: { orderBy: [{ date: "asc" }, { sortKey: "asc" }], select: { date: true }, take: 1 },
      invitation: { select: { status: true, reviewState: true, reviewReason: true, firstPublishedAt: true, slugs: { where: { status: "ACTIVE" }, select: { slug: true } }, dailyStats: { select: { views: true, sessions: true, downloads: true, shares: true } } } },
    },
  });
  return rows.map((r) => ({
    id: r.id, type: r.type, typeLabel: asLT(r.typeLabel) ?? getPack(r.traditionPack).typeLabel, locales: r.contentLocales, primaryLocale: r.primaryLocale, designKey: r.designKey,
    names: r.people.map((p) => asLT(p.name) ?? {}), firstDate: r.events[0]?.date ?? null, createdAt: r.createdAt, updatedAt: r.updatedAt,
    status: r.invitation?.status ?? "DRAFT", reviewState: r.invitation?.reviewState ?? "NONE", reviewReason: r.invitation?.reviewReason ?? null,
    slug: r.invitation?.slugs[0]?.slug ?? null,
    stats: (r.invitation?.dailyStats ?? []).reduce((a, s) => ({ views: a.views + s.views, sessions: a.sessions + s.sessions, downloads: a.downloads + s.downloads, shares: a.shares + s.shares }), { views: 0, sessions: 0, downloads: 0, shares: 0 }),
  }));
}

// ---- Read (for the builder, preview, publishing and exports) ----------------------------------

export async function loadCelebration(celebrationId: string, client: Tx | ReturnType<typeof db> = db()) {
  const c = await client.celebration.findUnique({
    where: { id: celebrationId },
    include: {
      people: { orderBy: { sortKey: "asc" } },
      familyGroups: { orderBy: { sortKey: "asc" } },
      venues: { orderBy: { createdAt: "asc" } },
      events: { orderBy: [{ sortKey: "asc" }] },
      media: { where: { removedAt: null, status: { in: ["READY", "UPLOADING", "UPLOADED", "FAILED", "REJECTED"] } }, orderBy: [{ galleryOrder: "asc" }, { createdAt: "asc" }] },
      invitation: { include: { slugs: { where: { status: "ACTIVE" } } } },
    },
  });
  if (!c) throw new AppError("NOT_FOUND", "Not found");
  return c;
}
export type LoadedCelebration = Awaited<ReturnType<typeof loadCelebration>>;

const dateStr = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const timeStr = (d: Date | null) => (d ? d.toISOString().slice(11, 16) : null);

// Text in the languages the celebration uses now. Text written in a language that was later removed
// stays in the row but is neither shown nor sent back by the editor.
export function toSource(c: LoadedCelebration): Source {
  const used = new Set<string>(c.contentLocales);
  const asLT = (v: unknown): J => (v && typeof v === "object" ? (Object.fromEntries(Object.entries(v).filter(([l]) => used.has(l))) as LocalizedText) : null);
  const opts = (c.designOptions ?? {}) as Source["designOptions"];
  const content = Object.fromEntries(Object.entries((c.content ?? {}) as object).map(([k, v]) => [k, asLT(v)]).filter(([, v]) => v && Object.keys(v).length)) as Source["content"];
  const byId = new Map(c.people.map((p) => [p.id, p]));
  const ready = new Map(c.media.filter((m) => m.status === "READY").map((m) => [m.id, m]));
  const photoRef = (m: (typeof c.media)[number]) => ({ assetId: m.id, focal: (m.focalPoint as { x: number; y: number } | null) ?? { x: 0.5, y: 0.5 }, alt: asLT(m.alt), width: m.width ?? 1600, height: m.height ?? 1067 });
  const cover = c.media.find((m) => m.isCover && ready.has(m.id));
  return {
    type: c.type, typeLabel: asLT(c.typeLabel), traditionPack: c.traditionPack, contentLocales: c.contentLocales as Locale[], primaryLocale: c.primaryLocale as Locale,
    designKey: c.designKey, designOptions: opts, content,
    principals: c.people.filter((p) => p.principalOrder !== null).sort((a, b) => (a.principalOrder ?? 0) - (b.principalOrder ?? 0)).map((p) => {
      const parent = p.relativeOfId ? byId.get(p.relativeOfId) : undefined;
      return { id: p.id, name: asLT(p.name) ?? {}, honorific: asLT(p.honorific), roleLabel: asLT(p.roleLabel), parentName: parent ? asLT(parent.name) : null, parentKin: asLT(p.kinLabel), photoId: p.photoId && ready.has(p.photoId) ? p.photoId : null };
    }),
    families: c.familyGroups.map((g) => ({
      id: g.id, label: asLT(g.label) ?? {},
      members: c.people.filter((p) => p.groupId === g.id).map((p) => ({ id: p.id, name: asLT(p.name) ?? {}, honorific: asLT(p.honorific), kinLabel: asLT(p.kinLabel), isMemorial: p.isMemorial, withFamily: p.withFamily })),
    })),
    venues: c.venues.map((v) => ({ id: v.id, kind: v.kind, name: asLT(v.name) ?? {}, address: asLT(v.address), city: asLT(v.city), mapsUrl: v.mapsUrl, precision: v.precision, note: asLT(v.note) })),
    events: c.events.map((e) => ({ id: e.id, name: asLT(e.name) ?? {}, packKey: e.packKey, date: dateStr(e.date), startTime: timeStr(e.startTime), endTime: timeStr(e.endTime), timePhrase: asLT(e.timePhrase), traditionalDate: asLT(e.traditionalDate), venueId: e.venueId, note: asLT(e.note) })),
    photos: {
      cover: cover ? photoRef(cover) : null,
      gallery: c.media.filter((m) => ready.has(m.id) && m.galleryOrder !== null).sort((a, b) => (a.galleryOrder ?? 0) - (b.galleryOrder ?? 0)).map(photoRef),
    },
  };
}

export async function getForEdit(userId: string, celebrationId: string) {
  await requireRole(userId, celebrationId, ["OWNER", "EDITOR"]);
  const c = await loadCelebration(celebrationId);
  return { celebration: c, source: toSource(c) };
}

// ---- Section saves ----------------------------------------------------------------------------

async function editable(userId: string, id: string) {
  await requireRole(userId, id, ["OWNER", "EDITOR"]);
  const c = await db().celebration.findUnique({ where: { id }, select: { contentLocales: true, type: true, traditionPack: true } });
  if (!c) throw new AppError("NOT_FOUND", "Not found");
  return { ...c, contentLocales: c.contentLocales as Locale[] };
}

export async function saveBasics(userId: string, id: string, baseRevision: number, input: z.input<typeof BasicsInput>) {
  await requireRole(userId, id, ["OWNER", "EDITOR"]);
  const b = parseInput(BasicsInput, input);
  const allowed = customerLocales();
  if (!b.contentLocales.every((l) => allowed.includes(l))) throw invalid("That language is not available yet.");
  assertLocales(b.contentLocales, b.typeLabel);
  return db().$transaction(async (tx) => {
    const rev = await bumpRevision(tx, id, baseRevision);
    const cur = await tx.celebration.findUniqueOrThrow({ where: { id }, select: { designOptions: true } });
    await tx.celebration.update({ where: { id }, data: { type: b.type, typeLabel: b.typeLabel ?? Prisma.DbNull, traditionPack: b.traditionPack, contentLocales: b.contentLocales, primaryLocale: b.primaryLocale, designOptions: { ...(cur.designOptions as object), numerals: b.numerals } } });
    return rev;
  });
}

type PrincipalRow = z.output<typeof PrincipalsInput>["principals"][number];

async function writePrincipals(tx: Tx, celebrationId: string, principals: (Omit<PrincipalRow, "id"> & { id?: string })[]) {
  const existing = await tx.person.findMany({ where: { celebrationId, principalOrder: { not: null } }, select: { id: true, relativeOfId: true, photoId: true } });
  const keep = new Set(principals.map((p) => p.id).filter((x): x is string => !!x && !x.startsWith("new-")));
  for (const id of keep) if (!existing.some((e) => e.id === id)) throw invalid("Unknown person");
  const photos = principals.map((p) => p.photoId).filter((x): x is string => !!x);
  if (photos.length) {
    const ok = await tx.mediaAsset.count({ where: { id: { in: photos }, celebrationId, removedAt: null } });
    if (ok !== new Set(photos).size) throw invalid("Unknown photo");
  }
  // Remove principals (and their parent-line rows) that are gone.
  const gone = existing.filter((e) => !keep.has(e.id));
  if (gone.length) {
    await tx.person.deleteMany({ where: { id: { in: gone.map((g) => g.id) }, celebrationId } });
    const parents = gone.map((g) => g.relativeOfId).filter((x): x is string => !!x);
    if (parents.length) await tx.person.deleteMany({ where: { id: { in: parents }, celebrationId, principalOrder: null, groupId: null } });
  }
  let order = 1;
  for (const p of principals) {
    const prev = p.id && !p.id.startsWith("new-") ? existing.find((e) => e.id === p.id) : undefined;
    let parentId = prev?.relativeOfId ?? null;
    const hasParent = p.parentName && Object.values(p.parentName).some(Boolean);
    if (hasParent) {
      if (parentId) await tx.person.update({ where: { id: parentId }, data: { name: p.parentName! } });
      else parentId = (await tx.person.create({ data: { celebrationId, name: p.parentName!, sortKey: 0 } })).id;
    } else if (parentId) {
      await tx.person.update({ where: { id: prev!.id }, data: { relativeOfId: null } });
      await tx.person.delete({ where: { id: parentId } });
      parentId = null;
    }
    const data = { name: p.name, honorific: p.honorific ?? undefined, roleLabel: p.roleLabel ?? undefined, kinLabel: p.parentKin ?? undefined, relativeOfId: parentId, photoId: p.photoId, principalOrder: order, sortKey: order };
    if (prev) await tx.person.update({ where: { id: prev.id }, data: { ...data, honorific: p.honorific ?? Prisma.DbNull, roleLabel: p.roleLabel ?? Prisma.DbNull, kinLabel: p.parentKin ?? Prisma.DbNull } });
    else await tx.person.create({ data: { celebrationId, ...data } });
    order++;
  }
}

export async function savePrincipals(userId: string, id: string, baseRevision: number, input: z.input<typeof PrincipalsInput>) {
  const c = await editable(userId, id);
  const { principals } = parseInput(PrincipalsInput, input);
  for (const p of principals) assertLocales(c.contentLocales, p.name, p.honorific, p.roleLabel, p.parentName, p.parentKin);
  return db().$transaction(async (tx) => { const rev = await bumpRevision(tx, id, baseRevision); await writePrincipals(tx, id, principals); return rev; });
}

export async function saveFamilies(userId: string, id: string, baseRevision: number, input: z.input<typeof FamiliesInput>) {
  const c = await editable(userId, id);
  const { groups } = parseInput(FamiliesInput, input);
  for (const g of groups) { assertLocales(c.contentLocales, g.label); for (const m of g.members) assertLocales(c.contentLocales, m.name, m.honorific, m.kinLabel); }
  return db().$transaction(async (tx) => {
    const rev = await bumpRevision(tx, id, baseRevision);
    const oldGroups = await tx.familyGroup.findMany({ where: { celebrationId: id }, select: { id: true } });
    const oldMembers = await tx.person.findMany({ where: { celebrationId: id, groupId: { not: null } }, select: { id: true } });
    const known = (list: { id: string }[], x?: string) => !!x && !x.startsWith("new-") && list.some((r) => r.id === x);
    for (const g of groups) { if (g.id && !g.id.startsWith("new-") && !known(oldGroups, g.id)) throw invalid("Unknown family group"); for (const m of g.members) if (m.id && !m.id.startsWith("new-") && !known(oldMembers, m.id)) throw invalid("Unknown person"); }
    const keepMembers = new Set(groups.flatMap((g) => g.members.map((m) => m.id)).filter((x) => known(oldMembers, x)) as string[]);
    await tx.person.deleteMany({ where: { celebrationId: id, groupId: { not: null }, id: { notIn: [...keepMembers] } } });
    const keepGroups = new Set(groups.map((g) => g.id).filter((x) => known(oldGroups, x)) as string[]);
    await tx.familyGroup.deleteMany({ where: { celebrationId: id, id: { notIn: [...keepGroups] } } });
    let gi = 0;
    for (const g of groups) {
      gi++;
      const gid = known(oldGroups, g.id) ? (await tx.familyGroup.update({ where: { id: g.id! }, data: { label: g.label, sortKey: gi } })).id : (await tx.familyGroup.create({ data: { celebrationId: id, label: g.label, sortKey: gi } })).id;
      let mi = 0;
      for (const m of g.members) {
        mi++;
        const data = { name: m.name, honorific: m.honorific ?? Prisma.DbNull, kinLabel: m.kinLabel ?? Prisma.DbNull, isMemorial: m.isMemorial, withFamily: m.withFamily, groupId: gid, sortKey: gi * 1000 + mi };
        if (known(oldMembers, m.id)) await tx.person.update({ where: { id: m.id! }, data });
        else await tx.person.create({ data: { celebrationId: id, ...data } });
      }
    }
    return rev;
  });
}

export async function saveEvents(userId: string, id: string, baseRevision: number, input: z.input<typeof EventsInput>) {
  const c = await editable(userId, id);
  const x = parseInput(EventsInput, input);
  for (const v of x.venues) assertLocales(c.contentLocales, v.name, v.address, v.city, v.note);
  for (const e of x.events) assertLocales(c.contentLocales, e.name, e.timePhrase, e.traditionalDate, e.note);
  return db().$transaction(async (tx) => {
    const rev = await bumpRevision(tx, id, baseRevision);
    const oldVenues = await tx.venue.findMany({ where: { celebrationId: id }, select: { id: true } });
    const oldEvents = await tx.event.findMany({ where: { celebrationId: id }, select: { id: true } });
    const isOld = (list: { id: string }[], v?: string | null) => !!v && !v.startsWith("new-") && list.some((r) => r.id === v);
    for (const v of x.venues) if (!v.id.startsWith("new-") && !isOld(oldVenues, v.id)) throw invalid("Unknown venue");
    for (const e of x.events) if (e.id && !e.id.startsWith("new-") && !isOld(oldEvents, e.id)) throw invalid("Unknown event");
    const venueMap = new Map<string, string>();
    for (const v of x.venues) {
      const data = { kind: v.kind, name: v.name, address: v.address ?? Prisma.DbNull, city: v.city ?? Prisma.DbNull, mapsUrl: v.mapsUrl, precision: v.precision, note: v.note ?? Prisma.DbNull };
      venueMap.set(v.id, isOld(oldVenues, v.id) ? (await tx.venue.update({ where: { id: v.id }, data })).id : (await tx.venue.create({ data: { celebrationId: id, ...data } })).id);
    }
    const keepEvents = x.events.map((e) => e.id).filter((v) => isOld(oldEvents, v)) as string[];
    await tx.event.deleteMany({ where: { celebrationId: id, id: { notIn: keepEvents } } });
    let i = 0;
    for (const e of x.events) {
      i++;
      const data = {
        name: e.name, packKey: e.packKey, date: e.date ? new Date(`${e.date}T00:00:00Z`) : null,
        startTime: e.startTime ? new Date(`1970-01-01T${e.startTime}:00Z`) : null, endTime: e.endTime ? new Date(`1970-01-01T${e.endTime}:00Z`) : null,
        timePhrase: e.timePhrase ?? Prisma.DbNull, traditionalDate: e.traditionalDate ?? Prisma.DbNull, note: e.note ?? Prisma.DbNull,
        venueId: e.venueId ? venueMap.get(e.venueId) ?? null : null, sortKey: i,
      };
      if (isOld(oldEvents, e.id)) await tx.event.update({ where: { id: e.id! }, data });
      else await tx.event.create({ data: { celebrationId: id, ...data } });
    }
    const usedVenues = new Set(venueMap.values());
    await tx.venue.deleteMany({ where: { celebrationId: id, id: { notIn: [...usedVenues] } } });
    return rev;
  });
}

export async function saveWords(userId: string, id: string, baseRevision: number, input: z.input<typeof WordsInput>) {
  const c = await editable(userId, id);
  const w = parseInput(WordsInput, input);
  assertLocales(c.contentLocales, w.invocation, w.title, w.intro, w.blessing, w.letter, w.rsvpNote, w.contact);
  return db().$transaction(async (tx) => {
    const rev = await bumpRevision(tx, id, baseRevision);
    const cur = await tx.celebration.findUniqueOrThrow({ where: { id }, select: { designOptions: true } });
    const content = Object.fromEntries(Object.entries({ invocation: w.invocation, title: w.title, intro: w.intro, blessing: w.blessing, letter: w.letter, rsvpNote: w.rsvpNote, contact: w.contact }).filter(([, v]) => v && Object.keys(v).length));
    await tx.celebration.update({ where: { id }, data: { content, designOptions: { ...(cur.designOptions as object), invocation: w.showInvocation } } });
    return rev;
  });
}

export async function saveDesign(userId: string, id: string, baseRevision: number, input: z.input<typeof DesignInput>) {
  await editable(userId, id);
  const d = parseInput(DesignInput, input);
  return db().$transaction(async (tx) => {
    const rev = await bumpRevision(tx, id, baseRevision);
    const cur = await tx.celebration.findUniqueOrThrow({ where: { id }, select: { designOptions: true } });
    await tx.celebration.update({ where: { id }, data: { designKey: d.designKey, designOptions: { ...(cur.designOptions as object), palette: d.palette, voice: d.voice, ...(d.sections ? { sections: d.sections } : {}), ...(d.order !== undefined ? { order: d.order } : {}) } } });
    return rev;
  });
}

// ---- Duplicate, delete, restore ---------------------------------------------------------------

// Copies the text content into a new draft. Photos are not copied (they belong to the original's
// storage and approval history); the new draft starts without photos.
export async function duplicateCelebration(userId: string, id: string) {
  await requireRole(userId, id);
  const c = await loadCelebration(id);
  const src = toSource(c);
  const count = await db().membership.count({ where: { userId, celebration: { deletedAt: null } } });
  if (count >= LIMITS.celebrationsPerUser) throw new AppError("RATE_LIMITED", `You can have up to ${LIMITS.celebrationsPerUser} celebrations.`);
  return db().$transaction(async (tx) => {
    const n = await tx.celebration.create({
      data: { type: c.type, typeLabel: c.typeLabel ?? undefined, traditionPack: c.traditionPack, contentLocales: c.contentLocales, primaryLocale: c.primaryLocale, designKey: c.designKey, designOptions: c.designOptions ?? {}, content: c.content ?? {}, policyVersion: POLICY_VERSION, createdById: userId, memberships: { create: { userId, role: "OWNER" } } },
    });
    await writePrincipals(tx, n.id, src.principals.map((p) => ({ ...p, id: undefined, photoId: null })));
    let gi = 0;
    for (const g of src.families) {
      gi++;
      const ng = await tx.familyGroup.create({ data: { celebrationId: n.id, label: g.label, sortKey: gi } });
      let mi = 0;
      for (const m of g.members) { mi++; await tx.person.create({ data: { celebrationId: n.id, groupId: ng.id, name: m.name, honorific: m.honorific ?? undefined, kinLabel: m.kinLabel ?? undefined, isMemorial: m.isMemorial, withFamily: m.withFamily, sortKey: gi * 1000 + mi } }); }
    }
    const vmap = new Map<string, string>();
    for (const v of src.venues) vmap.set(v.id, (await tx.venue.create({ data: { celebrationId: n.id, kind: v.kind, name: v.name, address: v.address ?? undefined, city: v.city ?? undefined, mapsUrl: v.mapsUrl, precision: v.precision, note: v.note ?? undefined } })).id);
    let i = 0;
    for (const e of c.events) { i++; await tx.event.create({ data: { celebrationId: n.id, name: e.name ?? {}, packKey: e.packKey, date: e.date, startTime: e.startTime, endTime: e.endTime, timePhrase: e.timePhrase ?? undefined, traditionalDate: e.traditionalDate ?? undefined, note: e.note ?? undefined, venueId: e.venueId ? vmap.get(e.venueId) ?? null : null, sortKey: i } }); }
    await audit({ type: "USER", id: userId }, { action: "celebration.duplicate", targetType: "Celebration", targetId: n.id, meta: { from: id } }, tx);
    return n;
  });
}

// Offline at once: the cached page, the photo copies and the preview image go with it, and a submission
// that is still waiting leaves the review queue. The rows stay for the 30-day restore window.
export async function softDeleteCelebration(userId: string, id: string) {
  await requireRole(userId, id);
  await withCelebrationLock(id, async (tx, c) => {
    if (c.deletedAt) return;
    await tx.celebration.update({ where: { id }, data: { deletedAt: new Date() } });
    if (c.invitation?.pendingVersionId) await tx.invitation.update({ where: { id: c.invitation.id }, data: NO_REVIEW });
    await audit({ type: "USER", id: userId }, { action: "celebration.delete", targetType: "Celebration", targetId: id }, tx);
  });
  await settlePublicState(id);
}

export async function restoreCelebration(userId: string, id: string) {
  await requireRole(userId, id, ["OWNER"], { allowDeleted: true });
  auditCommitted(await withCelebrationLock(id, async (tx, c) => {
    if (!c.deletedAt) return;
    if (Date.now() - c.deletedAt.getTime() > LIMITS.restoreWindowDays * 864e5) throw new AppError("PRECONDITION", "The 30-day restore window has passed.");
    await tx.celebration.update({ where: { id }, data: { deletedAt: null } });
    return audit({ type: "USER", id: userId }, { action: "celebration.restore", targetType: "Celebration", targetId: id }, tx);
  }));
  await settlePublicState(id);
}

export async function listDeleted(userId: string) {
  await requireConsent(userId);
  return db().celebration.findMany({
    where: { memberships: { some: { userId } }, deletedAt: { not: null } },
    select: { id: true, deletedAt: true, typeLabel: true, traditionPack: true, people: { where: { principalOrder: { not: null } }, select: { name: true }, orderBy: { principalOrder: "asc" } } },
    orderBy: { deletedAt: "desc" },
  });
}
