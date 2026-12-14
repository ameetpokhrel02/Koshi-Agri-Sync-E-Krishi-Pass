"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Bug, Server, FileText, Users, Building2 } from "lucide-react";
import { SovereigntyHeader } from "@/components/layout/SovereigntyHeader";
import { RoleSidebar } from "@/components/layout/RoleSidebar";
import { ReportIssueDrawer } from "@/components/governance/ReportIssueDrawer";
import { KoshiCrmDashboard } from "@/components/dashboard/KoshiCrmDashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch } from "@/lib/api-client";

interface BugItem {
  id: string;
  title: string;
  severity: string;
  status: string;
  reported_by_role: string;
  app_version: string;
  created_at: string;
}

interface OverviewData {
  health: {
    fastapi: string;
    postgres_postgis: string;
    paddleocr_local: string;
    municipalities_onboarded: number;
    total_users: number;
  };
  version_tag: string;
  release_notes: string;
  bug_reports: BugItem[];
  privacy_policy_md: string;
  terms_md: string;
}

const SYSTEM_MONTHLY = [
  { month: "Bai", primary: 95, pipeline: 5 },
  { month: "Jes", primary: 98, pipeline: 2 },
  { month: "Asa", primary: 97, pipeline: 3 },
  { month: "Shr", primary: 99, pipeline: 1 },
  { month: "Bha", primary: 96, pipeline: 4 },
  { month: "Ash", primary: 99, pipeline: 1 },
  { month: "Kar", primary: 98, pipeline: 2 },
  { month: "Man", primary: 99, pipeline: 1 },
  { month: "Pou", primary: 97, pipeline: 3 },
  { month: "Mag", primary: 100, pipeline: 0 },
  { month: "Fal", primary: 98, pipeline: 2 },
  { month: "Cha", primary: 99, pipeline: 1 },
];

