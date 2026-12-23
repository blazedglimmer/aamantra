"use server";
import { headers } from "next/headers";
import { auth } from "@/src/modules/auth/auth.ts";
import { getSession, requireAdmin, setAdminStepUp } from "@/src/modules/auth/session.ts";
import * as pub from "@/src/modules/publishing/service.ts";
import * as admin from "@/src/modules/admin/service.ts";
import { renderOg } from "@/src/modules/exports/service.ts";
import { audit } from "@/src/lib/audit.ts";
import { AppError, toActionError, type ActionResult } from "@/src/lib/errors.ts";
import { captureError } from "@/src/lib/observability.ts";
import { enforce, POLICIES } from "@/src/lib/rate-limit.ts";

async function run<T>(fn: (adminId: string) => Promise<T>): Promise<ActionResult<T>> {
  try { const s = await requireAdmin(); await enforce(POLICIES.adminActionUser, s.user.id); return { ok: true, data: await fn(s.user.id) }; } catch (e) { return toActionError(e); }
}

// TOTP step-up: verified server-side against the signed-in session, then a 12-hour cookie bound to it.
export async function stepUpAction(code: string): Promise<ActionResult> {
  try {
    const s = await getSession();
    if (!s?.user.isAdmin) throw new AppError("FORBIDDEN", "Not allowed.");
    await enforce(POLICIES.totpVerifyUser, s.user.id);
    if (!/^\d{6}$/.test(String(code ?? ""))) throw new AppError("INVALID", "Enter the 6-digit code.");
    try { await auth().api.verifyTOTP({ body: { code: String(code) }, headers: await headers() }); }
    catch { throw new AppError("INVALID", "That code didn't work. Check your authenticator app and try again."); }
    await setAdminStepUp(s.sessionId);
    await audit({ type: "ADMIN", id: s.user.id }, { action: "admin.stepup", targetType: "User", targetId: s.user.id });
    return { ok: true, data: undefined };
  } catch (e) { return toActionError(e); }
}

export const approveAction = async (invitationId: string, versionId: string) => run(async (a) => {
  const r = await pub.approve({ type: "ADMIN", id: a }, invitationId, String(versionId));
  await renderOg(invitationId).catch((e) => captureError(e, { area: "render", op: "og" }));
  return r.slug;
});
export const rejectAction = async (invitationId: string, versionId: string, reason: string) => run((a) => pub.reject(a, invitationId, String(versionId), String(reason ?? "")));
export const takeDownAction = async (invitationId: string, reason: string, legalHold: boolean) => run((a) => pub.takeDown(a, invitationId, String(reason ?? ""), { legalHold: !!legalHold }));
export const liftTakedownAction = async (invitationId: string) => run((a) => pub.restoreFromTakedown(a, invitationId));
export const holdMediaAction = async (assetId: string, reason: string) => run((a) => admin.holdMedia(a, assetId, String(reason ?? "")));
export const resolveReportAction = async (reportId: string, outcome: "ACTIONED" | "DISMISSED") => run((a) => admin.resolveReport(a, reportId, outcome === "ACTIONED" ? "ACTIONED" : "DISMISSED"));
export const legalHoldAction = async (celebrationId: string, on: boolean) => run((a) => admin.setLegalHold(a, celebrationId, !!on));
