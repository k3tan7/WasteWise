import test from "node:test";
import assert from "node:assert/strict";
import { computeRequirements, planPurchases } from "../src/lib/prediction/inventory";
import { reductionVsBaseline } from "../src/lib/analytics";

test("ingredient requirements preserve fractional quantities", () => {
  assert.deepEqual(computeRequirements([{ mealType: "LUNCH", dateISO: "2026-12-07", consumers: 3, ingredientUsage: { rice: 0.15 } }]), { rice: 0.44999999999999996 });
});

test("purchase plan accounts for stock, safety and incoming orders", () => {
  const stock = { ingredientId: "rice", name: "Rice", unit: "kg", minStock: 2, maxStock: 100, onHand: 4, costPerUnit: 1 };
  const meals = [{ mealType: "LUNCH", dateISO: "2026-12-07", consumers: 10, ingredientUsage: { rice: 0.55 } }];
  assert.equal(planPurchases(meals, [stock], { rice: 1 }).rows[0].recommendedQty, 3);
  assert.equal(planPurchases(meals, [{ ...stock, onHand: 20 }]).rows[0].recommendedQty, 0);
});

test("baseline comparison handles a zero baseline", () => {
  assert.equal(reductionVsBaseline([10], 0, 1).reductionPct, 0);
});

test("demand fallback applies participation once and ignores future history", async () => {
  const { predictDemand } = await import("../src/lib/prediction/demand");
  const result = predictDemand({
    date: new Date(2026, 11, 7), mealType: "LUNCH", attendance: 0, enrolled: 1000,
    history: [{ date: new Date(2026, 11, 8), mealType: "LUNCH", present: 1000, consumed: 10 }],
    baselineParticipationPct: 80, prepBufferPct: 5,
  });
  assert.equal(result.predicted, 800);
  assert.equal(result.recommendedPrep, 840);
  assert.equal(result.inputs.historySamples, 0);
});


test("dashboard trend distinguishes missing data from a recorded zero", async () => {
  const { plateWasteTrend } = await import("../src/lib/dashboard-trend");
  const end = new Date(2026, 11, 7);
  const result = plateWasteTrend(end, [{ date: end, weightKg: 0 }], 2);
  assert.deepEqual(result.map((day) => day.Plate), [null, 0]);
});


test("action feedback preserves the selected date without duplicating query strings", async () => {
  const { flashUrl } = await import("../src/lib/flash-url");
  assert.equal(flashUrl("/meals?date=2026-12-07&error=old#meal", { ok: "Meal saved" }), "/meals?date=2026-12-07&ok=Meal+saved#meal");
});
