import Link from "next/link";
import { admin as ui } from "@/src/ui/text.ts";

export function AdminNav({ current }: { current: "queue" | "reports" | "audit" | "system" }) {
  const items = [["queue", "/admin", ui.reviewQueue], ["reports", "/admin/reports", ui.reports], ["audit", "/admin/audit", ui.auditLog], ["system", "/admin/system", ui.system]] as const;
  return (
    <nav className="flex gap-1 rounded-full border border-line bg-card p-1 text-sm" aria-label={ui.admin}>
      {items.map(([k, href, label]) => <Link key={k} href={href} aria-current={current === k ? "page" : undefined} className={`rounded-full px-4 py-1.5 font-semibold ${current === k ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`}>{label}</Link>)}
    </nav>
  );
}
