import type { Metadata } from "next";
import { SiteHeader } from "../_components/SiteHeader";
import { SiteFooter } from "../_components/SiteFooter";
import { legal as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.privacyNoticeDraft };

// ⚖️ DRAFT pending review by counsel (DPDP Act 2023). Not a statement of legal compliance.
export default function Privacy() {
  return (
    <>
      <SiteHeader variant="marketing" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <p className="notice notice-warn">{ui.draftForTheClosedBeta}</p>
        <h1 className="mt-6 text-3xl font-bold">{ui.privacyNotice}</h1>
        <div className="mt-6 space-y-5 leading-relaxed text-ink-2">
          <p><strong className="text-ink">{ui.whatWeCollect}</strong> {ui.yourEmailAddressAndName}</p>
          <p><strong className="text-ink">{ui.guests}</strong> {ui.weDoNotAskGuests}</p>
          <p><strong className="text-ink">{ui.whoCanSeeAnInvitation}</strong> {ui.anyoneWithItsLinkInvitations}</p>
          <p><strong className="text-ink">{ui.photos}</strong> {ui.locationAndCameraInformationIs}</p>
          <p><strong className="text-ink">{ui.howLongWeKeepData}</strong> {ui.youCanDeleteAnInvitation}</p>
          <p><strong className="text-ink">{ui.serviceProviders}</strong> {ui.hostingDatabaseFileStorageAnd}</p>
          <p><strong className="text-ink">{ui.yourRightsAndGrievances}</strong> {ui.contactDetailsForOurGrievance}</p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
