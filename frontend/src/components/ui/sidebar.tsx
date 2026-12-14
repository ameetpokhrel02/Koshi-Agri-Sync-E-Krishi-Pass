import * as React from "react";
import { cn } from "@/lib/utils";

export function Sidebar({
  className,
  ...props
}: React.HTMLAttributes<HTMLElement>) {
  return (
    <aside
      className={cn(
        "w-full border-b border-slate-200 bg-white lg:w-60 lg:border-b-0 lg:border-r lg:min-h-[calc(100vh-56px)]",
        className
      )}
      {...props}
    />
  );
}

export function SidebarContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-2 lg:p-3", className)} {...props} />;
}

export function SidebarGroup({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("space-y-1", className)} {...props} />;
}

export function SidebarGroupLabel({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "hidden lg:block px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-secondary",
        className
      )}
      {...props}
    />
  );
}

export function SidebarMenu({
  className,
  ...props
}: React.HTMLAttributes<HTMLUListElement>) {
  return (
    <ul
      className={cn("flex flex-row gap-1 overflow-x-auto lg:flex-col", className)}
      {...props}
    />
  );
}

export function SidebarMenuItem({
  className,
  ...props
}: React.HTMLAttributes<HTMLLIElement>) {
  return <li className={cn("shrink-0", className)} {...props} />;
}

export function SidebarMenuButton({
  isActive,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { isActive?: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors",
        isActive
          ? "bg-brand-sovereign-green text-white shadow-sm"
          : "text-ink-secondary hover:bg-slate-100 hover:text-ink-primary",
        className
      )}
      {...props}
    />
  );
}
