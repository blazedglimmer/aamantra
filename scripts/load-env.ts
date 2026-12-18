// Loads .env.local then .env (if present) without overriding variables already set.
// Used by prisma.config.ts and the scripts in this folder; Next.js loads env files itself.
import fs from "node:fs";

for (const file of [".env.local", ".env"]) {
  if (fs.existsSync(file)) process.loadEnvFile(file);
}
