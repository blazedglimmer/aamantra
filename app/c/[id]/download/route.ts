import { Readable } from "node:stream";
import { getSession } from "@/src/modules/auth/session.ts";
import { draftExport, EXPORT_KINDS, publishedExport, qrDownload } from "@/src/modules/exports/service.ts";
import { openArchive } from "@/src/modules/exports/archive.ts";
import { isLocale } from "@/src/modules/content/locales.ts";
import { zipStream } from "@/src/lib/zip.ts";
import { handle } from "@/src/lib/action.ts";

export const maxDuration = 120; // two render attempts, or streaming a large archive

const headers = (type: string, filename: string) => ({ "Content-Type": type, "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" });

// GET /c/<id>/download?what=draft|published|qr|archive&kind=PDF_A5&locale=mr&format=svg
export const GET = (req: Request, ctx: RouteContext<"/c/[id]/download">) => handle(req, "download", async () => {
  const { id } = await ctx.params;
  const s = await getSession();
  if (!s || s.user.deletionRequestedAt) return new Response("Please sign in.", { status: 401 });
  const q = new URL(req.url).searchParams;
  const what = q.get("what");
  if (what === "archive") {
    const a = await openArchive(s.user.id, id);
    return new Response(Readable.toWeb(Readable.from(zipStream(a.entries), { objectMode: false })) as ReadableStream<Uint8Array<ArrayBuffer>>, { headers: headers("application/zip", a.filename) });
  }
  if (what === "qr") {
    const f = await qrDownload(s.user.id, id, q.get("format") === "png" ? "png" : "svg");
    return new Response(new Uint8Array(f.body), { headers: headers(f.contentType, f.filename) });
  }
  const kind = q.get("kind") as (typeof EXPORT_KINDS)[number];
  const locale = q.get("locale") ?? "";
  if ((what !== "draft" && what !== "published") || !EXPORT_KINDS.includes(kind) || !isLocale(locale)) return new Response("Unknown format", { status: 400 });
  const f = what === "published" ? await publishedExport(s.user.id, id, kind, locale) : await draftExport(s.user.id, id, kind, locale);
  return new Response(new Uint8Array(f.body), { headers: headers(f.contentType, f.filename) });
});
