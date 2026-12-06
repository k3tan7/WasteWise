import { prisma } from "../src/lib/db";
import { syncMealWaste } from "../src/lib/services/waste-sync";

async function main() {
  const meals = await prisma.meal.findMany({ select: { id: true, date: true, mealType: true } });
  let count = 0;
  for (const meal of meals) {
    // Never overwrite a historical meal that has no supporting waste records.
    const records = await prisma.wasteRecord.count({ where: { date: meal.date, mealType: meal.mealType, category: "FOOD" } });
    if (!records) continue;
    await prisma.$transaction((tx) => syncMealWaste(tx, meal.id));
    count++;
  }
  console.log(`Reconciled ${count} meals with recorded food waste.`);
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
