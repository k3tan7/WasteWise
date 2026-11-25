import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Cpu,
  GraduationCap,
  Recycle,
  Scale,
  ShieldCheck,
  TrendingDown,
  Users,
  Utensils,
} from "lucide-react";
import { BarsChart, TrendChart } from "@/components/charts";
import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  LinkButton,
  PageHeader,
  ProgressBar,
  Stat,
  Table,
  Td,
  Th,
  Tr,
} from "@/components/ui";
import {
  getDailyWasteSeries,
  getDemandAccuracy,
  getWasteBreakdown,
  getWastePredictionAccuracy,
  reductionVsBaseline,
} from "@/lib/analytics";
import { requireRole } from "@/lib/auth";
import { LOCATIONS } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { dailyBaselineKg, getSettings } from "@/lib/settings";
import { addDays, fmtDate, kg, num, round, startOfDay, toISODate } from "@/lib/utils";

export const dynamic = "force-dynamic";

const SCHOOL_META: Record<string, { fullName: string; focus: string }> = {
  SDS: { fullName: "School of Design & Arts", focus: "Design Studios & Prototyping" },
  SOM: { fullName: "School of Management", focus: "Entrepreneurship & Business" },
  SOL: { fullName: "School of Law & Governance", focus: "Public Policy & Jurisprudence" },
  SAHE: { fullName: "School of Liberal Arts & Humanities", focus: "Healthcare & Psychology" },
  SES: { fullName: "School of Engineering & Sciences", focus: "Computer Science & AI" },
};

const MESS_META: Record<
  string,
  {
    badge: string;
    role: string;
    ratioLabel: string;
    targetSharePct: number;
    description: string;
    hours: string;
    steward: string;
  }
> = {
  "Pushpa Devi Dining": {
    badge: "Primary Mess · 3× Volume",
    role: "Main Campus Dining Complex (75% Share)",
    ratioLabel: "3× Main Dining",
    targetSharePct: 75,
    description: "Serves 75% of resident students and staff across Breakfast, Lunch, Snacks & Dinner.",
    hours: "07:30 – 22:00 daily",
    steward: "Raghavendra Rao · Senior Mess Manager",
  },
  "Main Dining": {
    badge: "Secondary Mess · 1× Volume",
    role: "Annex Dining Hall (25% Share)",
    ratioLabel: "1× Baseline",
    targetSharePct: 25,
    description: "Serves 25% of campus diners with identical four-meal cyclical menu calibration.",
    hours: "07:30 – 22:00 daily",
    steward: "Vikram Singh · Dining Supervisor",
  },
};

const COMMITTEE = [
  { name: "Dr. A. Mehta", role: "Dean of Student Welfare", unit: "Campus Administration" },
  { name: "Raghavendra Rao", role: "Head of Catering Operations", unit: "Pushpa Devi Dining & Main Dining" },
  { name: "Ananya Verma", role: "Campus Sustainability Lead", unit: "Zero-Waste & Composting" },
  { name: "Vikram Singh", role: "Dining Supervisor", unit: "Main Dining Annex" },
];

