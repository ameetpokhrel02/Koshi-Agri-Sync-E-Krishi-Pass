"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  AlertOctagon,
  ShieldAlert,
} from "lucide-react";
import { SovereigntyHeader } from "@/components/layout/SovereigntyHeader";
import { RoleSidebar } from "@/components/layout/RoleSidebar";
import { ReportIssueDrawer } from "@/components/governance/ReportIssueDrawer";
import { offlineDb } from "@/lib/offline-db";
import {
  verifyKrishiPassOffline,
  type KrishiQrPayload,
} from "@/lib/offline-qr";
import { refreshQueuedCount, runOfflineBatchSync } from "@/lib/sync-engine";
import { getDict } from "@/lib/i18n";
import { useAppStore } from "@/store/useAppStore";

export default function InspectorPage() {
  const { locale, isOnline, user } = useAppStore();
  const t = getDict(locale);

  const [scanning, setScanning] = useState(false);
  const [rawJson, setRawJson] = useState("");
  const [parsedPass, setParsedPass] = useState<KrishiQrPayload | null>(null);
  const [sigValid, setSigValid] = useState<boolean | null>(null);
  const [spotTax, setSpotTax] = useState("500");
  const [stats, setStats] = useState({ scanned: 12, taxNpr: 18450, flagged: 1 });
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const scannerRef = useRef<import("html5-qrcode").Html5Qrcode | null>(null);

  useEffect(() => {
    return () => {
      if (scannerRef.current?.isScanning) {
        void scannerRef.current.stop();
      }
    };
  }, []);

  const verifyPayloadText = async (text: string) => {
    setActionMsg(null);
    try {
      const obj = JSON.parse(text) as KrishiQrPayload;
      const ok = await verifyKrishiPassOffline(obj);
      setParsedPass(obj);
      setSigValid(ok);
    } catch {
      setParsedPass(null);
      setSigValid(false);
    }
  };

  const startCameraScan = async () => {
    setScanning(true);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode("qr-reader");
      scannerRef.current = qr;
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          setRawJson(decodedText);
          void verifyPayloadText(decodedText);
          void qr.stop();
          setScanning(false);
        },
        () => {}
      );
    } catch {
      setScanning(false);
      setActionMsg("Camera unavailable; paste QR JSON payload below.");
    }
  };

  const handleInspectorAction = async (
    action: "APPROVE_EXIT" | "FLAG"
  ) => {
    const isVerified = action === "APPROVE_EXIT" && sigValid === true;
    await offlineDb.checkpostLogs.add({
      client_uuid: crypto.randomUUID(),
      chalani_code: parsedPass?.chalani_code,
      gate_name: user?.hub_or_gate_name || "Bhedetar Exit Gate #1",
      scan_result: isVerified
        ? "VERIFIED"
        : sigValid === false
        ? "INVALID_QR"
        : "UNREGISTERED_FLAG",
      spot_tax_collected_npr: action === "FLAG" ? Number(spotTax) || 0 : 0,
      notes: action === "FLAG" ? "Spot-tax issued at highway check-post" : "Exit approved",
      latitude: 26.868,
      longitude: 87.319,
      scanned_at: new Date().toISOString(),
      synced: 0,
    });

    await refreshQueuedCount();
    if (isOnline) {
      await runOfflineBatchSync();
    }

    setStats((s) => ({
      scanned: s.scanned + 1,
      taxNpr:
        s.taxNpr +
        (isVerified
          ? parsedPass?.municipal_tax_npr || 0
          : Number(spotTax) || 0),
      flagged: s.flagged + (action === "FLAG" ? 1 : 0),
    }));
    setActionMsg(
      action === "APPROVE_EXIT"
        ? "Exit Approved & Logged (Offline-Safe)"
        : "Vehicle Flagged & Spot-Tax Recorded"
    );
  };

  return (
    <div className="min-h-screen bg-surface-canvas">
      <SovereigntyHeader />
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        <RoleSidebar />
        <main className="flex-1 p-4 sm:p-6 space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
              {t.inspector.title}
            </h1>
            <p className="text-xs font-medium text-ink-secondary">
              {user?.hub_or_gate_name || "Bhedetar Exit Gate #1"} • Offline HMAC-SHA256 Verifier
            </p>
          </div>

          {/* Shift KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-ink-secondary">
                {t.inspector.vehiclesToday}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-ink-primary">
                {stats.scanned}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-ink-secondary">
                {t.inspector.taxVerified}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-status-verified">
                NPR {stats.taxNpr.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-semibold text-ink-secondary">
                {t.inspector.flaggedVehicles}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-status-danger">
                {stats.flagged}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Scanner Box */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <button
                type="button"
                onClick={() => void startCameraScan()}
                disabled={scanning}
                className="touch-target w-full inline-flex items-center justify-center gap-2 rounded-lg bg-brand-sovereign-green px-4 py-3 text-sm font-bold text-white hover:opacity-95"
              >
                <Camera className="h-4 w-4" />
                {scanning ? "Scanning Camera..." : t.inspector.scanQr}
              </button>

              <div
                id="qr-reader"
                className="overflow-hidden rounded-lg bg-slate-900/5"
              />

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                  QR Payload JSON (for camera-less / manual test)
                </label>
                <textarea
                  rows={3}
                  value={rawJson}
                  onChange={(e) => setRawJson(e.target.value)}
                  placeholder='{"chalani_code":"KSH-2083-0894","vehicle_no":"Ko 1 Kha 4521","total_weight_kg":245.5,"municipal_tax_npr":2455,"sig":"..."}'
                  className="w-full rounded-lg border border-slate-300 p-2.5 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => void verifyPayloadText(rawJson)}
                  className="mt-2 touch-target w-full rounded-lg border border-brand-governance-navy bg-blue-50 px-4 py-2 text-sm font-bold text-brand-governance-navy hover:bg-blue-100"
                >
                  {t.inspector.manualVerify}
                </button>
              </div>
            </div>

            {/* Verification Result Card */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              {sigValid === null ? (
                <div className="flex h-full min-h-[220px] items-center justify-center text-sm text-ink-secondary">
                  Scan an E-Krishi Pass QR code to verify cryptographic signature.
                </div>
              ) : (
                <>
                  <div
                    className={`flex items-center gap-3 rounded-xl p-4 text-white ${
                      sigValid ? "bg-status-verified" : "bg-status-danger"
                    }`}
                  >
                    {sigValid ? (
                      <CheckCircle2 className="h-7 w-7 shrink-0" />
                    ) : (
                      <AlertOctagon className="h-7 w-7 shrink-0" />
                    )}
                    <div>
                      <div className="text-base font-bold">
                        {sigValid
                          ? t.inspector.verifiedBanner
                          : t.inspector.flaggedBanner}
                      </div>
                      <div className="text-xs opacity-90">
                        {sigValid
                          ? "HMAC-SHA256 signature matches sovereign municipal key."
                          : "Invalid/tampered signature or unregistered cargo!"}
                      </div>
                    </div>
                  </div>

                  {parsedPass && (
                    <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-ink-secondary">Chalani Code</span>
                        <span className="font-mono font-bold">
                          {parsedPass.chalani_code}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-secondary">Vehicle No.</span>
                        <span className="font-mono font-bold">
                          {parsedPass.vehicle_no}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-secondary">Total Weight</span>
                        <span className="font-mono font-bold tabular-nums">
                          {Number(parsedPass.total_weight_kg).toFixed(2)} kg
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-secondary">Municipal Tax</span>
                        <span className="font-mono font-bold tabular-nums">
                          NPR {Number(parsedPass.municipal_tax_npr).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-ink-secondary whitespace-nowrap">
                      Spot-Tax (NPR):
                    </label>
                    <input
                      type="number"
                      value={spotTax}
                      onChange={(e) => setSpotTax(e.target.value)}
                      className="touch-target w-full rounded-lg border border-slate-300 px-3 font-mono text-sm font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => void handleInspectorAction("APPROVE_EXIT")}
                      className="touch-target rounded-lg bg-status-verified px-4 py-3 text-sm font-bold text-white hover:opacity-95"
                    >
                      {t.inspector.approveExit}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleInspectorAction("FLAG")}
                      className="touch-target inline-flex items-center justify-center gap-1.5 rounded-lg bg-status-danger px-4 py-3 text-sm font-bold text-white hover:opacity-95"
                    >
                      <ShieldAlert className="h-4 w-4" />
                      {t.inspector.flagSpotTax}
                    </button>
                  </div>

                  {actionMsg && (
                    <div className="rounded-lg bg-slate-100 p-2.5 text-center text-xs font-bold text-ink-primary">
                      {actionMsg}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </main>
      </div>
      <ReportIssueDrawer />
    </div>
  );
}
