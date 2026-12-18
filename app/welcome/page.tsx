import type { Metadata } from "next";
import { requireUserPage } from "@/src/modules/auth/session.ts";
import { hasCurrentConsents } from "@/src/modules/auth/account.ts";
import { Logo } from "../_components/Logo";
import { WelcomeFlow } from "./WelcomeFlow";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const s = await requireUserPage("/welcome");
  const n = (await searchParams).next;
  const next = typeof n === "string" && /^\/(?![/\\])/.test(n) ? n : "/dashboard";
  const needsConsent = !(await hasCurrentConsents(s.user.id));
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="card p-8">
          <h1 className="text-2xl font-bold">{needsConsent ? "Welcome to Aamantra" : "Welcome back"}</h1>
          <div className="mt-6"><WelcomeFlow needsConsent={needsConsent} next={next} name={s.user.name} /></div>
        </div>
      </div>
    </main>
  );
}