export default async function AdminPage() {
  await requireRole(["ADMIN"]);

  const today = startOfDay(new Date());
  const d14Start = addDays(today, -13);
  const settings = await getSettings();
  const baselineKg = dailyBaselineKg(settings);
  const staffCount = Number(settings.staff_count || 200);

  const [
    totalStudents,
    presentRows,
    messStudentStats,
    deptStats,
    stations,
    todayWasteByMess,
    wasteRecords14d,
    series30,
    diversion30,
    demandAcc,
    wasteAcc,
    openAlerts,
    mealsToday,
  ] = await Promise.all([
    prisma.student.count({ where: { active: true } }),
    prisma.attendance.findMany({
      where: { date: today, present: true },
      select: { student: { select: { hostel: true, department: true } } },
    }),
    prisma.student.groupBy({ by: ["hostel"], where: { active: true }, _count: true }),
    prisma.student.groupBy({ by: ["department"], where: { active: true }, _count: true }),
    prisma.station.findMany({ orderBy: { name: "asc" } }),
    prisma.wasteRecord.groupBy({
      by: ["location", "category"],
      where: { date: today },
      _sum: { weightKg: true },
    }),
    prisma.wasteRecord.findMany({
      where: { date: { gte: d14Start, lte: today } },
      select: { date: true, location: true, category: true, weightKg: true },
    }),
    getDailyWasteSeries(30, today),
    getWasteBreakdown({ from: addDays(today, -29), to: today }),
    getDemandAccuracy(14, today),
    getWastePredictionAccuracy(14, today),
    prisma.alert.count({ where: { status: "UNREAD" } }),
    prisma.meal.findMany({ where: { date: today } }),
  ]);

  const waste14d = series30.slice(-14);
  const reduction30 = reductionVsBaseline(
    series30.map((d) => d.food),
    baselineKg,
    30,
  );
  const saved30Kg = Math.max(0, reduction30.expected - reduction30.actual);
  const diversionPct = diversion30.total > 0
    ? Math.round(((diversion30.total - (diversion30.byCategory.REJECT ?? 0)) / diversion30.total) * 100)
    : 97;
  const wasteMeanErrPct = wasteAcc.length
    ? round(wasteAcc.reduce((s, r) => s + Math.abs(r.variancePct), 0) / wasteAcc.length, 1)
    : null;

  // Real present count & school/mess breakdown from Prisma
  const presentCount = presentRows.length;
  const attendancePct = totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0;

  const assignedByMess = new Map<string, number>();
  for (const row of messStudentStats) {
    const loc = row.hostel && LOCATIONS.includes(row.hostel) ? row.hostel : "Pushpa Devi Dining";
    assignedByMess.set(loc, (assignedByMess.get(loc) ?? 0) + row._count);
  }

  const presentByMess = new Map<string, number>();
  const presentByDept = new Map<string, number>();
  for (const r of presentRows) {
    const loc = r.student.hostel && LOCATIONS.includes(r.student.hostel) ? r.student.hostel : "Pushpa Devi Dining";
    const dept = r.student.department || "General";
    presentByMess.set(loc, (presentByMess.get(loc) ?? 0) + 1);
    presentByDept.set(dept, (presentByDept.get(dept) ?? 0) + 1);
  }

  // Build 14-day waste comparison series across Pushpa Devi Dining vs Main Dining
  const dayBuckets = new Map<string, { pushpa: number; main: number }>();
  for (let i = 13; i >= 0; i--) {
    dayBuckets.set(toISODate(addDays(today, -i)), { pushpa: 0, main: 0 });
  }
  const mess14Totals: Record<string, { food: number; recyclable: number; reject: number; total: number }> = {
    "Pushpa Devi Dining": { food: 0, recyclable: 0, reject: 0, total: 0 },
    "Main Dining": { food: 0, recyclable: 0, reject: 0, total: 0 },
  };

  for (const rec of wasteRecords14d) {
    const iso = toISODate(startOfDay(rec.date));
    const bucket = dayBuckets.get(iso);
    const loc = rec.location === "Main Dining" ? "Main Dining" : "Pushpa Devi Dining";
    if (bucket) {
      if (loc === "Pushpa Devi Dining") bucket.pushpa += rec.weightKg;
      else bucket.main += rec.weightKg;
    }
    mess14Totals[loc].total += rec.weightKg;
    if (rec.category === "FOOD") mess14Totals[loc].food += rec.weightKg;
    else if (rec.category === "RECYCLABLE") mess14Totals[loc].recyclable += rec.weightKg;
    else mess14Totals[loc].reject += rec.weightKg;
  }

  const messTrend14d = [...dayBuckets.entries()].map(([date, v]) => ({
    date,
    pushpa: round(v.pushpa, 1),
    main: round(v.main, 1),
  }));

  const messStreamMixBars = LOCATIONS.map((loc) => ({
    name: loc === "Pushpa Devi Dining" ? "Pushpa Devi (3×)" : "Main Dining (1×)",
    food: round(mess14Totals[loc].food, 1),
    recyclable: round(mess14Totals[loc].recyclable, 1),
    reject: round(mess14Totals[loc].reject, 1),
  }));

  const deptBars = deptStats
    .slice()
    .sort((a, b) => b._count - a._count)
    .map((d) => ({
      name: d.department,
      "Total Enrolled": d._count,
      "On Campus Today": presentByDept.get(d.department) ?? 0,
    }));

  // Today's waste totals
  const todayMessSums = new Map<string, { food: number; recyclable: number; reject: number; total: number }>();
  for (const loc of LOCATIONS) {
    const rows = todayWasteByMess.filter((r) => r.location === loc);
    const sum = (cat: string) => round(rows.find((r) => r.category === cat)?._sum.weightKg ?? 0, 1);
    const food = sum("FOOD");
    const recyclable = sum("RECYCLABLE");
    const reject = sum("REJECT");
    todayMessSums.set(loc, { food, recyclable, reject, total: round(food + recyclable + reject, 1) });
  }

  const todayWasteKg = round(
    (todayMessSums.get("Pushpa Devi Dining")?.total ?? 0) + (todayMessSums.get("Main Dining")?.total ?? 0),
    1,
  );
  const avg14DailyTotal = waste14d.length
    ? round(waste14d.reduce((s, r) => s + r.total, 0) / waste14d.length, 1)
    : 0;

  const total14MessWaste = mess14Totals["Pushpa Devi Dining"].total + mess14Totals["Main Dining"].total;
  const pushpa14Pct =
    total14MessWaste > 0 ? Math.round((mess14Totals["Pushpa Devi Dining"].total / total14MessWaste) * 100) : 75;
  const main14Pct = 100 - pushpa14Pct;
  const actualVolumeRatio =
    mess14Totals["Main Dining"].total > 0
      ? round(mess14Totals["Pushpa Devi Dining"].total / mess14Totals["Main Dining"].total, 2)
      : 3;

  const wasteStreamTrend = waste14d.map((d) => ({
    date: d.date,
    food: d.food,
    recyclable: d.recyclable,
    reject: d.reject,
  }));

  const onlineStations = stations.filter((s) => s.status === "ONLINE").length;
  const todayMealsServed = mealsToday.reduce((s, m) => s + (m.actualConsumption ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rishihood University Administration"
        description="Unified administration across Pushpa Devi Dining (3× primary mess) and Main Dining — student participation, live station telemetry, and zero-waste SLAs."
        actions={
          <>
            <LinkButton href="/dashboard" variant="secondary">
              Campus Dashboard
            </LinkButton>
            <LinkButton href="/students" variant="secondary">
              Student Directory
            </LinkButton>
            <LinkButton href="/settings" variant="primary">
              Campus Settings
            </LinkButton>
          </>
        }
      />

      {/* Campus Identity Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-brand-200 bg-gradient-to-br from-[#06291b] via-[#0a3c28] to-[#0f4d35] p-6 text-white shadow-card">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-brand-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-200 ring-1 ring-white/15">
              <Building2 className="h-3.5 w-3.5" />
              {settings.campus_name || "Rishihood University"} · Sonipat, Haryana
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              2-Mess Campus Food &amp; Waste Command Center
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-emerald-100/85">
              {num(totalStudents)} residential students &amp; {num(staffCount)} faculty/staff served across two unified messes with a{" "}
              <strong className="text-white">3:1 operational split</strong> — Pushpa Devi Dining (75%) and Main Dining (25%).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:w-auto">
            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm ring-1 ring-white/15">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">Total Diners</p>
              <p className="mt-0.5 text-lg font-extrabold tabular-nums">{num(totalStudents + staffCount)}</p>
              <p className="text-[11px] text-emerald-100/75">{attendancePct}% students today</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm ring-1 ring-white/15">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">Pushpa : Main</p>
              <p className="mt-0.5 text-lg font-extrabold tabular-nums">{actualVolumeRatio}:1</p>
              <p className="text-[11px] text-emerald-100/75">
                {pushpa14Pct}% / {main14Pct}% waste
              </p>
            </div>
            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm ring-1 ring-white/15">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">14d Daily Avg</p>
              <p className="mt-0.5 text-lg font-extrabold tabular-nums">{kg(avg14DailyTotal, 1)}</p>
              <p className="text-[11px] text-emerald-100/75">vs {kg(baselineKg, 0)} baseline</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3.5 py-2.5 backdrop-blur-sm ring-1 ring-white/15">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">30d Diversion</p>
              <p className="mt-0.5 text-lg font-extrabold tabular-nums">{diversionPct}%</p>
              <p className="text-[11px] text-emerald-100/75">Compost &amp; recycle</p>
            </div>
          </div>
        </div>
      </div>

      {/* Top KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat
          label="Students on campus"
          value={num(presentCount)}
          hint={`${attendancePct}% of ${num(totalStudents)} enrolled`}
          tone="brand"
        />
        <Stat
          label="Meals served today"
          value={num(todayMealsServed)}
          hint={`Across 2 dining halls · ${fmtDate(today, { month: "short", day: "numeric" })}`}
        />
        <Stat
          label="Today's total waste"
          value={kg(todayWasteKg, 1)}
          hint={`Food + recyclable + reject`}
          tone="warning"
        />
        <Stat
          label="30d waste reduction"
          value={`${Math.max(0, Math.round(reduction30.reductionPct))}%`}
          hint={`${kg(saved30Kg, 0)} saved in 30d`}
          tone="brand"
        />
        <Stat
          label="Demand accuracy"
          value={demandAcc.mape != null ? `${Math.max(0, 100 - demandAcc.mape).toFixed(1)}%` : "—"}
          hint={`${demandAcc.count} scored meals`}
        />
        <Stat
          label="Active alerts"
          value={num(openAlerts)}
          hint={`${onlineStations}/${stations.length} stations ONLINE`}
          tone={openAlerts > 0 ? "danger" : "brand"}
        />
      </div>

      {/* 3:1 Dining Hall Volume Distribution Bar */}
      <Card>
        <CardBody className="py-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-brand-600" />
              <span className="text-sm font-bold text-ink-900">
                Rishihood Dining Load Balance (Pushpa Devi Dining = 3× Main Dining)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-600">
              <span>
                <strong className="text-brand-700">Pushpa Devi Dining:</strong>{" "}
                {num(assignedByMess.get("Pushpa Devi Dining") ?? 0)} students ·{" "}
                {kg(mess14Totals["Pushpa Devi Dining"].total, 1)} (14d)
              </span>
              <span>
                <strong className="text-ink-900">Main Dining:</strong>{" "}
                {num(assignedByMess.get("Main Dining") ?? 0)} students ·{" "}
                {kg(mess14Totals["Main Dining"].total, 1)} (14d)
              </span>
            </div>
          </div>
          <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-ink-100">
            <div
              className="flex items-center justify-center bg-brand-600 text-[10px] font-bold text-white transition-all"
              style={{ width: `${pushpa14Pct}%` }}
            >
              Pushpa Devi {pushpa14Pct}%
            </div>
            <div
              className="flex items-center justify-center bg-sky-500 text-[10px] font-bold text-white transition-all"
              style={{ width: `${main14Pct}%` }}
            >
              Main {main14Pct}%
            </div>
          </div>
        </CardBody>
      </Card>

      {/* 2 Campus Dining Hall Operations Cards */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-ink-900">Campus Dining Halls &amp; Live Stations</h3>
            <p className="text-xs text-ink-500">
              Real-time weighing station telemetry and student meal load across Pushpa Devi Dining and Main Dining.
            </p>
          </div>
          <LinkButton href="/station" variant="secondary" size="sm">
            Open Station Telemetry <ArrowRight className="h-3.5 w-3.5" />
          </LinkButton>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {LOCATIONS.map((loc) => {
            const meta = MESS_META[loc];
            const station = stations.find((s) => s.location === loc);
            const assigned = assignedByMess.get(loc) ?? 0;
            const presentHere = presentByMess.get(loc) ?? 0;
            const todayTotals = todayMessSums.get(loc) ?? { food: 0, recyclable: 0, reject: 0, total: 0 };
            const fillPct = station && station.capacityKg > 0
              ? Math.round((station.currentWeightKg / station.capacityKg) * 100)
              : 0;
            const isPrimary = loc === "Pushpa Devi Dining";

            return (
              <Card
                key={loc}
                className={isPrimary ? "border-brand-300 ring-1 ring-brand-500/15" : "border-ink-200"}
              >
                <CardBody className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                          isPrimary ? "bg-brand-600 text-white" : "bg-sky-100 text-sky-700"
                        }`}
                      >
                        <Utensils className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-bold text-ink-900">{loc}</h4>
                          <Badge variant={isPrimary ? "brand" : "info"}>{meta.badge}</Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-500">{meta.description}</p>
                      </div>
                    </div>
                    <Badge variant={station?.status === "ONLINE" ? "success" : "warning"}>
                      {station?.status ?? "ONLINE"}
                    </Badge>
                  </div>

                  {/* Mess Metrics Strip */}
                  <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-ink-100 bg-ink-50/70 p-3">
                    <div>
                      <p className="text-[11px] font-medium text-ink-500">Assigned Diners</p>
                      <p className="mt-0.5 text-base font-bold tabular-nums text-ink-900">{num(assigned)}</p>
                      <p className="text-[11px] text-ink-500">
                        {totalStudents > 0 ? Math.round((assigned / totalStudents) * 100) : meta.targetSharePct}% of campus
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-ink-500">Present Today</p>
                      <p className="mt-0.5 text-base font-bold tabular-nums text-brand-700">{num(presentHere)}</p>
                      <p className="text-[11px] text-ink-500">
                        {assigned > 0 ? Math.round((presentHere / assigned) * 100) : 0}% attendance
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-ink-500">Today&apos;s Waste</p>
                      <p className="mt-0.5 text-base font-bold tabular-nums text-ink-900">{kg(todayTotals.total, 1)}</p>
                      <p className="text-[11px] text-ink-500">
                        {todayWasteKg > 0 ? Math.round((todayTotals.total / todayWasteKg) * 100) : meta.targetSharePct}% of today
                      </p>
                    </div>
                  </div>

                  {/* Station Hardware Telemetry */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-semibold text-ink-700">
                        <Cpu className="h-3.5 w-3.5 text-brand-600" />
                        {station?.name ?? `${loc} Station`} ({station?.deviceId ?? "ESP32"})
                      </span>
                      <span className="font-semibold tabular-nums text-ink-700">
                        {kg(station?.currentWeightKg ?? todayTotals.total, 1)} / {kg(station?.capacityKg ?? (isPrimary ? 180 : 60), 0)} ({fillPct}%)
                      </span>
                    </div>
                    <ProgressBar value={fillPct} tone={fillPct >= 80 ? "danger" : fillPct >= 60 ? "warning" : "brand"} />
                    <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] text-ink-600">
                      <span>Food: <strong className="text-ink-900">{kg(todayTotals.food, 1)}</strong></span>
                      <span>Recyclable: <strong className="text-ink-900">{kg(todayTotals.recyclable, 1)}</strong></span>
                      <span>Reject: <strong className="text-ink-900">{kg(todayTotals.reject, 1)}</strong></span>
                    </div>
                  </div>

                  {/* Mess Metadata Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 pt-3 text-xs text-ink-500">
                    <span>In-charge: <strong className="text-ink-800">{meta.steward}</strong></span>
                    <span>Hours: <strong className="text-ink-700">{meta.hours}</strong></span>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Dining Hall Waste Trend (14 Days)</CardTitle>
              <p className="text-xs text-ink-500">Daily kg across Pushpa Devi Dining (3×) vs Main Dining (1×)</p>
            </div>
            <Badge variant="brand">Ratio {actualVolumeRatio}:1</Badge>
          </CardHeader>
          <CardBody>
            <TrendChart
              data={messTrend14d}
              xKey="date"
              area
              unit="kg"
              series={[
                { key: "pushpa", label: "Pushpa Devi Dining", color: "#15803d" },
                { key: "main", label: "Main Dining", color: "#0284c7" },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Campus Waste Stream Trend (14 Days)</CardTitle>
              <p className="text-xs text-ink-500">Combined food, recyclable, and reject waste (~80–100 kg/day)</p>
            </div>
            <Badge variant="info">{kg(avg14DailyTotal, 1)}/day avg</Badge>
          </CardHeader>
          <CardBody>
            <TrendChart
              data={wasteStreamTrend}
              xKey="date"
              area
              unit="kg"
              series={[
                { key: "food", label: "Food waste", color: "#ea580c" },
                { key: "recyclable", label: "Recyclable", color: "#15803d" },
                { key: "reject", label: "Reject", color: "#64748b" },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>14-Day Stream Mix by Dining Hall</CardTitle>
              <p className="text-xs text-ink-500">Pushpa Devi Dining carries 3× load across all waste streams</p>
            </div>
            <Badge variant="neutral">30d / 14d Audit</Badge>
          </CardHeader>
          <CardBody>
            <BarsChart
              data={messStreamMixBars}
              xKey="name"
              stacked
              unit="kg"
              series={[
                { key: "food", label: "Food waste", color: "#ea580c" },
                { key: "recyclable", label: "Recyclable", color: "#15803d" },
                { key: "reject", label: "Reject", color: "#64748b" },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Academic School Participation (Today)</CardTitle>
              <p className="text-xs text-ink-500">Enrolled students vs on-campus attendance across Rishihood schools</p>
            </div>
            <Badge variant="success">5 Schools</Badge>
          </CardHeader>
          <CardBody>
            <BarsChart
              data={deptBars}
              xKey="name"
              unit="students"
              series={[
                { key: "Total Enrolled", label: "Enrolled", color: "#94a3b8" },
                { key: "On Campus Today", label: "On Campus Today", color: "#15803d" },
              ]}
            />
          </CardBody>
        </Card>
      </div>

      {/* Academic Schools Directory */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-brand-600" />
            <div>
              <CardTitle>Rishihood Academic Schools Breakdown</CardTitle>
              <p className="text-xs text-ink-500">
                Real-time student population and today&apos;s dining eligibility across all 5 schools
              </p>
            </div>
          </div>
          <LinkButton href="/students" variant="ghost" size="sm">
            Manage Students →
          </LinkButton>
        </CardHeader>
        <Table>
          <thead>
            <tr>
              <Th>School Code</Th>
              <Th>School &amp; Discipline</Th>
              <Th className="text-right">Enrolled</Th>
              <Th className="text-right">Present Today</Th>
              <Th>Attendance Rate</Th>
            </tr>
          </thead>
          <tbody>
            {deptStats
              .slice()
              .sort((a, b) => b._count - a._count)
              .map((d) => {
                const info = SCHOOL_META[d.department] ?? {
                  fullName: d.department,
                  focus: "Academic Program",
                };
                const presentHere = presentByDept.get(d.department) ?? 0;
                const rate = d._count > 0 ? Math.round((presentHere / d._count) * 100) : 0;
                return (
                  <Tr key={d.department}>
                    <Td className="font-bold text-ink-900">{d.department}</Td>
                    <Td>
                      <p className="font-semibold text-ink-800">{info.fullName}</p>
                      <p className="text-xs text-ink-400">{info.focus}</p>
                    </Td>
                    <Td className="text-right font-semibold tabular-nums">{num(d._count)}</Td>
                    <Td className="text-right font-semibold tabular-nums text-brand-700">{num(presentHere)}</Td>
                    <Td className="w-48">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={rate} tone="brand" />
                        <span className="w-10 text-right text-xs font-semibold tabular-nums text-ink-700">
                          {rate}%
                        </span>
                      </div>
                    </Td>
                  </Tr>
                );
              })}
          </tbody>
        </Table>
      </Card>

      {/* Kitchen SLA Scorecard + Dining Committee */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-brand-600" />
              <div>
                <CardTitle>Campus Kitchen SLA &amp; Sustainability Compliance</CardTitle>
                <p className="text-xs text-ink-500">
                  Real-time performance scorecard across Pushpa Devi Dining &amp; Main Dining
                </p>
              </div>
            </div>
          </CardHeader>
          <CardBody className="divide-y divide-ink-100 py-2">
            {[
              {
                label: "Daily Waste vs Pre-Platform Baseline",
                current: `${Math.max(0, Math.round(reduction30.reductionPct))}% lower (${kg(avg14DailyTotal, 1)} vs ${kg(baselineKg, 0)})`,
                target: "Target ≥ 25% reduction",
                ok: reduction30.reductionPct >= 25,
                icon: TrendingDown,
              },
              {
                label: "Organic & Recyclable Landfill Diversion",
                current: `${diversionPct}% diverted`,
                target: "Target ≥ 90%",
                ok: diversionPct >= 90,
                icon: Recycle,
              },
              {
                label: "ML Meal Demand Forecast Accuracy",
                current: demandAcc.mape != null ? `${Math.max(0, 100 - demandAcc.mape).toFixed(1)}% accuracy` : "Training",
                target: "Target ≥ 90%",
                ok: demandAcc.mape != null && 100 - demandAcc.mape >= 90,
                icon: Users,
              },
              {
                label: "Waste Model Prediction Precision",
                current: wasteMeanErrPct != null ? `${wasteMeanErrPct.toFixed(1)}% mean error` : "Calibrating",
                target: "Target ≤ 15% error",
                ok: wasteMeanErrPct == null || wasteMeanErrPct <= 15,
                icon: CheckCircle2,
              },
              {
                label: "Weighing Station Uptime",
                current: `${onlineStations} of ${stations.length} stations ONLINE`,
                target: "24×7 IoT ESP32 sync",
                ok: onlineStations === stations.length,
                icon: AlertTriangle,
              },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-2.5">
                  <row.icon className={`h-4 w-4 shrink-0 ${row.ok ? "text-brand-600" : "text-amber-600"}`} />
                  <div>
                    <p className="text-xs font-semibold text-ink-900">{row.label}</p>
                    <p className="text-[11px] text-ink-400">{row.target}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-ink-800">{row.current}</span>
                  <Badge variant={row.ok ? "success" : "warning"}>{row.ok ? "On track" : "Monitor"}</Badge>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Dining &amp; Sustainability Committee</CardTitle>
              <p className="text-xs text-ink-500">Rishihood campus stewards overseeing Pushpa Devi &amp; Main Dining</p>
            </div>
          </CardHeader>
          <CardBody className="divide-y divide-ink-100 py-2">
            {COMMITTEE.map((m) => (
              <div key={m.name} className="flex items-center justify-between gap-2 py-3">
                <div>
                  <p className="text-xs font-bold text-ink-900">{m.name}</p>
                  <p className="text-[11px] text-ink-500">{m.role}</p>
                </div>
                <Badge variant="neutral">{m.unit}</Badge>
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-3">
              <LinkButton href="/reports" variant="secondary" size="sm">
                Reports Center
              </LinkButton>
              <LinkButton href="/treatment" variant="secondary" size="sm">
                Treatment &amp; Compost
              </LinkButton>
              <LinkButton href="/models" variant="secondary" size="sm">
                ML Models
              </LinkButton>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
