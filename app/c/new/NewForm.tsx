"use client";
import { useState } from "react";
import type { Locale } from "@/src/modules/content/locales.ts";
import { createCelebrationAction } from "../../_actions/celebrations";
import { ErrorNote, Spinner, useAction } from "../../_components/ui";
import { BasicsFields } from "../[id]/edit/_steps/BasicsStep";
import { builder as ui } from "@/src/ui/text.ts";

export function NewForm({ available }: { available: Locale[] }) {
  const [v, setV] = useState({ type: "WEDDING" as const as "WEDDING" | "ENGAGEMENT" | "CUSTOM", typeLabel: null as Record<string, string> | null, traditionPack: "mr-wedding@1", contentLocales: available.includes("mr") ? (["mr", "en"] as Locale[]) : [available[0]], primaryLocale: (available.includes("mr") ? "mr" : available[0]) as Locale, numerals: "native" as "native" | "latin" });
  const a = useAction(createCelebrationAction);
  return (
    <div>
      <BasicsFields v={v} set={setV} available={available} />
      <div className="mt-6"><ErrorNote error={a.error} /></div>
      <div className="mt-8 flex justify-end"><button className="btn btn-primary px-6 py-3" disabled={a.pending} onClick={() => a.run(v)}>{a.pending && <Spinner />}{ui.createInvitation}</button></div>
    </div>
  );
}
