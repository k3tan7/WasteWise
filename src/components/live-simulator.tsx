"use client";

import React, { useCallback, useEffect, useState, useTransition } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Flame,
  Play,
  Pause,
  Radio,
  RefreshCw,
  Scale,
  Sparkles,
  Zap,
} from "lucide-react";
import { simulateLiveReadingAction } from "@/actions/station";
import { Badge, Button } from "@/components/ui";
import { cn } from "@/lib/utils";

type SimulatedEvent = {
  id: string;
  stationName: string;
  category: string;
  weightKg: number;
  mealType?: string;
  dishName?: string;
  anomalyCreated?: boolean;
  timestamp: string;
};

export function LiveCampusSimulator({
  stations = [],
  className,
}: {
  stations?: { id: string; name: string; location: string }[];
  className?: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [autoStream, setAutoStream] = useState(false);
  const [selectedStation, setSelectedStation] = useState(stations[0]?.id || "");
  const [selectedCategory, setSelectedCategory] = useState<"FOOD" | "RECYCLABLE" | "REJECT" | "ANOMALY">("FOOD");
  const [customWeight, setCustomWeight] = useState("1.8");
  const [recentEvents, setRecentEvents] = useState<SimulatedEvent[]>([]);
  const [lastLogged, setLastLogged] = useState<SimulatedEvent | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const [scaleDisplayWeight, setScaleDisplayWeight] = useState(0.0);

  // Smooth dial weight animation when a reading is logged
  useEffect(() => {
    if (!lastLogged) return;
    const target = lastLogged.weightKg;
    let current = 0;
    const step = target / 15;
    const interval = setInterval(() => {
      current += step;
      if (current >= target) {
        setScaleDisplayWeight(target);
        clearInterval(interval);
      } else {
        setScaleDisplayWeight(Math.round(current * 10) / 10);
      }
    }, 25);
    return () => clearInterval(interval);
  }, [lastLogged]);

  // Execute a simulated reading
  const handleSimulate = useCallback(
    (cat?: "FOOD" | "RECYCLABLE" | "REJECT" | "ANOMALY", weight?: number) => {
      const category = cat || selectedCategory;
      const w = weight || parseFloat(customWeight) || 1.8;

      startTransition(async () => {
        try {
          const res = await simulateLiveReadingAction({
            stationId: selectedStation || undefined,
            category,
            weightKg: w,
          });

          if (res.ok && res.reading) {
            const ev: SimulatedEvent = res.reading;
            setLastLogged(ev);
            setRecentEvents((prev) => [ev, ...prev].slice(0, 8));
          }
        } catch (err) {
          console.error("Simulation error:", err);
        }
      });
    },
    [selectedCategory, customWeight, selectedStation],
  );

  // Auto-stream interval: logs a realistic micro-reading every 8 seconds
  useEffect(() => {
    if (!autoStream) return;
    const interval = setInterval(() => {
      const isSurge = Math.random() < 0.12; // occasional anomaly
      const cat = isSurge ? "ANOMALY" : Math.random() < 0.75 ? "FOOD" : "RECYCLABLE";
      const w = isSurge
        ? Math.round((10 + Math.random() * 8) * 10) / 10
        : Math.round((0.6 + Math.random() * 2.2) * 10) / 10;
      handleSimulate(cat, w);
    }, 8000);
    return () => clearInterval(interval);
  }, [autoStream, handleSimulate]);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-[#0c1611] via-[#101e18] to-[#0e1814] text-white shadow-xl",
        className
      )}
    >
      {/* Ambient background light */}
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -left-16 -bottom-16 h-48 w-48 rounded-full bg-brand-500/10 blur-3xl" />

      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="relative flex h-3 w-3">
            <span
              className={cn(
                "absolute inline-flex h-full w-full rounded-full opacity-75",
                autoStream ? "animate-ping bg-emerald-400" : "bg-emerald-500/50"
              )}
            />
            <span
              className={cn(
                "relative inline-flex h-3 w-3 rounded-full",
                autoStream ? "bg-emerald-400" : "bg-emerald-500"
              )}
            />
          </span>

          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold tracking-tight text-white flex items-center gap-1.5">
                <Radio className="h-4 w-4 text-emerald-400" />
                Live Campus Telemetry Simulator
              </p>
              <Badge variant={autoStream ? "success" : "neutral"} className="text-[10px]">
                {autoStream ? "STREAMING LIVE (8s)" : "MANUAL TRIGGER"}
              </Badge>
            </div>
            <p className="text-[11px] text-white/60">
              Simulates real-time IoT smart scales, tray returns, and AI anomaly detection.
            </p>
          </div>
        </div>

        {/* Header action buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoStream((prev) => !prev)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
              autoStream
                ? "bg-emerald-500 text-ink-950 shadow-lg shadow-emerald-500/20"
                : "border border-white/15 bg-white/5 text-white/80 hover:bg-white/10 hover:text-white"
            )}
          >
            {autoStream ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {autoStream ? "Pause stream" : "Auto-stream"}
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
            title={isExpanded ? "Collapse simulator" : "Expand simulator"}
          >
            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Body content */}
      {isExpanded && (
        <div className="p-5">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Scale Gauge & Telemetry Screen */}
            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-black/40 p-4 lg:col-span-4">
              <div className="flex items-center justify-between text-xs text-white/60">
                <span className="flex items-center gap-1.5 uppercase font-mono tracking-wider text-[11px] text-emerald-400">
                  <Cpu className="h-3.5 w-3.5" />
                  Smart Load-Cell Meter
                </span>
                <span className="font-mono text-[10px] text-white/40">CALIBRATED</span>
              </div>

              {/* Digital LED Weight Readout */}
              <div className="my-4 flex flex-col items-center justify-center rounded-lg border border-emerald-500/30 bg-[#07100b] py-6 shadow-inner">
                <div className="flex items-baseline gap-1">
                  <span className="font-mono text-5xl font-black tracking-tight text-emerald-400 drop-shadow-[0_0_12px_rgba(52,211,153,0.5)]">
                    {scaleDisplayWeight.toFixed(2)}
                  </span>
                  <span className="font-mono text-xl font-bold text-emerald-300/80">kg</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="rounded bg-emerald-950 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-emerald-300">
                    {lastLogged?.category || "READY"}
                  </span>
                  {lastLogged?.dishName && (
                    <span className="truncate max-w-[160px] text-[11px] text-white/70">
                      {lastLogged.dishName}
                    </span>
                  )}
                </div>
              </div>

              {/* Status bar */}
              <div className="flex items-center justify-between text-[11px] text-white/50">
                <span>Station: {lastLogged?.stationName || "All active"}</span>
                <span>{lastLogged ? `Last: ${lastLogged.timestamp}` : "Ready for input"}</span>
              </div>
            </div>

            {/* Quick Action Simulation Buttons */}
            <div className="flex flex-col justify-between space-y-4 lg:col-span-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/70 mb-2.5">
                  Simulate campus event
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {/* Option 1: Tray plate waste */}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSimulate("FOOD", 1.4)}
                    className="flex flex-col items-start rounded-xl border border-white/10 bg-white/5 p-3 text-left transition-all hover:border-emerald-500/50 hover:bg-emerald-950/30 active:scale-95 disabled:opacity-50"
                  >
                    <span className="rounded-lg bg-emerald-500/20 p-1.5 text-emerald-400">
                      <Scale className="h-4 w-4" />
                    </span>
                    <span className="mt-2 text-xs font-semibold text-white">Tray drop-off</span>
                    <span className="text-[10px] text-white/50">+1.4 kg · Plate waste</span>
                  </button>

                  {/* Option 2: Kitchen prep scraps */}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSimulate("FOOD", 3.6)}
                    className="flex flex-col items-start rounded-xl border border-white/10 bg-white/5 p-3 text-left transition-all hover:border-emerald-500/50 hover:bg-emerald-950/30 active:scale-95 disabled:opacity-50"
                  >
                    <span className="rounded-lg bg-amber-500/20 p-1.5 text-amber-400">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <span className="mt-2 text-xs font-semibold text-white">Kitchen prep</span>
                    <span className="text-[10px] text-white/50">+3.6 kg · Veg trimmings</span>
                  </button>

                  {/* Option 3: Recyclable clean waste */}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSimulate("RECYCLABLE", 2.1)}
                    className="flex flex-col items-start rounded-xl border border-white/10 bg-white/5 p-3 text-left transition-all hover:border-sky-500/50 hover:bg-sky-950/30 active:scale-95 disabled:opacity-50"
                  >
                    <span className="rounded-lg bg-sky-500/20 p-1.5 text-sky-400">
                      <RefreshCw className="h-4 w-4" />
                    </span>
                    <span className="mt-2 text-xs font-semibold text-white">Recyclables</span>
                    <span className="text-[10px] text-white/50">+2.1 kg · Clean plastic</span>
                  </button>

                  {/* Option 4: Surge Anomaly */}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSimulate("ANOMALY", 14.8)}
                    className="flex flex-col items-start rounded-xl border border-red-500/30 bg-red-950/20 p-3 text-left transition-all hover:border-red-500 hover:bg-red-950/40 active:scale-95 disabled:opacity-50"
                  >
                    <span className="rounded-lg bg-red-500/20 p-1.5 text-red-400">
                      <Flame className="h-4 w-4" />
                    </span>
                    <span className="mt-2 text-xs font-semibold text-red-200">Surge anomaly</span>
                    <span className="text-[10px] text-red-300/60">+14.8 kg · Triggers ML</span>
                  </button>
                </div>
              </div>

              {/* Custom Weight Controls */}
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs">
                <span className="text-white/60 font-medium">Custom input:</span>
                {stations.length > 0 && (
                  <select
                    value={selectedStation}
                    onChange={(e) => setSelectedStation(e.target.value)}
                    className="rounded-lg border border-white/20 bg-ink-900 px-2.5 py-1 text-white text-xs"
                  >
                    {stations.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  value={selectedCategory}
                  onChange={(e) =>
                    setSelectedCategory(
                      e.target.value as "FOOD" | "RECYCLABLE" | "REJECT" | "ANOMALY"
                    )
                  }
                  className="rounded-lg border border-white/20 bg-ink-900 px-2.5 py-1 text-white text-xs"
                >
                  <option value="FOOD">Food (Compost)</option>
                  <option value="RECYCLABLE">Recyclable</option>
                  <option value="REJECT">Reject (Landfill)</option>
                  <option value="ANOMALY">Surge Anomaly</option>
                </select>

                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="50"
                    value={customWeight}
                    onChange={(e) => setCustomWeight(e.target.value)}
                    className="w-16 rounded-lg border border-white/20 bg-ink-900 px-2 py-1 text-right text-xs text-white"
                  />
                  <span className="text-white/60">kg</span>
                </div>

                <Button
                  size="sm"
                  variant="primary"
                  disabled={isPending}
                  onClick={() => handleSimulate()}
                  className="ml-auto bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-1"
                >
                  {isPending ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Zap className="h-3.5 w-3.5" />
                  )}
                  Transmit Reading
                </Button>
              </div>

              {/* Live Ticker Feed */}
              {recentEvents.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
                    Live Telemetry Log
                  </p>
                  <div className="max-h-24 space-y-1 overflow-y-auto pr-1">
                    {recentEvents.map((ev) => (
                      <div
                        key={ev.id + ev.timestamp}
                        className={cn(
                          "flex items-center justify-between rounded-lg px-2.5 py-1 text-xs",
                          ev.anomalyCreated
                            ? "border border-red-500/30 bg-red-950/30 text-red-200"
                            : "bg-white/5 text-white/80"
                        )}
                      >
                        <div className="flex items-center gap-2 truncate">
                          {ev.anomalyCreated ? (
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          )}
                          <span className="font-medium text-white">{ev.stationName}:</span>
                          <span className="text-white/70">
                            +{ev.weightKg} kg {ev.category.toLowerCase()}
                            {ev.dishName ? ` (${ev.dishName})` : ""}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-white/40">
                          {ev.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
