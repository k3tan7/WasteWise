"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Coffee,
  Flame,
  Moon,
  Scale,
  Sparkles,
  Sun,
  TrendingDown,
  Users,
  Utensils,
  Zap,
} from "lucide-react";
import { simulateLiveReadingAction } from "@/actions/station";
import { Badge, Button } from "@/components/ui";
import { cn, kg, num } from "@/lib/utils";

type MealSummaryItem = {
  mealType: string;
  actualPrep: number | null;
  actualConsumption: number | null;
  totalWasteKg: number | null;
};

type MessBreakdownItem = {
  location: string;
  weightKg: number;
  pct: number;
  capacityKg: number;
  ratioLabel: string;
};

interface ExecutiveSummaryProps {
  campusName: string;
  dateStr: string;
  studentsPresent: number;
  enrolledStudents: number;
  totalMealsCooked: number;
  totalMealsEaten: number;
  foodWasteKg: number;
  totalWasteKg: number;
  wasteReductionPct: number;
  diversionPct: number;
  meals: MealSummaryItem[];
  stations: { id: string; name: string; location: string; status: string }[];
  messBreakdown?: MessBreakdownItem[];
  className?: string;
}

const MEAL_INFO: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; bg: string; fg: string }> = {
  BREAKFAST: { label: "Breakfast", icon: Sun, bg: "bg-amber-50", fg: "text-amber-700" },
  LUNCH: { label: "Lunch", icon: Utensils, bg: "bg-emerald-50", fg: "text-emerald-700" },
  SNACKS: { label: "Snacks", icon: Coffee, bg: "bg-sky-50", fg: "text-sky-700" },
  DINNER: { label: "Dinner", icon: Moon, bg: "bg-indigo-50", fg: "text-indigo-700" },
};

