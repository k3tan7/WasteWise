"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { fail, success, redirectTarget } from "@/lib/flash";
import { toNumber } from "@/lib/csv";
import { startOfDay, round } from "@/lib/utils";
import { MEAL_TYPES } from "@/lib/constants";
import { forecastMeal } from "@/lib/services/forecast";
import { recordDemandPrediction } from "@/lib/services/ml-forecast";
import { syncMealWaste } from "@/lib/services/waste-sync";

const ALLOWED = ["ADMIN", "MESS_MANAGER"] as const;

function str(fd: FormData, key: string, fallback = "") {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : fallback;
}

function refresh() {
  revalidatePath("/meals");
  revalidatePath("/dashboard");
  revalidatePath("/predictions");
  revalidatePath("/waste");
  revalidatePath("/inventory");
  revalidatePath("/purchases");
}

export async function createMeal(fd: FormData) {
  await requireRole([...ALLOWED]);
  const path = redirectTarget(fd, "/meals");
  const dateRaw = str(fd, "date");
  const date = dateRaw ? startOfDay(new Date(`${dateRaw}T00:00:00`)) : null;
  const mealType = str(fd, "mealType", "LUNCH");
  if (!date || Number.isNaN(date.getTime())) fail(path, "A valid date is required.");

  const expectedStudents = toNumber(str(fd, "expectedStudents"), 0);
  const menuId = str(fd, "menuId") || null;
  if (!MEAL_TYPES.some((type) => type === mealType)) fail(path, "Select a valid meal.");
  if (!Number.isInteger(expectedStudents) || expectedStudents < 0) fail(path, "Expected students must be a non-negative whole number.");
  if (menuId) {
    const menu = await prisma.menu.findUnique({ where: { id: menuId } });
    if (!menu || menu.mealType !== mealType || menu.date.getTime() !== date!.getTime()) fail(path, "Select a menu for the same date and meal.");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const meal = await tx.meal.create({ data: { date: date!, mealType, expectedStudents, menuId, status: "PLANNED" } });
      await syncMealWaste(tx, meal.id);
    });
  } catch {
    fail(path, "Could not create the meal. A meal for this date and session may already exist.");
  }
  refresh();
  success(path, `Meal created for ${dateRaw} · ${mealType}.`);
}

/** Run the demand engine for this meal and persist the prediction. */
export async function generateMealPrediction(fd: FormData) {
  await requireRole([...ALLOWED]);
  const path = redirectTarget(fd, "/meals");
  const mealId = str(fd, "mealId");
  const meal = await prisma.meal.findUnique({ where: { id: mealId } });
  if (!meal) fail(path, "Meal not found.");

  if (meal!.actualConsumption != null || startOfDay(meal!.date) < startOfDay(new Date())) fail(path, "Past or completed meal forecasts cannot be replaced.");
  const fc = await forecastMeal(meal!.date, meal!.mealType, { force: true });
  if (fc.mlResult) await recordDemandPrediction(fc.mlResult, meal!.date, meal!.mealType);
  await prisma.mealPrediction.upsert({
    where: { date_mealType: { date: startOfDay(meal!.date), mealType: meal!.mealType } },
    update: {
      predictedConsumption: fc.predicted,
      recommendedPrep: fc.recommendedPrep,
      rangeLow: fc.rangeLow,
      rangeHigh: fc.rangeHigh,
      confidence: fc.confidence,
      model: fc.model,
      inputs: JSON.stringify({ attendance: fc.attendance, mealType: meal!.mealType }),
    },
    create: {
      date: startOfDay(meal!.date),
      mealType: meal!.mealType,
      predictedConsumption: fc.predicted,
      recommendedPrep: fc.recommendedPrep,
      rangeLow: fc.rangeLow,
      rangeHigh: fc.rangeHigh,
      confidence: fc.confidence,
      model: fc.model,
      inputs: JSON.stringify({ attendance: fc.attendance, mealType: meal!.mealType }),
    },
  });
  await prisma.meal.update({
    where: { id: mealId },
    data: { predictedConsumption: fc.predicted, recommendedPrep: fc.recommendedPrep },
  });
  refresh();
  success(path, `Forecast generated: ${fc.predicted} diners (prep ${fc.recommendedPrep}, confidence ${(fc.confidence * 100).toFixed(0)}%).`);
}

/** Generate (and persist) forecasts for every meal on a date. */
export async function generateAllPredictions(fd: FormData) {
  await requireRole([...ALLOWED]);
  const path = redirectTarget(fd, "/predictions");
  const date = startOfDay(new Date(str(fd, "date") || Date.now()));
  const meals = await prisma.meal.findMany({ where: { date } });
  if (!meals.length) fail(path, "No meals exist for that date yet. Create the meals first.");

  let count = 0;
  for (const meal of meals) {
    if (meal.actualConsumption != null || startOfDay(meal.date) < startOfDay(new Date())) continue;
    const fc = await forecastMeal(meal.date, meal.mealType, { force: true });
    if (fc.mlResult) await recordDemandPrediction(fc.mlResult, meal.date, meal.mealType);
    await prisma.mealPrediction.upsert({
      where: { date_mealType: { date, mealType: meal.mealType } },
      update: {
        predictedConsumption: fc.predicted,
        recommendedPrep: fc.recommendedPrep,
        rangeLow: fc.rangeLow,
        rangeHigh: fc.rangeHigh,
        confidence: fc.confidence,
        model: fc.model,
        inputs: JSON.stringify({ attendance: fc.attendance, mealType: meal.mealType }),
      },
      create: {
        date,
        mealType: meal.mealType,
        predictedConsumption: fc.predicted,
        recommendedPrep: fc.recommendedPrep,
        rangeLow: fc.rangeLow,
        rangeHigh: fc.rangeHigh,
        confidence: fc.confidence,
        model: fc.model,
        inputs: JSON.stringify({ attendance: fc.attendance, mealType: meal.mealType }),
      },
    });
    await prisma.meal.update({
      where: { id: meal.id },
      data: { predictedConsumption: fc.predicted, recommendedPrep: fc.recommendedPrep },
    });
    count++;
  }
  if (!count) fail(path, "All meals for this date are complete. Their original forecasts have been preserved.");
  refresh();
  success(path, `Generated forecasts for ${count} planned meal(s).`);
}

