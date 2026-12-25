"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { OwnerLayout } from "@/components/layout/owner-layout";
import { PillTabSwitcher } from "@/components/ui/pill-tab-switcher";
import { LaporanPenjualanPanel } from "@/components/owner/keuangan/laporan-penjualan-panel";
import { BukuKasPanel } from "@/components/owner/keuangan/buku-kas-panel";
import { ChartNoAxesCombined, Wallet } from "lucide-react";

type KeuanganTab = "laporan" | "kas";

const TABS = [
  { id: "laporan" as const, label: "Laporan & Laba Rugi", icon: ChartNoAxesCombined },
  { id: "kas" as const, label: "Buku Kas (Arus Kas)", icon: Wallet },
];

function KeuanganContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [activeTab, setActiveTab] = useState<KeuanganTab>(() =>
    tabParam === "kas" ? "kas" : "laporan"
  );

  useEffect(() => {
    if (tabParam === "laporan" || tabParam === "kas") {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleTabChange = (tab: KeuanganTab) => {
    setActiveTab(tab);
    router.replace(`/owner/keuangan?tab=${tab}`, { scroll: false });
  };

  return (
    <OwnerLayout
      title="Keuangan & Laporan"
      desc="Analisis performa penjualan, perhitungan laba rugi, dan jurnal mutasi arus kas toko."
    >
      <PillTabSwitcher
        tabs={TABS}
        activeTab={activeTab}
        onChange={handleTabChange}
        className="mb-4 print:hidden"
      />

      {activeTab === "laporan" ? <LaporanPenjualanPanel /> : <BukuKasPanel />}
    </OwnerLayout>
  );
}

export default function KeuanganPage() {
  return (
    <Suspense
      fallback={
        <OwnerLayout title="Keuangan & Laporan" desc="Memuat data keuangan dan laporan...">
          <div className="p-6 text-xs text-muted-fg">Memuat halaman keuangan &amp; laporan...</div>
        </OwnerLayout>
      }
    >
      <KeuanganContent />
    </Suspense>
  );
}