export function CampusExecutiveSummary({
  campusName,
  dateStr,
  studentsPresent,
  enrolledStudents,
  totalMealsCooked,
  totalMealsEaten,
  foodWasteKg,
  totalWasteKg,
  wasteReductionPct,
  diversionPct,
  meals,
  stations,
  messBreakdown = [],
  className,
}: ExecutiveSummaryProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [simMessage, setSimMessage] = useState<string | null>(null);
  const [showSim, setShowSim] = useState(false);
  const [selectedStationId, setSelectedStationId] = useState<string>(stations[0]?.id ?? "");

  const presentPct = enrolledStudents > 0 ? Math.round((studentsPresent / enrolledStudents) * 100) : 0;

  const pushpaMess = messBreakdown.find((m) => m.location === "Pushpa Devi Dining");
  const mainMess = messBreakdown.find((m) => m.location === "Main Dining");
  const pushpaSharePct = pushpaMess?.pct ?? 75;
  const mainSharePct = mainMess?.pct ?? 25;

  function triggerQuickSim(cat: "FOOD" | "RECYCLABLE" | "ANOMALY", weight: number) {
    startTransition(async () => {
      const targetId = selectedStationId || stations[0]?.id;
      const res = await simulateLiveReadingAction({
        stationId: targetId,
        category: cat,
        weightKg: weight,
        subCategory: cat === "FOOD" ? "PLATE" : cat === "RECYCLABLE" ? "PLASTIC" : "UNSERVED",
      });
      if (res.ok) {
        setSimMessage(res.message ?? "Live station reading logged and KPIs refreshed.");
        router.refresh();
      } else {
        setSimMessage(res.error ?? "Could not simulate reading.");
      }
    });
  }

  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl border border-brand-200/90 bg-white shadow-card transition-all",
        className,
      )}
    >
      {/* Top Executive Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#06291b] via-[#0a3c28] to-[#0f4d35] px-5 py-5 text-white sm:px-6">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-400/15 blur-2xl" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-white/15">
                <Building2 className="h-3 w-3" />
                {campusName}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-medium text-emerald-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                Live · Pushpa Devi &amp; Main Dining
              </span>
            </div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              Today&apos;s Campus Food &amp; Waste Summary
            </h2>
            <p className="text-xs text-emerald-100/80">{dateStr}</p>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowSim((v) => !v)}
            className="shrink-0 border-white/25 bg-white/10 text-white hover:bg-white/20"
          >
            <Zap className="h-3.5 w-3.5 text-amber-300" />
            {showSim ? "Hide Scale Simulator" : "Test Live Scale"}
          </Button>
        </div>
      </div>

      {/* Collapsible Quick IoT Simulator */}
      {showSim && (
        <div className="border-b border-brand-200 bg-brand-50/70 px-5 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-brand-900">
                <Activity className="h-3.5 w-3.5 text-brand-600" />
                Simulate ESP32 Scale Reading:
              </span>
              {stations.length > 0 && (
                <select
                  aria-label="Target dining station"
                  value={selectedStationId}
                  onChange={(e) => setSelectedStationId(e.target.value)}
                  className="h-8 rounded-lg border border-brand-200 bg-white px-2.5 text-xs font-medium text-ink-800 focus:border-brand-500 focus:outline-none"
                >
                  {stations.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isPending}
                onClick={() => triggerQuickSim("FOOD", 1.5)}
              >
                +1.5 kg Plate Waste
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isPending}
                onClick={() => triggerQuickSim("FOOD", 3.5)}
              >
                +3.5 kg Food Surplus
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isPending}
                onClick={() => triggerQuickSim("RECYCLABLE", 2.0)}
              >
                +2.0 kg Recyclables
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                disabled={isPending}
                onClick={() => triggerQuickSim("ANOMALY", 15.0)}
              >
                <Flame className="h-3.5 w-3.5" />
                +15 kg Waste Surge
              </Button>
            </div>
          </div>

          {simMessage && (
            <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>{simMessage}</span>
            </div>
          )}
        </div>
      )}

      <div className="space-y-5 p-5 sm:p-6">
        {/* Plain-English At-a-Glance Summary */}
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-950">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p className="leading-relaxed">
            Today, <strong className="font-bold">{num(studentsPresent)} students</strong> are eating across Rishihood&apos;s two dining halls. Kitchens cooked{" "}
            <strong className="font-bold">{num(totalMealsCooked)} meals</strong> and students ate{" "}
            <strong className="font-bold">{num(totalMealsEaten)} meals</strong>, generating{" "}
            <strong className="font-bold text-amber-800">{kg(foodWasteKg, 1)}</strong> of food waste —{" "}
            <strong className="font-bold text-emerald-800">{wasteReductionPct}% less waste</strong> than the configured illustrative baseline; this is not verified savings.
          </p>
        </div>

        {/* 4 Giant Simple Numbers — readable at a glance */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-ink-200/80 bg-ink-50/40 p-4 transition hover:border-brand-300 hover:bg-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-500">Students Eating</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-ink-900">
              {num(studentsPresent)}
            </p>
            <p className="mt-1 text-xs text-ink-500">
              Out of {num(enrolledStudents)} students ({presentPct}% on campus)
            </p>
          </div>

          <div className="rounded-xl border border-ink-200/80 bg-ink-50/40 p-4 transition hover:border-brand-300 hover:bg-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-500">Meals Cooked</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
                <Utensils className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-ink-900">
              {num(totalMealsCooked)}
            </p>
            <p className="mt-1 text-xs text-ink-500">
              {num(totalMealsEaten)} plates eaten across 4 meals today
            </p>
          </div>

          <div className="rounded-xl border border-amber-200/80 bg-amber-50/35 p-4 transition hover:border-amber-300 hover:bg-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">Food Waste Today</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-amber-900">
              {kg(foodWasteKg, 1)}
            </p>
            <p className="mt-1 text-xs text-amber-800/80">
              {kg(totalWasteKg, 1)} total incl. recyclables &amp; reject
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/50 p-4 transition hover:border-emerald-300 hover:bg-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Waste Saved</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                <TrendingDown className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-emerald-700">
              {wasteReductionPct}% vs assumed baseline
            </p>
            <p className="mt-1 text-xs text-emerald-800/80">
              {diversionPct}% diverted to compost &amp; recycling
            </p>
          </div>
        </div>

        {/* 2 Dining Halls Breakdown (Pushpa Devi Dining = 3x Main Dining) */}
        {messBreakdown.length > 0 && (
          <div className="rounded-xl border border-ink-200/90 bg-ink-50/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-brand-600" />
                <span className="text-xs font-bold uppercase tracking-wider text-ink-700">
                  Today&apos;s Split Across Rishihood&apos;s 2 Dining Halls (3:1 Ratio)
                </span>
              </div>
              <Badge variant="brand">Pushpa Devi = 3× Main Dining</Badge>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[pushpaMess, mainMess].filter(Boolean).map((m) => {
                if (!m) return null;
                const isPrimary = m.location === "Pushpa Devi Dining";
                return (
                  <div
                    key={m.location}
                    className="flex items-center justify-between rounded-lg border border-ink-200/80 bg-white px-3.5 py-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "h-2.5 w-2.5 rounded-full",
                            isPrimary ? "bg-brand-600" : "bg-sky-500",
                          )}
                        />
                        <span className="text-sm font-bold text-ink-900">{m.location}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-ink-500">
                        {m.ratioLabel} · Bin capacity {kg(m.capacityKg, 0)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-extrabold tabular-nums text-ink-900">{kg(m.weightKg, 1)}</p>
                      <p className={cn("text-[11px] font-bold", isPrimary ? "text-brand-700" : "text-sky-700")}>
                        {m.pct}% of today
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-ink-200">
              <div
                className="bg-brand-600 transition-all duration-500"
                style={{ width: `${pushpaSharePct}%` }}
                title={`Pushpa Devi Dining: ${pushpaSharePct}%`}
              />
              <div
                className="bg-sky-500 transition-all duration-500"
                style={{ width: `${mainSharePct}%` }}
                title={`Main Dining: ${mainSharePct}%`}
              />
            </div>
          </div>
        )}

        {/* Meal-by-Meal Summary */}
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">
              Breakdown by Today&apos;s Meals
            </h3>
            <span className="text-[11px] text-ink-400">Cooked · Eaten · Waste (kg)</span>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {meals.map((m) => {
              const info = MEAL_INFO[m.mealType] ?? {
                label: m.mealType,
                icon: Utensils,
                bg: "bg-ink-100",
                fg: "text-ink-700",
              };
              const Icon = info.icon;
              return (
                <div
                  key={m.mealType}
                  className="rounded-xl border border-ink-200/80 bg-white p-3.5 transition hover:border-brand-300"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-ink-900">{info.label}</span>
                    <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", info.bg, info.fg)}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="mt-2.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between text-ink-600">
                      <span>Cooked</span>
                      <span className="font-semibold tabular-nums text-ink-900">
                        {m.actualPrep != null ? num(m.actualPrep) : "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-ink-600">
                      <span>Eaten</span>
                      <span className="font-semibold tabular-nums text-brand-700">
                        {m.actualConsumption != null ? num(m.actualConsumption) : "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-ink-100 pt-1 text-ink-600">
                      <span>Waste</span>
                      <span className="font-bold tabular-nums text-amber-700">
                        {m.totalWasteKg != null ? kg(m.totalWasteKg, 1) : "—"}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
