"use client";

import dynamic from "next/dynamic";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah, formatTanggal, formatWaktu } from "@/lib/format";
import {
  TransactionDetailModal,
  TransactionVoidModal,
} from "@/components/shared/transaction-history-modals";
import { useTransactionHistory } from "@/components/shared/useTransactionHistory";
import {
  Search,
  RefreshCw,
  Eye,
  Printer,
  RotateCcw,
  Users,
  Calendar,
} from "lucide-react";

const ThermalReceiptModal = dynamic(
  () => import("@/components/shared/thermal-receipt-modal").then((m) => m.ThermalReceiptModal),
  { ssr: false }
);

/** Panel riwayat transaksi bersama untuk Owner (audit toko) dan Kasir (riwayat pribadi). */
export function TransactionHistoryPanel({
  role,
  active = true,
  refreshSignal,
  onMutated,
}: {
  role: "owner" | "kasir";
  active?: boolean;
  refreshSignal?: number;
  onMutated?: () => void;
}) {
  const vm = useTransactionHistory({ role, active, refreshSignal, onMutated });

  return (
    <div className="space-y-4 font-body">
      {/* KPI Summary */}
      <div className={`grid gap-2.5 ${vm.isOwner ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-1 sm:grid-cols-3"}`}>
        <div className="p-3 rounded-xl bg-card border-2 border-fg shadow-pop-soft flex items-center justify-between">
          <div>
            <span className="text-[11px] text-muted-fg block">
              {vm.isOwner ? "Total Nota Terfilter" : "Total Transaksi Saya"}
            </span>
            <strong className="font-heading text-lg font-extrabold text-fg">{vm.totalFaktur} Faktur</strong>
            {vm.isOwner && (
              <span className="text-[10px] text-emerald-600 font-bold block mt-0.5">
                {vm.totalSelesai} Transaksi Selesai
              </span>
            )}
          </div>
          {!vm.isOwner && <Badge variant="purple">{vm.totalSelesai} Berhasil</Badge>}
        </div>

        <div className="p-3 rounded-xl bg-card border-2 border-fg shadow-pop-soft flex items-center justify-between">
          <div>
            <span className="text-[11px] text-muted-fg block">
              {vm.isOwner ? "Total Nilai Penjualan" : "Total Penjualan Bersih"}
            </span>
            <strong className="font-heading text-lg font-extrabold text-accent">
              {formatRupiah(vm.totalOmzet)}
            </strong>
            {vm.isOwner && (
              <span className="text-[10px] text-muted-fg block mt-0.5">Seluruh Kasir &amp; Owner</span>
            )}
          </div>
          {!vm.isOwner && <Badge variant="green">Selesai</Badge>}
        </div>

        {vm.isOwner && (
          <div className="p-3 rounded-xl bg-card border-2 border-fg shadow-pop-soft">
            <span className="text-[11px] text-muted-fg block">Estimasi Laba Kotor</span>
            <strong className="font-heading text-lg font-extrabold text-emerald-600">
              {formatRupiah(vm.totalLaba)}
            </strong>
            <span className="text-[10px] text-muted-fg block mt-0.5">Penjualan dikurangi HPP</span>
          </div>
        )}

        <div className="p-3 rounded-xl bg-card border-2 border-fg shadow-pop-soft flex items-center justify-between">
          <div>
            <span className="text-[11px] text-muted-fg block">Dibatalkan (Void)</span>
            <strong className="font-heading text-lg font-extrabold text-red-600">{vm.totalVoid} Faktur</strong>
            {vm.isOwner && (
              <span className="text-[10px] text-muted-fg block mt-0.5">Stok otomatis dikembalikan</span>
            )}
          </div>
          {!vm.isOwner && <Badge variant="red">Void</Badge>}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-card p-3 rounded-xl border-2 border-fg shadow-pop-soft">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-fg" />
          <input
            value={vm.search}
            onChange={(e) => vm.setSearch(e.target.value)}
            placeholder="Cari nomor faktur..."
            className="w-full pl-9 pr-3 py-2 border-2 border-border rounded-full text-xs outline-none focus:border-accent bg-card"
          />
        </div>

        {vm.isOwner && (
          <div className="flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-muted-fg hidden sm:inline" />
            <select
              value={vm.kasirFilter}
              onChange={(e) => vm.setKasirFilter(e.target.value)}
              className="px-3 py-2 border-2 border-border rounded-full text-xs bg-card font-medium"
            >
              <option value="">Semua Kasir &amp; Owner</option>
              {vm.user?.id && <option value={vm.user.id}>{vm.user.nama_lengkap} (Owner)</option>}
              {vm.cashierList
                .filter((c) => c.id !== vm.user?.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama_lengkap} (Kasir)
                  </option>
                ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-1.5 text-xs">
          <Calendar className="w-3.5 h-3.5 text-muted-fg hidden sm:inline" />
          <input
            type="date"
            value={vm.tanggalMulai}
            onChange={(e) => vm.setTanggalMulai(e.target.value)}
            className="px-2.5 py-1.5 border-2 border-border rounded-full text-xs bg-card"
            title="Tanggal Mulai"
          />
          <span className="text-muted-fg">–</span>
          <input
            type="date"
            value={vm.tanggalAkhir}
            onChange={(e) => vm.setTanggalAkhir(e.target.value)}
            className="px-2.5 py-1.5 border-2 border-border rounded-full text-xs bg-card"
            title="Tanggal Akhir"
          />
        </div>

        <select
          value={vm.metodeFilter}
          onChange={(e) => vm.setMetodeFilter(e.target.value)}
          className="px-3 py-2 border-2 border-border rounded-full text-xs bg-card font-medium"
        >
          <option value="">Semua Metode Bayar</option>
          <option value="tunai">Tunai</option>
          <option value="qris">QRIS</option>
          <option value="split">Split (Gabungan)</option>
          <option value="bon">Kas Bon (Piutang)</option>
        </select>

        <select
          value={vm.statusFilter}
          onChange={(e) => vm.setStatusFilter(e.target.value)}
          className="px-3 py-2 border-2 border-border rounded-full text-xs bg-card font-medium"
        >
          <option value="">Semua Status</option>
          <option value="selesai">Selesai</option>
          <option value="batal">Dibatalkan (Void)</option>
        </select>

        <Button size="sm" variant="outline" icon={RefreshCw} onClick={vm.fetchTransactions}>
          Muat Ulang
        </Button>

        {vm.hasFilter && (
          <button
            type="button"
            onClick={vm.resetFilters}
            className="px-3 py-1.5 rounded-full border border-border bg-muted hover:bg-muted/80 text-xs font-bold text-muted-fg hover:text-fg cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-card border-2 border-fg rounded-xl overflow-hidden shadow-pop-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-muted border-b-2 border-fg text-left font-heading text-[10px] uppercase text-muted-fg">
                <th className="p-3">No. Faktur</th>
                <th className="p-3">Waktu</th>
                {vm.isOwner && <th className="p-3">Petugas / Kasir</th>}
                <th className="p-3">Pelanggan</th>
                <th className="p-3">Metode</th>
                <th className="p-3">Total Belanja</th>
                {vm.isOwner && <th className="p-3">Laba Kotor</th>}
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {vm.loading ? (
                <tr>
                  <td colSpan={vm.isOwner ? 9 : 7} className="p-8 text-center text-muted-fg">
                    Memuat riwayat transaksi...
                  </td>
                </tr>
              ) : vm.transactions.length === 0 ? (
                <tr>
                  <td colSpan={vm.isOwner ? 9 : 7} className="p-8 text-center text-muted-fg">
                    Tidak ada transaksi ditemukan pada filter ini.
                  </td>
                </tr>
              ) : (
                vm.transactions.map((tx) => {
                  const isOwnerTx = tx.kasir_id === vm.user?.id;
                  return (
                    <tr key={tx.id} className="border-b border-border hover:bg-muted/40">
                      <td className="p-3 font-mono font-bold">
                        {tx.no_transaksi || tx.nomor_faktur || tx.id}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        {formatTanggal(tx.tgl_transaksi || tx.dibuat_pada)} ·{" "}
                        {formatWaktu(tx.tgl_transaksi || tx.dibuat_pada)}
                      </td>
                      {vm.isOwner && (
                        <td className="p-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold">
                              {tx.kasir?.nama_lengkap || (isOwnerTx ? "Owner" : "Kasir")}
                            </span>
                            <Badge variant={isOwnerTx ? "purple" : "gray"} className="text-[9px]">
                              {isOwnerTx ? "Owner" : "Kasir"}
                            </Badge>
                          </div>
                        </td>
                      )}
                      <td className="p-3 font-medium">{tx.pelanggan?.nama || "Pelanggan Umum"}</td>
                      <td className="p-3 uppercase font-semibold">{tx.metode_bayar}</td>
                      <td className="p-3 font-bold text-accent">{formatRupiah(tx.total)}</td>
                      {vm.isOwner && (
                        <td className="p-3 font-semibold text-emerald-600">
                          {formatRupiah(Number((tx as any).laba_kotor || 0))}
                        </td>
                      )}
                      <td className="p-3">
                        <Badge variant={tx.status === "selesai" ? "green" : "red"}>
                          {tx.status === "selesai" ? "Berhasil" : "Dibatalkan"}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button size="sm" variant="ghost" icon={Eye} onClick={() => vm.handleViewDetail(tx)} title="Detail Faktur" />
                          <Button size="sm" variant="ghost" icon={Printer} onClick={() => vm.handlePrintReceipt(tx)} title="Cetak Ulang Struk" />
                          {tx.status === "selesai" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={RotateCcw}
                              onClick={() => {
                                vm.setVoidTarget(tx);
                                vm.setVoidReason("");
                                vm.setPinInput("");
                              }}
                              title="Batalkan / Void Transaksi"
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <TransactionDetailModal tx={vm.selectedTx} onClose={() => vm.setSelectedTx(null)} onPrintReceipt={vm.handlePrintReceipt} />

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

      <ThermalReceiptModal open={vm.receiptOpen} onClose={() => vm.setReceiptOpen(false)} data={vm.receiptData} />
    </div>
  );
}
