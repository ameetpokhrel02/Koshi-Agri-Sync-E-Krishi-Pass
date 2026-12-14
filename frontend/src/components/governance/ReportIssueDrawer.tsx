"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bug, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api-client";
import { useAppStore } from "@/store/useAppStore";

export function ReportIssueDrawer() {
  const { user, isOnline, queuedCount } = useAppStore();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [severity, setSeverity] = useState<"P0" | "P1" | "P2">("P1");
  const [description, setDescription] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      await apiFetch("/system/bug-report", {
        method: "POST",
        body: JSON.stringify({
          title,
          severity,
          description,
          app_version: "v1.0.0-mvp",
          online_state: isOnline,
          queued_count: queuedCount,
        }),
      });
      setStatusMsg("Issue submitted to Super-Admin Triage Center.");
      setTitle("");
      setDescription("");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Failed to submit issue");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <footer className="border-t border-slate-200 bg-white px-4 py-3 text-xs text-ink-secondary">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="font-mono font-semibold text-ink-primary">
              v1.0.0-mvp
            </span>
            <Link href="/legal/privacy-policy" className="hover:underline">
              Privacy Policy (Nepal Privacy Act, 2075)
            </Link>
            <Link href="/legal/terms" className="hover:underline">
              Terms &amp; Governance
            </Link>
          </div>
          {user && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setStatusMsg(null);
                setOpen(true);
              }}
            >
              <Bug className="h-3.5 w-3.5 text-brand-civic-crimson" />
              Report Issue
            </Button>
          )}
        </div>
      </footer>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent onClose={() => setOpen(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bug className="h-5 w-5 text-brand-civic-crimson" />
              Report Issue (Triage Center)
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="navy">{user?.role}</Badge>
              <Badge variant={isOnline ? "verified" : "warning"}>
                {isOnline ? "Online" : "Offline"} • {queuedCount} Queued
              </Badge>
              <Badge variant="outline">v1.0.0-mvp</Badge>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                Issue Title
              </label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., OCR low confidence on Ward 3 card"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                Severity
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["P0", "P1", "P2"] as const).map((sev) => (
                  <Button
                    key={sev}
                    type="button"
                    size="sm"
                    variant={severity === sev ? "default" : "outline"}
                    onClick={() => setSeverity(sev)}
                  >
                    {sev}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-secondary">
                Description (EN / नेपाली)
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                placeholder="Describe what happened..."
              />
            </div>

            {statusMsg && (
              <div className="flex items-center gap-1.5 rounded-lg bg-green-50 p-2.5 text-xs font-semibold text-status-verified">
                <CheckCircle2 className="h-4 w-4" />
                {statusMsg}
              </div>
            )}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? "Submitting..." : "Submit Issue Report"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
