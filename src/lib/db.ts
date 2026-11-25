import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

/**
 * Locate the bundled SQLite database across local and serverless Next.js paths.
 */
function findBundledDatabase(): string | null {
  const candidates = [
    path.join(process.cwd(), "prisma", "dev.db"),
    path.join(process.cwd(), ".next", "server", "prisma", "dev.db"),
    path.resolve("./prisma/dev.db"),
    path.join(__dirname, "..", "..", "prisma", "dev.db"),
    path.join(__dirname, "..", "prisma", "dev.db"),
    path.join(__dirname, "prisma", "dev.db"),
  ];
  for (const c of candidates) {
    try {
      if (existsSync(c) && statSync(c).size > 0) return c;
    } catch {
      // ignore candidate error
    }
  }
  return null;
}

function isServerlessReadOnlyFs(): boolean {
  return Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY);
}

/**
 * SQLite lives in a file, which serverless hosts (Vercel) do not provide:
 * the deployment filesystem is read-only and each function invocation only gets
 * a writable `/tmp`.
 *
 * Fix: on serverless, copy the bundled demo database from the build into /tmp
 * once per instance and point Prisma at the writable copy.
 */
function resolveDatabaseUrl(): string {
  const rawUrl = process.env.DATABASE_URL;
  if (rawUrl && !rawUrl.startsWith("file:")) return rawUrl;

  const bundled = findBundledDatabase();
  const fallback = rawUrl || "file:./prisma/dev.db";

  if (!bundled) return fallback;

  // Local development and writable hosts use the file directly
  if (!isServerlessReadOnlyFs()) {
    return `file:${path.resolve(bundled)}`;
  }

  // Serverless host (Vercel / AWS Lambda): copy to /tmp/wastewise.db
  const target = path.join("/tmp", "wastewise.db");
  try {
    const needsCopy =
      !existsSync(target) ||
      statSync(target).size === 0 ||
      statSync(target).size !== statSync(bundled).size;

    if (needsCopy) {
      mkdirSync("/tmp", { recursive: true });
      copyFileSync(bundled, target);
    }
    return `file:${target}`;
  } catch (err) {
    console.error("Warning: could not copy bundled database to /tmp:", err);
    return `file:${bundled}`;
  }
}

const databaseUrl = resolveDatabaseUrl();
if (databaseUrl) {
  process.env.DATABASE_URL = databaseUrl;
}

// Reuse a single Prisma client across hot-reloads in development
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
