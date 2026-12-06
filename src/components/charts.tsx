"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { num } from "@/lib/utils";

export type Series = { key: string; label: string; color: string };

const AXIS_TICK = { fontSize: 11, fill: "#6b7772" } as const;
const GRID_COLOR = "#e5e9e6";
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Compact numeric tick formatter (e.g. 1.2k, 10k). */
function tick(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
  if (abs >= 10000) return `${(v / 1000).toFixed(0)}k`;
  if (abs >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return String(v);
}

/** Formats X-axis tick labels into human-friendly strings (e.g. "24 Nov", "Breakfast", "Chapati"). */
function formatXAxisTick(value: unknown): string {
  if (value == null) return "";
  const str = String(value).trim();

  // Pattern: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const parts = str.split("-");
    const mIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    return `${day} ${MONTH_NAMES[mIdx] ?? ""}`;
  }

  // Pattern: MM-DD
  if (/^\d{2}-\d{2}$/.test(str)) {
    const parts = str.split("-");
    const mIdx = parseInt(parts[0], 10) - 1;
    const day = parseInt(parts[1], 10);
    return `${day} ${MONTH_NAMES[mIdx] ?? ""}`;
  }

  // Pure numeric tick
  if (typeof value === "number" && !Number.isNaN(value)) {
    return tick(value);
  }

  // Truncate long dish/category names if needed
  if (str.length > 18) {
    return str.slice(0, 16) + "…";
  }

  return str;
}

/** Formats tooltip header into rich date or title. */
function formatTooltipLabel(label: unknown): string {
  if (label == null) return "";
  const str = String(label).trim();

  // Pattern: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d);
    if (!Number.isNaN(dateObj.getTime())) {
      return dateObj.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    }
  }

  // Pattern: MM-DD
  if (/^\d{2}-\d{2}$/.test(str)) {
    const [m, d] = str.split("-").map(Number);
    const month = MONTH_NAMES[m - 1] ?? "";
    return `${d} ${month}`;
  }

  return str;
}

/** High-contrast, clean tooltip component for recharts. */
interface TooltipPayloadItem {
  name: string;
  value: number;
  color?: string;
  fill?: string;
  stroke?: string;
  dataKey?: string;
}

function CustomChartTooltip({
  active,
  payload,
  label,
  unit = "",
  showTotal = false,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
  unit?: string;
  showTotal?: boolean;
}) {
  if (!active || !payload || !payload.length) return null;

  const valid = payload.filter((p) => p.value != null && !Number.isNaN(p.value));
  if (!valid.length) return null;

  const title = formatTooltipLabel(label);
  const total = valid.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  return (
    <div className="z-50 min-w-[170px] rounded-xl border border-ink-200/90 bg-white/95 p-3 shadow-xl backdrop-blur-md ring-1 ring-black/5 animate-in fade-in-50 duration-100">
      {title && (
        <div className="mb-2 border-b border-ink-100 pb-1.5">
          <p className="text-xs font-bold text-ink-900 tracking-tight">{title}</p>
        </div>
      )}
      <div className="space-y-1.5">
        {valid.map((item, idx) => {
          const color = item.color || item.fill || item.stroke || "#16a34a";
          const formattedVal = num(Number(item.value), 1);
          return (
            <div key={idx} className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full shadow-sm" style={{ backgroundColor: color }} />
                <span className="truncate font-medium text-ink-600">{item.name}</span>
              </div>
              <span className="shrink-0 font-semibold tabular-nums text-ink-900">
                {formattedVal}
                {unit && <span className="ml-0.5 text-[11px] font-normal text-ink-400">{unit}</span>}
              </span>
            </div>
          );
        })}
      </div>
      {showTotal && valid.length > 1 && (
        <div className="mt-2 flex items-center justify-between border-t border-ink-100 pt-2 text-xs">
          <span className="font-semibold text-ink-500">Total</span>
          <span className="font-bold tabular-nums text-brand-700">
            {num(total, 1)}
            {unit && <span className="ml-0.5 text-[11px] font-normal text-ink-400">{unit}</span>}
          </span>
        </div>
      )}
    </div>
  );
}

