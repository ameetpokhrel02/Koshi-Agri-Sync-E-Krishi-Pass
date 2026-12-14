"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Truck, CheckCircle2, PackageCheck, Scale, Clock } from "lucide-react";
import { SovereigntyHeader } from "@/components/layout/SovereigntyHeader";
import { RoleSidebar } from "@/components/layout/RoleSidebar";
import { ReportIssueDrawer } from "@/components/governance/ReportIssueDrawer";
import { KoshiCrmDashboard } from "@/components/dashboard/KoshiCrmDashboard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api-client";
import { getDict } from "@/lib/i18n";
import { useAppStore } from "@/store/useAppStore";

interface FeedItem {
  id: string;
  chalani_code: string;
  origin_municipality_en: string;
  origin_municipality_ne: string;
  origin_ward: number;
  vehicle_no: string;
  destination_hub: string;
  crop_type: string;
  grade: string;
  total_weight_kg: number;
  municipal_tax_npr: number;
  status: string;
  eta_hours: number;
  bids_count: number;
}

const WHOLESALE_MONTHLY = [
  { month: "Bai", primary: 35, pipeline: 28 },
  { month: "Jes", primary: 60, pipeline: 42 },
  { month: "Asa", primary: 52, pipeline: 38 },
  { month: "Shr", primary: 48, pipeline: 32 },
  { month: "Bha", primary: 72, pipeline: 50 },
  { month: "Ash", primary: 55, pipeline: 40 },
  { month: "Kar", primary: 68, pipeline: 45 },
  { month: "Man", primary: 50, pipeline: 35 },
  { month: "Pou", primary: 42, pipeline: 30 },
  { month: "Mag", primary: 84, pipeline: 58 },
  { month: "Fal", primary: 49, pipeline: 36 },
  { month: "Cha", primary: 64, pipeline: 44 },
];

