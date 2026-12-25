"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { OwnerLayout } from "@/components/layout/owner-layout";
import { PillTabSwitcher } from "@/components/ui/pill-tab-switcher";
import { AkunStafPanel } from "@/components/owner/staf/akun-staf-panel";
import { AuditShiftPanel } from "@/components/owner/staf/audit-shift-panel";
import { UsersRound, Clock } from "lucide-react";

type StafTab = "staf" | "shift";

const TABS = [
  { id: "staf" as const, label: "Akun Staf Kasir", icon: UsersRound },
  { id: "shift" as const, label: "Audit Shift Kasir", icon: Clock },
];

function PenggunaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [activeTab, setActiveTab] = useState<StafTab>(() =>
    tabParam === "shift" ? "shift" : "staf"
  );

  useEffect(() => {
    if (tabParam === "staf" || tabParam === "shift") {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleTabChange = (tab: StafTab) => {
    setActiveTab(tab);
    router.replace(`/owner/pengguna?tab=${tab}`, { scroll: false });
  };

  return (
    <OwnerLayout
      title="Staf & Shift Kasir"
      desc="Kelola akun karyawan kasir, PIN otorisasi 6-digit, serta pantau aktivitas & audit shift kasir."
    >
      <PillTabSwitcher tabs={TABS} activeTab={activeTab} onChange={handleTabChange} className="mb-4" />

      {activeTab === "staf" ? <AkunStafPanel /> : <AuditShiftPanel />}
    </OwnerLayout>
  );
}

export default function PenggunaPage() {
  return (
    <Suspense
      fallback={
        <OwnerLayout title="Staf & Shift Kasir" desc="Memuat manajemen staf dan shift...">
          <div className="p-6 text-xs text-muted-fg">Memuat halaman staf &amp; shift kasir...</div>
        </OwnerLayout>
      }
    >
      <PenggunaContent />
    </Suspense>
  );
}
