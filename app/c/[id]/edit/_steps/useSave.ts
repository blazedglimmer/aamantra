"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ActionResult } from "@/src/lib/errors.ts";
import { useAction } from "../../../../_components/ui";

// Section save with optimistic concurrency: the step keeps the revision it loaded; a stale revision
// comes back as CONFLICT with a "Reload latest" action (D8).
export function useSave<I>(id: string, initialRevision: number, action: (id: string, rev: number, input: I) => Promise<ActionResult<number>>) {
  const router = useRouter();
  const [rev, setRev] = useState(initialRevision);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const a = useAction(action);
  const save = async (input: I, then?: string) => {
    const r = await a.run(id, rev, input);
    if (r.ok) { setRev(r.data); setDirty(false); setSaved(true); if (then) router.push(then); else router.refresh(); }
    return r.ok;
  };
  return { save, pending: a.pending, error: a.error, conflict: a.conflict, dirty, saved, touch: () => { setDirty(true); setSaved(false); } };
}
