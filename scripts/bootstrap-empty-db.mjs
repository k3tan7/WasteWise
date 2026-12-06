import { spawnSync } from "node:child_process";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());
if (process.env.WASTEWISE_INITIALIZE_EMPTY_DB !== "true") process.exit(0);
const databaseUrl = process.env.WASTEWISE_DATABASE_URL || process.env.DATABASE_URL || "";
if (process.env.WASTEWISE_SQLITE_DEMO === "true" || !/^postgres(?:ql)?:\/\//.test(databaseUrl)) {
  throw new Error("Initialization requires the PostgreSQL connection and demo override disabled.");
}
process.env.DATABASE_URL = databaseUrl;
const { PrismaClient } = await import("@prisma/client");
const client = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
try {
  const tables = await client.$queryRaw`SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE' LIMIT 1`;
  if (tables.length) throw new Error("Database is not empty. Refusing automatic initialization; remove the initialization flag.");
} finally {
  await client.$disconnect();
}
for (const args of [["prisma", "db", "push", "--schema", "prisma/schema.postgresql.prisma", "--skip-generate"], ["tsx", "prisma/seed.ts"]]) {
  const result = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", args, { stdio: "inherit", env: process.env });
  if (result.status !== 0) throw new Error(`Database initialization failed at ${args[0]}.`);
}
console.log("Initialized the empty demo database. Remove WASTEWISE_INITIALIZE_EMPTY_DB before the next deployment.");
