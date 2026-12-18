import Link from "next/link";
import { Logo } from "./_components/Logo";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <Logo />
      <h1 className="mt-6 text-3xl font-bold">Page not found</h1>
      <p className="text-ink-2">The page may have moved, or the link may be incomplete.</p>
      <Link href="/" className="btn btn-secondary">Go home</Link>
    </main>
  );
}
