"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { OwnerLayout } from "@/components/layout/owner-layout";

export default function ShiftKasirRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/owner/pengguna?tab=shift");
  }, [router]);

  return (
    <OwnerLayout title="Staf & Shift Kasir" desc="Mengalihkan ke halaman Staf & Shift Kasir...">
      <div className="p-6 text-xs text-muted-fg">Mengalihkan ke Staf &amp; Shift Kasir...</div>
    </OwnerLayout>
  );
}
