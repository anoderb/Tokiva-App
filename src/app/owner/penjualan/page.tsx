"use client";

import { useState } from "react";
import { OwnerLayout } from "@/components/layout/owner-layout";
import { PosTerminal } from "@/components/shared/pos-terminal";
import { TransactionHistoryPanel } from "@/components/shared/transaction-history-panel";
import { useAuth } from "@/components/auth/auth-provider";
import { ReceiptText, ShoppingCart } from "lucide-react";

export default function PenjualanOwnerPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"pos" | "riwayat">("pos");

  return (
    <OwnerLayout
      title="Penjualan & Transaksi"
      desc="Terminal POS langsung & riwayat transaksi toko."
    >
      <div className="inline-flex items-center gap-1 p-1 bg-card border-2 border-fg rounded-full shadow-[2px_2px_0px_#1E293B] mb-4">
        <button
          type="button"
          onClick={() => setActiveTab("pos")}
          className={`px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-heading font-bold flex items-center gap-1.5 border-2 cursor-pointer transition-all whitespace-nowrap ${
            activeTab === "pos"
              ? "bg-accent text-white border-fg"
              : "bg-transparent text-muted-fg hover:text-fg border-transparent"
          }`}
        >
          <ShoppingCart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>POS Kasir</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("riwayat")}
          className={`px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-heading font-bold flex items-center gap-1.5 border-2 cursor-pointer transition-all whitespace-nowrap ${
            activeTab === "riwayat"
              ? "bg-accent text-white border-fg"
              : "bg-transparent text-muted-fg hover:text-fg border-transparent"
          }`}
        >
          <ReceiptText className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          <span>Riwayat Transaksi</span>
        </button>
      </div>

      {activeTab === "pos" ? (
        <PosTerminal mode="owner" cashierName={user?.nama_lengkap || "Owner"} hideOwnerLayout />
      ) : (
        <TransactionHistoryPanel role="owner" active={activeTab === "riwayat"} />
      )}
    </OwnerLayout>
  );
}
