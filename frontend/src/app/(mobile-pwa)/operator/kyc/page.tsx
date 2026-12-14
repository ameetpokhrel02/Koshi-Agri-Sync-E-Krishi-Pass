"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SovereigntyHeader } from "@/components/layout/SovereigntyHeader";
import { RoleSidebar } from "@/components/layout/RoleSidebar";
import { IdScannerCard } from "@/components/kyc/IdScannerCard";

export default function OperatorKycPage() {
  return (
    <div className="min-h-screen bg-surface-canvas">
      <SovereigntyHeader />
      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        <RoleSidebar />
        <main className="flex-1 p-4 sm:p-6 space-y-4">
          <Link
            href="/operator"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-sovereign-green hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Weighing POS
          </Link>
          <IdScannerCard />
        </main>
      </div>
    </div>
  );
}
