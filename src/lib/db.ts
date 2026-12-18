// Prisma client over the pg driver adapter (Prisma 7). Runtime role only (DATABASE_URL, D49).
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { env } from "./env.ts";

const g = globalThis as unknown as { __aamantraPrisma?: PrismaClient; __aamantraDbQueries?: number };

function create() {
  const adapter = new PrismaPg({ connectionString: env().DATABASE_URL, max: 10 });
  const client = new PrismaClient({ adapter });
  // Instrumented query counter: used by the guest-page cache tests (M3: 0 queries on repeat).
  return client.$extends({
    query: {
      async $allOperations({ args, query }) {
        g.__aamantraDbQueries = (g.__aamantraDbQueries ?? 0) + 1;
        return query(args);
      },
    },
  }) as unknown as PrismaClient;
}

export function db(): PrismaClient {
  if (!g.__aamantraPrisma) g.__aamantraPrisma = create();
  return g.__aamantraPrisma;
}

export const dbQueryCount = () => g.__aamantraDbQueries ?? 0;

export type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
export * from "../generated/prisma/enums.ts";
