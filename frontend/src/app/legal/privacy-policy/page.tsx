"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { SovereigntyHeader } from "@/components/layout/SovereigntyHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/api-client";

export default function PrivacyPolicyPage() {
  const [content, setContent] = useState(
    "Loading Koshi Agri-Sync Privacy Policy (Nepal Privacy Act, 2075)..."
  );

  useEffect(() => {
    apiFetch<{ privacy_policy_md: string }>("/system/governance")
      .then((res) => setContent(res.privacy_policy_md))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-surface-canvas">
      <SovereigntyHeader />
      <main className="mx-auto max-w-3xl p-4 sm:p-6 space-y-4">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-sovereign-green hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Portal
        </Link>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-brand-governance-navy">
              <ShieldCheck className="h-5 w-5" />
              Privacy Policy &amp; Data Sovereignty
            </CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink-primary">
              {content}
            </pre>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
