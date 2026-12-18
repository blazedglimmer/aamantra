"use server";
import { headers } from "next/headers";
import { createReport } from "@/src/modules/admin/service.ts";
import { hit } from "@/src/lib/rate-limit.ts";
import { hmacHex } from "@/src/lib/crypto.ts";
import { env } from "@/src/lib/env.ts";
import { LIMITS } from "@/src/lib/limits.ts";
import { toActionError, type ActionResult } from "@/src/lib/errors.ts";

export async function reportAction(slug: string, input: { category: string; details?: string; email?: string }): Promise<ActionResult> {
  try {
    const h = await headers();
    const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
    // The IP is used only as a hashed in-memory rate-limit key; it is never stored.
    if (!hit(`report:${hmacHex(env().SLUG_PEPPER, ip)}`, LIMITS.reportsPerIpPerHour, 3600_000)) return { ok: false, code: "RATE_LIMITED", message: "Too many reports. Please try again later." };
    await createReport(String(slug), { category: String(input?.category ?? ""), details: typeof input?.details === "string" ? input.details : undefined, email: typeof input?.email === "string" ? input.email : undefined });
    return { ok: true, data: undefined };
  } catch (e) { return toActionError(e); }
}
