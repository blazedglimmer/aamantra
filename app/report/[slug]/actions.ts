"use server";
import { headers } from "next/headers";
import { createReport } from "@/src/modules/admin/service.ts";
import { clientIp, enforce, POLICIES } from "@/src/lib/rate-limit.ts";
import { toActionError, type ActionResult } from "@/src/lib/errors.ts";

export async function reportAction(slug: string, input: { category: string; details?: string; email?: string }): Promise<ActionResult> {
  try {
    // The address is used only inside an HMAC rate-limit key (shared store); it is never stored.
    await enforce(POLICIES.reportIp, clientIp(await headers()), "Too many reports. Please try again later.");
    await createReport(String(slug), { category: String(input?.category ?? ""), details: typeof input?.details === "string" ? input.details : undefined, email: typeof input?.email === "string" ? input.email : undefined });
    return { ok: true, data: undefined };
  } catch (e) { return toActionError(e); }
}