export default function WholesalerPage() {
  const { locale } = useAppStore();
  const t = getDict(locale);
  const [items, setItems] = useState<FeedItem[]>([]);
  const [selectedLot, setSelectedLot] = useState<FeedItem | null>(null);
  const [offeredRate, setOfferedRate] = useState("2050");
  const [bidMsg, setBidMsg] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadFeed = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await apiFetch<{ items: FeedItem[] }>("/wholesale/live-feed");
      setItems(res.items);
    } catch {
      // ignore offline
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLot) return;
    setBidMsg(null);
    try {
      await apiFetch("/wholesale/bid", {
        method: "POST",
        body: JSON.stringify({
          transit_pass_id: selectedLot.id,
          offered_rate_per_kg: Number(offeredRate),
        }),
      });
      setBidMsg(`Advance bid placed for ${selectedLot.chalani_code}`);
      setSelectedLot(null);
      void loadFeed();
    } catch (err) {
      setBidMsg(err instanceof Error ? err.message : "Bid failed");
    }
  };

  const totalTonnageMt = (
    items.reduce((sum, i) => sum + i.total_weight_kg, 0) / 1000
  ).toFixed(2);
  const totalBids = items.reduce((sum, i) => sum + i.bids_count, 0);

  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas">
      <SovereigntyHeader />
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col lg:flex-row">
        <RoleSidebar />
        <main className="flex-1 p-4 sm:p-6">
          <KoshiCrmDashboard
            title={t.wholesaler.title}
            subtitle={t.wholesaler.subtitle}
            refreshing={refreshing}
            onRefresh={() => void loadFeed()}
            kpis={[
              {
                label: "Incoming Trucks",
                value: String(items.length),
                sublabel: "Live corridor",
                delta: "+12%",
                deltaPositive: true,
                icon: Truck,
              },
              {
                label: "Available Tonnage",
                value: `${totalTonnageMt} MT`,
                sublabel: "Grade A & B",
                delta: "+8%",
                deltaPositive: true,
                icon: Scale,
              },
              {
                label: "Active Pre-Bids",
                value: String(totalBids),
                sublabel: "Reserved lots",
                delta: "+15%",
                deltaPositive: true,
                icon: PackageCheck,
              },
              {
                label: "Avg Corridor ETA",
                value: "3.5 hrs",
                sublabel: "To Dharan Mandi",
                delta: "-10%",
                deltaPositive: true,
                icon: Clock,
              },
            ]}
            overviewTitle="Mandi Procurement Volume"
            overviewValue={`${totalTonnageMt} MT`}
            overviewDelta="+16%"
            overviewPrimaryLabel="Verified Arriving"
            overviewPipelineLabel="Pre-Bid Reserved"
            monthlySeries={WHOLESALE_MONTHLY}
            donutTitle="Destination Hubs"
            donutTotalLabel={`${items.length} Lots`}
            donutSlices={[
              { label: "Dharan Bazar", valueLabel: "52%", delta: "+5.2%", pct: 52, color: "#14532D" },
              { label: "Itahari Hub", valueLabel: "30%", delta: "+3.1%", pct: 30, color: "#0D9488" },
              { label: "Biratnagar", valueLabel: "18%", delta: "+1.4%", pct: 18, color: "#D97706" },
            ]}
            funnelTitle="Procurement Funnel"
            funnelRateLabel="78.5%"
            funnelRows={[
              { label: "Hill Lots Listed", sublabel: "Verified E-Krishi", value: String(items.length), delta: "+12%" },
              { label: "Advance Bids Placed", sublabel: "Mandi Traders", value: String(totalBids), delta: "+9%" },
              { label: "Settled at Gate", sublabel: "Zero Middlemen", value: "100%", delta: "+4%" },
            ]}
            sourcesTitle="Origin Cooperatives"
            sourcesRows={[
              { name: "Basantapur Sahakari", subtitle: "Large Cardamom • Grade A", status: "Active" },
              { name: "Dhankuta Ginger Hub", subtitle: "Fresh Ginger • Grade A", status: "Running" },
              { name: "Ilam Spice Co-op", subtitle: "Akabare Chili • Grade A", status: "Active" },
              { name: "Lasune Collection", subtitle: "Seed Potato • Grade B", status: "Running" },
            ]}
            weeklyTitle="Weekly Mandi Intake"
            weeklyValue={`${totalTonnageMt} MT`}
            weeklyDelta="+9%"
            weeklyDeltaPositive={true}
            weeklyBars={[
              { day: "Mon", value: 38 },
              { day: "Tue", value: 70 },
              { day: "Wed", value: 85, highlight: true },
              { day: "Thu", value: 62 },
              { day: "Fri", value: 74 },
              { day: "Sat", value: 50 },
              { day: "Sun", value: 44 },
            ]}
          >
            {bidMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm font-semibold text-status-verified">
                <CheckCircle2 className="h-4 w-4" />
                {bidMsg}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {items.map((item) => (
                <Card key={item.id} className="flex flex-col justify-between">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-brand-sovereign-green">
                        {item.chalani_code}
                      </span>
                      <Badge variant="verified">{item.status}</Badge>
                    </div>
                    <div className="text-lg font-bold text-ink-primary">
                      {item.crop_type} • Grade {item.grade}
                    </div>
                    <div className="text-xs text-ink-secondary flex items-center gap-1.5">
                      <Truck className="h-3.5 w-3.5" />
                      {locale === "ne"
                        ? item.origin_municipality_ne
                        : item.origin_municipality_en}{" "}
                      (W-{item.origin_ward}) → {item.destination_hub}
                    </div>
                    <div className="flex justify-between rounded-lg bg-slate-50 p-2.5 text-xs">
                      <span>
                        Weight:{" "}
                        <strong className="font-mono">
                          {item.total_weight_kg.toFixed(2)} kg
                        </strong>
                      </span>
                      <span>
                        ETA: <strong className="font-mono">{item.eta_hours}h</strong>
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="touch"
                      className="w-full"
                      onClick={() => setSelectedLot(item)}
                    >
                      {t.wholesaler.placeBid} ({item.bids_count})
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </KoshiCrmDashboard>

          <Dialog
            open={Boolean(selectedLot)}
            onOpenChange={(open) => {
              if (!open) setSelectedLot(null);
            }}
          >
            <DialogContent onClose={() => setSelectedLot(null)}>
              <DialogHeader>
                <DialogTitle>
                  {t.wholesaler.placeBid}: {selectedLot?.chalani_code}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmitBid} className="space-y-4">
                <Field>
                  <FieldLabel htmlFor="offered-rate">
                    {t.wholesaler.offeredRate}
                  </FieldLabel>
                  <Input
                    id="offered-rate"
                    type="number"
                    required
                    min="1"
                    value={offeredRate}
                    onChange={(e) => setOfferedRate(e.target.value)}
                    className="font-mono font-bold"
                  />
                </Field>
                <div className="text-sm font-semibold text-ink-secondary">
                  Total Lot Bid:{" "}
                  <span className="font-mono text-brand-sovereign-green">
                    NPR{" "}
                    {(
                      (selectedLot?.total_weight_kg || 0) *
                      (Number(offeredRate) || 0)
                    ).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setSelectedLot(null)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="flex-1">
                    {t.wholesaler.submitBid}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </main>
      </div>
      <ReportIssueDrawer />
    </div>
  );
}
