"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatRupiah, formatRupiahSingkat, formatTanggal, formatWaktu } from "@/lib/format";
import {
  TransactionDetailModal,
  TransactionVoidModal,
} from "@/components/shared/transaction-history-modals";
import { TransactionHistoryPanel } from "@/components/shared/transaction-history-panel";
import { useTransactionHistory } from "@/components/shared/useTransactionHistory";
import type { PosMode } from "./pos-types";
import {
  Eye,
  Maximize2,
  Printer,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
} from "lucide-react";

const ThermalReceiptModal = dynamic(
  () => import("@/components/shared/thermal-receipt-modal").then((m) => m.ThermalReceiptModal),
  { ssr: false }
);

/** Kartu riwayat transaksi ringkas di bawah Keranjang Belanja (Desktop/Tablet) atau Tab Riwayat (Mobile). */
export function PosRecentTransactionsCard({
  visible,
  mode,
  refreshSignal,
  onMutated,
  onBackToCatalog,
}: {
  visible: boolean;
  mode: PosMode;
  refreshSignal?: number;
  onMutated?: () => void;
  onBackToCatalog: () => void;
}) {
  const [fullModalOpen, setFullModalOpen] = useState(false);

  const vm = useTransactionHistory({
    role: mode,
    active: true,
    limit: 20,
    refreshSignal,
    onMutated,
  });

  return (
    <div className={visible ? "block" : "hidden md:block"}>
      <div className="bg-card border-2 border-fg rounded-lg p-3 sm:p-4 shadow-pop-soft">
        <div className="md:hidden flex items-center justify-between pb-2 mb-2 border-b border-border">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="text-xs font-bold text-accent flex items-center gap-1 hover:underline cursor-pointer"
          >
            <span>← Kembali ke Katalog Produk</span>
          </button>
          <span className="text-[11px] font-bold text-muted-fg">{vm.totalFaktur} faktur</span>
        </div>

        {/* Header */}
        <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-border">
          <ReceiptText className="w-4 h-4 sm:w-5 sm:h-5 text-accent shrink-0" />
          <div className="min-w-0 flex-1">
            <h3 className="font-heading font-bold text-sm sm:text-base leading-tight truncate">
              Riwayat Transaksi
            </h3>
            <p className="text-[10px] text-muted-fg truncate">
              {vm.totalSelesai} selesai · {formatRupiahSingkat(vm.totalOmzet)}
            </p>
          </div>

          <button
            type="button"
            onClick={vm.fetchTransactions}
            className="w-7 h-7 rounded-full border-2 border-fg bg-card hover:bg-muted flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            title="Segarkan Riwayat"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${vm.loading ? "animate-spin text-accent" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => setFullModalOpen(true)}
            className="px-2.5 py-1 rounded-full border-2 border-fg bg-card hover:bg-muted text-[11px] font-heading font-bold shadow-[2px_2px_0px_#1E293B] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer flex items-center gap-1 shrink-0 transition-all"
            title="Buka Riwayat & Filter Lengkap"
          >
            <Maximize2 className="w-3 h-3 text-accent" />
            <span>Semua</span>
          </button>
        </div>

        {/* Search & Filter Status */}
        <div className="space-y-2 mb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-fg" />
            <input
              value={vm.search}
              onChange={(e) => vm.setSearch(e.target.value)}
              placeholder="Cari no. faktur..."
              className="w-full pl-8 pr-7 py-1.5 border-2 border-fg/70 focus:border-accent rounded-full text-xs bg-card outline-none transition-colors"
            />
            {vm.search && (
              <button
                type="button"
                onClick={() => vm.setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-fg hover:text-fg font-bold text-xs cursor-pointer"
              >
                ×
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { value: "", label: "Semua" },
              { value: "selesai", label: "Selesai" },
              { value: "batal", label: "Dibatalkan" },
            ].map((st) => {
              const active = vm.statusFilter === st.value;
              return (
                <button
                  key={st.label}
                  type="button"
                  onClick={() => vm.setStatusFilter(st.value)}
                  className={`px-2.5 py-1 rounded-full border-2 text-[11px] font-heading cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-accent text-white border-fg font-bold shadow-[2px_2px_0px_#1E293B]"
                      : "border-fg/25 bg-card hover:border-fg text-muted-fg hover:text-fg font-semibold"
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Card List */}
        <div className="space-y-2 max-md:max-h-none md:max-h-[380px] md:overflow-y-auto md:pr-0.5">
          {vm.loading ? (
            <div className="py-6 text-center text-xs text-muted-fg">Memuat transaksi...</div>
          ) : vm.transactions.length === 0 ? (
            <div className="py-6 px-3 text-center text-xs text-muted-fg border-2 border-dashed border-border rounded-md">
              Belum ada transaksi yang sesuai filter.
            </div>
          ) : (
            vm.transactions.map((tx) => {
              const noFaktur = tx.no_transaksi || tx.nomor_faktur || tx.id;
              const waktu = tx.tgl_transaksi || tx.dibuat_pada;
              const isSelesai = tx.status === "selesai";
              return (
                <div
                  key={tx.id}
                  className="p-2.5 rounded-md border-2 border-border hover:border-fg bg-muted/40 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[11px] truncate text-fg">
                      {noFaktur}
                    </span>
                    <Badge variant={isSelesai ? "green" : "red"} className="shrink-0 text-[9px]">
                      {isSelesai ? "Berhasil" : "Batal"}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[10px] text-muted-fg">
                    <span className="truncate">
                      {formatTanggal(waktu)} · {formatWaktu(waktu)}
                    </span>
                    <span className="uppercase font-bold px-1.5 py-0.2 rounded border border-border bg-card text-fg shrink-0">
                      {tx.metode_bayar}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/70">
                    <div className="min-w-0">
                      <span className="font-heading font-extrabold text-xs text-accent block">
                        {formatRupiah(tx.total)}
                      </span>
                      <span className="text-[10px] text-muted-fg truncate block">
                        {tx.pelanggan?.nama || "Pelanggan Umum"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => vm.handleViewDetail(tx)}
                        className="w-7 h-7 rounded-full border border-fg/40 hover:border-fg bg-card hover:bg-muted flex items-center justify-center cursor-pointer transition-colors"
                        title="Detail Faktur"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => vm.handlePrintReceipt(tx)}
                        className="w-7 h-7 rounded-full border border-fg/40 hover:border-fg bg-card hover:bg-muted flex items-center justify-center cursor-pointer transition-colors"
                        title="Cetak Ulang Struk"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      {isSelesai && (
                        <button
                          type="button"
                          onClick={() => {
                            vm.setVoidTarget(tx);
                            vm.setVoidReason("");
                            vm.setPinInput("");
                          }}
                          className="w-7 h-7 rounded-full border border-red-300 hover:border-red-500 bg-card hover:bg-red-50 text-red-600 flex items-center justify-center cursor-pointer transition-colors"
                          title="Batalkan / Void Transaksi"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modal Full Audit Riwayat */}
      <Modal
        open={fullModalOpen}
        onClose={() => setFullModalOpen(false)}
        title="Riwayat Transaksi Lengkap"
        className="max-w-5xl"
      >
        <TransactionHistoryPanel
          role={mode}
          active={fullModalOpen}
          refreshSignal={refreshSignal}
          onMutated={() => {
            vm.fetchTransactions();
            onMutated?.();
          }}
        />
      </Modal>

      <TransactionDetailModal
        tx={vm.selectedTx}
        onClose={() => vm.setSelectedTx(null)}
        onPrintReceipt={vm.handlePrintReceipt}
      />

      <TransactionVoidModal
        target={vm.voidTarget}
        requirePin={!vm.isOwner}
        reason={vm.voidReason}
        pin={vm.pinInput}
        loading={vm.voidLoading}
        onChangeReason={vm.setVoidReason}
        onChangePin={vm.setPinInput}
        onClose={() => vm.setVoidTarget(null)}
        onConfirm={vm.handleConfirmVoid}
      />

      <ThermalReceiptModal
        open={vm.receiptOpen}
        onClose={() => vm.setReceiptOpen(false)}
        data={vm.receiptData}
      />
    </div>
  );
}
