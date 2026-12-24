import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminState, getSession } from "@/src/modules/auth/session.ts";
import { SiteHeader } from "../../_components/SiteHeader";
import { Enrol, StepUp } from "./VerifyForms";
import { admin as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.adminVerification };

export default async function VerifyPage() {
  const s = await getSession();
  if (!s) redirect("/sign-in?next=/admin");
  const st = await adminState(s);
  if (st === "not-admin") redirect("/dashboard");
  if (st === "ok") redirect("/admin");
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-12">
        <div className="card p-8">
          <h1 className="text-2xl font-bold">{ui.adminVerification}</h1>
          <div className="mt-6">
            {st === "session-too-old" ? <p className="notice notice-warn">{ui.forSecurityAdminSessionsLast}</p> : st === "needs-enrolment" ? <Enrol /> : <StepUp />}
          </div>
        </div>
      </main>
    </>
  );
}
