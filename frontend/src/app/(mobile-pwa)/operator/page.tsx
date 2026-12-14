"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Truck, QrCode, UserPlus } from "lucide-react";
import { SovereigntyHeader } from "@/components/layout/SovereigntyHeader";
import { RoleSidebar } from "@/components/layout/RoleSidebar";
import { ReportIssueDrawer } from "@/components/governance/ReportIssueDrawer";
import { WeighingPad } from "@/components/pos/WeighingPad";
import { KrishiPassModal } from "@/components/pos/KrishiPassModal";
import { apiFetch } from "@/lib/api-client";
import {
  offlineDb,
  type OfflineHarvestEntry,
} from "@/lib/offline-db";
import {
  signKrishiPassOffline,
  type KrishiQrPayload,
} from "@/lib/offline-qr";
import { refreshQueuedCount, runOfflineBatchSync } from "@/lib/sync-engine";
import { getDict } from "@/lib/i18n";
import { useAppStore } from "@/store/useAppStore";

interface FarmerOption {
  id?: string;
  citizenship_no: string;
  full_name_en: string;
  full_name_ne: string;
  ward_no: number;
}

export default function OperatorPage() {
  const { locale, isOnline, user } = useAppStore();
  const t = getDict(locale);

  const [farmers, setFarmers] = useState<FarmerOption[]>([]);
  const [manifestLots, setManifestLots] = useState<OfflineHarvestEntry[]>([]);
  const [vehicleNo, setVehicleNo] = useState("Ko 1 Kha 4521");
  const [driverName, setDriverName] = useState("Dipendra Rai");
  const [driverPhone, setDriverPhone] = useState("9812345678");
  const [destinationHub, setDestinationHub] = useState("Dharan Krishi Bazar");
  const [issuedPass, setIssuedPass] = useState<KrishiQrPayload | null>(null);

  useEffect(() => {
    async function loadFarmers() {
      const localFarmers = await offlineDb.farmers.toArray();
      let merged: FarmerOption[] = localFarmers.map((f) => ({
        citizenship_no: f.citizenship_no,
        full_name_en: f.full_name_en,
        full_name_ne: f.full_name_ne,
        ward_no: f.ward_no,
      }));
      if (isOnline && useAppStore.getState().accessToken) {
        try {
          const remote = await apiFetch<FarmerOption[]>("/kyc/farmers");
          const seen = new Set(merged.map((m) => m.citizenship_no));
          for (const r of remote) {
            if (!seen.has(r.citizenship_no)) merged.push(r);
          }
        } catch {
          // stay offline-safe
        }
      }
      setFarmers(merged);
    }
    void loadFarmers();
  }, [isOnline]);

  const totalWeightKg = manifestLots.reduce(
    (sum, item) => sum + item.net_weight_kg,
    0
  );
  const totalValueNpr = manifestLots.reduce(
    (sum, item) => sum + item.total_value_npr,
    0
  );
  // 0.5% municipal export fee
  const municipalTaxNpr = Number((totalValueNpr * 0.005).toFixed(2));

  const handleGeneratePass = async () => {
    if (manifestLots.length === 0) return;
    const chalaniCode = `KSH-2083-${Math.floor(1000 + Math.random() * 9000)}`;
    const passClientUuid = crypto.randomUUID();
    const sig = await signKrishiPassOffline(
      chalaniCode,
      vehicleNo,
      totalWeightKg,
      municipalTaxNpr
    );

    await offlineDb.transitPasses.add({
      client_uuid: passClientUuid,
      chalani_code: chalaniCode,
      origin_ward: user?.ward_no || 3,
      vehicle_no: vehicleNo,
      driver_name: driverName,
      driver_phone: driverPhone,
      destination_hub: destinationHub,
      total_weight_kg: Number(totalWeightKg.toFixed(2)),
      municipal_tax_npr: municipalTaxNpr,
      tax_paid: true,
      hmac_signature: sig,
      issued_at: new Date().toISOString(),
      synced: 0,
    });

    for (const lot of manifestLots) {
      if (lot.id) {
        await offlineDb.harvestEntries.update(lot.id, {
          transit_pass_client_uuid: passClientUuid,
        });
      }
    }

    await refreshQueuedCount();
    if (isOnline) {
      await runOfflineBatchSync();
    }

    setIssuedPass({
      chalani_code: chalaniCode,
      vehicle_no: vehicleNo,
      total_weight_kg: Number(totalWeightKg.toFixed(2)),
      municipal_tax_npr: municipalTaxNpr,
      destination_hub: destinationHub,
      origin_ward: user?.ward_no || 3,
      sig,
    });
    setManifestLots([]);
  };

  return (
    <div className="min-h-screen bg-surface-canvas">
      <SovereigntyHeader />
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        <RoleSidebar />
        <main className="flex-1 p-4 sm:p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
                {user?.hub_or_gate_name || "Basantapur Krishi Sahakari"}
              </h1>
              <p className="text-xs font-medium text-ink-secondary">
                Ward {user?.ward_no || 3} • Offline-First Cooperative POS
              </p>
            </div>
            <Link
              href="/operator/kyc"
              className="touch-target inline-flex items-center gap-2 rounded-lg border border-brand-sovereign-green bg-white px-4 py-2 text-sm font-bold text-brand-sovereign-green hover:bg-green-50"
            >
              <UserPlus className="h-4 w-4" />
              {t.operator.kycLink}
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <WeighingPad
                farmers={farmers}
                onLotAdded={(entry) =>
                  setManifestLots((prev) => [entry, ...prev])
                }
              />
            </div>

            {/* Active Vehicle Load Manifest Builder */}
            <div className="xl:col-span-5 rounded-xl border border-slate-200 bg-surface-card p-5 shadow-sm space-y-4">
              <h2 className="text-lg font-semibold text-ink-primary flex items-center gap-2">
                <Truck className="h-5 w-5 text-brand-civic-crimson" />
                {t.operator.manifestTitle}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                    {t.operator.vehicleNo}
                  </label>
                  <input
                    value={vehicleNo}
                    onChange={(e) => setVehicleNo(e.target.value)}
                    className="touch-target w-full rounded-lg border border-slate-300 px-3 font-mono text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                    {t.operator.destinationHub}
                  </label>
                  <select
                    value={destinationHub}
                    onChange={(e) => setDestinationHub(e.target.value)}
                    className="touch-target w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold"
                  >
                    <option>Dharan Krishi Bazar</option>
                    <option>Itahari Wholesale Hub</option>
                    <option>Biratnagar Mandi</option>
                    <option>Birtamode Krishi Bazar</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                    {t.operator.driverName}
                  </label>
                  <input
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    className="touch-target w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                    {t.operator.driverPhone}
                  </label>
                  <input
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    className="touch-target w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
                {manifestLots.length === 0 ? (
                  <div className="p-4 text-center text-xs text-ink-secondary">
                    Record harvest lots on the left to add them to this vehicle load.
                  </div>
                ) : (
                  manifestLots.map((lot) => (
                    <div
                      key={lot.client_uuid}
                      className="flex items-center justify-between px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-ink-primary">
                          {lot.farmer_name_display}
                        </div>
                        <div className="text-ink-secondary">
                          {lot.crop_type} • Grade {lot.grade}
                        </div>
                      </div>
                      <div className="text-right font-mono font-bold tabular-nums">
                        <div>{lot.net_weight_kg.toFixed(2)} kg</div>
                        <div className="text-brand-sovereign-green">
                          NPR {lot.total_value_npr.toLocaleString("en-IN")}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Total Load Weight</span>
                  <span className="font-mono font-bold tabular-nums">
                    {totalWeightKg.toFixed(2)} kg
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">
                    {t.operator.municipalTax}
                  </span>
                  <span className="font-mono font-bold text-brand-civic-crimson tabular-nums">
                    NPR {municipalTaxNpr.toFixed(2)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={manifestLots.length === 0}
                onClick={() => void handleGeneratePass()}
                className="touch-target w-full inline-flex items-center justify-center gap-2 rounded-lg bg-brand-sovereign-green px-4 py-3 text-sm font-bold text-white hover:opacity-95 disabled:opacity-40"
              >
                <QrCode className="h-4 w-4" />
                {t.operator.generatePass}
              </button>
            </div>
          </div>
        </main>
      </div>

      <KrishiPassModal
        passData={issuedPass}
        onClose={() => setIssuedPass(null)}
      />
      <ReportIssueDrawer />
    </div>
  );
}
