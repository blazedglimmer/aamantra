"use client";
import { useRouter } from "next/navigation";
import { resolveReportAction } from "../../_actions/admin";
import { useAction } from "../../_components/ui";
import { admin as ui } from "@/src/ui/text.ts";

export function ResolveButtons({ id }: { id: string }) {
  const router = useRouter();
  const a = useAction(resolveReportAction);
  return (
    <span className="flex gap-2">
      <button className="btn btn-secondary btn-sm" disabled={a.pending} onClick={async () => { const r = await a.run(id, "ACTIONED"); if (r.ok) router.refresh(); }}>{ui.actioned}</button>
      <button className="btn btn-ghost btn-sm" disabled={a.pending} onClick={async () => { const r = await a.run(id, "DISMISSED"); if (r.ok) router.refresh(); }}>{ui.dismiss}</button>
    </span>
  );
}
