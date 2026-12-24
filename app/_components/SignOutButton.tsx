"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/src/client/auth-client.ts";
import { common as ui } from "@/src/ui/text.ts";

export function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={async () => { setBusy(true); await authClient.signOut(); router.push("/"); router.refresh(); }}>
      {ui.signOut}
    </button>
  );
}
