import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNext } from "@/src/lib/safe-next.ts";
import { getSession } from "@/src/modules/auth/session.ts";
import { adminReady } from "@/src/modules/auth/setup.ts";
import { Logo } from "../_components/Logo";
import { SignInForm } from "./SignInForm";
import { signIn as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.signIn };


export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const next = safeNext((await searchParams).next);
  const [s, open] = await Promise.all([getSession(), adminReady()]);
  if (s && (open || s.user.isAdmin)) redirect(next);
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="card p-8">
          <h1 className="text-2xl font-bold">{ui.signIn}</h1>
          {!open && <p className="notice notice-warn mt-4">{ui.notOpenYet}</p>}
          <p className="mt-2 text-sm text-ink-2">{ui.aamantraIsInAClosed}</p>
          <div className="mt-6"><SignInForm next={next} /></div>
        </div>
      </div>
    </main>
  );
}
