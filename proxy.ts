import { NextResponse, type NextRequest } from "next/server";

// Strict CSP with a per-request nonce for the application pages (SECURITY-AND-PRIVACY §4).
// Guest pages, guest assets, review previews and media set their own headers in their handlers.
//
// Signed-out visitors to private pages get a real 307 to sign-in here. With Cache Components the
// page shell is sent before a request-time redirect() runs, so a redirect from the page itself
// would arrive as a 200 with a client-side redirect (Next docs: loading.md, Status codes). This is
// only a cookie-presence check; the page still verifies the session in full.
const PRIVATE = /^\/(dashboard|settings|welcome|admin|c)(\/|$)/;
const OWN_HEADERS = /^\/c\/[^/]+\/(frame|download)$/;
const SESSION_COOKIES = ["aam.session_token", "__Secure-aam.session_token"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if ((request.method === "GET" || request.method === "HEAD") && PRIVATE.test(pathname) && !SESSION_COOKIES.some((c) => request.cookies.has(c))) {
    const to = new URL("/sign-in", request.url);
    to.searchParams.set("next", pathname + search);
    return NextResponse.redirect(to, 307);
  }
  // Route handlers under /c/ that set their own security headers (the framed builder preview, with
  // frame-ancestors 'self'; downloads) must not receive the app CSP, which forbids framing.
  // One ID per request for the logs (src/lib/request-context.ts). Always our own: never the client's.
  const rid = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
  const req = new Headers(request.headers);
  req.set("x-request-id", rid);
  if (OWN_HEADERS.test(pathname)) return NextResponse.next({ request: { headers: req } });
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // Dev only: browsers ignore 'unsafe-inline' when a nonce is present, which blocks the Next.js
    // devtools' un-nonced inline styles. Production keeps the nonce and never gets 'unsafe-inline'.
    dev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    // Direct-to-Blob photo uploads go to the Blob API from the browser (provider origin unverified).
    `connect-src 'self'${process.env.STORAGE_DRIVER === "vercel-blob" ? " https://vercel.com https://*.blob.vercel-storage.com" : ""}`,
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
    "report-uri /api/csp-report",
    "report-to csp",
  ].join("; ");
  req.set("x-nonce", nonce);
  req.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers: req } });
  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("X-Request-Id", rid);
  res.headers.set("Reporting-Endpoints", 'csp="/api/csp-report"');
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|i/|g/|review/|m/|media/|fonts/|_next/static|_next/image|favicon.ico).*)",
      missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }],
    },
  ],
};
