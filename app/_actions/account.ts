"use server";
import { redirect } from "next/navigation";
import { getSession, requireUser } from "@/src/modules/auth/session.ts";
import * as account from "@/src/modules/auth/account.ts";
import { AppError, type ActionResult } from "@/src/lib/errors.ts";
import { action } from "@/src/lib/action.ts";

// The account pages work without the current consents: a person must always be able to leave.
const me = async () => (await requireUser({ consent: false }));

export async function consentAction(input: { terms: boolean; privacy: boolean; age: boolean; name?: string; languageInterest?: string[] }): Promise<ActionResult> {
  return action(async () => { await account.recordConsents((await me()).user.id, { terms: input?.terms === true, privacy: input?.privacy === true, age: input?.age === true, name: typeof input?.name === "string" ? input.name : undefined, languageInterest: input?.languageInterest }); return undefined; });
}

export async function updateNameAction(name: string): Promise<ActionResult> {
  return action(async () => { await account.updateName((await me()).user.id, String(name ?? "")); return undefined; });
}

export async function signOutOthersAction(): Promise<ActionResult<number>> {
  return action(async () => { const s = await me(); return account.signOutOtherSessions(s.user.id, s.sessionId); });
}

export async function deleteAccountAction(confirm: string): Promise<ActionResult> {
  const r = await action(async () => {
    const s = await me();
    if (String(confirm ?? "").trim().toLowerCase() !== "delete") throw new AppError("INVALID", 'Type "delete" to confirm.');
    await account.requestDeletion(s.user.id, s.user.email);
    return undefined;
  });
  if (!r.ok) return r;
  redirect("/?deleted=1");
}

export async function restoreAccountAction(): Promise<ActionResult> {
  const r = await action(async () => {
    const s = await getSession();
    if (!s) throw new AppError("UNAUTHENTICATED", "Please sign in again.");
    await account.restoreAccount(s.user.id);
    return undefined;
  });
  if (!r.ok) return r;
  redirect("/dashboard");
}
