"use client";

import React, { useState } from "react";
import { Scale, PlusCircle, RotateCcw } from "lucide-react";
import { offlineDb, type OfflineHarvestEntry } from "@/lib/offline-db";
import { refreshQueuedCount } from "@/lib/sync-engine";
import { useAppStore } from "@/store/useAppStore";
import { getDict } from "@/lib/i18n";

const CROPS = [
  { id: "CARDAMOM", en: "Large Cardamom", ne: "अलैंची", defaultRate: 1980 },
  { id: "GINGER", en: "Ginger", ne: "अदुवा", defaultRate: 140 },
  { id: "AKABARE", en: "Akabare Chili", ne: "अकबरे खुर्सानी", defaultRate: 380 },
  { id: "CABBAGE", en: "Cabbage", ne: "बन्दाकोपी", defaultRate: 45 },
  { id: "POTATO", en: "Seed Potato", ne: "बीउ आलु", defaultRate: 65 },
] as const;

interface FarmerOption {
  id?: string;
  citizenship_no: string;
  full_name_en: string;
  full_name_ne: string;
  ward_no: number;
}

export function WeighingPad({
  farmers,
  onLotAdded,
}: {
  farmers: FarmerOption[];
  onLotAdded: (entry: OfflineHarvestEntry) => void;
}) {
  const { locale, user } = useAppStore();
  const t = getDict(locale);

  const [selectedCit, setSelectedCit] = useState(
    farmers[0]?.citizenship_no || "11-01-76-04321"
  );
  const [cropType, setCropType] = useState<OfflineHarvestEntry["crop_type"]>("CARDAMOM");
  const [grade, setGrade] = useState<OfflineHarvestEntry["grade"]>("A");
  const [netWeight, setNetWeight] = useState<string>("50.00");
  const [ratePerKg, setRatePerKg] = useState<string>("1980");
  const [tareKg, setTareKg] = useState<string>("0");

  const effectiveWeight = Math.max(
    0,
    (parseFloat(netWeight) || 0) - (parseFloat(tareKg) || 0)
  );
  const totalValue = effectiveWeight * (parseFloat(ratePerKg) || 0);

  const handleCropChange = (id: OfflineHarvestEntry["crop_type"]) => {
    setCropType(id);
    const found = CROPS.find((c) => c.id === id);
    if (found) setRatePerKg(String(found.defaultRate));
  };

  const handleAddLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (effectiveWeight <= 0) return;

    const farmer = farmers.find((f) => f.citizenship_no === selectedCit) || {
      citizenship_no: selectedCit,
      full_name_en: "Harka Bahadur Tamang",
      full_name_ne: "हर्क बहादुर तामाङ",
      ward_no: user?.ward_no || 3,
    };

    const entry: OfflineHarvestEntry = {
      client_uuid: crypto.randomUUID(),
      farmer_id: farmer.id,
      farmer_citizenship_no: farmer.citizenship_no,
      farmer_name_display:
        locale === "ne" ? farmer.full_name_ne : farmer.full_name_en,
      ward_no: farmer.ward_no || user?.ward_no || 3,
      crop_type: cropType,
      grade,
      net_weight_kg: Number(effectiveWeight.toFixed(2)),
      rate_per_kg: Number((parseFloat(ratePerKg) || 0).toFixed(2)),
      total_value_npr: Number(totalValue.toFixed(2)),
      recorded_at_bs: "2083-08-28",
      recorded_at: new Date().toISOString(),
      synced: 0,
    };

    await offlineDb.harvestEntries.add(entry);
    await refreshQueuedCount();
    onLotAdded(entry);
  };

  return (
    <form
      onSubmit={handleAddLot}
      className="rounded-xl border border-slate-200 bg-surface-card p-5 shadow-sm space-y-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-ink-primary flex items-center gap-2">
          <Scale className="h-5 w-5 text-brand-sovereign-green" />
          {t.operator.title}
        </h2>
        <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-ink-secondary">
          BS 2083-08-28
        </span>
      </div>

      {/* Farmer Selector */}
      <div>
        <label className="mb-1 block text-xs font-semibold text-ink-secondary">
          {t.operator.farmerLookup}
        </label>
        <select
          value={selectedCit}
          onChange={(e) => setSelectedCit(e.target.value)}
          className="touch-target w-full rounded-lg border border-slate-300 bg-white px-3 text-base font-medium"
        >
          {farmers.length === 0 ? (
            <option value="11-01-76-04321">
              Harka Bahadur Tamang (11-01-76-04321)
            </option>
          ) : (
            farmers.map((f) => (
              <option key={f.citizenship_no} value={f.citizenship_no}>
                {locale === "ne" ? f.full_name_ne : f.full_name_en} (
                {f.citizenship_no})
              </option>
            ))
          )}
        </select>
      </div>

      {/* Crop Selector */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">
          {t.operator.cropSelect}
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {CROPS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => handleCropChange(c.id)}
              className={`touch-target rounded-lg border px-3 py-2 text-left text-sm font-semibold transition-colors ${
                cropType === c.id
                  ? "border-brand-sovereign-green bg-brand-sovereign-green text-white"
                  : "border-slate-200 bg-slate-50 text-ink-primary hover:bg-slate-100"
              }`}
            >
              {locale === "ne" ? c.ne : c.en}
            </button>
          ))}
        </div>
      </div>

      {/* Grade Selector */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-ink-secondary">
          {t.operator.gradeSelect}
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(["A", "B", "C"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGrade(g)}
              className={`touch-target rounded-lg border font-bold text-sm ${
                grade === g
                  ? g === "B"
                    ? "border-brand-terai-amber bg-brand-terai-amber text-white"
                    : "border-brand-sovereign-green bg-brand-sovereign-green text-white"
                  : "border-slate-200 bg-white text-ink-primary"
              }`}
            >
              Grade {g}
            </button>
          ))}
        </div>
      </div>

      {/* Weight, Tare & Rate */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary">
            {t.operator.netWeight}
          </label>
          <input
            type="number"
            step="0.01"
            min="0.1"
            required
            value={netWeight}
            onChange={(e) => setNetWeight(e.target.value)}
            className="touch-target w-full rounded-lg border border-slate-300 px-3 font-mono text-lg font-bold tabular-nums"
          />
        </div>
        <div>
          <label className="mb-1 flex items-center justify-between text-xs font-semibold text-ink-secondary">
            <span>Tare (kg)</span>
            <button
              type="button"
              onClick={() => setTareKg("0")}
              className="inline-flex items-center gap-0.5 text-brand-governance-navy hover:underline"
            >
              <RotateCcw className="h-3 w-3" /> Zero
            </button>
          </label>
          <input
            type="number"
            step="0.1"
            min="0"
            value={tareKg}
            onChange={(e) => setTareKg(e.target.value)}
            className="touch-target w-full rounded-lg border border-slate-300 px-3 font-mono text-lg font-bold tabular-nums"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary">
            {t.operator.ratePerKg}
          </label>
          <input
            type="number"
            step="1"
            min="1"
            required
            value={ratePerKg}
            onChange={(e) => setRatePerKg(e.target.value)}
            className="touch-target w-full rounded-lg border border-slate-300 px-3 font-mono text-lg font-bold tabular-nums"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-lg bg-slate-50 border border-slate-200 p-3">
        <div>
          <div className="text-xs font-semibold text-ink-secondary">
            Calculated Lot Value
          </div>
          <div className="font-mono text-2xl font-bold text-brand-sovereign-green tabular-nums">
            NPR {totalValue.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </div>
        </div>
        <button
          type="submit"
          className="touch-target w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-brand-sovereign-green px-5 py-3 text-sm font-bold text-white hover:opacity-95"
        >
          <PlusCircle className="h-4 w-4" />
          {t.operator.recordLot}
        </button>
      </div>
    </form>
  );
}
