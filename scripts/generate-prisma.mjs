import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

// Prisma clients are provider-specific. Generate the right client for the
// configured deployment while preserving SQLite for local/demo installations.
const databaseUrl = process.env.WASTEWISE_DATABASE_URL || process.env.DATABASE_URL || "";
const postgres = process.env.WASTEWISE_SQLITE_DEMO !== "true" && /^postgres(?:ql)?:\/\//.test(databaseUrl);
if (postgres) process.env.DATABASE_URL = databaseUrl;
const source = readFileSync("prisma/schema.prisma", "utf8");
const postgresSchema = source.replace('provider = "sqlite"', 'provider = "postgresql"');
writeFileSync("prisma/schema.postgresql.prisma", postgresSchema);
const schema = postgres ? "prisma/schema.postgresql.prisma" : "prisma/schema.prisma";
const result = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["prisma", "generate", "--schema", schema], { stdio: "inherit" });
process.exit(result.status ?? 1);
