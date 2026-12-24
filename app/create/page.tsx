import type { Metadata } from "next";
import { env } from "@/src/lib/env.ts";
import { guestAssets } from "@/src/modules/rendering/guest-assets.ts";
import { PACKS } from "@/src/modules/content/packs.ts";
import { offeredDesigns } from "@/src/modules/rendering/designs/registry.ts";
import { customerLocales } from "@/src/modules/celebrations/service.ts";
import { SiteHeader } from "../_components/SiteHeader";
import { LocalBuilder } from "./LocalBuilder";
import { tryBuilder as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.tryTheBuilder };

export default function CreatePage() {
  const opts = Object.fromEntries(Object.values(PACKS).map((p) => [p.key, { roles: p.principalRoles, honorifics: p.honorifics, parentKin: p.parentKin }]));
  return (
    <>
      <SiteHeader variant="marketing" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <p className="eyebrow">{ui.noAccountNeeded}</p>
        <h1 className="mt-2 text-3xl font-bold">{ui.startYourInvitation}</h1>
        <div className="mt-8"><LocalBuilder cssHref={guestAssets().cssHref} available={customerLocales()} opts={opts} designs={offeredDesigns(env().DESIGN_STUDY_ENABLED).map((d) => ({ key: d.key, name: d.name }))} /></div>
      </main>
    </>
  );
}
