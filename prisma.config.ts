// Prisma 7 configuration. Migrations use the direct (unpooled) URL of the migration role
// (DATABASE-DESIGN §6, D49). The running application never reads this URL.
import "./scripts/load-env.ts";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL_MIGRATE ?? "" },
});
