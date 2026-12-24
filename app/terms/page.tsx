import type { Metadata } from "next";
import { SiteHeader } from "../_components/SiteHeader";
import { SiteFooter } from "../_components/SiteFooter";
import { legal as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.termsDraft };

// ⚖️ DRAFT pending review by counsel. Not a statement of legal compliance.
export default function Terms() {
  return (
    <>
      <SiteHeader variant="marketing" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <p className="notice notice-warn">{ui.draftForTheClosedBetaThese}</p>
        <h1 className="mt-6 text-3xl font-bold">{ui.termsOfUse}</h1>
        <ol className="mt-6 list-decimal space-y-4 pl-5 leading-relaxed text-ink-2">
          <li>{ui.aamantraIsAClosedBeta}</li>
          <li>{ui.onlyPublishInvitationsForReal}</li>
          <li>{ui.doNotUploadPhotosOr}</li>
          <li>{ui.weReviewInvitationsBeforeThey}</li>
          <li>{ui.youCanDeleteYourInvitations}</li>
          <li>{ui.printedOutputIsNotYet}</li>
        </ol>
      </main>
      <SiteFooter />
    </>
  );
}
