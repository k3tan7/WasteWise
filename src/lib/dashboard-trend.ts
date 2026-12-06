import { addDays, toISODate } from "@/lib/utils";

/** Missing observations remain gaps; an explicitly recorded zero stays zero. */
export function plateWasteTrend(end: Date, rows: { date: Date; weightKg: number }[], days = 14) {
  const byDate = new Map(rows.map((row) => [toISODate(row.date), row.weightKg]));
  return Array.from({ length: days }, (_, index) => {
    const date = toISODate(addDays(end, index - days + 1));
    return { date, Plate: byDate.get(date) ?? null };
  });
}
