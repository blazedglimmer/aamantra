import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { adminState, getSession } from "@/src/modules/auth/session.ts";
import { SiteHeader } from "../../_components/SiteHeader";
import { Enrol, StepUp } from "./VerifyForms";

export const metadata: Metadata = { title: "Admin verification" };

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
          <h1 className="text-2xl font-bold">Admin verification</h1>
          <div className="mt-6">
            {st === "session-too-old" ? <p className="notice notice-warn">For security, admin sessions last 12 hours. Please sign out and sign in again.</p> : st === "needs-enrolment" ? <Enrol /> : <StepUp />}
          </div>
        </div>
      </main>
    </>
  );
}
