"use client";

import React from "react";
import { RefreshCw, type LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export interface DashboardKpiItem {
  label: string;
  value: string;
  sublabel: string;
  delta: string;
  deltaPositive?: boolean;
  icon: LucideIcon;
}

export interface MonthlyBarPoint {
  month: string;
  primary: number;
  pipeline: number;
}

export interface DonutSlice {
  label: string;
  valueLabel: string;
  delta: string;
  deltaPositive?: boolean;
  pct: number;
  color: string;
}

export interface FunnelRow {
  label: string;
  sublabel: string;
  value: string;
  delta: string;
  deltaPositive?: boolean;
}

export interface SourceListRow {
  name: string;
  subtitle: string;
  status: "Active" | "Running" | "Paused" | "Offline";
  badgeColor?: string;
}

export interface WeeklyBarPoint {
  day: string;
  value: number;
  highlight?: boolean;
}

export interface KoshiCrmDashboardProps {
  title: string;
  subtitle: string;
  loading?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  headerActions?: React.ReactNode;
  kpis: DashboardKpiItem[];
  overviewTitle: string;
  overviewValue: string;
  overviewDelta: string;
  overviewPrimaryLabel: string;
  overviewPipelineLabel: string;
  monthlySeries: MonthlyBarPoint[];
  donutTitle: string;
  donutTotalLabel: string;
  donutSlices: DonutSlice[];
  funnelTitle: string;
  funnelRateLabel: string;
  funnelRows: FunnelRow[];
  sourcesTitle: string;
  sourcesRows: SourceListRow[];
  weeklyTitle: string;
  weeklyValue: string;
  weeklyDelta: string;
  weeklyDeltaPositive?: boolean;
  weeklyBars: WeeklyBarPoint[];
  children?: React.ReactNode;
}

export function KoshiCrmDashboard({
  title,
  subtitle,
  loading = false,
  refreshing = false,
  onRefresh,
  headerActions,
  kpis,
  overviewTitle,
  overviewValue,
  overviewDelta,
  overviewPrimaryLabel,
  overviewPipelineLabel,
  monthlySeries,
  donutTitle,
  donutTotalLabel,
  donutSlices,
  funnelTitle,
  funnelRateLabel,
  funnelRows,
  sourcesTitle,
  sourcesRows,
  weeklyTitle,
  weeklyValue,
  weeklyDelta,
  weeklyDeltaPositive = true,
  weeklyBars,
  children,
}: KoshiCrmDashboardProps) {
  const maxMonthly = Math.max(
    1,
    ...monthlySeries.map((m) => m.primary + m.pipeline)
  );
  const maxWeekly = Math.max(1, ...weeklyBars.map((w) => w.value));

  // Build SVG Donut arcs
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
            {title}
          </h1>
          <p className="text-xs font-medium text-ink-secondary">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onRefresh && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={onRefresh}
            >
              <RefreshCw
                className={`h-4 w-4 text-brand-sovereign-green ${
                  refreshing ? "animate-spin" : ""
                }`}
              />
              Refresh
            </Button>
          )}
          {headerActions}
        </div>
      </div>

      {/* Row 1: 4 Stat KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-ink-secondary">
                    {kpi.label}
                  </span>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-ink-secondary">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-ink-primary">
                  {loading ? <Skeleton className="h-7 w-24" /> : kpi.value}
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <span className="text-ink-secondary">{kpi.sublabel}</span>
                  <Badge
                    variant={kpi.deltaPositive !== false ? "verified" : "danger"}
                  >
                    {kpi.delta}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Row 2: Overview Stacked Bar Chart (8 cols) + Donut Chart (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-8">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base font-semibold">
                  {overviewTitle}
                </CardTitle>
                <div className="mt-1 flex items-center gap-2">
                  <span className="font-mono text-2xl font-bold tabular-nums text-ink-primary">
                    {overviewValue}
                  </span>
                  <Badge variant="verified">{overviewDelta}</Badge>
                  <span className="text-xs text-ink-secondary">vs last month</span>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs font-medium text-ink-secondary">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-sovereign-green" />
                  {overviewPrimaryLabel}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
                  {overviewPipelineLabel}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="flex h-52 items-end justify-between gap-2 border-b border-slate-100 pb-2">
              {monthlySeries.map((pt) => {
                const primaryH = Math.round((pt.primary / maxMonthly) * 100);
                const pipeH = Math.round((pt.pipeline / maxMonthly) * 100);
                return (
                  <div
                    key={pt.month}
                    className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <div className="flex w-full max-w-[22px] flex-col justify-end overflow-hidden rounded-t-md h-44">
                      <div
                        className="w-full bg-slate-200 transition-all"
                        style={{ height: `${pipeH}%` }}
                        title={`${pt.month} Pipeline: ${pt.pipeline}`}
                      />
                      <div
                        className="w-full bg-brand-sovereign-green rounded-t-sm transition-all"
                        style={{ height: `${primaryH}%` }}
                        title={`${pt.month} Verified: ${pt.primary}`}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-ink-secondary">
                      {pt.month}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">{donutTitle}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center space-y-4">
            <div className="relative flex h-36 w-36 items-center justify-center">
              <svg className="h-36 w-36 -rotate-90" viewBox="0 0 128 128">
                {donutSlices.map((slice) => {
                  const dash = (slice.pct / 100) * circumference;
                  const offset = -((cumulativePct / 100) * circumference);
                  cumulativePct += slice.pct;
                  return (
                    <circle
                      key={slice.label}
                      cx="64"
                      cy="64"
                      r={radius}
                      fill="transparent"
                      stroke={slice.color}
                      strokeWidth="16"
                      strokeDasharray={`${dash} ${circumference}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] text-ink-secondary">Total</span>
                <span className="font-mono text-base font-bold text-ink-primary">
                  {donutTotalLabel}
                </span>
              </div>
            </div>

            <div className="w-full space-y-2.5">
              {donutSlices.map((slice) => (
                <div
                  key={slice.label}
                  className="flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3.5 w-1 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="font-medium text-ink-secondary">
                      {slice.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-ink-primary tabular-nums">
                      {slice.valueLabel}
                    </span>
                    <Badge
                      variant={
                        slice.deltaPositive !== false ? "verified" : "danger"
                      }
                    >
                      {slice.delta}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: 3 Equal Cards (Funnel | Sources | Weekly Activity) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Funnel Card */}
        <Card className="lg:col-span-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">{funnelTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-secondary">
                  Conversion Rate
                </span>
                <span className="font-mono text-lg font-bold text-ink-primary">
                  {funnelRateLabel}
                </span>
              </div>
              <svg viewBox="0 0 240 48" className="mt-2 h-12 w-full">
                <path
                  d="M0,42 C30,10 60,10 90,34 C120,44 150,22 180,30 C210,38 225,20 240,28 L240,48 L0,48 Z"
                  fill="#14532D"
                  fillOpacity="0.12"
                />
                <path
                  d="M0,42 C30,10 60,10 90,34 C120,44 150,22 180,30 C210,38 225,20 240,28"
                  fill="none"
                  stroke="#14532D"
                  strokeWidth="2"
                />
              </svg>
            </div>
            <div className="divide-y divide-slate-100">
              {funnelRows.map((r) => (
                <div
                  key={r.label}
                  className="flex items-center justify-between py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-ink-primary">{r.label}</div>
                    <div className="text-[11px] text-ink-secondary">{r.sublabel}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-ink-primary tabular-nums">
                      {r.value}
                    </div>
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        r.deltaPositive !== false
                          ? "text-status-verified"
                          : "text-status-danger"
                      }`}
                    >
                      {r.delta}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Active Sources / Hubs Card */}
        <Card className="lg:col-span-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">{sourcesTitle}</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {sourcesRows.map((src) => (
              <div
                key={src.name}
                className="flex items-center justify-between py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 font-mono text-xs font-bold text-brand-sovereign-green">
                    {src.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-ink-primary">
                      {src.name}
                    </div>
                    <div className="text-[11px] text-ink-secondary">
                      {src.subtitle}
                    </div>
                  </div>
                </div>
                <Badge
                  variant={
                    src.status === "Active" || src.status === "Running"
                      ? "verified"
                      : "danger"
                  }
                >
                  {src.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Weekly Activity Card */}
        <Card className="lg:col-span-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">{weeklyTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xl font-bold text-ink-primary tabular-nums">
                    {weeklyValue}
                  </span>
                  <Badge variant={weeklyDeltaPositive ? "verified" : "danger"}>
                    {weeklyDelta}
                  </Badge>
                </div>
                <div className="text-[11px] text-ink-secondary">Last 7 days</div>
              </div>
            </div>

            <div className="flex h-40 items-end justify-between gap-2 pt-2">
              {weeklyBars.map((wb) => {
                const hPct = Math.max(12, Math.round((wb.value / maxWeekly) * 100));
                return (
                  <div
                    key={wb.day}
                    className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end"
                  >
                    <div
                      className={`w-full max-w-[20px] rounded-full transition-all ${
                        wb.highlight
                          ? "bg-brand-sovereign-green"
                          : "bg-slate-200"
                      }`}
                      style={{ height: `${hPct}%` }}
                      title={`${wb.day}: ${wb.value}`}
                    />
                    <span className="text-[11px] font-medium text-ink-secondary">
                      {wb.day}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Role-specific lower workspace (PostGIS Map, Audit Ledger, Mandi Feed, Bug Triage) */}
      {children}
    </div>
  );
}
