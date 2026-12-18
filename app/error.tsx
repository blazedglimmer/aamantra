"use client";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <p className="text-ink-2">Your saved work is safe. Please try again.</p>
      <button className="btn btn-primary" onClick={reset}>Try again</button>
    </main>
  );
}
