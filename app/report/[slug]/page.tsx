import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SLUG_RE } from "@/src/modules/publishing/service.ts";
import { Logo } from "../../_components/Logo";
import { ReportForm } from "./ReportForm";

export const metadata: Metadata = { title: "Report an invitation" };

export default async function ReportPage({ params }: PageProps<"/report/[slug]">) {
  const { slug } = await params;
  if (!SLUG_RE.test(slug.toLowerCase())) notFound();
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="card p-8">
          <h1 className="text-2xl font-bold">Report this invitation</h1>
          <p className="mt-2 text-sm text-ink-2">Tell us if this invitation is harmful, misleading, or uses your information without permission. Reports are reviewed by a person.</p>
          <div className="mt-6"><ReportForm slug={slug} /></div>
        </div>
      </div>
    </main>
  );
}
