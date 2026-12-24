import Link from "next/link";
import { common as ui } from "@/src/ui/text.ts";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line/70 bg-paper">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>{ui.aamantraClosedBetaInvitationsIn}</p>
        <nav className="flex gap-5" aria-label={ui.legal}>
          <Link href="/privacy" className="hover:text-ink">{ui.privacy}</Link>
          <Link href="/terms" className="hover:text-ink">{ui.terms}</Link>
        </nav>
      </div>
    </footer>
  );
}