/**
 * Complete a meal: record what was actually prepared/consumed, replace its
 * plate/unserved waste entries, and close the prediction learning loop.
 */
export async function completeMeal(fd: FormData) {
  const user = await requireRole([...ALLOWED]);
  const path = redirectTarget(fd, "/meals");
  const mealId = str(fd, "mealId");
  const meal = await prisma.meal.findUnique({ where: { id: mealId } });
  if (!meal) fail(path, "Meal not found.");

  const actualPrep = toNumber(str(fd, "actualPrep"), 0);
  const actualConsumption = toNumber(str(fd, "actualConsumption"), 0);
  const unservedKg = toNumber(str(fd, "unservedKg"), 0);
  const plateWasteKg = toNumber(str(fd, "plateWasteKg"), 0);

  if (![actualPrep, actualConsumption, unservedKg, plateWasteKg].every((n) => Number.isFinite(n) && n >= 0))
    fail(path, "Enter valid, non-negative quantities.");
  if (!Number.isInteger(actualPrep) || !Number.isInteger(actualConsumption))
    fail(path, "Prepared and served meals must be whole numbers.");
  if (actualConsumption > actualPrep)
    fail(path, "Meals served cannot exceed the number prepared.");

  const previous = await prisma.wasteRecord.findMany({ where: { date: meal!.date, mealType: meal!.mealType, category: "FOOD" } });
  const totalFor = (source: string) => round(previous.filter((r) => r.source === source).reduce((sum, r) => sum + r.weightKg, 0), 2);
  const existingPlate = totalFor("PLATE");
  const existingUnserved = totalFor("UNSERVED");
  if ((existingPlate > 0 && Math.abs(existingPlate - plateWasteKg) > 0.01) ||
      (existingUnserved > 0 && Math.abs(existingUnserved - unservedKg) > 0.01)) {
    fail(path, "This meal already has waste records. Edit those in Waste Management to preserve hall-level entries, then complete the meal.");
  }
  const otherFoodWaste = previous.filter((r) => r.source !== "PLATE" && r.source !== "UNSERVED").reduce((sum, r) => sum + r.weightKg, 0);
  const totalWasteKg = round(unservedKg + plateWasteKg + otherFoodWaste, 2);
  const rows = [
    ...(existingPlate === 0 && plateWasteKg > 0 ? [{ source: "PLATE", weightKg: plateWasteKg }] : []),
    ...(existingUnserved === 0 && unservedKg > 0 ? [{ source: "UNSERVED", weightKg: unservedKg }] : []),
  ];

  try {
    await prisma.$transaction(async (tx) => {
      await tx.meal.update({ where: { id: mealId }, data: { actualPrep, actualConsumption, unservedKg, plateWasteKg, totalWasteKg, status: "COMPLETED", notes: str(fd, "notes") || null } });
      if (rows.length) await tx.wasteRecord.createMany({ data: rows.map((r) => ({
        date: startOfDay(meal!.date), mealType: meal!.mealType, mealId: meal!.id,
        location: "Unassigned", category: "FOOD", subCategory: r.source, source: r.source,
        weightKg: r.weightKg, treatmentDestination: "PENDING", recordedBy: user.name,
      })) });
      await syncMealWaste(tx, mealId);
      const prediction = await tx.mealPrediction.findUnique({ where: { date_mealType: { date: startOfDay(meal!.date), mealType: meal!.mealType } } });
      if (prediction) await tx.mealPrediction.update({ where: { id: prediction.id }, data: { actualConsumption, error: actualConsumption - prediction.predictedConsumption } });
      const mlPredictions = await tx.mlPrediction.findMany({ where: { date: startOfDay(meal!.date), mealType: meal!.mealType, kind: { in: ["DEMAND", "WASTE"] } } });
      for (const modelPrediction of mlPredictions) {
        const actual = modelPrediction.kind === "DEMAND" ? actualConsumption : totalWasteKg;
        await tx.mlPrediction.update({ where: { id: modelPrediction.id }, data: { actual, error: round(actual - modelPrediction.predicted, 3), scoredAt: new Date() } });
      }
    });
  } catch (error) {
    console.error("Failed to complete meal", error);
    fail(path, "Could not save this meal. Please check the values and try again.");
  }

  refresh();
  success(path, `${meal!.mealType} completed — ${actualConsumption} diners, ${totalWasteKg} kg food waste recorded.`);
}

export async function deleteMeal(fd: FormData) {
  await requireRole([...ALLOWED]);
  const path = redirectTarget(fd, "/meals");
  const id = str(fd, "id");
  await prisma.meal.delete({ where: { id } }).catch(() => fail(path, "Could not delete meal."));
  refresh();
  success(path, "Meal deleted.");
}
