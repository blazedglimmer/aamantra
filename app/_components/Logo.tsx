import Link from "next/link";
import { common as ui } from "@/src/ui/text.ts";

export function Logo({ href = "/", label = ui.aamantraHome, compact = false }: { href?: string; label?: string; compact?: boolean }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5" aria-label={label}>
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
        <rect width="32" height="32" rx="9" className="fill-accent" />
        <path d="M16 6c3.6 4 5.4 7.4 5.4 10.2A5.4 5.4 0 0 1 16 21.6a5.4 5.4 0 0 1-5.4-5.4C10.6 13.4 12.4 10 16 6Z" className="fill-gold-soft" />
        <path d="M9 25.5h14" stroke="#f7ecd6" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className={`font-serif text-xl font-bold tracking-tight text-ink group-hover:text-accent ${compact ? "max-[379px]:hidden" : ""}`}>{ui.aamantra}</span>
    </Link>
  );
}
