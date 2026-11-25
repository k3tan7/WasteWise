import type { DishCategory } from "./recipes";
import { WEEK_MENU } from "./menu";

// ---------------------------------------------------------------------------
// SIMULATED KITCHEN BEHAVIOUR MODEL  (demo dataset generator)
// ---------------------------------------------------------------------------
// The demo campus needs realistic *observations* so the regression models have
// something genuine to learn from. It deliberately does NOT hardcode a waste
// percentage per dish ("salad = 15%") because that would rig the results.
//
// Instead, every dish's expected plate-waste rate is derived from operational
// factors that are true of mess cooking in general:
//
//   wastePct = categoryFactor          // salads/fruit > staples > beverages
//            × portionFactor           // bigger plated portions leave more
//            × frequencyFactor         // rarely served "speciality" dishes waste more
//            × dayFactor               // weekend menus, exam days, holidays
//            × attendanceFactor        // when fewer students turn up, more is left
//            × (1 + noise)             // unexplained variation, seeded
//
// Calibrated alongside multi-option category uptake so that a 2,500-student
// residential campus (Rishihood University) averages ~80–100 kg total daily
// wastage (~30–40g per student across all meals).

/** Baseline plate-waste tendency by dish category — documented global assumptions. */
const CATEGORY_FACTOR: Record<DishCategory, number> = {
  SALAD: 2.6,
  FRUIT: 1.7,
  SIDE: 1.35,
  RAITA: 1.2,
  MAIN: 1.0,
  BREAKFAST: 1.05,
  RICE: 0.9,
  BREAD: 0.72,
  SNACKS: 0.9,
  DESSERT: 0.85,
  CONDIMENT: 0.55,
  BEVERAGE: 0.4,
};

/**
 * Base plate-waste rate before factors, in percent of the portion served.
 * Calibrated alongside multi-option category uptake so that daily campus
 * food waste averages ~75–85 kg (plate ~52 kg + unserved ~15 kg + kitchen ~11 kg)
 * and total waste including recyclables & rejects stays ~80–100 kg/day.
 */
const BASE_WASTE_PCT = 0.96;

/**
 * Pool uptake: share of diners in a meal who take at least one dish from this
 * category. When multiple dishes exist in the same category on a single meal
 * (e.g. 4 beverages at breakfast, or 3 mains at lunch), diners choose among
 * them rather than eating full portions of all options simultaneously.
 */
export const DISH_UPTAKE: Record<string, number> = {
  RICE: 0.82,
  BREAD: 0.84,
  MAIN: 0.82,
  SIDE: 0.65,
  BREAKFAST: 0.78,
  SNACKS: 0.72,
  SALAD: 0.44,
  RAITA: 0.52,
  DESSERT: 0.68,
  BEVERAGE: 0.78,
  CONDIMENT: 0.48,
  FRUIT: 0.62,
};

/**
 * Compute per-dish uptake accounting for how many options exist in the same
 * category during a single meal. Keeps cooked volume physically realistic
 * (~1.1–1.25 kg food+drink per student per day) instead of double-counting.
 */
export function effectiveDishUptake(category: string, countInCategory = 1): number {
  const base = DISH_UPTAKE[category] ?? 0.7;
  const n = Math.max(1, countInCategory);
  if (n === 1) return base;

  // Diners may sample a second curry/side/condiment, whereas beverages, cereals,
  // rice, and salads are largely single-choice selections.
  const multiBoost =
    category === "MAIN" || category === "SIDE" || category === "CONDIMENT"
      ? 1 + 0.32 * (n - 1)
      : 1 + 0.14 * Math.min(3, n - 1);

  return Math.min(base, (base * multiBoost) / n);
}

/** How many times a dish appears in the weekly menu — a proxy for familiarity. */
function servingFrequency(dishName: string): number {
  let n = 0;
  for (const meals of Object.values(WEEK_MENU)) {
    for (const dishes of Object.values(meals)) {
      if (dishes.includes(dishName)) n++;
    }
  }
  return n;
}

export type WasteContext = {
  date: Date;
  mealType: string;
  dishName: string;
  category: DishCategory;
  portionSizeG: number;
  /** students actually present vs predicted for the meal */
  attendanceRatio: number;
  /** extra waste pressure for the day (holidays, cancelled events) */
  dayFactor?: number;
  /** deterministic uniform RNG in [0,1) */
  rng: () => number;
};

/**
 * Expected plate-waste percentage for one dish on one day.
 * Deterministic given the same rng sequence — the demo dataset is reproducible.
 */
export function expectedDishWastePct(ctx: WasteContext): number {
  const categoryFactor = CATEGORY_FACTOR[ctx.category] ?? 1;
  // 150 g is the reference portion; portion influence is deliberately sub-linear.
  const portionFactor = Math.pow(Math.max(0.5, ctx.portionSizeG / 150), 0.35);
  const freq = servingFrequency(ctx.dishName);
  // A dish served once a week is unfamiliar; one served daily is a staple.
  const frequencyFactor = freq >= 4 ? 0.92 : freq >= 2 ? 1.0 : 1.12;
  const weekday = ctx.date.getDay();
  const dayFactor = (weekday === 0 || weekday === 6 ? 1.06 : 1.0) * (ctx.dayFactor ?? 1);
  // Fewer students than expected means whatever is cooked gets left over.
  const attendanceFactor = 1 + Math.max(0, 1 - ctx.attendanceRatio) * 0.85;
  const noise = 0.85 + ctx.rng() * 0.3;

  return (
    BASE_WASTE_PCT *
    categoryFactor *
    portionFactor *
    frequencyFactor *
    dayFactor *
    attendanceFactor *
    noise
  );
}

/** Distinct dish names used by any day of the weekly menu. */
export function menuDishNames(weekday: number, mealType: string): string[] {
  return WEEK_MENU[weekday]?.[mealType] ?? [];
}
