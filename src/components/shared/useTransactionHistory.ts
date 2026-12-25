"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/components/auth/auth-provider";
import { operasionalService } from "@/lib/services/operasional.service";
import { posService } from "@/lib/services/pos.service";
import { tokoService } from "@/lib/services/toko.service";
import { mapTransaksiToReceiptData } from "@/components/shared/transaction-history-modals";
import type { ReceiptData } from "@/components/shared/thermal-receipt-modal";
import type { Pengguna, Transaksi } from "@/types/api";

/** Hook bersama untuk mengambil, memfilter, melihat detail, mencetak ulang, dan membatalkan transaksi. */
export function useTransactionHistory({
  role,
  active = true,
  limit = 100,
  refreshSignal,
  onMutated,
}: {
  role: "owner" | "kasir";
  active?: boolean;
  limit?: number;
  refreshSignal?: number;
  onMutated?: () => void;
}) {
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const isOwner = role === "owner";

  const [transactions, setTransactions] = useState<Transaksi[]>([]);
  const [txSummary, setTxSummary] = useState<Record<string, number> | null>(null);
  const [cashierList, setCashierList] = useState<Pengguna[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [kasirFilter, setKasirFilter] = useState("");
  const [metodeFilter, setMetodeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [tanggalMulai, setTanggalMulai] = useState("");
  const [tanggalAkhir, setTanggalAkhir] = useState("");

  const [selectedTx, setSelectedTx] = useState<Transaksi | null>(null);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const [voidTarget, setVoidTarget] = useState<Transaksi | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [voidLoading, setVoidLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!isOwner || !active || authLoading || !user) return;
    tokoService
      .getKaryawan()
      .then((res) => setCashierList(Array.isArray(res) ? res : res?.items || []))
      .catch(() => {});
  }, [isOwner, active, authLoading, user]);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const query = {
        search: debouncedSearch || undefined,
        kasir_id: isOwner ? kasirFilter || undefined : undefined,
        metode_bayar: metodeFilter || undefined,
        status: statusFilter || undefined,
        tanggal_mulai: tanggalMulai || undefined,
        tanggal_akhir: tanggalAkhir || undefined,
        limit,
      };
      const res = isOwner
        ? await operasionalService.getTransaksiOwner(query)
        : await posService.getRiwayatTransaksi(query);
      setTransactions(res?.items || []);
      setTxSummary(res?.ringkasan || null);
    } catch (err: any) {
      toast.error(err?.message || "Gagal memuat riwayat transaksi");
    } finally {
      setLoading(false);
    }
  }, [
    isOwner,
    debouncedSearch,
    kasirFilter,
    metodeFilter,
    statusFilter,
    tanggalMulai,
    tanggalAkhir,
    limit,
    toast,
  ]);

  useEffect(() => {
    if (!active || authLoading || !user) return;
    fetchTransactions();
  }, [active, authLoading, user, fetchTransactions, refreshSignal]);

  const loadFullTx = (id: string) =>
    isOwner ? operasionalService.getDetailTransaksiOwner(id) : posService.getDetailTransaksi(id);

  const handleViewDetail = async (tx: Transaksi) => {
    try {
      setSelectedTx(await loadFullTx(tx.id));
    } catch {
      setSelectedTx(tx);
    }
  };

  const handlePrintReceipt = async (tx: Transaksi) => {
    try {
      const fullTx = await loadFullTx(tx.id);
      const fallback = isOwner ? "Petugas Toko" : user?.nama_lengkap || "Kasir";
      setReceiptData(mapTransaksiToReceiptData(fullTx, fallback));
      setReceiptOpen(true);
    } catch (err: any) {
      toast.error(err?.message || "Gagal memuat detail struk");
    }
  };

  const handleConfirmVoid = async () => {
    if (!voidTarget) return;
    if (!isOwner && !/^\d{6}$/.test(pinInput)) {
      toast.error("Masukkan PIN 6-digit untuk otorisasi pembatalan transaksi");
      return;
    }
    if (!voidReason.trim()) {
      toast.error("Alasan pembatalan nota wajib diisi");
      return;
    }

    setVoidLoading(true);
    try {
      if (isOwner) {
        await operasionalService.voidTransaksiOwner(voidTarget.id, voidReason.trim());
      } else {
        await posService.voidTransaksi(voidTarget.id, voidReason.trim(), pinInput);
      }
      const noFaktur = voidTarget.no_transaksi || voidTarget.nomor_faktur || "";
      toast.success(`Transaksi ${noFaktur} berhasil dibatalkan & stok dikembalikan.`);
      setVoidTarget(null);
      setVoidReason("");
      setPinInput("");
      fetchTransactions();
      onMutated?.();
    } catch (err: any) {
      toast.error(err?.message || "Gagal membatalkan transaksi");
    } finally {
      setVoidLoading(false);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setKasirFilter("");
    setMetodeFilter("");
    setStatusFilter("");
    setTanggalMulai("");
    setTanggalAkhir("");
  };

  const completedTx = transactions.filter((t) => t.status === "selesai");
  const voidedTx = transactions.filter((t) => t.status === "batal");
  const totalFaktur = txSummary?.total_faktur ?? transactions.length;
  const totalSelesai = txSummary?.total_selesai ?? completedTx.length;
  const totalVoid = txSummary?.total_batal ?? voidedTx.length;
  const totalOmzet =
    txSummary?.total_omzet ?? completedTx.reduce((s, t) => s + Number(t.total || 0), 0);
  const totalLaba =
    txSummary?.total_laba_kotor ??
    completedTx.reduce((s, t) => s + Number((t as any).laba_kotor || 0), 0);
  const hasFilter = Boolean(
    search || kasirFilter || metodeFilter || statusFilter || tanggalMulai || tanggalAkhir
  );

  return {
    user,
    isOwner,
    transactions,
    cashierList,
    loading,
    search,
    setSearch,
    kasirFilter,
    setKasirFilter,
    metodeFilter,
    setMetodeFilter,
    statusFilter,
    setStatusFilter,
    tanggalMulai,
    setTanggalMulai,
    tanggalAkhir,
    setTanggalAkhir,
    hasFilter,
    resetFilters,
    fetchTransactions,
    totalFaktur,
    totalSelesai,
    totalVoid,
    totalOmzet,
    totalLaba,
    selectedTx,
    setSelectedTx,
    receiptData,
    receiptOpen,
    setReceiptOpen,
    voidTarget,
    setVoidTarget,
    voidReason,
    setVoidReason,
    pinInput,
    setPinInput,
    voidLoading,
    handleViewDetail,
    handlePrintReceipt,
    handleConfirmVoid,
  };
}
