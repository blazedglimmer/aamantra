"use server";
import { requireUser } from "@/src/modules/auth/session.ts";
import * as pub from "@/src/modules/publishing/service.ts";
import { renderOg } from "@/src/modules/exports/service.ts";
import { toActionError, type ActionResult } from "@/src/lib/errors.ts";
import { logError } from "@/src/lib/logger.ts";

async function run<T>(fn: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  try { const s = await requireUser(); return { ok: true, data: await fn(s.user.id) }; } catch (e) { return toActionError(e); }
}

export const submitAction = async (id: string, accepted: boolean) => run(async (u) => {
  const r = await pub.submitForReview(u, id, { accepted });
  if (r.state === "LIVE") await renderOg(r.invitationId).catch((e) => logError("og", e));
  return r.state;
});
export const withdrawAction = async (id: string) => run((u) => pub.withdrawSubmission(u, id));
export const unpublishAction = async (id: string) => run((u) => pub.unpublish(u, id));
export const republishAction = async (id: string) => run((u) => pub.republish(u, id));
export const resubmitVersionAction = async (id: string, versionId: string) => run((u) => pub.resubmitVersion(u, id, versionId));
export const changeSlugAction = async (id: string, wanted: string) => run((u) => pub.changeSlug(u, id, String(wanted ?? "")));
export const reviewLinkAction = async (id: string) => run((u) => pub.createReviewLink(u, id));
export const revokeReviewLinksAction = async (id: string) => run((u) => pub.revokeReviewLinks(u, id));
