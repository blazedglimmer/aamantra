// `npm run db:migrate`: applies Prisma migrations as the migration role, then the runtime grants (D49).
import "./load-env.ts";
import { migrate } from "./db/cluster.ts";

const u = process.env.DATABASE_URL_MIGRATE;
if (!u) throw new Error("DATABASE_URL_MIGRATE is not set");
await migrate(u);
console.log("Migrations applied and grants refreshed.");
