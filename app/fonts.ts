import localFont from "next/font/local";

// UI fonts are our own OFL static files (no third-party font CDN; no requests leave the origin).
export const ui = localFont({ src: [{ path: "../public/fonts/NotoSans-Regular.ttf", weight: "400" }, { path: "../public/fonts/NotoSans-Bold.ttf", weight: "700" }], variable: "--font-ui", display: "swap" });
export const display = localFont({ src: [{ path: "../public/fonts/NotoSerif-Regular.ttf", weight: "400" }, { path: "../public/fonts/NotoSerif-Bold.ttf", weight: "700" }], variable: "--font-display", display: "swap" });
export const deva = localFont({ src: [{ path: "../public/fonts/Mukta-Regular.ttf", weight: "400" }, { path: "../public/fonts/Mukta-Bold.ttf", weight: "700" }], variable: "--font-deva", display: "swap", preload: false });