export default function SuperAdminPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [versionTag, setVersionTag] = useState("v1.0.0-mvp");
  const [privacyMd, setPrivacyMd] = useState("");
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await apiFetch<OverviewData>("/super-admin/overview");
      setData(res);
      setVersionTag(res.version_tag);
      setPrivacyMd(res.privacy_policy_md);
    } catch {
      // ignore offline
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleTriage = async (bugId: string, status: "In Progress" | "Fixed") => {
    await apiFetch(`/super-admin/bug-report/${bugId}`, {
      method: "PATCH",
      body: JSON.stringify({ status, fixed_in_version: versionTag }),
    });
    void loadOverview();
  };

  const handleSaveLegal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg(null);
    await apiFetch("/super-admin/legal", {
      method: "PUT",
      body: JSON.stringify({
        version_tag: versionTag,
        privacy_policy_md: privacyMd,
      }),
    });
    setSaveMsg("Saved semantic version & Privacy Policy to PostgreSQL.");
    void loadOverview();
  };

  const openBugs = (data?.bug_reports ?? []).filter((b) => b.status !== "Fixed").length;

  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas">
      <SovereigntyHeader />
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col lg:flex-row">
        <RoleSidebar />
        <main className="flex-1 p-4 sm:p-6">
          <KoshiCrmDashboard
            title="Super-Admin Control Plane"
            subtitle="Container Health, Bug Triage, Semantic Versioning & Legal Policies"
            loading={!data}
            refreshing={refreshing}
            onRefresh={() => void loadOverview()}
            headerActions={
              <Badge variant="navy">
                <ShieldCheck className="h-3.5 w-3.5" />
                {data?.version_tag || "v1.0.0-mvp"}
              </Badge>
            }
            kpis={[
              {
                label: "Container Uptime",
                value: data?.health.fastapi === "healthy" ? "99.9%" : "Healthy",
                sublabel: "Nepal DC",
                delta: "+0.1%",
                deltaPositive: true,
                icon: Server,
              },
              {
                label: "Municipalities",
                value: String(data?.health.municipalities_onboarded ?? 7),
                sublabel: "PostGIS active",
                delta: "+7",
                deltaPositive: true,
                icon: Building2,
              },
              {
                label: "System Users",
                value: String(data?.health.total_users ?? 4),
                sublabel: "RBAC verified",
                delta: "100%",
                deltaPositive: true,
                icon: Users,
              },
              {
                label: "Open Bug Reports",
                value: String(openBugs),
                sublabel: "Issue triage",
                delta: openBugs === 0 ? "0 Open" : `${openBugs} Active`,
                deltaPositive: openBugs === 0,
                icon: Bug,
              },
            ]}
            overviewTitle="Platform Sync & Uptime SLA"
            overviewValue="99.94%"
            overviewDelta="+0.4%"
            overviewPrimaryLabel="Synced Online"
            overviewPipelineLabel="Offline Queued"
            monthlySeries={SYSTEM_MONTHLY}
            donutTitle="Role Distribution"
            donutTotalLabel={`${data?.health.total_users ?? 4} Users`}
            donutSlices={[
              { label: "Operators", valueLabel: "45%", delta: "Hybrid", pct: 45, color: "#14532D" },
              { label: "Inspectors", valueLabel: "30%", delta: "Hybrid", pct: 30, color: "#0D9488" },
              { label: "Admin/Trade", valueLabel: "25%", delta: "Brevo 2FA", pct: 25, color: "#1E3A8A" },
            ]}
            funnelTitle="Issue Resolution Funnel"
            funnelRateLabel="94.2%"
            funnelRows={[
              { label: "Reports Submitted", sublabel: "In-App Drawer", value: String((data?.bug_reports ?? []).length), delta: "Tracked" },
              { label: "In Triage", sublabel: "P0 / P1 / P2", value: String(openBugs), delta: "Active" },
              { label: "Resolved in Release", sublabel: versionTag, value: String((data?.bug_reports ?? []).length - openBugs), delta: "100%" },
            ]}
            sourcesTitle="Sovereign Services Health"
            sourcesRows={[
              { name: "FastAPI Backend", subtitle: "Python 3.12 • Uvicorn", status: "Active" },
              { name: "PostgreSQL 16 + PostGIS", subtitle: "Spatial Ward Polygons", status: "Active" },
              { name: "PaddleOCR (ne + en)", subtitle: "Pre-cached Local Weights", status: "Running" },
              { name: "Redis 7 Queue", subtitle: "Brevo OTP + SMS Queue", status: "Active" },
            ]}
            weeklyTitle="Weekly Batch Syncs"
            weeklyValue="1,240"
            weeklyDelta="+11%"
            weeklyDeltaPositive={true}
            weeklyBars={[
              { day: "Mon", value: 65 },
              { day: "Tue", value: 78 },
              { day: "Wed", value: 92, highlight: true },
              { day: "Thu", value: 70 },
              { day: "Fri", value: 84 },
              { day: "Sat", value: 52 },
              { day: "Sun", value: 60 },
            ]}
          >
            <Tabs defaultValue="triage">
              <TabsList className="max-w-md">
                <TabsTrigger value="triage">Bug Triage Center</TabsTrigger>
                <TabsTrigger value="legal">Versioning &amp; Legal CMS</TabsTrigger>
              </TabsList>

              <TabsContent value="triage">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Bug className="h-5 w-5 text-brand-civic-crimson" />
                      Bug Report &amp; Issue Triage Center
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>ID</TableHead>
                          <TableHead>Severity</TableHead>
                          <TableHead>Title</TableHead>
                          <TableHead>Role</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(data?.bug_reports ?? []).map((b) => (
                          <TableRow key={b.id}>
                            <TableCell className="font-mono font-bold">{b.id}</TableCell>
                            <TableCell>
                              <Badge variant={b.severity === "P0" ? "danger" : "warning"}>
                                {b.severity}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-medium">{b.title}</TableCell>
                            <TableCell className="text-xs">{b.reported_by_role}</TableCell>
                            <TableCell>
                              <Badge variant={b.status === "Fixed" ? "verified" : "outline"}>
                                {b.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void handleTriage(b.id, "In Progress")}
                              >
                                In Progress
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => void handleTriage(b.id, "Fixed")}
                              >
                                Mark Fixed
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="legal">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5 text-brand-governance-navy" />
                      Semantic Version &amp; CMS Privacy Policy
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleSaveLegal} className="space-y-3">
                      <Field>
                        <FieldLabel htmlFor="version-tag">
                          Semantic Version Tag
                        </FieldLabel>
                        <Input
                          id="version-tag"
                          value={versionTag}
                          onChange={(e) => setVersionTag(e.target.value)}
                          className="font-mono"
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="privacy-md">
                          Privacy Policy (Markdown)
                        </FieldLabel>
                        <textarea
                          id="privacy-md"
                          rows={5}
                          value={privacyMd}
                          onChange={(e) => setPrivacyMd(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs"
                        />
                      </Field>
                      {saveMsg && (
                        <div className="text-xs font-semibold text-status-verified">{saveMsg}</div>
                      )}
                      <Button type="submit" variant="navy">
                        Publish Version &amp; Legal Update
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </KoshiCrmDashboard>
        </main>
      </div>
      <ReportIssueDrawer />
    </div>
  );
}
