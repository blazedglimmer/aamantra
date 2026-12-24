import type { Metadata } from "next";
import Link from "next/link";
import { requireUserPage } from "@/src/modules/auth/session.ts";
import { SiteHeader } from "../_components/SiteHeader";
import { DeleteAccount, NameForm, SignOutOthers } from "./SettingsForms";
import { settings as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.account };

export default async function SettingsPage() {
  const s = await requireUserPage("/settings", { consent: false });
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold">{ui.account}</h1>
        <section className="card p-6"><h2 className="text-lg font-bold">{ui.email}</h2><p className="mt-1 text-ink-2">{s.user.email}</p></section>
        <section className="card p-6"><h2 className="mb-3 text-lg font-bold">{ui.yourName}</h2><NameForm initial={s.user.name} /></section>
        <section className="card p-6"><h2 className="mb-3 text-lg font-bold">{ui.signedInDevices}</h2><SignOutOthers /></section>
        {s.user.isAdmin && <section className="card p-6"><h2 className="text-lg font-bold">{ui.adminSecurity}</h2><p className="mt-1 text-sm text-ink-2">{ui.twoStepVerification} {s.user.twoFactorEnabled ? "on" : ui.notSetUp}. <Link className="font-semibold text-accent underline" href="/admin/verify">{ui.manage}</Link></p></section>}
        <section className="card border-danger/30 p-6"><h2 className="mb-3 text-lg font-bold">{ui.deleteAccount}</h2><DeleteAccount /></section>
      </main>
    </>
  );
}
