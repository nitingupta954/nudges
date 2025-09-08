import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    // Lower this on serverless hosts, where every instance opens its own pool
    max: Number(process.env.DATABASE_POOL_MAX) || 10,
  });
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

export const prisma = globalForPrisma.prisma ?? createClient();

// Hot reload re-runs this module; reuse the client instead of leaking connections
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
