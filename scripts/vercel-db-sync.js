const { execSync } = require("child_process");

const dbUrl = process.env.DATABASE_URL || "";
const isPostgres = dbUrl.startsWith("postgresql://") || dbUrl.startsWith("postgres://");
const isLocalhost = dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1");
const shouldSync = process.env.VERCEL === "1" || process.env.SYNC_PRISMA_DB === "1";

if (shouldSync && isPostgres && !isLocalhost) {
  console.log("[vercel-db-sync] Syncing Prisma PostgreSQL schema to Neon...");
  try {
    execSync("npx prisma db push --skip-generate --accept-data-loss", {
      stdio: "inherit",
    });
    console.log("[vercel-db-sync] Neon PostgreSQL schema synced successfully.");
  } catch (err) {
    console.warn("[vercel-db-sync] Warning: prisma db push failed during build:", err?.message || err);
  }
} else {
  console.log("[vercel-db-sync] Skipping remote db push (not a Vercel Postgres build).");
}
