import { getSession } from "@/src/modules/auth/session.ts";
import { archiveZip, draftExport, EXPORT_KINDS, publishedExport, qrDownload } from "@/src/modules/exports/service.ts";
import { isLocale } from "@/src/modules/content/locales.ts";
import { AppError, HTTP_STATUS } from "@/src/lib/errors.ts";

// GET /c/<id>/download?what=draft|published|qr|archive&kind=PDF_A5&locale=mr&format=svg
export async function GET(req: Request, ctx: RouteContext<"/c/[id]/download">) {
  const { id } = await ctx.params;
  const s = await getSession();
  if (!s || s.user.deletionRequestedAt) return new Response("Please sign in.", { status: 401 });
  const q = new URL(req.url).searchParams;
  const what = q.get("what");
  const kind = q.get("kind") as (typeof EXPORT_KINDS)[number];
  const locale = q.get("locale") ?? "";
  try {
    let f;
    if (what === "qr") f = await qrDownload(s.user.id, id, q.get("format") === "png" ? "png" : "svg");
    else if (what === "archive") f = await archiveZip(s.user.id, id);
    else {
      if (!EXPORT_KINDS.includes(kind) || !isLocale(locale)) return new Response("Unknown format", { status: 400 });
      f = what === "published" ? await publishedExport(s.user.id, id, kind, locale) : await draftExport(s.user.id, id, kind, locale);
    }
    return new Response(new Uint8Array(f.body), { headers: { "Content-Type": f.contentType, "Content-Disposition": `attachment; filename="${f.filename}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (e) {
    if (e instanceof AppError) return new Response(e.message, { status: HTTP_STATUS[e.code], headers: { "Content-Type": "text/plain; charset=utf-8" } });
    throw e;
  }
}
