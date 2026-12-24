import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/src/modules/auth/session.ts";
import { Logo } from "../../_components/Logo";
import { RestoreAccount } from "../SettingsForms";
import { settings as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.restoreAccount };

export default async function RestorePage() {
  const s = await getSession();
  if (!s) redirect("/sign-in");
  if (!s.user.deletionRequestedAt) redirect("/dashboard");
  const until = new Date(s.user.deletionRequestedAt.getTime() + 30 * 864e5);
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="card space-y-4 p-8">
          <h1 className="text-2xl font-bold">{ui.yourAccountIsScheduledFor}</h1>
          <p className="text-ink-2">{ui.itWillBeDeletedOn} {until.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}{ui.restoreItToKeepYour}</p>
          <RestoreAccount />
        </div>
      </div>
    </main>
  );
}
