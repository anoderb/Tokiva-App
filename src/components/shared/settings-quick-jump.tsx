"use client";

import { useState, useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export interface QuickJumpSection {
  id: string;
  label: string;
  icon: LucideIcon;
}

/** Bar navigasi quick-jump bergaya Neo-Brutalist Pop untuk halaman pengaturan vertikal. */
export function SettingsQuickJump({
  sections,
  variant = "accent",
  className,
}: {
  sections: ReadonlyArray<QuickJumpSection>;
  variant?: "accent" | "admin";
  className?: string;
}) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id || "");

  useEffect(() => {
    if (typeof window === "undefined" || sections.length === 0) return;

    const hash = window.location.hash.replace(/^#/, "");
    if (hash && sections.some((s) => s.id === hash)) {
      setActiveId(hash);
    }

    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-90px 0px -60% 0px", threshold: 0.05 }
    );

    for (const sec of sections) {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [sections]);

  const handleJump = (id: string) => {
    setActiveId(id);
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `#${id}`);
      }
    }
  };

  const activeCls =
    variant === "admin"
      ? "bg-admin text-white border-fg shadow-[2px_2px_0px_#1E293B]"
      : "bg-accent text-white border-fg shadow-[2px_2px_0px_#1E293B]";

  return (
    <nav
      aria-label="Navigasi bagian pengaturan"
      className={cn("flex items-center gap-2 overflow-x-auto pt-0.5 pb-1 px-0.5 no-scrollbar", className)}
    >
      {sections.map((sec) => {
        const Icon = sec.icon;
        const active = activeId === sec.id;
        return (
          <button
            key={sec.id}
            type="button"
            onClick={() => handleJump(sec.id)}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-xs font-heading font-bold flex items-center gap-1.5 border-2 cursor-pointer transition-all whitespace-nowrap shrink-0",
              active
                ? activeCls
                : "bg-card border-fg/25 hover:border-fg hover:bg-muted text-fg font-semibold"
            )}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{sec.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
