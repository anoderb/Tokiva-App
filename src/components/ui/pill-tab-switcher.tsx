"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export interface PillTabOption<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
}

/** Switcher tab kapsul bergaya Neo-Brutalist Pop untuk halaman terpadu. */
export function PillTabSwitcher<T extends string>({
  tabs,
  activeTab,
  onChange,
  variant = "accent",
  className,
}: {
  tabs: ReadonlyArray<PillTabOption<T>>;
  activeTab: T;
  onChange: (tab: T) => void;
  variant?: "accent" | "admin";
  className?: string;
}) {
  const activeBg = variant === "admin" ? "bg-admin text-white border-fg" : "bg-accent text-white border-fg";

  return (
    <div
      className={cn(
        "inline-flex flex-wrap items-center gap-1 p-1 bg-card border-2 border-fg rounded-2xl sm:rounded-full shadow-[2px_2px_0px_#1E293B]",
        className
      )}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-heading font-bold flex items-center gap-1.5 border-2 cursor-pointer transition-all whitespace-nowrap",
              active ? activeBg : "bg-transparent text-muted-fg hover:text-fg border-transparent"
            )}
          >
            <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
