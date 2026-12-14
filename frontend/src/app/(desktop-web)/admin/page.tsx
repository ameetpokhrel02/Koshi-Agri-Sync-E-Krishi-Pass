"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  FileText,
  TrendingUp,
  ShieldCheck,
  Building2,
  Users,
  Search,
  MapPin,
} from "lucide-react";
import { SovereigntyHeader } from "@/components/layout/SovereigntyHeader";
import { RoleSidebar } from "@/components/layout/RoleSidebar";
import { ReportIssueDrawer } from "@/components/governance/ReportIssueDrawer";
import { KoshiCrmDashboard } from "@/components/dashboard/KoshiCrmDashboard";
import { WardHeatmap } from "@/components/map/WardHeatmap";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch, getApiBaseUrl } from "@/lib/api-client";
import { getDict } from "@/lib/i18n";
import { useAppStore } from "@/store/useAppStore";

interface DashboardData {
  kpis: {
    total_dispatch_mt: number;
    total_revenue_npr: number;
    active_cooperatives_and_gates: number;
    verified_farmers: number;
    total_passes: number;
  };
  ward_geojson: {
    type: "FeatureCollection";
    features: Array<{
      type: "Feature";
      properties: {
        ward_no: number;
        pass_count: number;
        tonnage_mt: number;
        revenue_npr: number;
      };
      geometry: { type: "Polygon"; coordinates: number[][][] };
    }>;
  };
  recent_ledger: Array<{
    chalani_code: string;
    origin_ward: number;
    vehicle_no: string;
    destination_hub: string;
    total_weight_kg: number;
    municipal_tax_npr: number;
    status: string;
    issued_at: string;
  }>;
}

const ADMIN_MONTHLY = [
  { month: "Bai", primary: 42, pipeline: 38 },
  { month: "Jes", primary: 75, pipeline: 60 },
  { month: "Asa", primary: 68, pipeline: 55 },
  { month: "Shr", primary: 54, pipeline: 45 },
  { month: "Bha", primary: 80, pipeline: 65 },
  { month: "Ash", primary: 62, pipeline: 48 },
  { month: "Kar", primary: 74, pipeline: 58 },
  { month: "Man", primary: 58, pipeline: 42 },
  { month: "Pou", primary: 48, pipeline: 36 },
  { month: "Mag", primary: 92, pipeline: 70 },
  { month: "Fal", primary: 52, pipeline: 40 },
  { month: "Cha", primary: 68, pipeline: 52 },
];

