"use server";
import { redirect } from "next/navigation";
import { getSession, requireUser } from "@/src/modules/auth/session.ts";
import * as account from "@/src/modules/auth/account.ts";
import { toActionError, type ActionResult } from "@/src/lib/errors.ts";

export async function consentAction(input: { terms: boolean; privacy: boolean; age: boolean; name?: string; languageInterest?: string[] }): Promise<ActionResult> {
  try {
    const s = await requireUser();
    await account.recordConsents(s.user.id, { terms: !!input.terms, privacy: !!input.privacy, age: !!input.age, name: typeof input.name === "string" ? input.name : undefined, languageInterest: input.languageInterest });
    return { ok: true, data: undefined };
  } catch (e) { return toActionError(e); }
}

export async function updateNameAction(name: string): Promise<ActionResult> {
  try { const s = await requireUser(); await account.updateName(s.user.id, String(name ?? "")); return { ok: true, data: undefined }; } catch (e) { return toActionError(e); }
}

export async function deleteAccountAction(confirm: string): Promise<ActionResult> {
  try {
    const s = await requireUser();
    if (confirm.trim().toLowerCase() !== "delete") return { ok: false, code: "INVALID", message: 'Type "delete" to confirm.' };
    await account.requestDeletion(s.user.id, s.user.email);
  } catch (e) { return toActionError(e); }
  redirect("/?deleted=1");
}

export async function restoreAccountAction(): Promise<ActionResult> {
  try {
    const s = await getSession();
    if (!s) return { ok: false, code: "UNAUTHENTICATED", message: "Please sign in again." };
    await account.restoreAccount(s.user.id);
  } catch (e) { return toActionError(e); }
  redirect("/dashboard");
}
