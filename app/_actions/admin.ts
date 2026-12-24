"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/src/modules/auth/auth.ts";
import { adminState, getSession, requireAdmin, setAdminStepUp } from "@/src/modules/auth/session.ts";
import * as pub from "@/src/modules/publishing/service.ts";
import * as admin from "@/src/modules/admin/service.ts";
import { renderOg } from "@/src/modules/exports/service.ts";
import { audit } from "@/src/lib/audit.ts";
import { AppError, type ActionResult } from "@/src/lib/errors.ts";
import { action } from "@/src/lib/action.ts";
import { captureError, recordFailure } from "@/src/lib/observability.ts";
import { enforce, POLICIES } from "@/src/lib/rate-limit.ts";

async function run<T>(fn: (adminId: string) => Promise<T>): Promise<ActionResult<T>> {
  return action(async () => { const s = await requireAdmin(); await enforce(POLICIES.adminActionUser, s.user.id); return fn(s.user.id); });
}

// Checks an authenticator code, or a one-time backup code, for the signed-in admin. The only place
// second-factor codes are verified: limited per user, and closed over HTTP.
async function verifySecondFactor(userId: string, input: string): Promise<"totp" | "backup"> {
  await enforce(POLICIES.totpVerifyUser, userId);
  const code = String(input ?? "").trim();
  const backup = /^[A-Za-z0-9]{5}-[A-Za-z0-9]{5}$/.test(code);
  if (!backup && !/^\d{6}$/.test(code)) throw new AppError("INVALID", "Enter the 6-digit code from your app, or a backup code.");
  try {
    if (backup) await auth().api.verifyBackupCode({ body: { code, disableSession: true }, headers: await headers() });
    else await auth().api.verifyTOTP({ body: { code }, headers: await headers() });
  } catch { recordFailure("auth", "second_factor_failed", { method: backup ? "backup" : "totp" }); throw new AppError("INVALID", "That code didn't work. Check your authenticator app and try again."); }
  return backup ? "backup" : "totp";
}

// Finishes enrolment: the first correct code switches two-step verification on.
export async function confirmEnrolmentAction(code: string): Promise<ActionResult> {
  return action(async () => {
    const s = await getSession();
    if ((await adminState(s)) !== "needs-enrolment") throw new AppError("FORBIDDEN", "Not allowed.");
    if (!/^\d{6}$/.test(String(code ?? ""))) throw new AppError("INVALID", "Enter the 6-digit code.");
    await verifySecondFactor(s!.user.id, code);
    await audit({ type: "ADMIN", id: s!.user.id }, { action: "admin.2fa_enrolled", targetType: "User", targetId: s!.user.id });
    return undefined;
  });
}

// Step-up: verified server-side against the signed-in session, then a 12-hour cookie bound to it.
export async function stepUpAction(code: string): Promise<ActionResult> {
  return action(async () => {
    const s = await getSession();
    if ((await adminState(s)) !== "needs-stepup") throw new AppError("FORBIDDEN", "Not allowed. Please sign in again.");
    const method = await verifySecondFactor(s!.user.id, code);
    await setAdminStepUp(s!.sessionId);
    await audit({ type: "ADMIN", id: s!.user.id }, { action: "admin.stepup", targetType: "User", targetId: s!.user.id, meta: { method } });
    return undefined;
  });
}

// A decision returns to the queue from here, not from the browser: it also refreshes the open page, which
// removes the decision panel, and a navigation started by that panel could be lost with it.
export async function approveAction(invitationId: string, versionId: string) {
  const r = await run(async (a) => {
    await pub.approve({ type: "ADMIN", id: a }, invitationId, String(versionId));
    await renderOg(invitationId).catch((e) => captureError(e, { area: "render", op: "og" }));
  });
  if (r.ok) redirect("/admin");
  return r;
}
export async function rejectAction(invitationId: string, versionId: string, reason: string) {
  const r = await run((a) => pub.reject(a, invitationId, String(versionId), String(reason ?? "")));
  if (r.ok) redirect("/admin");
  return r;
}
// A takedown needs a fresh code, not only the 12-hour step-up (SECURITY-AND-PRIVACY §2).
export const takeDownAction = async (invitationId: string, reason: string, code: string) => run(async (a) => { await verifySecondFactor(a, code); return pub.takeDown(a, invitationId, String(reason ?? "")); });
export const liftTakedownAction = async (invitationId: string) => run((a) => pub.restoreFromTakedown(a, invitationId));
export const holdMediaAction = async (assetId: string, reason: string) => run((a) => admin.holdMedia(a, assetId, String(reason ?? "")));
export const resolveReportAction = async (reportId: string, outcome: "ACTIONED" | "DISMISSED") => run((a) => admin.resolveReport(a, reportId, outcome === "ACTIONED" ? "ACTIONED" : "DISMISSED"));
export const legalHoldAction = async (celebrationId: string, on: boolean) => run((a) => admin.setLegalHold(a, celebrationId, !!on));
