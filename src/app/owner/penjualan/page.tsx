"use client";

import { OwnerLayout } from "@/components/layout/owner-layout";
import { PosTerminal } from "@/components/shared/pos-terminal";
import { useAuth } from "@/components/auth/auth-provider";

export default function PenjualanOwnerPage() {
  const { user } = useAuth();

  return (
    <OwnerLayout
      title="POS Kasir"
      desc="Terminal kasir langsung & riwayat transaksi toko."
    >
      <PosTerminal mode="owner" cashierName={user?.nama_lengkap || "Owner"} hideOwnerLayout />
    </OwnerLayout>
  );
}
