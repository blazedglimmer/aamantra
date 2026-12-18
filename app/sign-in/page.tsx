import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/src/modules/auth/session.ts";
import { Logo } from "../_components/Logo";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Sign in" };

const safeNext = (n: unknown) => (typeof n === "string" && /^\/(?![/\\])[\w\-/?=&.%]*$/.test(n) ? n : "/dashboard");

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const next = safeNext((await searchParams).next);
  if (await getSession()) redirect(next);
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="card p-8">
          <h1 className="text-2xl font-bold">Sign in</h1>
          <p className="mt-2 text-sm text-ink-2">Aamantra is in a closed beta. Use the email address your invitation was sent to.</p>
          <div className="mt-6"><SignInForm next={next} /></div>
        </div>
      </div>
    </main>
  );
}
