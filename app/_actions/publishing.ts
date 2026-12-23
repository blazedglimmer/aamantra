"use server";
import { requireUser } from "@/src/modules/auth/session.ts";
import * as pub from "@/src/modules/publishing/service.ts";
import { renderOg } from "@/src/modules/exports/service.ts";
import { archivePlan, prepareArchiveFile } from "@/src/modules/exports/archive.ts";
import { EXPORT_KINDS, type ExportKind } from "@/src/modules/exports/kinds.ts";
import { isLocale } from "@/src/modules/content/locales.ts";
import { AppError, type ActionResult } from "@/src/lib/errors.ts";
import { action } from "@/src/lib/action.ts";
import { captureError } from "@/src/lib/observability.ts";

async function run<T>(fn: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  return action(async () => fn((await requireUser()).user.id));
}

const og = (invitationId: string) => renderOg(invitationId).catch((e) => captureError(e, { area: "render", op: "og" }));

export const submitAction = async (id: string, accepted: boolean) => run(async (u) => {
  const r = await pub.submitForReview(u, id, { accepted });
  if (r.state === "LIVE") await og(r.invitationId);
  return r.state;
});
export const archivePlanAction = async (id: string) => run((u) => archivePlan(u, String(id)));
export const prepareArchiveFileAction = async (id: string, kind: string, locale: string) => run(async (u) => {
  if (!(EXPORT_KINDS as readonly string[]).includes(kind) || !isLocale(locale)) throw new AppError("INVALID", "Unknown format");
  await prepareArchiveFile(u, String(id), kind as ExportKind, locale);
});
export const withdrawAction = async (id: string) => run((u) => pub.withdrawSubmission(u, id));
export const unpublishAction = async (id: string) => run((u) => pub.unpublish(u, id));
export const republishAction = async (id: string) => run(async (u) => { await og((await pub.republish(u, id)).invitationId); });
export const resubmitVersionAction = async (id: string, versionId: string, accepted: boolean) => run((u) => pub.resubmitVersion(u, id, String(versionId), { accepted: accepted === true }));
export const changeSlugAction = async (id: string, wanted: string) => run((u) => pub.changeSlug(u, id, String(wanted ?? "")));
export const reviewLinkAction = async (id: string) => run((u) => pub.createReviewLink(u, id));
export const revokeReviewLinksAction = async (id: string) => run((u) => pub.revokeReviewLinks(u, id));
