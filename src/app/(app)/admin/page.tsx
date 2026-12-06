import Link from "next/link";
import { ArrowRight, Building2, CalendarDays, ClipboardList, Scale, UsersRound, UtensilsCrossed } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { getSettings, settingNumber } from "@/lib/settings";
import { Card, CardBody, CardHeader, CardTitle, LinkButton } from "@/components/ui";
import { TrendChart } from "@/components/charts";
import { plateWasteTrend } from "@/lib/dashboard-trend";
import { addDays, fmtDate, num, startOfDay, toISODate } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Campus administration" };

export default async function AdminPage() {
  await requireRole(["ADMIN"]);
  const today = startOfDay(new Date());
  const [settings, students, attendance, attendanceRecords, meals, waste, plateHistory, alerts] = await Promise.all([
    getSettings(),
    prisma.student.count({ where: { active: true } }),
    prisma.attendance.count({ where: { date: today, present: true } }),
    prisma.attendance.count({ where: { date: today } }),
    prisma.meal.findMany({ where: { date: today }, select: { mealType: true, actualConsumption: true } }),
    prisma.wasteRecord.groupBy({ by: ["location"], where: { date: today, category: "FOOD" }, _sum: { weightKg: true } }),
    prisma.wasteRecord.groupBy({ by: ["date"], where: { date: { gte: addDays(today, -13), lte: today }, category: "FOOD", source: "PLATE" }, _sum: { weightKg: true } }),
    prisma.alert.findMany({ where: { status: "UNREAD" }, orderBy: { createdAt: "desc" }, take: 3 }),
  ]);
  const foodByHall = new Map(waste.map((row) => [row.location, row._sum.weightKg ?? 0]));
  const foodTotal = waste.reduce((sum, row) => sum + (row._sum.weightKg ?? 0), 0);
  const hasServed = meals.some((meal) => meal.actualConsumption != null);
  const served = meals.reduce((sum, meal) => sum + (meal.actualConsumption ?? 0), 0);
  const trend = plateWasteTrend(today, plateHistory.map((row) => ({ date: row.date, weightKg: row._sum.weightKg ?? 0 })));
  const stats = [
    { label: "Enrolled students", value: num(students), detail: "Active student records", icon: UsersRound },
    { label: "Students present", value: attendanceRecords ? num(attendance) : "—", detail: "Recorded today", icon: Building2 },
    { label: "Meals served", value: hasServed ? num(served) : "—", detail: "Across all sessions today", icon: UtensilsCrossed },
    { label: "Food waste", value: waste.length ? `${num(foodTotal, 1)} kg` : "—", detail: "Recorded today", icon: Scale },
  ];

  return <div className="space-y-7">
    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-brand-600">Campus workspace / Administration</p><h1 className="mt-3 text-3xl font-semibold tracking-[-0.045em] text-ink-900 sm:text-[36px]">Campus administration<span className="text-brand-500">.</span></h1><p className="mt-2 text-sm text-ink-500">A straightforward view of the people and dining operations you manage.</p></div><div className="flex flex-wrap items-center gap-2"><span className="mr-1 inline-flex items-center gap-2 text-xs text-ink-500"><CalendarDays className="h-4 w-4" />{fmtDate(today, { day: "numeric", month: "short", year: "numeric" })}</span><LinkButton href="/students" variant="secondary">Student directory</LinkButton><LinkButton href="/settings">Campus settings <ArrowRight className="h-3.5 w-3.5" /></LinkButton></div></div>
    {settings.demo_mode === "true" && <div className="rounded-xl border border-[#e8dfc9] bg-[#fcfaf4] px-4 py-3 text-xs text-[#806b45]"><strong>Demo workspace.</strong> These records are simulated, not campus measurements.</div>}
    <section aria-label="Campus summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">{stats.map((s) => <Card key={s.label} className="p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><p className="text-xs font-medium text-ink-500">{s.label}</p><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><s.icon className="h-4 w-4" /></span></div><p className="mt-4 text-3xl font-semibold tracking-[-0.04em] text-ink-900">{s.value}</p><p className="mt-1.5 text-[11px] text-ink-400">{s.detail}</p></Card>)}</section>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]"><Card><CardHeader className="px-6 pt-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-brand-600">Food waste</p><CardTitle className="mt-2 text-base">Plate waste over time</CardTitle><p className="mt-1 text-xs text-ink-500">Last 14 days · gaps indicate missing records</p></div><Link href="/waste/analytics" className="text-xs font-medium text-brand-700 hover:underline">View analytics ↗</Link></CardHeader><CardBody className="px-5 pt-5">{plateHistory.length ? <TrendChart data={trend} xKey="date" unit=" kg" area series={[{ key: "Plate", label: "Plate waste", color: "#365f40" }]} /> : <div className="flex h-[260px] items-center justify-center rounded-xl bg-ink-50 text-sm text-ink-500">No plate waste recorded for this period.</div>}</CardBody></Card>
      <Card><CardHeader className="px-6 pt-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-brand-600">Dining halls</p><CardTitle className="mt-2 text-base">Today&apos;s recorded food waste</CardTitle></div></CardHeader><CardBody className="space-y-5 px-6 pt-6">{["Pushpa Devi Dining", "Main Dining"].map((hall) => { const value = foodByHall.get(hall); return <div key={hall}><div className="flex items-start justify-between gap-4"><div><p className="text-sm font-medium text-ink-800">{hall}</p><p className="mt-1 text-[11px] text-ink-400">{hall === "Pushpa Devi Dining" ? "Approximately 3× the capacity of Main Dining" : "Main mess"}</p></div><span className="shrink-0 text-sm font-semibold tabular-nums text-ink-700">{value == null ? "No record" : `${num(value, 1)} kg`}</span></div></div>; })}<p className="border-t border-ink-100 pt-4 text-xs leading-relaxed text-ink-500">Students can choose either hall for each meal. Waste totals do not indicate how many people attended each hall.</p><LinkButton href="/waste" variant="secondary" size="sm">View waste records <ArrowRight className="h-3.5 w-3.5" /></LinkButton></CardBody></Card></div>
    <div className="grid gap-4 lg:grid-cols-2"><Card><CardHeader className="px-6 pt-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-brand-600">Campus profile</p><CardTitle className="mt-2 text-base">People and operations</CardTitle></div></CardHeader><CardBody className="space-y-3 px-6 pt-5 text-sm"><div className="flex justify-between gap-4"><span className="text-ink-500">Campus</span><span className="text-right font-medium text-ink-800">{settings.campus_name}</span></div><div className="flex justify-between gap-4"><span className="text-ink-500">Staff and faculty estimate</span><span className="font-medium text-ink-800">{num(settingNumber(settings, "staff_count", 200))}</span></div><div className="flex justify-between gap-4"><span className="text-ink-500">Meal sessions</span><span className="text-right font-medium text-ink-800">Breakfast, lunch, snacks and dinner</span></div></CardBody></Card>
      <Card><CardHeader className="px-6 pt-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-brand-600">Updates</p><CardTitle className="mt-2 text-base">Recent alerts</CardTitle></div><Link href="/alerts" className="text-xs font-medium text-brand-700 hover:underline">View all ↗</Link></CardHeader><CardBody className="px-6 pt-4">{alerts.length ? alerts.map((alert) => <Link href="/alerts" key={alert.id} className="flex gap-3 border-b border-ink-100 py-3 last:border-0"><ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" /><span><span className="block text-xs font-semibold text-ink-800">{alert.title}</span><span className="mt-1 block text-xs leading-relaxed text-ink-500">{alert.message}</span></span></Link>) : <p className="py-4 text-xs text-ink-500">No unread alerts.</p>}</CardBody></Card></div>
    <p className="text-[11px] text-ink-400">{settings.campus_name} · {toISODate(today)} · Figures reflect recorded data.</p>
  </div>;
}
