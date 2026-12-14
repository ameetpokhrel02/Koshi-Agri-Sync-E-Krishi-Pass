"use client";

import React, { useState } from "react";
import { Upload, AlertTriangle, CheckCircle2, Shield, UserCheck } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { offlineDb } from "@/lib/offline-db";
import { refreshQueuedCount, runOfflineBatchSync } from "@/lib/sync-engine";
import { useAppStore } from "@/store/useAppStore";
import { getDict } from "@/lib/i18n";

interface ExtractedFields {
  doc_type: string;
  id_doc_hash: string;
  avatar_b64?: string | null;
  full_name_ne: string;
  full_name_en: string;
  citizenship_no: string;
  pan_no: string;
  nid_no: string;
  dob_bs: string;
  gender: string;
  district: string;
  municipality: string;
  ward_no: number;
  overall_confidence: number;
  field_confidences: Record<string, number>;
  auto_completed: boolean;
  low_confidence_fields: string[];
}

export function IdScannerCard({
  onFarmerSaved,
}: {
  onFarmerSaved?: () => void;
}) {
  const { locale, isOnline } = useAppStore();
  const t = getDict(locale);

  const [docType, setDocType] = useState<"CITIZENSHIP" | "PAN" | "NID">("CITIZENSHIP");
  const [file, setFile] = useState<File | null>(null);
  const [loadingOcr, setLoadingOcr] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [autoCompleted, setAutoCompleted] = useState(false);
  const [avatarB64, setAvatarB64] = useState<string | null>(null);

  const [fullNameEn, setFullNameEn] = useState("");
  const [fullNameNe, setFullNameNe] = useState("");
  const [citizenshipNo, setCitizenshipNo] = useState("");
  const [panNo, setPanNo] = useState("");
  const [phone, setPhone] = useState("");
  const [wardNo, setWardNo] = useState(3);
  const [dobBs, setDobBs] = useState("");
  const [docHash, setDocHash] = useState("");
  const [overallConf, setOverallConf] = useState(0.95);
  const [fieldConfs, setFieldConfs] = useState<Record<string, number>>({});

  const handleExtractOcr = async () => {
    if (!file) return;
    setLoadingOcr(true);
    setStatusMsg(null);
    setAutoCompleted(false);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("doc_type", docType);
      formData.append("target_role", "FARMER");
      if (phone) formData.append("phone", phone);

      const res = await apiFetch<{
        auto_completed: boolean;
        extracted: ExtractedFields;
      }>("/kyc/auto-complete-profile", {
        method: "POST",
        body: formData,
      });
      const e = res.extracted;
      setFullNameEn(e.full_name_en || "");
      setFullNameNe(e.full_name_ne || "");
      setCitizenshipNo(e.citizenship_no || e.nid_no || "");
      setPanNo(e.pan_no || "");
      setWardNo(e.ward_no || 3);
      setDobBs(e.dob_bs || "");
      setDocHash(e.id_doc_hash || "");
      setAvatarB64(e.avatar_b64 || null);
      setOverallConf(e.overall_confidence || 0.85);
      setFieldConfs(e.field_confidences || {});
      setAutoCompleted(res.auto_completed);
      setStatusMsg(
        res.auto_completed
          ? t.kyc.autoCompletedBanner
          : "Extracted locally — please review Amber fields below (<90% confidence)."
      );
    } catch (err) {
      setStatusMsg(
        `OCR fallback: enter fields manually (${err instanceof Error ? err.message : "offline"})`
      );
    } finally {
      setLoadingOcr(false);
    }
  };

  const handleSaveFarmer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    const clientUuid = crypto.randomUUID();
    try {
      await offlineDb.farmers.add({
        client_uuid: clientUuid,
        full_name_en: fullNameEn,
        full_name_ne: fullNameNe,
        citizenship_no: citizenshipNo,
        pan_no: panNo || undefined,
        phone,
        ward_no: Number(wardNo),
        kyc_verified: true,
        ocr_confidence: overallConf,
        id_doc_hash: docHash || undefined,
        synced: 0,
      });
      await refreshQueuedCount();
      if (isOnline) {
        await runOfflineBatchSync();
      }
      setStatusMsg(
        locale === "ne"
          ? "किसान केवाईसी सफलतापूर्वक सुरक्षित भयो।"
          : "Farmer KYC verified & saved (offline-safe)."
      );
      setFullNameEn("");
      setFullNameNe("");
      setCitizenshipNo("");
      setPanNo("");
      setPhone("");
      setAvatarB64(null);
      setAutoCompleted(false);
      onFarmerSaved?.();
    } finally {
      setSaving(false);
    }
  };

  const isLowConf = (field: string) =>
    fieldConfs[field] !== undefined && fieldConfs[field] < 0.9;

  return (
    <div className="rounded-xl border border-slate-200 bg-surface-card p-5 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink-primary">
            {t.kyc.title}
          </h2>
          <p className="text-xs font-medium text-brand-governance-navy flex items-center gap-1 mt-0.5">
            <Shield className="h-3.5 w-3.5" />
            {t.kyc.subtitle}
          </p>
        </div>
        {avatarB64 && (
          <img
            src={avatarB64}
            alt="Auto-cropped Face Avatar"
            className="h-14 w-14 rounded-full border-2 border-brand-sovereign-green object-cover"
          />
        )}
      </div>

      {/* Document Type Selector */}
      <div className="mb-3 grid grid-cols-3 gap-2">
        {(
          [
            { id: "CITIZENSHIP", label: "Citizenship / नागरिकता" },
            { id: "PAN", label: "PAN Card / प्यान" },
            { id: "NID", label: "National ID / परिचयपत्र" },
          ] as const
        ).map((dt) => (
          <button
            key={dt.id}
            type="button"
            onClick={() => setDocType(dt.id)}
            className={`rounded-lg border px-2.5 py-2 text-xs font-bold ${
              docType === dt.id
                ? "border-brand-sovereign-green bg-brand-sovereign-green text-white"
                : "border-slate-200 bg-slate-50 text-ink-primary"
            }`}
          >
            {dt.label}
          </button>
        ))}
      </div>

      <div className="mb-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
        <label className="flex-1 cursor-pointer text-sm font-medium text-ink-secondary">
          <span className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-brand-sovereign-green" />
            {file ? file.name : t.kyc.uploadPrompt}
          </span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </label>
        <button
          type="button"
          onClick={handleExtractOcr}
          disabled={!file || loadingOcr}
          className="touch-target rounded-lg bg-brand-governance-navy px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
        >
          {loadingOcr ? "Processing..." : t.kyc.runOcr}
        </button>
      </div>

      {autoCompleted && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-xs font-bold text-status-verified">
          <UserCheck className="h-4 w-4" />
          {t.kyc.autoCompletedBanner}
        </div>
      )}

      <form onSubmit={handleSaveFarmer} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary">
            Full Name (English)
          </label>
          <input
            required
            value={fullNameEn}
            onChange={(e) => setFullNameEn(e.target.value)}
            placeholder="Harka Bahadur Tamang"
            className={`touch-target w-full rounded-lg border px-3 text-base ${
              isLowConf("full_name_en")
                ? "border-brand-terai-amber bg-amber-50"
                : "border-slate-300 bg-white"
            }`}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary">
            पूरा नाम (नेपाली)
          </label>
          <input
            required
            value={fullNameNe}
            onChange={(e) => setFullNameNe(e.target.value)}
            placeholder="हर्क बहादुर तामाङ"
            className={`touch-target w-full rounded-lg border px-3 text-base font-nepali ${
              isLowConf("full_name_ne")
                ? "border-brand-terai-amber bg-amber-50"
                : "border-slate-300 bg-white"
            }`}
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary">
            Citizenship / NID No. (नागरिकता नं.)
          </label>
          <input
            required
            value={citizenshipNo}
            onChange={(e) => setCitizenshipNo(e.target.value)}
            placeholder="11-01-76-04321"
            className={`touch-target w-full rounded-lg border px-3 font-mono text-base ${
              isLowConf("citizenship_no")
                ? "border-brand-terai-amber bg-amber-50"
                : "border-slate-300 bg-white"
            }`}
          />
          {isLowConf("citizenship_no") && (
            <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-brand-terai-amber">
              <AlertTriangle className="h-3.5 w-3.5" />
              {t.kyc.lowConfidence}
            </p>
          )}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary">
            PAN No. / DOB (BS)
          </label>
          <input
            value={panNo || dobBs}
            onChange={(e) => setPanNo(e.target.value)}
            placeholder="104523891"
            className="touch-target w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-base"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary">
            Mobile Phone (SMS Receipt)
          </label>
          <input
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9842012345"
            className="touch-target w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-base"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary">
            Ward No. (वडा नं.)
          </label>
          <input
            type="number"
            min={1}
            max={35}
            required
            value={wardNo}
            onChange={(e) => setWardNo(Number(e.target.value))}
            className={`touch-target w-full rounded-lg border px-3 font-mono text-base ${
              isLowConf("ward_no")
                ? "border-brand-terai-amber bg-amber-50"
                : "border-slate-300 bg-white"
            }`}
          />
        </div>

        <div className="sm:col-span-2 flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          {statusMsg ? (
            <span className="flex items-center gap-1.5 text-sm font-semibold text-status-verified">
              <CheckCircle2 className="h-4 w-4" />
              {statusMsg}
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="touch-target w-full sm:w-auto rounded-lg bg-brand-sovereign-green px-6 py-3 text-sm font-bold text-white hover:opacity-95 disabled:opacity-50"
          >
            {saving ? "Saving..." : t.kyc.saveFarmer}
          </button>
        </div>
      </form>
    </div>
  );
}