export default function AdminDashboardPage() {
  const { locale, accessToken } = useAppStore();
  const t = getDict(locale);
  const [data, setData] = useState<DashboardData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const loadDashboard = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await apiFetch<DashboardData>("/governance/dashboard");
      setData(res);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch {
      // keep existing state if offline
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const filteredLedger = useMemo(() => {
    const rows = data?.recent_ledger ?? [];
    return rows.filter((row) => {
      const matchesStatus =
        statusFilter === "ALL" || row.status === statusFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        row.chalani_code.toLowerCase().includes(q) ||
        row.vehicle_no.toLowerCase().includes(q) ||
        row.destination_hub.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [data, searchQuery, statusFilter]);

  const downloadAudit = async (format: "csv" | "pdf") => {
    const res = await fetch(
      `${getApiBaseUrl()}/api/v1/governance/export-audit?format=${format}`,
      {
        headers: accessToken
          ? { Authorization: `Bearer ${accessToken}` }
          : undefined,
      }
    );
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `koshi_audit_ledger.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas">
      <SovereigntyHeader />
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col lg:flex-row">
        <RoleSidebar />
        <main className="flex-1 p-4 sm:p-6">
          <KoshiCrmDashboard
            title={t.admin.title}
            subtitle={`Executive Telemetry & Municipal Revenue Ledger${
              lastUpdated ? ` • Updated ${lastUpdated}` : ""
            }`}
            loading={!data}
            refreshing={refreshing}
            onRefresh={() => void loadDashboard()}
            headerActions={
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void downloadAudit("csv")}
                >
                  <Download className="h-4 w-4 text-brand-sovereign-green" />
                  {t.admin.exportCsv}
                </Button>
                <Button
                  type="button"
                  variant="navy"
                  size="sm"
                  onClick={() => void downloadAudit("pdf")}
                >
                  <FileText className="h-4 w-4" />
                  {t.admin.exportPdf}
                </Button>
              </>
            }
            kpis={[
              {
                label: t.admin.dispatchMt,
                value: `${data?.kpis.total_dispatch_mt ?? 0} MT`,
                sublabel: "Last 7 days",
                delta: "+18.4%",
                deltaPositive: true,
                icon: TrendingUp,
              },
              {
                label: t.admin.revenueNpr,
                value: `NPR ${(data?.kpis.total_revenue_npr ?? 0).toLocaleString("en-IN")}`,
                sublabel: "0% Leakage",
                delta: "+12%",
                deltaPositive: true,
                icon: ShieldCheck,
              },
              {
                label: t.admin.activeHubs,
                value: String(data?.kpis.active_cooperatives_and_gates ?? 0),
                sublabel: "Wards online",
                delta: "100%",
                deltaPositive: true,
                icon: Building2,
              },
              {
                label: t.admin.verifiedFarmers,
                value: String(data?.kpis.verified_farmers ?? 0),
                sublabel: "Local OCR KYC",
                delta: "+8%",
                deltaPositive: true,
                icon: Users,
              },
            ]}
            overviewTitle="Municipal Revenue Overview"
            overviewValue={`NPR ${(data?.kpis.total_revenue_npr ?? 0).toLocaleString("en-IN")}`}
            overviewDelta="+18%"
            overviewPrimaryLabel="Verified Tax"
            overviewPipelineLabel="En Route Pipeline"
            monthlySeries={ADMIN_MONTHLY}
            donutTitle="Revenue Sources (Crops)"
            donutTotalLabel={`NPR ${(data?.kpis.total_revenue_npr ?? 0).toLocaleString("en-IN")}`}
            donutSlices={[
              { label: "Cardamom", valueLabel: "64%", delta: "+4.7%", pct: 64, color: "#14532D" },
              { label: "Ginger", valueLabel: "22%", delta: "+2.1%", pct: 22, color: "#0D9488" },
              { label: "Akabare & Veg", valueLabel: "14%", delta: "-1.2%", deltaPositive: false, pct: 14, color: "#D97706" },
            ]}
            funnelTitle="Transit Funnel"
            funnelRateLabel="92.4%"
            funnelRows={[
              { label: "Harvest Lots Weighed", sublabel: "Cooperatives", value: `${data?.kpis.total_dispatch_mt ?? 0} MT`, delta: "+13.2%" },
              { label: "E-Krishi Passes Issued", sublabel: "HMAC Signed", value: String(data?.kpis.total_passes ?? 0), delta: "+10.4%" },
              { label: "Check-Post Verified", sublabel: "Bhedetar Gate", value: "92%", delta: "+5.1%" },
            ]}
            sourcesTitle="Active Hubs & Check-Posts"
            sourcesRows={[
              { name: "Basantapur Sahakari", subtitle: "Laligurans Ward 3", status: "Active" },
              { name: "Bhedetar Exit Gate #1", subtitle: "Dhankuta Corridor", status: "Running" },
              { name: "Jorpati Check-Post", subtitle: "Highway Telemetry", status: "Running" },
              { name: "Ilam Tea & Spice Hub", subtitle: "Ilam Municipality", status: "Active" },
              { name: "Ward 7 Chhitang", subtitle: "Pending Sync", status: "Paused" },
            ]}
            weeklyTitle="Weekly Transit Tax"
            weeklyValue={`NPR ${(data?.kpis.total_revenue_npr ?? 0).toLocaleString("en-IN")}`}
            weeklyDelta="+14%"
            weeklyDeltaPositive={true}
            weeklyBars={[
              { day: "Mon", value: 45 },
              { day: "Tue", value: 92, highlight: true },
              { day: "Wed", value: 64 },
              { day: "Thu", value: 58 },
              { day: "Fri", value: 78 },
              { day: "Sat", value: 42 },
              { day: "Sun", value: 50 },
            ]}
          >
            {/* PostGIS Ward Heatmap Card */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-brand-civic-crimson" />
                  {t.admin.wardHeatmap}
                </CardTitle>
                <CardDescription>
                  Spatial ward-wise dispatch volume &amp; municipal tax collection
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="map">
                  <TabsList className="max-w-xs mb-2">
                    <TabsTrigger value="map">PostGIS Map</TabsTrigger>
                    <TabsTrigger value="wards">Ward Breakdown</TabsTrigger>
                  </TabsList>
                  <TabsContent value="map">
                    <WardHeatmap geojson={data?.ward_geojson ?? null} />
                  </TabsContent>
                  <TabsContent value="wards">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Ward</TableHead>
                          <TableHead>Passes</TableHead>
                          <TableHead>Volume (MT)</TableHead>
                          <TableHead>Revenue (NPR)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(data?.ward_geojson.features ?? []).map((f) => (
                          <TableRow key={f.properties.ward_no}>
                            <TableCell className="font-mono font-bold">
                              Ward {f.properties.ward_no}
                            </TableCell>
                            <TableCell className="font-mono">
                              {f.properties.pass_count}
                            </TableCell>
                            <TableCell className="font-mono tabular-nums">
                              {f.properties.tonnage_mt}
                            </TableCell>
                            <TableCell className="font-mono tabular-nums text-brand-sovereign-green">
                              NPR {f.properties.revenue_npr.toLocaleString("en-IN")}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* Searchable & Filterable Audit Ledger Table */}
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <CardTitle>Recent Transit Tax Ledger (0% Leakage)</CardTitle>
                  <CardDescription>
                    Cryptographically signed E-Krishi Passes across all wards
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-3 h-4 w-4 text-ink-secondary" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Chalani / Vehicle..."
                      className="min-h-[38px] w-52 pl-8 text-xs"
                    />
                  </div>
                  {(["ALL", "ISSUED", "VERIFIED_EXIT", "FLAGGED"] as const).map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      variant={statusFilter === st ? "default" : "outline"}
                      onClick={() => setStatusFilter(st)}
                    >
                      {st}
                    </Button>
                  ))}
                </div>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Chalani</TableHead>
                      <TableHead>Ward</TableHead>
                      <TableHead>Vehicle</TableHead>
                      <TableHead>Destination</TableHead>
                      <TableHead>Weight (kg)</TableHead>
                      <TableHead>Tax (NPR)</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLedger.map((row) => (
                      <TableRow key={row.chalani_code}>
                        <TableCell className="font-mono font-bold">
                          {row.chalani_code}
                        </TableCell>
                        <TableCell className="font-mono">
                          W-{row.origin_ward}
                        </TableCell>
                        <TableCell className="font-mono">{row.vehicle_no}</TableCell>
                        <TableCell>{row.destination_hub}</TableCell>
                        <TableCell className="font-mono tabular-nums">
                          {row.total_weight_kg.toFixed(2)}
                        </TableCell>
                        <TableCell className="font-mono tabular-nums">
                          {row.municipal_tax_npr.toFixed(2)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              row.status === "FLAGGED"
                                ? "danger"
                                : row.status === "VERIFIED_EXIT"
                                ? "verified"
                                : "navy"
                            }
                          >
                            {row.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </KoshiCrmDashboard>
        </main>
      </div>
      <ReportIssueDrawer />
    </div>
  );
}
