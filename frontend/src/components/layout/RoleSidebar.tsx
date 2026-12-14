"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Scale,
  UserCheck,
  QrCode,
  LayoutDashboard,
  Store,
  ShieldAlert,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useAppStore } from "@/store/useAppStore";

export function RoleSidebar() {
  const pathname = usePathname();
  const { user, locale } = useAppStore();

  const navItems = [
    {
      href: "/operator",
      labelEn: "Weighing POS",
      labelNe: "तौल केन्द्र",
      roles: ["OPERATOR"],
      icon: Scale,
    },
    {
      href: "/operator/kyc",
      labelEn: "Farmer KYC (OCR)",
      labelNe: "किसान केवाईसी",
      roles: ["OPERATOR", "MUNICIPAL_ADMIN"],
      icon: UserCheck,
    },
    {
      href: "/inspector",
      labelEn: "Check-Post Scanner",
      labelNe: "चौकी QR स्क्यान",
      roles: ["INSPECTOR"],
      icon: QrCode,
    },
    {
      href: "/admin",
      labelEn: "Municipal Governance",
      labelNe: "नगर प्रशासन",
      roles: ["MUNICIPAL_ADMIN"],
      icon: LayoutDashboard,
    },
    {
      href: "/wholesaler",
      labelEn: "Terai Mandi Feed",
      labelNe: "तराई मण्डी बोर्ड",
      roles: ["WHOLESALER"],
      icon: Store,
    },
    {
      href: "/super-admin",
      labelEn: "Super-Admin Plane",
      labelNe: "सुपर-एडमिन नियन्त्रण",
      roles: ["SUPER_ADMIN", "MUNICIPAL_ADMIN"],
      icon: ShieldAlert,
    },
  ].filter((item) => !user || item.roles.includes(user.role));

  return (
    <Sidebar>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            {locale === "ne" ? "कार्यस्थान" : "Workspace"}
          </SidebarGroupLabel>
          <SidebarMenu>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <SidebarMenuItem key={item.href}>
                  <Link href={item.href}>
                    <SidebarMenuButton isActive={active}>
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{locale === "ne" ? item.labelNe : item.labelEn}</span>
                    </SidebarMenuButton>
                  </Link>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
