import type { Metadata } from "next";
import Link from "next/link";
import { requireUserPage } from "@/src/modules/auth/session.ts";
import { customerLocales } from "@/src/modules/celebrations/service.ts";
import { SiteHeader } from "../../_components/SiteHeader";
import { NewForm } from "./NewForm";

export const metadata: Metadata = { title: "New invitation" };

export default async function NewPage() {
  await requireUserPage("/c/new");
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <Link href="/dashboard" className="text-sm text-ink-3 hover:text-ink">← My invitations</Link>
        <h1 className="mt-2 text-3xl font-bold">A new invitation</h1>
        <p className="mt-2 text-ink-2">Start with the basics. You can change any of this later.</p>
        <div className="card mt-8 p-6 sm:p-8"><NewForm available={customerLocales()} /></div>
      </main>
    </>
  );
}
