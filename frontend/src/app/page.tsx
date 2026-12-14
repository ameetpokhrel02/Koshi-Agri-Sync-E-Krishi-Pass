"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAppStore } from "@/store/useAppStore";

const ROLE_ROUTE_MAP = {
  OPERATOR: "/operator",
  INSPECTOR: "/inspector",
  MUNICIPAL_ADMIN: "/admin",
  WHOLESALER: "/wholesaler",
  SUPER_ADMIN: "/super-admin",
} as const;

export default function HomePage() {
  const router = useRouter();
  const user = useAppStore((s) => s.user);

  useEffect(() => {
    if (user?.role) {
      router.replace(ROLE_ROUTE_MAP[user.role]);
    } else {
      router.replace("/login");
    }
  }, [user, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-canvas text-sm font-semibold text-ink-secondary">
      Loading Koshi Agri-Sync...
    </div>
  );
}
