import Link from "next/link";

export function AdminNav({ current }: { current: "queue" | "reports" | "audit" | "system" }) {
  const items = [["queue", "/admin", "Review queue"], ["reports", "/admin/reports", "Reports"], ["audit", "/admin/audit", "Audit log"], ["system", "/admin/system", "System"]] as const;
  return (
    <nav className="flex gap-1 rounded-full border border-line bg-card p-1 text-sm" aria-label="Admin">
      {items.map(([k, href, label]) => <Link key={k} href={href} aria-current={current === k ? "page" : undefined} className={`rounded-full px-4 py-1.5 font-semibold ${current === k ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`}>{label}</Link>)}
    </nav>
  );
}
