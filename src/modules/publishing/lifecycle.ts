// One place where an invitation changes state, and where its public files follow that state.
//
// Every state change (submit, approve, reject, withdraw, unpublish, republish, link change, takedown,
// lift, celebration deletion and restore, account deletion, legal hold, purge) runs inside
// withCelebrationLock(): it holds the celebration's row lock and re-reads the state under it, so two
// people acting at once are handled one after the other and the second one sees what the first did.
//
// Public files (photo copies and the link-preview image) are made to match the committed state by
// syncPublicFiles(). It is idempotent and reads the current state itself, so whichever caller runs
// last leaves the right result, and the sweeper can repeat it after a crash (docs: DATABASE-DESIGN §7).
import "server-only";
import crypto from "node:crypto";
import { Prisma } from "../../generated/prisma/client.ts";
import { auditedTransaction } from "../../lib/audit.ts";
import { db, type Tx } from "../../lib/db.ts";
import { AppError } from "../../lib/errors.ts";
import { LIMITS } from "../../lib/limits.ts";
import { captureError } from "../../lib/observability.ts";
import { invalidate, tags } from "../../lib/cache-tags.ts";
import { store } from "../media/storage.ts";

const daysFromNow = (d: number) => new Date(Date.now() + d * 864e5);

async function readLocked(tx: Tx, celebrationId: string) {
  const c = await tx.celebration.findUnique({
    where: { id: celebrationId },
    select: {
      id: true, deletedAt: true, legalHoldUntil: true,
      memberships: { where: { role: "OWNER" }, select: { user: { select: { id: true, email: true, deletionRequestedAt: true } } } },
      invitation: { include: { slugs: { where: { status: "ACTIVE" }, select: { slug: true } } } },
    },
  });
  if (!c) throw new AppError("NOT_FOUND", "Not found");
  return c;
}
export type LockedCelebration = Awaited<ReturnType<typeof readLocked>>;

/** Row lock on the celebration. NO KEY UPDATE: rows that merely reference it can still be inserted. */
export async function lockCelebration(tx: Tx, celebrationId: string) {
  await tx.$queryRaw`SELECT "id" FROM "Celebration" WHERE "id" = ${celebrationId}::uuid FOR NO KEY UPDATE`;
  return readLocked(tx, celebrationId);
}

export function withCelebrationLock<T>(celebrationId: string, fn: (tx: Tx, c: LockedCelebration) => Promise<T>, opts: { timeoutMs?: number } = {}) {
  return auditedTransaction(async (tx) => fn(tx, await lockCelebration(tx, celebrationId)), { timeout: opts.timeoutMs ?? 15_000, maxWait: 10_000 });
}

export const onHold = (c: { legalHoldUntil: Date | null }) => !!c.legalHoldUntil && c.legalHoldUntil > new Date();
export const ownerEmails = (c: LockedCelebration) => c.memberships.map((m) => m.user.email);

/** Clears a waiting submission (its version stays as history). */
export const NO_REVIEW = { pendingVersionId: null, reviewState: "NONE" } as const;

// ---- Public files ------------------------------------------------------------------------------------

type Variants = Partial<Record<string, string>>;
const keysOf = (v: unknown) => Object.values((v as Variants | null) ?? {}).filter((k): k is string => !!k);

async function copyToPublic(tx: Tx, asset: { id: string; variants: unknown }) {
  const token = crypto.randomBytes(16).toString("hex"); // unguessable, and reveals no IDs
  const out: Record<string, string> = {};
  for (const w of LIMITS.variantWidths) {
    const src = (asset.variants as Variants | null)?.[`${w}`];
    const body = src ? (await store("private").get(src))?.body : null;
    if (!body) throw new AppError("PRECONDITION", "A photo file is missing.");
    const key = `p/${token}/${w}.webp`;
    await store("public").put(key, body, "image/webp", LIMITS.publicMediaMaxAgeSec);
    out[`${w}`] = key;
  }
  await tx.mediaAsset.update({ where: { id: asset.id }, data: { publicVariants: out } });
}

