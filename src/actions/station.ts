"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { fail, success, redirectTarget } from "@/lib/flash";
import { toNumber } from "@/lib/csv";
import { round, startOfDay } from "@/lib/utils";

const ALLOWED = ["ADMIN", "MESS_MANAGER", "WASTE_MANAGER"] as const;

function str(fd: FormData, key: string, fallback = "") {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : fallback;
}

function refresh() {
  revalidatePath("/station");
  revalidatePath("/waste");
  revalidatePath("/dashboard");
  revalidatePath("/admin");
}

/**
 * Manual weight entry for a station. In the MVP an operator types the reading;
 * the same handler is the endpoint future hardware (load cells / ESP32) would
 * call via the API.
 */
export async function recordStationReading(fd: FormData) {
  await requireRole([...ALLOWED]);
  const path = redirectTarget(fd, "/station");
  const stationId = str(fd, "stationId");
  const station = await prisma.station.findUnique({ where: { id: stationId } });
  if (!station) fail(path, "Station not found.");

  const organicKg = Math.max(0, toNumber(str(fd, "organicKg"), 0));
  const recyclableKg = Math.max(0, toNumber(str(fd, "recyclableKg"), 0));
  const rejectKg = Math.max(0, toNumber(str(fd, "rejectKg"), 0));
  if (organicKg + recyclableKg + rejectKg <= 0) fail(path, "Enter at least one weight above zero.");

  const today = startOfDay(new Date());
  const rows: {
    category: string;
    subCategory: string;
    source: string;
    weightKg: number;
  }[] = [];
  if (organicKg > 0) rows.push({ category: "FOOD", subCategory: "PLATE", source: "STATION", weightKg: organicKg });
  if (recyclableKg > 0) rows.push({ category: "RECYCLABLE", subCategory: "PLASTIC", source: "STATION", weightKg: recyclableKg });
  if (rejectKg > 0) rows.push({ category: "REJECT", subCategory: "CONTAMINATED", source: "STATION", weightKg: rejectKg });

  await prisma.wasteRecord.createMany({
    data: rows.map((r) => ({
      date: today,
      location: station!.location,
      mealType: null,
      treatmentDestination: r.category === "FOOD" ? "COMPOST" : r.category === "RECYCLABLE" ? "RECYCLE" : "DISPOSAL",
      notes: `Station reading (${station!.name})`,
      ...r,
    })),
  });

  await prisma.station.update({
    where: { id: stationId },
    data: {
      organicKg: round(station!.organicKg + organicKg, 2),
      recyclableKg: round(station!.recyclableKg + recyclableKg, 2),
      rejectKg: round(station!.rejectKg + rejectKg, 2),
      currentWeightKg: round(station!.currentWeightKg + organicKg + recyclableKg + rejectKg, 2),
      status: "ONLINE",
    },
  });

  refresh();
  success(path, `Recorded ${round(organicKg + recyclableKg + rejectKg, 1)} kg at ${station!.name}.`);
}

/** Mark a station as emptied/collected. */
export async function collectStation(fd: FormData) {
  await requireRole([...ALLOWED]);
  const path = redirectTarget(fd, "/station");
  const stationId = str(fd, "stationId");
  const station = await prisma.station.findUnique({ where: { id: stationId } });
  if (!station) fail(path, "Station not found.");
  await prisma.station.update({
    where: { id: stationId },
    data: { currentWeightKg: 0, organicKg: 0, recyclableKg: 0, rejectKg: 0, lastCollectionAt: new Date() },
  });
  refresh();
  success(path, `${station!.name} marked as collected.`);
}

export async function setStationStatus(fd: FormData) {
  await requireRole([...ALLOWED]);
  const path = redirectTarget(fd, "/station");
  const status = str(fd, "status");
  if (!["ONLINE", "IDLE", "MAINTENANCE"].includes(status)) fail(path, "Invalid station status.");
  await prisma.station.update({ where: { id: str(fd, "stationId") }, data: { status } });
  refresh();
  success(path, `Station marked ${status.toLowerCase()}.`);
}

/**
 * Real-time station telemetry simulator:
 * Injects a realistic simulated event from smart weighing scales, tray drop-off
 * stations, or kitchen prep points into the live database.
 */
