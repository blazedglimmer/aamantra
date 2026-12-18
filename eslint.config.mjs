import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Local runtime data (database, outbox, blobs, scratch output); git-ignored.
    ".data/**",
    // Rendering PoC: experimental code kept separate from the application by directory (single-branch policy).
    "poc/**",
  ]),
]);

export default eslintConfig;
