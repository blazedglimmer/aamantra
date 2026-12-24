import Link from "next/link";
import { getSession } from "@/src/modules/auth/session.ts";
import { Logo } from "./Logo";
import { SignOutButton } from "./SignOutButton";
import { common as ui } from "@/src/ui/text.ts";

export async function SiteHeader({ variant = "app" }: { variant?: "app" | "marketing" }) {
  const s = await getSession();
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur supports-[backdrop-filter]:bg-paper/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6">
        <Logo href={s ? "/dashboard" : "/"} label={s ? ui.aamantraMyInvitations : ui.aamantraHome} compact={!!s} />
        <nav className="flex items-center whitespace-nowrap text-sm sm:gap-1" aria-label={ui.main}>
          {s ? (
            <>
              {/* On a phone the logo leads there, and there is no room for both. */}
              <Link href="/dashboard" className="btn btn-ghost btn-sm hidden sm:inline-flex">{ui.myInvitations}</Link>
              {s.user.isAdmin && <Link href="/admin" className="btn btn-ghost btn-sm">{ui.admin}</Link>}
              <Link href="/settings" className="btn btn-ghost btn-sm">{ui.account}</Link>
              <SignOutButton />
            </>
          ) : variant === "marketing" ? (
            <>
              <Link href="/create" className="btn btn-ghost btn-sm hidden sm:inline-flex">{ui.tryIt}</Link>
              <Link href="/sign-in" className="btn btn-primary btn-sm">{ui.signIn}</Link>
            </>
          ) : (
            <Link href="/sign-in" className="btn btn-secondary btn-sm">{ui.signIn}</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
