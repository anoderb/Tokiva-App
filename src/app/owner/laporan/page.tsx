"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { OwnerLayout } from "@/components/layout/owner-layout";

export default function LaporanRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/owner/keuangan?tab=laporan");
  }, [router]);

  return (
    <OwnerLayout title="Keuangan & Laporan" desc="Mengalihkan ke halaman Keuangan & Laporan...">
      <div className="p-6 text-xs text-muted-fg">Mengalihkan ke Keuangan &amp; Laporan...</div>
    </OwnerLayout>
  );
}
