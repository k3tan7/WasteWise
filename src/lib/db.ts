import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

// Campus dates are stored at local midnight. Use one timezone in local and
// serverless Node runtimes so the same meal is found on every deployment.
process.env.TZ = process.env.WASTEWISE_TIME_ZONE || "Asia/Kolkata";

/**
 * Walk upward from a starting directory to locate `prisma/dev.db` across local
 * builds, monorepos, and Vercel serverless bundles (`/var/task/prisma/dev.db`).
 */
function findBundledDatabase(): string | null {
  const candidates = new Set<string>([
    "/var/task/prisma/dev.db",
    path.join(process.cwd(), "prisma", "dev.db"),
    path.join(process.cwd(), ".next", "server", "prisma", "dev.db"),
    path.resolve("./prisma/dev.db"),
  ]);

  for (const startDir of [process.cwd(), __dirname]) {
    let dir = startDir;
    for (let depth = 0; depth < 8; depth++) {
      candidates.add(path.join(dir, "prisma", "dev.db"));
      candidates.add(path.join(dir, ".next", "server", "prisma", "dev.db"));
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }

  for (const candidate of candidates) {
    try {
      if (existsSync(candidate) && statSync(candidate).size > 0) {
        return candidate;
      }
    } catch {
      // ignore inaccessible candidate paths
    }
  }
  return null;
}

function isServerlessReadOnlyFs(): boolean {
  return Boolean(
    process.env.VERCEL ||
      process.env.VERCEL_ENV ||
      process.env.VERCEL_URL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.NETLIFY,
  );
}

/**
 * Resolve a writable SQLite `file:` URL for both local development and
 * read-only serverless runtimes (Vercel `/var/task` -> writable `/tmp/wastewise.db`).
 *
 * WASTEWISE_SQLITE_DEMO=true explicitly selects the bundled demo database,
 * even if the deployment also has a non-SQLite DATABASE_URL configured.
 * Without that opt-in, incompatible URLs fail rather than being ignored.
 */
function resolveDatabaseUrl(): string {
  const demoOverride = process.env.WASTEWISE_SQLITE_DEMO === "true";
  const rawUrl = demoOverride ? undefined : process.env.DATABASE_URL?.trim();
  const isCustomSqlitePath = Boolean(
    rawUrl &&
      rawUrl.startsWith("file:") &&
      rawUrl !== "file:./dev.db" &&
      rawUrl !== "file:./prisma/dev.db",
  );

  if (rawUrl && !rawUrl.startsWith("file:")) {
    throw new Error("DATABASE_URL must be a SQLite file URL; PostgreSQL is not configured in this version.");
  } else if (isCustomSqlitePath && rawUrl) {
    // Respect explicit custom file paths such as /tmp/... or test DBs if accessible
    const filePath = rawUrl.slice("file:".length);
    if (!isServerlessReadOnlyFs() || filePath.startsWith("/tmp/")) {
      return rawUrl;
    }
  }

  const bundled = findBundledDatabase();
  if (!bundled) {
    console.error("[db] Could not locate bundled prisma/dev.db", {
      cwd: process.cwd(),
      dirname: __dirname,
    });
    return rawUrl && rawUrl.startsWith("file:") ? rawUrl : "file:./prisma/dev.db";
  }

  // Local development and writable hosts use the repository database directly
  if (!isServerlessReadOnlyFs()) {
    return `file:${path.resolve(bundled)}`;
  }

  // Serverless host (Vercel / AWS Lambda): copy bundled DB to writable /tmp/wastewise.db
  const target = path.join("/tmp", "wastewise.db");
  try {
    const bundledStat = statSync(bundled);
    const targetStat = existsSync(target) ? statSync(target) : null;
    const needsCopy =
      !targetStat ||
      targetStat.size < bundledStat.size ||
      targetStat.mtimeMs < bundledStat.mtimeMs;

    if (needsCopy) {
      mkdirSync("/tmp", { recursive: true });
      copyFileSync(bundled, target);
    }
    return `file:${target}`;
  } catch (err) {
    console.error("[db] Could not copy bundled database to /tmp:", err);
    return `file:${bundled}`;
  }
}

const databaseUrl = resolveDatabaseUrl();
process.env.DATABASE_URL = databaseUrl;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    datasources: { db: { url: databaseUrl } },
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
