import test from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { adjustStationBalance, syncMealWaste } from "../src/lib/services/waste-sync";

test("waste changes reconcile meal and prediction actuals, including legacy unlinked records", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wastewise-sync-"));
  const dbPath = join(dir, "test.db");
  copyFileSync(join(process.cwd(), "prisma/dev.db"), dbPath);
  const db = new PrismaClient({ datasources: { db: { url: `file:${dbPath}` } } });
  const date = new Date("2099-02-01T00:00:00.000Z");
  try {
    const meal = await db.meal.create({ data: { date, mealType: "LUNCH", status: "COMPLETED" } });
    await db.wastePrediction.create({ data: { date, mealType: "LUNCH", expectedKg: 10, rangeLow: 8, rangeHigh: 12 } });
    const row = await db.wasteRecord.create({ data: { date, mealType: "LUNCH", category: "FOOD", source: "PLATE", weightKg: 12 } });
    await db.$transaction((tx) => syncMealWaste(tx, meal.id));
    assert.equal((await db.wasteRecord.findUniqueOrThrow({ where: { id: row.id } })).mealId, meal.id);
    assert.equal((await db.meal.findUniqueOrThrow({ where: { id: meal.id } })).totalWasteKg, 12);
    assert.equal((await db.wastePrediction.findUniqueOrThrow({ where: { date_mealType: { date, mealType: "LUNCH" } } })).variancePct, 20);
    await db.$transaction(async (tx) => { await tx.wasteRecord.update({ where: { id: row.id }, data: { weightKg: 4, source: "UNSERVED" } }); await syncMealWaste(tx, meal.id); });
    const updated = await db.meal.findUniqueOrThrow({ where: { id: meal.id } });
    assert.deepEqual([updated.plateWasteKg, updated.unservedKg, updated.totalWasteKg], [0, 4, 4]);
    await db.$transaction(async (tx) => { await tx.wasteRecord.delete({ where: { id: row.id } }); await syncMealWaste(tx, meal.id); });
    assert.equal((await db.meal.findUniqueOrThrow({ where: { id: meal.id } })).totalWasteKg, 0);
    assert.equal((await db.wastePrediction.findUniqueOrThrow({ where: { date_mealType: { date, mealType: "LUNCH" } } })).actualKg, 0);
  } finally {
    await db.$disconnect();
    rmSync(dir, { recursive: true, force: true });
  }
});


test("editing an uncollected station reading updates the current balance but collected history does not", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wastewise-station-"));
  const dbPath = join(dir, "test.db");
  copyFileSync(join(process.cwd(), "prisma/dev.db"), dbPath);
  const db = new PrismaClient({ datasources: { db: { url: `file:${dbPath}` } } });
  try {
    const station = await db.station.create({ data: { name: "Test", location: "Test hall", organicKg: 5, currentWeightKg: 5 } });
    const record = { source: "STATION", location: station.location, category: "FOOD", weightKg: 2, createdAt: new Date() };
    await db.$transaction((tx) => adjustStationBalance(tx, record, -1));
    assert.equal((await db.station.findUniqueOrThrow({ where: { id: station.id } })).currentWeightKg, 3);
    await db.station.update({ where: { id: station.id }, data: { lastCollectionAt: new Date(Date.now() + 1000), currentWeightKg: 0, organicKg: 0 } });
    await db.$transaction((tx) => adjustStationBalance(tx, record, -1));
    assert.equal((await db.station.findUniqueOrThrow({ where: { id: station.id } })).currentWeightKg, 0);
  } finally { await db.$disconnect(); rmSync(dir, { recursive: true, force: true }); }
});
