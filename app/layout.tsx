import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { guestAssets } from "@/src/modules/rendering/guest-assets.ts";
import { WEB_FONT_FILES, WEB_FONT_URL_BASE } from "@/src/modules/rendering/fonts.ts";
import "./globals.css";

// Every app page is rendered per request: the CSP nonce set by proxy.ts must reach Next's scripts,
// and a prerendered static shell could not carry it. The guest page (/i/*) is a separate cached
// Route Handler with its own strict CSP and is not affected.
export const instant = false;

export const metadata: Metadata = {
  title: { default: "Aamantra — invitations in your family's language", template: "%s · Aamantra" },
  description: "Beautiful wedding and celebration invitations in Marathi and English, shared by link, QR and print.",
  robots: { index: false, follow: false }, // closed beta: nothing is indexed
};

export const viewport: Viewport = { themeColor: "#fbf7f1", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await headers(); // opt into dynamic rendering (nonce)
  const a = guestAssets();
  // UI text is English (L3): preload only the Latin body faces. Others load on demand (unicode-range).
  const preload = WEB_FONT_FILES.filter((f) => f.family === "Aam Sans" && f.subset === "latin");
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="stylesheet" href={a.fontsHref} />
        {preload.map((f) => <link key={f.file} rel="preload" as="font" type="font/woff2" crossOrigin="anonymous" href={`${WEB_FONT_URL_BASE}${f.file}?v=${f.sha256.slice(0, 10)}`} />)}
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