/** ChartFrame provides clean container dimensions and initial sizing for Recharts. */
function ChartFrame({ height = 260, children }: { height?: number; children: React.ReactNode }) {
  return (
    <div className="w-full min-w-0" style={{ width: "100%", height, minHeight: height }}>
      <ResponsiveContainer
        width="100%"
        height="100%"
        minWidth={0}
        minHeight={height}
        initialDimension={{ width: 500, height }}
      >
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  );
}

export function TrendChart({
  data,
  xKey,
  series,
  height = 260,
  area = false,
  unit = "",
}: {
  data: Record<string, string | number | null>[];
  xKey: string;
  series: Series[];
  height?: number;
  area?: boolean;
  unit?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (!data || !data.length) return <NoData height={height} />;

  const isMultiSeries = series.length > 1;

  return (
    <ChartFrame height={height}>
      {area ? (
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -4, bottom: 4 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`grad-${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={s.color} stopOpacity={0.32} />
                <stop offset="95%" stopColor={s.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: GRID_COLOR }}
            minTickGap={16}
            interval="preserveStartEnd"
            padding={{ left: 6, right: 6 }}
            tickFormatter={formatXAxisTick}
          />
          <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} width={44} tickFormatter={tick} />
          <Tooltip
            content={
              <CustomChartTooltip unit={unit} showTotal={isMultiSeries} />
            }
            cursor={{ stroke: "#b5c2b9", strokeWidth: 1.2, strokeDasharray: "4 4" }}
          />
          {isMultiSeries && (
            <Legend
              wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
              iconType="circle"
              iconSize={8}
            />
          )}
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2.2}
              fill={`url(#grad-${uid}-${s.key})`}
              fillOpacity={1}
              animationDuration={500}
              activeDot={{ r: 5, strokeWidth: 2, stroke: "#ffffff", fill: s.color }}
            />
          ))}
        </AreaChart>
      ) : (
        <LineChart data={data} margin={{ top: 10, right: 12, left: -4, bottom: 4 }}>
          <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={{ stroke: GRID_COLOR }}
            minTickGap={16}
            interval="preserveStartEnd"
            padding={{ left: 6, right: 6 }}
            tickFormatter={formatXAxisTick}
          />
          <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} width={44} tickFormatter={tick} />
          <Tooltip
            content={
              <CustomChartTooltip unit={unit} showTotal={isMultiSeries} />
            }
            cursor={{ stroke: "#b5c2b9", strokeWidth: 1.2, strokeDasharray: "4 4" }}
          />
          {isMultiSeries && (
            <Legend
              wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
              iconType="circle"
              iconSize={8}
            />
          )}
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2.4}
              dot={{ r: 3, fill: s.color, stroke: "#ffffff", strokeWidth: 1.5 }}
              animationDuration={500}
              activeDot={{ r: 5.5, strokeWidth: 2, stroke: "#ffffff", fill: s.color }}
            />
          ))}
        </LineChart>
      )}
    </ChartFrame>
  );
}