// Storage calls are slow, so they never run under the row lock: callers for one celebration take turns
// on a separate advisory lock instead.
function withFilesLock<T>(celebrationId: string, fn: (tx: Tx) => Promise<T>) {
  return db().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`public:${celebrationId}`}))`;
    return fn(tx);
  }, { timeout: 120_000, maxWait: 10_000 });
}

/** Before an approval or republish: make sure every photo of the version can be shown. */
export function preparePublicPhotos(celebrationId: string, assetIds: string[]) {
  if (!assetIds.length) return Promise.resolve();
  return withFilesLock(celebrationId, async (tx) => {
    const assets = await tx.mediaAsset.findMany({ where: { id: { in: assetIds }, celebrationId }, select: { id: true, status: true, variants: true, publicVariants: true } });
    if (assets.length !== new Set(assetIds).size || assets.some((a) => a.status !== "READY")) throw new AppError("PRECONDITION", "A photo in this version is not available.");
    for (const a of assets) if (!a.publicVariants) await copyToPublic(tx, a);
  });
}

/** Makes the public store match the committed state: only an online invitation has public files. */
export function syncPublicFiles(celebrationId: string) {
  return withFilesLock(celebrationId, async (tx) => {
    const c = await tx.celebration.findUnique({
      where: { id: celebrationId },
      select: {
        deletedAt: true, media: { select: { id: true, status: true, variants: true, publicVariants: true } },
        invitation: { select: { id: true, status: true, ogStatus: true, liveVersionId: true, liveVersion: { select: { mediaAssetIds: true } } } },
      },
    });
    if (!c) return;
    const inv = c.invitation;
    const online = !c.deletedAt && inv?.status === "PUBLISHED";
    const wanted = new Set(online ? inv!.liveVersion?.mediaAssetIds ?? [] : []);
    for (const m of c.media) {
      const show = wanted.has(m.id) && m.status === "READY";
      if (show && !m.publicVariants) await copyToPublic(tx, m);
      if (!show && m.publicVariants) {
        await store("public").del(keysOf(m.publicVariants));
        await tx.mediaAsset.update({ where: { id: m.id }, data: { publicVariants: Prisma.DbNull } });
      }
    }
    if (!inv) return;
    const previews = await tx.exportArtifact.findMany({ where: { kind: "OG", version: { invitationId: inv.id } }, select: { id: true, versionId: true, storageKey: true, expiresAt: true } });
    if (!online) {
      await store("public").del(previews.map((p) => p.storageKey).filter((k): k is string => !!k));
      await tx.exportArtifact.deleteMany({ where: { id: { in: previews.map((p) => p.id) } } });
      if (inv.ogStatus) await tx.invitation.update({ where: { id: inv.id }, data: { ogStatus: null } });
      return;
    }
    // Links already shared point at the old preview for a while: keep it 90 days after it is replaced.
    for (const p of previews) {
      if (p.versionId !== inv.liveVersionId && !p.expiresAt) await tx.exportArtifact.update({ where: { id: p.id }, data: { expiresAt: daysFromNow(LIMITS.supersededOgTtlDays) } });
      if (p.versionId === inv.liveVersionId && p.expiresAt) await tx.exportArtifact.update({ where: { id: p.id }, data: { expiresAt: null } });
    }
    if (!inv.ogStatus) await tx.invitation.update({ where: { id: inv.id }, data: { ogStatus: "PENDING" } });
  });
}

/**
 * After a state change has committed: drop the cached guest page at once, then make the public files
 * match. Returns false if the files could not be updated now; the page itself is already right, the
 * error is reported, and the sweeper tries again within 10 minutes.
 */
export async function settlePublicState(celebrationId: string): Promise<boolean> {
  const inv = await db().invitation.findUnique({ where: { celebrationId }, select: { id: true, slugs: { where: { slug: { not: null } }, select: { slug: true } } } });
  if (!inv) return true;
  const list = [tags.invitation(inv.id), ...inv.slugs.map((s) => tags.slug(s.slug!))];
  await invalidate(...list);
  let ok = true;
  try { await syncPublicFiles(celebrationId); } catch (e) { ok = false; captureError(e, { area: "storage", op: "public-files" }); }
  await invalidate(...list); // the page may have been cached again while the photos were being copied
  return ok;
}

/** Celebrations whose public files do not match their state (a crash or storage failure). */
export async function findUnsettled(limit = 20) {
  const rows = await db().$queryRaw<{ id: string }[]>`
    SELECT c.id FROM "Celebration" c
    LEFT JOIN "Invitation" i ON i."celebrationId" = c.id
    LEFT JOIN "InvitationVersion" v ON v.id = i."liveVersionId"
    CROSS JOIN LATERAL (SELECT COALESCE(i.status = 'PUBLISHED' AND c."deletedAt" IS NULL, false) AS online) o
    WHERE EXISTS (SELECT 1 FROM "MediaAsset" m WHERE m."celebrationId" = c.id
                  AND (m."publicVariants" IS NOT NULL) <> (o.online AND m.status = 'READY' AND m.id = ANY(v."mediaAssetIds")))
       OR (NOT o.online AND EXISTS (SELECT 1 FROM "ExportArtifact" e JOIN "InvitationVersion" ev ON ev.id = e."versionId" WHERE ev."invitationId" = i.id AND e.kind = 'OG'))
    ORDER BY c."updatedAt" LIMIT ${limit}`;
  return rows.map((r) => r.id);
}
