"use client";
import { common as ui } from "@/src/ui/text.ts";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <h1 className="text-3xl font-bold">{ui.somethingWentWrong}</h1>
      <p className="text-ink-2">{ui.yourSavedWorkIsSafe}</p>
      <button className="btn btn-primary" onClick={reset}>{ui.tryAgain}</button>
    </main>
  );
}