export function BarsChart({
  data,
  xKey,
  series,
  height = 260,
  horizontal = false,
  stacked = false,
  unit = "",
}: {
  data: Record<string, string | number>[];
  xKey: string;
  series: Series[];
  height?: number;
  horizontal?: boolean;
  stacked?: boolean;
  unit?: string;
}) {
  if (!data || !data.length) return <NoData height={height} />;

  const isMultiSeries = series.length > 1;

  return (
    <ChartFrame height={height}>
      <BarChart
        data={data}
        layout={horizontal ? "vertical" : "horizontal"}
        margin={{ top: 10, right: 14, left: horizontal ? 12 : -4, bottom: 4 }}
      >
        <CartesianGrid
          stroke={GRID_COLOR}
          strokeDasharray="3 3"
          vertical={horizontal}
          horizontal={!horizontal}
        />
        {horizontal ? (
          <>
            <XAxis
              type="number"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              tickFormatter={tick}
            />
            <YAxis
              type="category"
              dataKey={xKey}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={124}
              tickFormatter={formatXAxisTick}
            />
          </>
        ) : (
          <>
            <XAxis
              dataKey={xKey}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: GRID_COLOR }}
              minTickGap={12}
              tickFormatter={formatXAxisTick}
            />
            <YAxis
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={44}
              tickFormatter={tick}
            />
          </>
        )}
        <Tooltip
          content={
            <CustomChartTooltip unit={unit} showTotal={isMultiSeries && stacked} />
          }
          cursor={{ fill: "rgba(16, 185, 129, 0.06)" }}
        />
        {isMultiSeries && (
          <Legend
            wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
            iconType="circle"
            iconSize={8}
          />
        )}
        {series.map((s) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={s.color}
            stackId={stacked ? "stack" : undefined}
            radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]}
            maxBarSize={horizontal ? 20 : 42}
            animationDuration={500}
          />
        ))}
      </BarChart>
    </ChartFrame>
  );
}

export function DonutChart({
  data,
  height = 260,
  unit = "kg",
}: {
  data: { name: string; value: number; color: string }[];
  height?: number;
  unit?: string;
}) {
  const filteredData = data.filter((d) => d.value > 0);
  const total = filteredData.reduce((a, d) => a + d.value, 0);

  if (!total || !filteredData.length) return <NoData height={height} />;

  return (
    <div className="relative w-full min-w-0" style={{ height }}>
      <ChartFrame height={height}>
        <PieChart margin={{ top: 4, bottom: 4, left: 4, right: 4 }}>
          <Pie
            data={filteredData}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="82%"
            paddingAngle={3}
            animationDuration={500}
            stroke="#ffffff"
            strokeWidth={2.5}
          >
            {filteredData.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || !payload.length) return null;
              const item = payload[0];
              const val = Number(item.value) || 0;
              const pct = total > 0 ? ((val / total) * 100).toFixed(1) : "0";
              const color = item.payload?.color || "#16a34a";

              return (
                <div className="z-50 min-w-[150px] rounded-xl border border-ink-200/90 bg-white/95 p-2.5 shadow-xl backdrop-blur-md ring-1 ring-black/5 animate-in fade-in-50 duration-100">
                  <div className="flex items-center gap-2 border-b border-ink-100 pb-1.5">
                    <span className="h-2.5 w-2.5 rounded-full shadow-sm" style={{ backgroundColor: color }} />
                    <span className="text-xs font-bold text-ink-900">{item.name}</span>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-3 text-xs">
                    <span className="font-semibold tabular-nums text-ink-800">
                      {num(val, 1)} <span className="text-[11px] font-normal text-ink-400">{unit}</span>
                    </span>
                    <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-bold text-brand-700">
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            }}
          />
          <Legend
            wrapperStyle={{ fontSize: 11, paddingTop: 4 }}
            iconType="circle"
            iconSize={8}
            formatter={(value) => {
              const item = filteredData.find((d) => d.name === value);
              if (!item) return value;
              const pct = Math.round((item.value / total) * 100);
              return `${value} (${pct}%)`;
            }}
          />
        </PieChart>
      </ChartFrame>

      {/* Centre readout — instant summary without requiring hover */}
      <div className="pointer-events-none absolute inset-x-0 top-[40%] -translate-y-1/2 text-center">
        <p className="text-xl font-black tabular-nums tracking-tight text-ink-900">{num(total, 1)}</p>
        <p className="text-[10px] font-bold uppercase tracking-wider text-ink-400">{unit} total</p>
      </div>
    </div>
  );
}

function NoData({ height = 260 }: { height?: number }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-ink-300 bg-ink-50/60 text-xs text-ink-500"
      style={{ height }}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-ink-300" fill="none" stroke="currentColor" strokeWidth={1.7}>
        <path d="M3 3v18h18" strokeLinecap="round" />
        <path d="M7 15l3.5-4.5 3 3L21 7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      No data recorded for this range
    </div>
  );
}
