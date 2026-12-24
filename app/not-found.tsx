import Link from "next/link";
import { Logo } from "./_components/Logo";
import { common as ui } from "@/src/ui/text.ts";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <Logo />
      <h1 className="mt-6 text-3xl font-bold">{ui.pageNotFound}</h1>
      <p className="text-ink-2">{ui.thePageMayHaveMoved}</p>
      <Link href="/" className="btn btn-secondary">{ui.goHome}</Link>
    </main>
  );
}
