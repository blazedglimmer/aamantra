import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSession } from "@/src/modules/auth/session.ts";
import { authorizeBlobUpload, blobUploadCompleted } from "@/src/modules/media/service.ts";
import { blobToken } from "@/src/modules/media/storage.ts";
import { env } from "@/src/lib/env.ts";
import { handle, jsonError } from "@/src/lib/action.ts";
import { AppError } from "@/src/lib/errors.ts";
import { captureError } from "@/src/lib/observability.ts";

// Vercel Blob client-upload endpoint (STORAGE_DRIVER=vercel-blob only). Two events arrive here:
//   - token request from the signed-in browser: authorised by authorizeBlobUpload (one issued key,
//     10-minute token, no overwrite, type and size enforced by the provider);
//   - upload-completed callback from Vercel: signature verified by handleUpload; marks and processes
//     the asset (idempotent). It cannot reach localhost, so the browser also calls completeUpload.
// NOT EXERCISED against the provider (no account; cloud testing not authorised).
export const POST = (req: Request) => handle(req, "media.blob", () => upload(req), jsonError);

async function upload(req: Request) {
  if (env().STORAGE_DRIVER !== "vercel-blob") return Response.json({ message: "Not found" }, { status: 404 });
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return Response.json({ message: "Forbidden" }, { status: 403 });
  let body: HandleUploadBody;
  try { body = (await req.json()) as HandleUploadBody; } catch { return Response.json({ message: "Bad request" }, { status: 400 }); }
  try {
    const result = await handleUpload({
      token: blobToken("private"),
      request: req,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const s = await getSession();
        if (!s || s.user.deletionRequestedAt) throw new AppError("UNAUTHENTICATED", "Please sign in.");
        return authorizeBlobUpload(s.user.id, pathname, clientPayload);
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => { await blobUploadCompleted(blob.pathname, tokenPayload); },
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof AppError) throw e;
    captureError(e, { area: "upload", op: "blob-handle-upload" });
    return Response.json({ message: "Upload could not be started." }, { status: 400 });
  }
}
