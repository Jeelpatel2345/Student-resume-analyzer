import { PrismaClient } from "@prisma/client";

const rawDbUrl = process.env.DATABASE_URL || "";
export const hasValidPostgresUrl =
  rawDbUrl.startsWith("postgresql://") || rawDbUrl.startsWith("postgres://");

if (!hasValidPostgresUrl) {
  // Ensure PrismaClient instantiation during Next.js static build does not throw P1012
  process.env.DATABASE_URL =
    "postgresql://postgres:postgres@localhost:5432/neondb?sslmode=require";
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  pgReachable?: boolean;
  pgCheckedAt?: number;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Checks whether a live PostgreSQL database is configured and reachable.
 * Caches result for 30s to avoid repeated connection probes per request.
 */
export async function isPostgresAvailable(): Promise<boolean> {
  if (!hasValidPostgresUrl) return false;
  const now = Date.now();
  if (
    typeof globalForPrisma.pgReachable === "boolean" &&
    globalForPrisma.pgCheckedAt &&
    now - globalForPrisma.pgCheckedAt < 30_000
  ) {
    return globalForPrisma.pgReachable;
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    globalForPrisma.pgReachable = true;
    globalForPrisma.pgCheckedAt = now;
    return true;
  } catch {
    globalForPrisma.pgReachable = false;
    globalForPrisma.pgCheckedAt = now;
    return false;
  }
}
