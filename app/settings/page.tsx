import type { Metadata } from "next";
import Link from "next/link";
import { requireUserPage } from "@/src/modules/auth/session.ts";
import { SiteHeader } from "../_components/SiteHeader";
import { DeleteAccount, NameForm, SignOutOthers } from "./SettingsForms";

export const metadata: Metadata = { title: "Account" };

export default async function SettingsPage() {
  const s = await requireUserPage("/settings", { consent: false });
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold">Account</h1>
        <section className="card p-6"><h2 className="text-lg font-bold">Email</h2><p className="mt-1 text-ink-2">{s.user.email}</p></section>
        <section className="card p-6"><h2 className="mb-3 text-lg font-bold">Your name</h2><NameForm initial={s.user.name} /></section>
        <section className="card p-6"><h2 className="mb-3 text-lg font-bold">Signed-in devices</h2><SignOutOthers /></section>
        {s.user.isAdmin && <section className="card p-6"><h2 className="text-lg font-bold">Admin security</h2><p className="mt-1 text-sm text-ink-2">Two-step verification: {s.user.twoFactorEnabled ? "on" : "not set up"}. <Link className="font-semibold text-accent underline" href="/admin/verify">Manage</Link></p></section>}
        <section className="card border-danger/30 p-6"><h2 className="mb-3 text-lg font-bold">Delete account</h2><DeleteAccount /></section>
      </main>
    </>
  );
}
