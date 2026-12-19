import { getSession } from "@/src/modules/auth/session.ts";
import { receiveLocalUpload } from "@/src/modules/media/service.ts";
import { AppError, HTTP_STATUS } from "@/src/lib/errors.ts";
import { LIMITS } from "@/src/lib/limits.ts";

// Local/test receiver for the upload workflow (STORAGE_DRIVER=local only). Accepts bytes only for an
// asset the server initiated, for the signed-in user, once. Body size is enforced while streaming;
// the Content-Type header and file name are ignored (the bytes are sniffed and decoded later).
// With STORAGE_DRIVER=vercel-blob the browser uploads straight to Blob instead (/api/media/blob).
async function readLimited(req: Request, max: number): Promise<Buffer | null> {
  if (!req.body) return Buffer.alloc(0);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > max) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function PUT(req: Request, ctx: RouteContext<"/api/media/upload/[assetId]">) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return Response.json({ message: "Forbidden" }, { status: 403 });
  const s = await getSession();
  if (!s || s.user.deletionRequestedAt) return Response.json({ message: "Please sign in." }, { status: 401 });
  if (Number(req.headers.get("content-length") ?? "0") > LIMITS.uploadMaxBytes) return Response.json({ message: "Photos can be up to 15 MB." }, { status: 413 });
  const { assetId } = await ctx.params;
  try {
    const body = await readLimited(req, LIMITS.uploadMaxBytes);
    if (!body) return Response.json({ message: "Photos can be up to 15 MB." }, { status: 413 });
    await receiveLocalUpload(s.user.id, assetId, body);
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof AppError) return Response.json({ message: e.message }, { status: HTTP_STATUS[e.code] });
    throw e;
  }
}
