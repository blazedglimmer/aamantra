import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line/70 bg-paper">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-ink-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>Aamantra · closed beta. Invitations in your family&apos;s language.</p>
        <nav className="flex gap-5" aria-label="Legal">
          <Link href="/privacy" className="hover:text-ink">Privacy</Link>
          <Link href="/terms" className="hover:text-ink">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}
