import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { ui, display, deva } from "./fonts";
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
  return (
    <html lang="en" className={`${ui.variable} ${display.variable} ${deva.variable} h-full`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
