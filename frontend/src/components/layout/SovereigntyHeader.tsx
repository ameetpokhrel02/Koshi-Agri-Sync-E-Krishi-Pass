"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Wifi,
  WifiOff,
  RefreshCw,
  LogOut,
  Languages,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { getDict } from "@/lib/i18n";
import { refreshQueuedCount, runOfflineBatchSync } from "@/lib/sync-engine";

export function SovereigntyHeader() {
  const router = useRouter();
  const {
    locale,
    toggleLocale,
    isOnline,
    setOnline,
    queuedCount,
    isSyncing,
    user,
    logout,
  } = useAppStore();
  const t = getDict(locale);

  useEffect(() => {
    const updateOnline = () => {
      const online = navigator.onLine;
      setOnline(online);
      if (online) {
        void runOfflineBatchSync();
      }
    };
    updateOnline();
    void refreshQueuedCount();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, [setOnline]);

  const muniLabel =
    locale === "ne"
      ? user?.municipality_name_ne || "लालीगुराँस नगरपालिका"
      : user?.municipality_name_en || "Laligurans Municipality";

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white shadow-sm">
      <div className="h-1.5 w-full bg-brand-civic-crimson" />
      <div className="mx-auto flex min-h-[48px] max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-6">
        {/* Left: Municipal Emblem & Government Seal */}
        <div className="flex items-center gap-2.5">
          <img
            src="/icons/koshi-logo.png"
            alt="Koshi Agri-Sync Logo"
            className="h-9 w-9 shrink-0 object-contain"
          />
          <div className="leading-tight">
            <div className="text-xs font-semibold text-brand-civic-crimson">
              {t.govHeader} — {muniLabel}
            </div>
            <div className="text-sm font-bold tracking-tight text-ink-primary">
              {t.appTitle}
            </div>
          </div>
        </div>

        {/* Center: Sovereignty Data-Residency Badge + Sync Status Pill */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-brand-governance-navy">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t.sovereigntyBadge}
          </span>

          {isOnline && queuedCount === 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 border border-green-200 px-2.5 py-1 text-xs font-semibold text-status-verified">
              <Wifi className="h-3.5 w-3.5" />
              {t.onlineSynced}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void runOfflineBatchSync()}
              disabled={!isOnline || isSyncing}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-300 px-2.5 py-1 text-xs font-semibold text-brand-terai-amber hover:bg-amber-100"
            >
              {isOnline ? (
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`}
                />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              {t.offlineQueued.replace("{count}", String(queuedCount))}
            </button>
          )}
        </div>

        {/* Right: Language Toggle + User Role Badge + Logout */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLocale}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-ink-primary hover:bg-slate-100"
          >
            <Languages className="h-3.5 w-3.5 text-brand-sovereign-green" />
            {locale === "en" ? "EN | नेपाली" : "नेपाली | EN"}
          </button>

          {user && (
            <>
              <span className="hidden sm:inline-flex items-center rounded-md bg-brand-sovereign-green/10 px-2.5 py-1 text-xs font-bold text-brand-sovereign-green">
                {user.role}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                title={t.logout}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-xs font-semibold text-ink-secondary hover:bg-red-50 hover:text-status-danger"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.logout}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
