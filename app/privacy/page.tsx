import type { Metadata } from "next";
import { SiteHeader } from "../_components/SiteHeader";
import { SiteFooter } from "../_components/SiteFooter";

export const metadata: Metadata = { title: "Privacy notice (draft)" };

// ⚖️ DRAFT pending review by counsel (DPDP Act 2023). Not a statement of legal compliance.
export default function Privacy() {
  return (
    <>
      <SiteHeader variant="marketing" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <p className="notice notice-warn">Draft for the closed beta. This notice has not yet been reviewed by a lawyer and may change.</p>
        <h1 className="mt-6 text-3xl font-bold">Privacy notice</h1>
        <div className="mt-6 space-y-5 leading-relaxed text-ink-2">
          <p><strong className="text-ink">What we collect.</strong> Your email address and name; the details you add to an invitation (names, events, places, wording and photos); a record of the terms you accepted; and basic security logs.</p>
          <p><strong className="text-ink">Guests.</strong> We do not ask guests for any information and do not use tracking cookies, analytics scripts or advertising. We count page views and shares as totals only.</p>
          <p><strong className="text-ink">Who can see an invitation.</strong> Anyone with its link. Invitations are not listed and ask search engines not to index them. You choose how much of an address is shown.</p>
          <p><strong className="text-ink">Photos.</strong> Location and camera information is removed from every photo. Photos become visible to guests only after our team approves the invitation.</p>
          <p><strong className="text-ink">How long we keep data.</strong> You can delete an invitation or your account at any time; deleted data is removed after 30 days unless we must keep it to deal with a legal request.</p>
          <p><strong className="text-ink">Service providers.</strong> Hosting, database, file storage and email delivery providers process data on our behalf. The final list will be published before launch.</p>
          <p><strong className="text-ink">Your rights and grievances.</strong> Contact details for our grievance officer will be published before the public launch.</p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
