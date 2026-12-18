import { getSession } from "@/src/modules/auth/session.ts";
import { uploadPhoto } from "@/src/modules/media/service.ts";
import { AppError, HTTP_STATUS } from "@/src/lib/errors.ts";
import { LIMITS } from "@/src/lib/limits.ts";

// Local upload path: raw bytes in the request body (?c=<celebrationId>). On Vercel the 4.5 MB
// function body limit applies, so production needs direct-to-Blob client uploads: NOT IMPLEMENTED
// (see IMPLEMENTATION.md, "Media"). Same-origin check guards against cross-site posts.
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return Response.json({ message: "Forbidden" }, { status: 403 });
  const s = await getSession();
  if (!s || s.user.deletionRequestedAt) return Response.json({ message: "Please sign in." }, { status: 401 });
  const c = new URL(req.url).searchParams.get("c") ?? "";
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > LIMITS.uploadMaxBytes) return Response.json({ message: "Photos can be up to 15 MB." }, { status: 413 });
  try {
    const buf = Buffer.from(await req.arrayBuffer());
    const a = await uploadPhoto(s.user.id, c, buf);
    return Response.json({ id: a.id, status: a.status, failureCode: a.failureCode });
  } catch (e) {
    if (e instanceof AppError) return Response.json({ message: e.message }, { status: HTTP_STATUS[e.code] });
    throw e;
  }
}
