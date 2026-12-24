// The one wrapper around Server Actions and route handlers: correlation ID, error mapping, no leaks.
import "server-only";
import { headers } from "next/headers";
import { AppError, HTTP_STATUS, toActionError, type ActionResult } from "./errors.ts";
import { REQUEST_ID_HEADER, requestIdFrom, withRequestId } from "./request-context.ts";
import { timed } from "./metrics.ts";

/** Runs a Server Action body. Expected errors become a message; unexpected ones a message with a reference. */
export async function action<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  const rid = requestIdFrom(await headers());
  return withRequestId(rid, async () => { try { return { ok: true as const, data: await fn() }; } catch (e) { return toActionError(e); } });
}

/** Runs a route handler body: AppErrors become their HTTP status; other errors reach onRequestError. */
export async function handle(req: Request, name: string, fn: () => Promise<Response>, onError: (e: AppError) => Response = plainError): Promise<Response> {
  const rid = requestIdFrom(req.headers);
  return withRequestId(rid, async () => {
    const res = await timed("http.route", { route: name }, async () => { try { return await fn(); } catch (e) { if (e instanceof AppError) return onError(e); throw e; } });
    try { res.headers.set("X-Request-Id", rid); } catch { /* immutable headers (redirects) */ }
    return res;
  });
}
export const plainError = (e: AppError) => new Response(e.message, { status: HTTP_STATUS[e.code], headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
export const jsonError = (e: AppError) => Response.json({ message: e.message }, { status: HTTP_STATUS[e.code], headers: { "Cache-Control": "no-store" } });
/** For private files shown inside a page: only a missing consent is explained, everything else is "not found". */
export const hiddenError = (e: AppError) => (e.code === "PRECONDITION" ? plainError(e) : new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } }));
export { REQUEST_ID_HEADER };