export async function simulateLiveReadingAction(input: {
  stationId?: string;
  category?: "FOOD" | "RECYCLABLE" | "REJECT" | "ANOMALY";
  subCategory?: string;
  weightKg?: number;
  notes?: string;
}) {
  await requireRole([...ALLOWED]);
  const today = startOfDay(new Date());

  let station = input.stationId
    ? await prisma.station.findUnique({ where: { id: input.stationId } })
    : await prisma.station.findFirst({ where: { status: "ONLINE" } });

  if (!station) {
    station = await prisma.station.findFirst();
  }
  if (!station) return { ok: false, error: "No station available." };

  const isAnomaly = input.category === "ANOMALY";
  const cat = isAnomaly ? "FOOD" : (input.category || "FOOD");
  const subCat = isAnomaly ? "UNSERVED" : (input.subCategory || "PLATE");
  const weight = input.weightKg && input.weightKg > 0
    ? round(input.weightKg, 2)
    : isAnomaly
      ? round(12.5 + Math.random() * 8, 2)
      : round(0.8 + Math.random() * 2.4, 2);

  const dest = cat === "FOOD" ? "COMPOST" : cat === "RECYCLABLE" ? "RECYCLE" : "DISPOSAL";

  const currentHour = new Date().getHours();
  const mealType = currentHour < 11 ? "BREAKFAST" : currentHour < 16 ? "LUNCH" : currentHour < 19 ? "SNACKS" : "DINNER";

  // Pick a dish actually on today's menu for this meal (fallback to active dish list)
  const todayMenu = await prisma.menu.findUnique({
    where: { date_mealType: { date: today, mealType } },
    include: { items: { include: { dish: true } } },
  });
  const menuDishes = todayMenu?.items.map((i) => i.dish) ?? [];
  const dishPool = menuDishes.length > 0 ? menuDishes : await prisma.dish.findMany({ take: 12 });
  const dish = dishPool.length > 0 ? dishPool[Math.floor(Math.random() * dishPool.length)] : null;

  const record = await prisma.wasteRecord.create({
    data: {
      date: today,
      category: cat,
      subCategory: subCat,
      source: "STATION",
      location: station.location,
      weightKg: weight,
      treatmentDestination: dest,
      mealType,
      dishId: dish?.id,
      notes: input.notes || `Live simulated reading from ${station.name}${dish ? ` (${dish.name})` : ""}`,
    },
  });

  let anomalyCreated = false;
  if (isAnomaly) {
    const [mealWasteAgg, pred] = await Promise.all([
      prisma.wasteRecord.aggregate({
        where: { date: today, mealType, category: "FOOD" },
        _sum: { weightKg: true },
      }),
      prisma.wastePrediction.findUnique({
        where: { date_mealType: { date: today, mealType } },
      }),
    ]);
    const totalMealKg = round(mealWasteAgg._sum.weightKg ?? weight, 1);
    const expected = round(pred?.expectedKg ?? Math.max(8, totalMealKg - weight), 1);
    const variance = expected > 0 ? round(((totalMealKg - expected) / expected) * 100, 1) : 65;
    await prisma.wasteAnomaly.create({
      data: {
        date: today,
        mealType,
        expectedKg: expected,
        actualKg: totalMealKg,
        variancePct: Math.max(variance, 30),
        severity: "HIGH",
        status: "OPEN",
        summary: `Simulated surge in ${mealType.toLowerCase()} waste: +${weight} kg logged (${totalMealKg} kg total vs ${expected} kg expected).`,
        contributors: JSON.stringify([
          { factor: "Unserved banquet food overproduction", detail: `Sudden +${weight} kg surplus logged at ${station.name}.`, weight: 60 },
          { factor: "Attendance shortfall vs prediction", detail: "Turnout trailed meal forecast.", weight: 40 },
        ]),
      },
    });
    anomalyCreated = true;
  }

  const orgAdd = cat === "FOOD" ? weight : 0;
  const recAdd = cat === "RECYCLABLE" ? weight : 0;
  const rejAdd = cat === "REJECT" ? weight : 0;

  await prisma.station.update({
    where: { id: station.id },
    data: {
      organicKg: round(station.organicKg + orgAdd, 2),
      recyclableKg: round(station.recyclableKg + recAdd, 2),
      rejectKg: round(station.rejectKg + rejAdd, 2),
      currentWeightKg: round(station.currentWeightKg + weight, 2),
      status: "ONLINE",
    },
  });

  refresh();

  return {
    ok: true,
    message: `Logged ${weight} kg ${cat.toLowerCase()} waste at ${station.name}.`,
    reading: {
      id: record.id,
      stationName: station.name,
      category: cat,
      weightKg: weight,
      mealType,
      dishName: dish?.name,
      anomalyCreated,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    },
  };
}
