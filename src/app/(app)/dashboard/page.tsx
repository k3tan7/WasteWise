import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, ClipboardList, Leaf, Scale, Sparkles, UsersRound, UtensilsCrossed } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getAttendanceSummary, getWasteBreakdown } from "@/lib/analytics";
import { buildPurchasePlan } from "@/lib/services/plan";
import { plateWasteTrend } from "@/lib/dashboard-trend";
import { Card, CardBody, CardHeader, CardTitle, LinkButton, Table, Td, Th, Tr } from "@/components/ui";
import { TrendChart } from "@/components/charts";
import { addDays, fmtDate, num, startOfDay, toISODate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };
const MEAL_LABEL: Record<string, string> = { BREAKFAST: "Breakfast", LUNCH: "Lunch", SNACKS: "Snacks", DINNER: "Dinner" };
const MEAL_ORDER = ["BREAKFAST", "LUNCH", "SNACKS", "DINNER"];

export default async function DashboardPage() {
  await requireUser();
  const today = startOfDay(new Date());
  const [settings, latestMeal] = await Promise.all([
    getSettings(),
    prisma.meal.findFirst({ where: { date: { lte: today }, actualConsumption: { not: null } }, orderBy: { date: "desc" }, select: { date: true } }),
  ]);
  // A demo is a fixed snapshot. Keep it useful after midnight without calling
  // historical values today's measurements or changing stored records.
  const usingSnapshot = settings.demo_mode === "true" && latestMeal != null && toISODate(latestMeal.date) < toISODate(today);
  const viewDate = usingSnapshot ? latestMeal.date : today;
  const [attendance, meals, waste, plateHistory, alerts, locationWaste, purchase] = await Promise.all([
    getAttendanceSummary(viewDate),
    prisma.meal.findMany({ where: { date: viewDate } }),
    getWasteBreakdown({ from: viewDate, to: viewDate }),
    prisma.wasteRecord.groupBy({ by: ["date"], where: { date: { gte: addDays(viewDate, -13), lte: viewDate }, category: "FOOD", source: "PLATE" }, _sum: { weightKg: true }, _count: { _all: true } }),
    prisma.alert.findMany({ where: { status: { in: ["UNREAD", "READ"] } }, orderBy: { createdAt: "desc" }, take: 3 }),
    prisma.wasteRecord.groupBy({ by: ["location"], where: { date: viewDate, category: "FOOD" }, _sum: { weightKg: true } }),
    buildPurchasePlan(today, 4),
  ]);
  meals.sort((a, b) => MEAL_ORDER.indexOf(a.mealType) - MEAL_ORDER.indexOf(b.mealType));
  const hasMeals = meals.length > 0;
  const predicted = meals.reduce((sum, meal) => sum + (meal.predictedConsumption ?? 0), 0);
  const served = meals.reduce((sum, meal) => sum + (meal.actualConsumption ?? 0), 0);
  const prepared = meals.reduce((sum, meal) => sum + (meal.actualPrep ?? 0), 0);
  const hasForecast = meals.some((m) => m.predictedConsumption != null);
  const hasActual = meals.some((m) => m.actualConsumption != null);
  const hasWaste = locationWaste.length > 0;
  const plateToday = plateHistory.find((row) => toISODate(row.date) === toISODate(viewDate));
  const attention = purchase.plan.rows.filter((r) => r.recommendedQty > 0);
  const trend = plateWasteTrend(viewDate, plateHistory.map((row) => ({ date: row.date, weightKg: row._sum.weightKg ?? 0 })));
  const byLocation = new Map(locationWaste.map((row) => [row.location, row._sum.weightKg ?? 0]));
  const foodWaste = waste.byCategory.FOOD ?? 0;
  const metrics = [
    { label: "Expected meals", value: hasForecast ? num(predicted) : "—", detail: "Total across all meal sessions", icon: UsersRound },
    { label: "Meals served", value: hasActual ? num(served) : "—", detail: hasActual ? `${num(prepared)} portions prepared` : "Awaiting meal records", icon: UtensilsCrossed },
    { label: "Food waste", value: hasWaste ? `${num(foodWaste, 1)} kg` : "—", detail: "Plate, kitchen & unserved", icon: Scale },
    { label: "Plate waste", value: plateToday ? `${num(plateToday._sum.weightKg, 1)} kg` : "—", detail: "Food left on plates", icon: Leaf },
  ];

  return <div className="space-y-7">
    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
      <div><div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-brand-600"><span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> Your workspace <span className="text-ink-300">/</span> Overview</div>
        <h1 className="text-3xl font-semibold tracking-[-0.045em] text-ink-900 sm:text-[36px]">Campus overview<span className="text-brand-500">.</span></h1>
        <p className="mt-2 text-sm text-ink-500">A clear view of your food operations, all in one place.</p>
      </div>
      <div className="flex flex-wrap items-center gap-2"><span className="mr-1 inline-flex items-center gap-2 text-xs font-medium text-ink-500"><CalendarDays className="h-4 w-4" />{usingSnapshot ? "Snapshot · " : ""}{fmtDate(viewDate, { day: "numeric", month: "short", year: "numeric" })}</span><LinkButton href="/purchases" variant="secondary">Purchase plan</LinkButton><LinkButton href="/waste">Record waste <ArrowRight className="h-3.5 w-3.5" /></LinkButton></div>
    </div>

    {settings.demo_mode === "true" && <div className="flex items-center gap-2 rounded-xl border border-[#e8dfc9] bg-[#fcfaf4] px-4 py-3 text-xs leading-relaxed text-[#806b45]"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#b79355]" /><span><strong>Demo workspace.</strong> Figures are simulated and do not represent measured campus results.{usingSnapshot && <> Showing the latest recorded demo day, {fmtDate(viewDate)}, because no newer completed demo meals are available.</>}</span></div>}

    <section aria-label={usingSnapshot ? "Recorded day overview" : "Today's overview"} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {metrics.map((m) => <Card key={m.label} className="min-w-0 p-5 sm:p-6"><div className="flex items-start justify-between gap-2"><p className="text-xs font-medium text-ink-500">{m.label}</p><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><m.icon className="h-4 w-4" /></span></div><p className="mt-4 text-[27px] font-semibold tracking-[-0.04em] text-ink-900 sm:text-[30px]">{m.value}</p><p className="mt-1.5 text-[11px] text-ink-400">{m.detail}</p></Card>)}
    </section>

    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
      <Card className="overflow-hidden"><CardHeader className="items-start px-6 pt-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-brand-600">Waste intelligence</p><CardTitle className="mt-2 text-base">Plate waste over time</CardTitle><p className="mt-1 text-xs text-ink-500">Food left on plates over the last 14 days. Gaps mean no data was recorded.</p></div><Link href="/waste/analytics" className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline">View analytics <ArrowUpRight className="h-3.5 w-3.5" /></Link></CardHeader>
        <CardBody className="px-5 pb-5 pt-5">{plateHistory.length ? <TrendChart data={trend} xKey="date" unit=" kg" series={[{ key: "Plate", label: "Plate waste", color: "#365f40" }]} area /> : <div className="flex h-[260px] items-center justify-center rounded-xl bg-ink-50 text-sm text-ink-500">No plate waste recorded in the last 14 days.</div>}</CardBody>
      </Card>
      <Card className="flex flex-col"><CardHeader className="px-6 pt-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-brand-600">Dining halls</p><CardTitle className="mt-2 text-base">{usingSnapshot ? "Recorded food waste" : "Today’s food waste"}</CardTitle><p className="mt-1 text-xs text-ink-500">Recorded by location</p></div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Leaf className="h-4 w-4" /></span></CardHeader>
        <CardBody className="flex flex-1 flex-col px-6 pt-7"><div><span className="text-4xl font-semibold tracking-[-0.05em] text-ink-900">{hasWaste ? num(foodWaste, 1) : "—"}</span><span className="ml-2 text-sm text-ink-400">kg total</span></div><div className="mt-7 space-y-5">{["Pushpa Devi Dining", "Main Dining"].map((name) => { const amount = byLocation.get(name); const percentage = foodWaste > 0 ? Math.round((amount ?? 0) / foodWaste * 100) : 0; return <div key={name}><div className="flex items-center justify-between gap-3 text-xs"><span className="font-medium text-ink-700">{name}</span><span className="tabular-nums text-ink-500">{amount == null ? "No record" : `${num(amount, 1)} kg`}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${percentage}%` }} /></div></div>; })}</div><p className="mt-auto pt-7 text-[11px] leading-relaxed text-ink-400">Students may choose either hall for each meal. Hall totals reflect recorded waste only.</p></CardBody>
      </Card>
    </div>

    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
      <Card className="overflow-hidden"><CardHeader className="items-center px-6 pt-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-brand-600">Daily operations</p><CardTitle className="mt-2 text-base">{usingSnapshot ? "Recorded meals" : "Today’s meals"}</CardTitle></div><Link href="/meals" className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline">Manage meals <ArrowRight className="h-3.5 w-3.5" /></Link></CardHeader>
        <div className="mt-4"><Table><thead><tr><Th>Meal</Th><Th className="text-right">Expected</Th><Th className="text-right">Prepared</Th><Th className="text-right">Served</Th><Th className="text-right">Waste</Th></tr></thead><tbody>{meals.map((m) => <Tr key={m.id}><Td className="font-medium text-ink-800">{MEAL_LABEL[m.mealType] ?? m.mealType}</Td><Td className="text-right tabular-nums">{num(m.predictedConsumption)}</Td><Td className="text-right tabular-nums">{num(m.actualPrep)}</Td><Td className="text-right tabular-nums">{num(m.actualConsumption)}</Td><Td className="text-right tabular-nums">{m.totalWasteKg == null ? "—" : `${num(m.totalWasteKg, 1)} kg`}</Td></Tr>)}{!hasMeals && <Tr><Td colSpan={5} className="py-9 text-center text-xs text-ink-400">No meals recorded for today. <Link href="/meals" className="font-medium text-brand-700 hover:underline">Add a meal</Link></Td></Tr>}</tbody></Table></div>
      </Card>
      <Card><CardHeader className="px-6 pt-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-brand-600">Needs attention</p><CardTitle className="mt-2 text-base">Your next steps</CardTitle></div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f8f4ea] text-[#a48856]"><Sparkles className="h-4 w-4" /></span></CardHeader><CardBody className="space-y-1 px-6 pt-4">
        {alerts.map((alert) => <Link key={alert.id} href="/alerts" className="group flex items-start gap-3 border-b border-ink-100 py-3 last:border-0"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#bd8b54]" /><span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-ink-800">{alert.title}</span><span className="mt-1 line-clamp-2 block text-[11px] leading-relaxed text-ink-500">{alert.message}</span></span><ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-300 group-hover:text-brand-700" /></Link>)}
        {!alerts.length && <p className="py-4 text-xs leading-relaxed text-ink-500">No current alerts. Your updates will appear here as they are recorded.</p>}
        {attention.length > 0 && <Link href="/purchases" className="mt-3 flex items-center gap-3 rounded-xl bg-brand-50 p-3 text-xs font-medium text-brand-800"><ClipboardList className="h-4 w-4" /><span className="flex-1">Review {attention.length} ingredient{attention.length === 1 ? "" : "s"} in the purchase plan</span><ArrowRight className="h-3.5 w-3.5" /></Link>}
      </CardBody></Card>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[11px] text-ink-400"><span>{settings.campus_name} · {num(attendance.enrolled)} active students</span><span>Forecasts are estimates. Review before planning.</span></div>
  </div>;
}
