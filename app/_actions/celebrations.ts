"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/src/modules/auth/session.ts";
import * as svc from "@/src/modules/celebrations/service.ts";
import { toActionError, type ActionResult } from "@/src/lib/errors.ts";

async function run<T>(fn: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const s = await requireUser();
    return { ok: true, data: await fn(s.user.id) };
  } catch (e) {
    return toActionError(e);
  }
}

export async function createCelebrationAction(input: unknown) {
  const r = await run((u) => svc.createCelebration(u, input as never));
  if (r.ok) redirect(`/c/${r.data.id}/edit/names`);
  return r;
}
export const importDraftAction = async (input: unknown) => run((u) => svc.importLocalDraft(u, input as never));
export const saveBasicsAction = async (id: string, rev: number, input: unknown) => run((u) => svc.saveBasics(u, id, rev, input as never));
export const savePrincipalsAction = async (id: string, rev: number, input: unknown) => run((u) => svc.savePrincipals(u, id, rev, input as never));
export const saveFamiliesAction = async (id: string, rev: number, input: unknown) => run((u) => svc.saveFamilies(u, id, rev, input as never));
export const saveEventsAction = async (id: string, rev: number, input: unknown) => run((u) => svc.saveEvents(u, id, rev, input as never));
export const saveWordsAction = async (id: string, rev: number, input: unknown) => run((u) => svc.saveWords(u, id, rev, input as never));
export const saveDesignAction = async (id: string, rev: number, input: unknown) => run((u) => svc.saveDesign(u, id, rev, input as never));
export const duplicateAction = async (id: string) => run(async (u) => (await svc.duplicateCelebration(u, id)).id);
export const deleteAction = async (id: string) => run((u) => svc.softDeleteCelebration(u, id));
export const restoreAction = async (id: string) => run((u) => svc.restoreCelebration(u, id));
