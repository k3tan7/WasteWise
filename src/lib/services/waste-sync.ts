import type { Prisma } from "@prisma/client";
import { round } from "@/lib/utils";

/** Reconcile a meal and its prediction scores with its recorded food waste.
 * Call in the same transaction as the record change. */
export async function syncMealWaste(tx: Prisma.TransactionClient, mealId: string) {
  const meal = await tx.meal.findUnique({ where: { id: mealId } });
  if (!meal) return;
  // Older imports may have a date and session but no relation yet.
  await tx.wasteRecord.updateMany({
    where: { mealId: null, date: meal.date, mealType: meal.mealType },
    data: { mealId },
  });
  const rows = await tx.wasteRecord.findMany({ where: { mealId, category: "FOOD" }, select: { source: true, weightKg: true } });
  const sum = (source?: string) => round(rows.filter((r) => !source || r.source === source).reduce((total, r) => total + r.weightKg, 0), 2);
  const hasActual = rows.length > 0 || meal.status === "COMPLETED";
  const total = hasActual ? sum() : null;
  await tx.meal.update({ where: { id: mealId }, data: {
    plateWasteKg: hasActual ? sum("PLATE") : null,
    unservedKg: hasActual ? sum("UNSERVED") : null,
    totalWasteKg: total,
  } });
  const key = { date: meal.date, mealType: meal.mealType };
  const prediction = await tx.wastePrediction.findUnique({ where: { date_mealType: key } });
  if (prediction) await tx.wastePrediction.update({ where: { id: prediction.id }, data: {
    actualKg: total,
    variancePct: total !== null && prediction.expectedKg > 0 ? round((total - prediction.expectedKg) / prediction.expectedKg * 100, 1) : null,
  } });
  const ml = await tx.mlPrediction.findUnique({ where: { kind_date_mealType: { ...key, kind: "WASTE" } } });
  if (ml) await tx.mlPrediction.update({ where: { id: ml.id }, data: {
    actual: total,
    error: total === null ? null : round(total - ml.predicted, 3),
    scoredAt: total === null ? null : new Date(),
  } });
}

/** Adjust only station readings still in the bin; collected readings are history. */
export async function adjustStationBalance(tx: Prisma.TransactionClient, record: {
  source: string; location: string; category: string; weightKg: number; createdAt: Date;
}, direction: 1 | -1) {
  if (record.source !== "STATION") return;
  const station = await tx.station.findFirst({ where: { location: record.location } });
  if (!station || (station.lastCollectionAt && record.createdAt <= station.lastCollectionAt)) return;
  const field = record.category === "FOOD" ? "organicKg" : record.category === "RECYCLABLE" ? "recyclableKg" : record.category === "REJECT" ? "rejectKg" : null;
  if (!field) return;
  const amount = direction * record.weightKg;
  if (station[field] + amount < -0.001 || station.currentWeightKg + amount < -0.001) {
    throw new Error("Station balance is lower than this reading; reconcile the station before editing it.");
  }
  await tx.station.update({ where: { id: station.id }, data: {
    [field]: { increment: amount }, currentWeightKg: { increment: amount },
  } });
}
