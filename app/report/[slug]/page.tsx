import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SLUG_RE } from "@/src/modules/publishing/service.ts";
import { Logo } from "../../_components/Logo";
import { ReportForm } from "./ReportForm";
import { report as ui } from "@/src/ui/text.ts";

export const metadata: Metadata = { title: ui.reportAnInvitation };

export default async function ReportPage({ params }: PageProps<"/report/[slug]">) {
  const { slug } = await params;
  if (!SLUG_RE.test(slug.toLowerCase())) notFound();
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <div className="card p-8">
          <h1 className="text-2xl font-bold">{ui.reportThisInvitation}</h1>
          <p className="mt-2 text-sm text-ink-2">{ui.tellUsIfThisInvitation}</p>
          <div className="mt-6"><ReportForm slug={slug} /></div>
        </div>
      </div>
    </main>
  );
}
