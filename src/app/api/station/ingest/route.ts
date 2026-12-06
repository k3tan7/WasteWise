import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { round, startOfDay } from "@/lib/utils";

/**
 * WasteWise Station ingest API — the endpoint future hardware calls.
 *
 *   sensor / ESP32 controller → POST /api/station/ingest → database → dashboards
 *
 * The MVP UI writes through the same logic via the `recordStationReading`
 * server action, so manual entry and hardware produce identical records.
 *
 * Auth: the station identifies itself with a device key in the
 * `X-Station-Key` header. For the MVP demo this must match the
 * STATION_INGEST_KEY environment variable (a shared device secret, not a
 * user credential).
 */
export async function POST(req: Request) {
  const key = req.headers.get("x-station-key");
  const expected = process.env.STATION_INGEST_KEY;
  if (!expected || !key || key !== expected) {
    return NextResponse.json({ error: "Unauthorized station key." }, { status: 401 });
  }

  let body: {
    deviceId?: string;
    stationId?: string;
    organicKg?: number | string;
    recyclableKg?: number | string;
    rejectKg?: number | string;
    fillLevelPct?: number | string;
    latitude?: number;
    longitude?: number;
  };
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return NextResponse.json({ error: "Body must be a JSON object." }, { status: 400 });
    body = parsed;
  } catch {
    return NextResponse.json({ error: "Body must be JSON." }, { status: 400 });
  }

  const num = (v: unknown): number => v == null ? 0 : typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  const organicKg = num(body.organicKg);
  const recyclableKg = num(body.recyclableKg);
  const rejectKg = num(body.rejectKg);
  if (![organicKg, recyclableKg, rejectKg].every((value) => Number.isFinite(value) && value >= 0)) {
    return NextResponse.json({ error: "Weights must be valid non-negative numbers." }, { status: 422 });
  }
  if (organicKg + recyclableKg + rejectKg <= 0) {
    return NextResponse.json({ error: "At least one weight must be greater than zero." }, { status: 422 });
  }

  if ((body.stationId != null && typeof body.stationId !== "string") || (body.deviceId != null && typeof body.deviceId !== "string")) {
    return NextResponse.json({ error: "Station and device identifiers must be strings." }, { status: 422 });
  }

  // Resolve the station by explicit id or by the device identifier burned into
  // the controller (e.g. an ESP32's chip ID).
  const station = body.stationId
    ? await prisma.station.findUnique({ where: { id: body.stationId } })
    : body.deviceId
      ? await prisma.station.findFirst({ where: { deviceId: body.deviceId } })
      : null;
  if (!station) {
    return NextResponse.json({ error: "Unknown stationId or deviceId." }, { status: 404 });
  }

  const today = startOfDay(new Date());
  const rows = [
    organicKg > 0 && { category: "FOOD", weightKg: organicKg },
    recyclableKg > 0 && { category: "RECYCLABLE", weightKg: recyclableKg },
    rejectKg > 0 && { category: "REJECT", weightKg: rejectKg },
  ].filter(Boolean) as { category: string; weightKg: number }[];
  const total = round(organicKg + recyclableKg + rejectKg, 2);
  await prisma.$transaction([
    prisma.wasteRecord.createMany({ data: rows.map((r) => ({
      date: today, location: station.location, mealType: null, source: "STATION",
      treatmentDestination: "PENDING", notes: `Station ingest (${station.name})`, ...r,
    })) }),
    prisma.station.update({ where: { id: station.id }, data: {
      organicKg: { increment: organicKg }, recyclableKg: { increment: recyclableKg },
      rejectKg: { increment: rejectKg }, currentWeightKg: { increment: organicKg + recyclableKg + rejectKg },
    } }),
  ]);

  return NextResponse.json({
    ok: true,
    station: station.name,
    recordedKg: total,
    fillLevelPct: body.fillLevelPct != null ? num(body.fillLevelPct) : null,
    at: new Date().toISOString(),
  });
}

export async function GET() {
  return NextResponse.json({
    endpoint: "WasteWise Station ingest",
    method: "POST",
    headers: { "X-Station-Key": "<STATION_INGEST_KEY>" },
    body: {
      deviceId: "esp32-<chip-id> (or stationId)",
      organicKg: 0,
      recyclableKg: 0,
      rejectKg: 0,
      fillLevelPct: "optional 0-100",
    },
  });
}
