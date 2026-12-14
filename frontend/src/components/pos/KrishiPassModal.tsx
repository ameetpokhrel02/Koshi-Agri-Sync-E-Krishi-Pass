"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { X, Printer, ShieldCheck } from "lucide-react";
import type { KrishiQrPayload } from "@/lib/offline-qr";

export function KrishiPassModal({
  passData,
  onClose,
}: {
  passData: KrishiQrPayload | null;
  onClose: () => void;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    if (!passData) return;
    QRCode.toDataURL(JSON.stringify(passData), {
      width: 260,
      margin: 2,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    }).then(setQrDataUrl);
  }, [passData]);

  if (!passData) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2 text-brand-sovereign-green font-bold">
            <ShieldCheck className="h-5 w-5" />
            <span>Digital E-Krishi Pass (चलानी)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-ink-secondary hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="my-4 flex flex-col items-center">
          {qrDataUrl && (
            <img
              src={qrDataUrl}
              alt="E-Krishi Pass QR"
              className="rounded-lg border border-slate-200 p-2"
            />
          )}
          <div className="mt-3 font-mono text-xl font-bold text-ink-primary tabular-nums">
            {passData.chalani_code}
          </div>
          <div className="text-xs font-semibold text-status-verified">
            HMAC-SHA256 Signed • Offline Verifiable
          </div>
        </div>

        <div className="space-y-1.5 rounded-lg bg-slate-50 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-ink-secondary">Vehicle No.:</span>
            <span className="font-mono font-bold">{passData.vehicle_no}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-secondary">Total Weight:</span>
            <span className="font-mono font-bold tabular-nums">
              {passData.total_weight_kg.toFixed(2)} kg
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-secondary">Municipal Export Tax:</span>
            <span className="font-mono font-bold tabular-nums">
              NPR {passData.municipal_tax_npr.toFixed(2)}
            </span>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="touch-target flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-ink-primary hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print Thermal Receipt
          </button>
          <button
            type="button"
            onClick={onClose}
            className="touch-target rounded-lg bg-brand-sovereign-green px-5 py-2.5 text-sm font-bold text-white"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
