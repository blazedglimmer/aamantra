// Local Chromium launcher (Playwright's pinned Chrome for Testing build).
// Host A (Vercel + @sparticuz/chromium) and host B (Browser Run) use their own Chromium; see report.
import { chromium } from 'playwright';
export async function launch(opts = {}) {
  return chromium.launch({ args: ['--font-render-hinting=none', '--disable-lcd-text', '--force-color-profile=srgb'], ...opts });
}
