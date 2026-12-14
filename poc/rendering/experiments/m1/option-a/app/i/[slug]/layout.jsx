// Option A root layout (under the dynamic segment so <html lang> follows the slug's locale).
import { ASSETS } from '../../../lib/manifest.mjs';
export default async function RootLayout({ children, params }) {
  const { slug } = await params;
  const active = slug.split('-')[1] ?? 'en';
  return (
    <html lang={active} dir="ltr">
      <head>
        <link rel="stylesheet" href={ASSETS.css} />
        <script type="module" src={ASSETS.js} async />
      </head>
      <body>{children}</body>
    </html>
  );
}
