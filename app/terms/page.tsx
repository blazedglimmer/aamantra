import type { Metadata } from "next";
import { SiteHeader } from "../_components/SiteHeader";
import { SiteFooter } from "../_components/SiteFooter";

export const metadata: Metadata = { title: "Terms (draft)" };

// ⚖️ DRAFT pending review by counsel. Not a statement of legal compliance.
export default function Terms() {
  return (
    <>
      <SiteHeader variant="marketing" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <p className="notice notice-warn">Draft for the closed beta. These terms have not yet been reviewed by a lawyer and may change.</p>
        <h1 className="mt-6 text-3xl font-bold">Terms of use</h1>
        <ol className="mt-6 list-decimal space-y-4 pl-5 leading-relaxed text-ink-2">
          <li>Aamantra is a closed beta offered free of charge, as is, while we test and improve it.</li>
          <li>Only publish invitations for real celebrations, with the agreement of the people named.</li>
          <li>Do not upload photos or text you do not have the right to share, or that is harmful, hateful or misleading.</li>
          <li>We review invitations before they go live and may decline, take down or ask you to change an invitation.</li>
          <li>You can delete your invitations and account at any time.</li>
          <li>Printed output is not yet verified with print shops; check a proof before printing in quantity.</li>
        </ol>
      </main>
      <SiteFooter />
    </>
  );
}
