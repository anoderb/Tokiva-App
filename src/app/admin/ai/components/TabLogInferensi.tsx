"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { ProductImage } from "@/components/shared/product-image";
import { useToast } from "@/components/ui/toast";
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Plus,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Check,
  LayoutGrid,
  Table2,
  Search,
  Sparkles,
  FolderOpen,
  Trash2,
  Edit3,
  CheckCheck,
} from "lucide-react";
import {
  aiService,
  type LogInferensiProdukSummaryItem,
} from "@/lib/services/ai.service";
import { formatDateTime } from "@/lib/format";
import type { AIKelas } from "@/types/api";

type ViewMode = "per_produk" | "tabel";
type StatusFilter = "semua" | "sesuai" | "koreksi";

interface TabLogInferensiProps {
  logs: any[];
  kelasList?: AIKelas[];
  ringkasanAkurasi: any;
  onRefresh: () => void;
}

const VIEW_OPTIONS: { value: ViewMode; label: string; icon: typeof LayoutGrid }[] = [
  { value: "per_produk", label: "Per Produk", icon: LayoutGrid },
  { value: "tabel", label: "Semua Log", icon: Table2 },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "semua", label: "Semua" },
  { value: "sesuai", label: "Sesuai" },
  { value: "koreksi", label: "Dikoreksi Kasir" },
];

function toButuhKoreksiParam(status: StatusFilter): boolean | undefined {
  if (status === "koreksi") return true;
  if (status === "sesuai") return false;
  return undefined;
}

function formatConfidencePercent(rawScore: any): number {
  const num = Number(rawScore ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num <= 1 ? num * 100 : num);
}

export function TabLogInferensi({
  logs: initialLogs,
  kelasList = [],
  ringkasanAkurasi,
  onRefresh,
}: TabLogInferensiProps) {
  const { toast } = useToast();

  // Filter & View Controls
  const [viewMode, setViewMode] = useState<ViewMode>("per_produk");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("semua");
  const [selectedKelasFilter, setSelectedKelasFilter] = useState<string>("");
  const [selectedModelFilter, setSelectedModelFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Level 1: Ringkasan Per Produk
  const [groupLoading, setGroupLoading] = useState<boolean>(true);
  const [groups, setGroups] = useState<LogInferensiProdukSummaryItem[]>([]);
  const [versiModels, setVersiModels] = useState<string[]>([]);

  // Flat Table State (Mode "Semua Log")
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [rows, setRows] = useState<any[]>(initialLogs || []);
  const [totalLogs, setTotalLogs] = useState<number>(initialLogs?.length || 0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loadingLogs, setLoadingLogs] = useState<boolean>(false);
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);

  // Level 2: Modal Log Khusus 1 Produk
  const [activeProductGroup, setActiveProductGroup] =
    useState<LogInferensiProdukSummaryItem | null>(null);
  const [modalStatus, setModalStatus] = useState<StatusFilter>("semua");
  const [modalPage, setModalPage] = useState(1);
  const [modalLimit, setModalLimit] = useState(50);
  const [modalRows, setModalRows] = useState<any[]>([]);
  const [modalTotal, setModalTotal] = useState(0);
  const [modalTotalPages, setModalTotalPages] = useState(1);
  const [modalLoading, setModalLoading] = useState(false);
  const [selectedModalIds, setSelectedModalIds] = useState<string[]>([]);

  // Detail, Promote (Single/Batch), Koreksi & Hapus Modals
  const [selectedLog, setSelectedLog] = useState<any | null>(null);
  const [promoteLog, setPromoteLog] = useState<any | null>(null);
  const [promoteKelasId, setPromoteKelasId] = useState<string>("");
  const [batchPromoteIds, setBatchPromoteIds] = useState<string[] | null>(null);
  const [batchPromoteKelasId, setBatchPromoteKelasId] = useState<string>("");

  const [koreksiLog, setKoreksiLog] = useState<any | null>(null);
  const [koreksiFlag, setKoreksiFlag] = useState<boolean>(true);
  const [koreksiKelasId, setKoreksiKelasId] = useState<string>("");

  const [deleteConfirm, setDeleteConfirm] = useState<{
    ids: string[];
    label: string;
  } | null>(null);

  const [submittingAction, setSubmittingAction] = useState<boolean>(false);

  const sortedKelasOptions = useMemo(
    () =>
      [...kelasList].sort((a, b) =>
        (a.nama || "").localeCompare(b.nama || "", "id")
      ),
    [kelasList]
  );

  const loadGroupedSummary = useCallback(async () => {
    setGroupLoading(true);
    try {
      const res = await aiService.getLogInferensiGroupSummary(
        {
          butuh_koreksi: toButuhKoreksiParam(statusFilter),
          kelas_id: selectedKelasFilter || undefined,
          versi_model: selectedModelFilter || undefined,
        },
        "admin"
      );
      setGroups(res?.items || []);
      if (Array.isArray(res?.versi_models) && res.versi_models.length > 0) {
        setVersiModels(res.versi_models);
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal memuat ringkasan log inferensi per produk");
    } finally {
      setGroupLoading(false);
    }
  }, [statusFilter, selectedKelasFilter, selectedModelFilter, toast]);

  const fetchFlatLogsPage = useCallback(
    async (
      targetPage: number,
      targetLimit: number,
      targetStatus: StatusFilter,
      targetKelasId: string,
      targetModel: string
    ) => {
      setLoadingLogs(true);
      try {
        const res = await aiService.getLogInferensi(
          {
            butuh_koreksi: toButuhKoreksiParam(targetStatus),
            kelas_id: targetKelasId || undefined,
            versi_model: targetModel || undefined,
            page: targetPage,
            limit: targetLimit,
          },
          "admin"
        );
        const items = res.items || [];
        const total = res.pagination?.total ?? res.meta?.total ?? items.length;
        const pages =
          res.pagination?.total_pages ??
          res.meta?.totalPages ??
          Math.max(1, Math.ceil(total / targetLimit));
        setRows(items);
        setTotalLogs(total);
        setTotalPages(Math.max(1, pages));
        setSelectedTableIds([]);
      } catch (err: any) {
        toast.error(err?.message || "Gagal memuat audit log inferensi");
      } finally {
        setLoadingLogs(false);
      }
    },
    [toast]
  );

  const loadModalProductLogs = useCallback(
    async (
      group: LogInferensiProdukSummaryItem | null,
      targetStatus: StatusFilter,
      targetPage: number,
      targetLimit: number,
      targetModel: string
    ) => {
      if (!group) return;
      setModalLoading(true);
      try {
        const res = await aiService.getLogInferensi(
          {
            ...(group.kelas_id ? { kelas_id: group.kelas_id } : {}),
            butuh_koreksi: toButuhKoreksiParam(targetStatus),
            versi_model: targetModel || undefined,
            page: targetPage,
            limit: targetLimit,
          },
          "admin"
        );
        const items = res.items || [];
        const total = res.pagination?.total ?? res.meta?.total ?? items.length;
        const pages =
          res.pagination?.total_pages ??
          res.meta?.totalPages ??
          Math.max(1, Math.ceil(total / targetLimit));
        setModalRows(items);
        setModalTotal(total);
        setModalTotalPages(Math.max(1, pages));
        setSelectedModalIds([]);
      } catch (err: any) {
        toast.error(err?.message || "Gagal memuat daftar log produk");
      } finally {
        setModalLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    loadGroupedSummary();
  }, [loadGroupedSummary]);

  useEffect(() => {
    if (viewMode !== "tabel") return;
    fetchFlatLogsPage(
      page,
      pageSize,
      statusFilter,
      selectedKelasFilter,
      selectedModelFilter
    );
  }, [
    viewMode,
    page,
    pageSize,
    statusFilter,
    selectedKelasFilter,
    selectedModelFilter,
    fetchFlatLogsPage,
  ]);

  useEffect(() => {
    if (!activeProductGroup) return;
    loadModalProductLogs(
      activeProductGroup,
      modalStatus,
      modalPage,
      modalLimit,
      selectedModelFilter
    );
  }, [
    activeProductGroup,
    modalStatus,
    modalPage,
    modalLimit,
    selectedModelFilter,
    loadModalProductLogs,
  ]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) =>
      `${g.nama || ""} ${g.kode_kelas || ""} ${g.kategori || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [groups, searchQuery]);

  const akurasi = ringkasanAkurasi || {
    total_deteksi: totalLogs,
    diterima_kasir: rows.filter((l) => l.diterima_kasir && !l.butuh_koreksi).length,
    butuh_koreksi: rows.filter((l) => l.butuh_koreksi).length,
    akurasi_lapangan_persen:
      rows.length > 0
        ? Math.round(
            (rows.filter((l) => l.diterima_kasir && !l.butuh_koreksi).length /
              rows.length) *
              100
          )
        : 100,
  };

  const handleRefreshAll = useCallback(() => {
    loadGroupedSummary();
    if (viewMode === "tabel") {
      fetchFlatLogsPage(
        page,
        pageSize,
        statusFilter,
        selectedKelasFilter,
        selectedModelFilter
      );
    }
    if (activeProductGroup) {
      loadModalProductLogs(
        activeProductGroup,
        modalStatus,
        modalPage,
        modalLimit,
        selectedModelFilter
      );
    }
    onRefresh();
  }, [
    loadGroupedSummary,
    viewMode,
    fetchFlatLogsPage,
    page,
    pageSize,
    statusFilter,
    selectedKelasFilter,
    selectedModelFilter,
    activeProductGroup,
    loadModalProductLogs,
    modalStatus,
    modalPage,
    modalLimit,
    onRefresh,
  ]);

  const openProductModal = (group: LogInferensiProdukSummaryItem) => {
    setActiveProductGroup(group);
    setModalStatus(statusFilter);
    setModalPage(1);
    setSelectedModalIds([]);
  };

  const openPromoteModal = (log: any) => {
    const defaultKelas =
      log.produk_asli?.ai_kelas_id ||
      log.prediksi_kelas_id ||
      activeProductGroup?.kelas_id ||
      kelasList[0]?.id ||
      "";
    setPromoteKelasId(defaultKelas);
    setPromoteLog(log);
  };

  const openBatchPromoteModal = (ids: string[], defaultKelasId = "") => {
    if (!ids.length) return;
    setBatchPromoteIds(ids);
    setBatchPromoteKelasId(defaultKelasId);
  };

  const openKoreksiModal = (log: any) => {
    setKoreksiLog(log);
    setKoreksiFlag(true);
    setKoreksiKelasId(
      log.produk_asli?.ai_kelas_id ||
        log.prediksi_kelas_id ||
        activeProductGroup?.kelas_id ||
        sortedKelasOptions[0]?.id ||
        ""
    );
  };

  const handleConfirmPromote = async () => {
    if (!promoteLog || !promoteKelasId) {
      toast.error("Pilih kelas AI tujuan terlebih dahulu.");
      return;
    }

    setSubmittingAction(true);
    try {
      await aiService.jadikanDataLatihDariLog(
        promoteLog.id,
        promoteKelasId,
        "admin",
        true
      );
      toast.success(
        "Cuplikan log langsung masuk dataset terverifikasi (siap sinkronisasi HF)!"
      );
      setPromoteLog(null);
      handleRefreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Gagal mempromosikan log menjadi sampel latih");
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmBatchPromote = async () => {
    if (!batchPromoteIds || batchPromoteIds.length === 0) return;

    setSubmittingAction(true);
    try {
      const res = await aiService.jadikanDataLatihBatch(
        batchPromoteIds,
        batchPromoteKelasId || null,
        true,
        "admin"
      );
      const skipped =
        (res.jumlah_dilewati_duplikat || 0) +
        (res.jumlah_tanpa_foto || 0) +
        (res.jumlah_tanpa_kelas || 0);
      toast.success(
        `${res.jumlah_berhasil} cuplikan masuk dataset terverifikasi${
          skipped > 0 ? ` (${skipped} dilewati karena sudah ada/tanpa foto)` : ""
        }`
      );
      setBatchPromoteIds(null);
      handleRefreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menambahkan batch cuplikan ke data latih");
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmKoreksi = async () => {
    if (!koreksiLog) return;
    setSubmittingAction(true);
    try {
      await aiService.koreksiLogInferensi(
        koreksiLog.id,
        {
          butuh_koreksi: koreksiFlag,
          kelas_id: koreksiKelasId || undefined,
        },
        "admin"
      );
      toast.success(
        koreksiFlag
          ? "Log ditandai sebagai koreksi AI beserta produk aslinya"
          : "Status log diperbarui menjadi Sesuai / Diterima"
      );
      setKoreksiLog(null);
      handleRefreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengoreksi status log inferensi");
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm || deleteConfirm.ids.length === 0) return;
    setSubmittingAction(true);
    try {
      const res = await aiService.deleteLogInferensiBatch(
        deleteConfirm.ids,
        "admin"
      );
      toast.success(`${res.jumlah_dihapus} log inferensi berhasil dihapus`);
      setDeleteConfirm(null);
      if (selectedLog && deleteConfirm.ids.includes(selectedLog.id)) {
        setSelectedLog(null);
      }
      handleRefreshAll();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus log inferensi");
    } finally {
      setSubmittingAction(false);
    }
  };

  // Helper seleksi & batch toolbar bersama (dipakai di Tabel Utama & Modal Produk)
  const renderBatchToolbar = (
    items: any[],
    selectedIds: string[],
    setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>,
    defaultKelasForBatch = ""
  ) => {
    const eligibleAllIds = items
      .filter((l) => Boolean(l.foto_cuplikan) && !l.sudah_jadi_sampel)
      .map((l) => l.id);
    const selectedSet = new Set(selectedIds);
    const selectedEligibleIds = items
      .filter(
        (l) => selectedSet.has(l.id) && Boolean(l.foto_cuplikan) && !l.sudah_jadi_sampel
      )
      .map((l) => l.id);
    const allChecked = items.length > 0 && selectedIds.length === items.length;

    return (
      <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/40 rounded-sm border border-fg/20 p-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={items.length === 0}
            onClick={() =>
              setSelectedIds(allChecked ? [] : items.map((l) => l.id))
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold rounded-sm border-2 border-fg bg-card hover:bg-muted cursor-pointer disabled:opacity-50"
          >
            <input
              type="checkbox"
              checked={allChecked}
              readOnly
              className="pointer-events-none"
            />
            <span>
              Pilih Semua ({selectedIds.length}/{items.length})
            </span>
          </button>

          {eligibleAllIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds(eligibleAllIds)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-sm border border-fg/40 bg-card hover:bg-admin hover:text-white cursor-pointer transition-colors"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Pilih Siap Latih ({eligibleAllIds.length})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <>
              {selectedEligibleIds.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  icon={Plus}
                  disabled={submittingAction}
                  onClick={() =>
                    openBatchPromoteModal(
                      selectedEligibleIds,
                      defaultKelasForBatch
                    )
                  }
                >
                  Tambah Data Latih ({selectedEligibleIds.length})
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="danger"
                icon={Trash2}
                disabled={submittingAction}
                onClick={() =>
                  setDeleteConfirm({
                    ids: selectedIds,
                    label: `${selectedIds.length} log inferensi terpilih`,
                  })
                }
              >
                Hapus ({selectedIds.length})
              </Button>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderLogTableRows = (
    logItems: any[],
    isLoading: boolean,
    selectedIds: string[],
    setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    if (isLoading && logItems.length === 0) {
      return (
        <tr>
          <td colSpan={8} className="py-8 text-center text-muted-fg">
            Memuat riwayat log inferensi...
          </td>
        </tr>
      );
    }
    if (logItems.length === 0) {
      return (
        <tr>
          <td colSpan={8} className="py-8 text-center text-muted-fg">
            Tidak ada log inferensi yang sesuai filter.
          </td>
        </tr>
      );
    }

    const selectedSet = new Set(selectedIds);
    const toggleOne = (id: string) => {
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    };

    return logItems.map((log) => {
      const isCorrect = !log.butuh_koreksi;
      const pct = formatConfidencePercent(log.skor_yakin);
      const alreadyPromoted = Boolean(log.sudah_jadi_sampel);
      const isSelected = selectedSet.has(log.id);

      return (
        <tr
          key={log.id}
          className={isSelected ? "bg-admin/5" : "hover:bg-muted/30"}
        >
          <td className="py-2.5 px-3 text-center w-10">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => toggleOne(log.id)}
              aria-label="Pilih baris log"
              className="w-3.5 h-3.5 cursor-pointer"
            />
          </td>
          <td className="py-2.5 px-3 font-mono text-[11px] text-muted-fg whitespace-nowrap">
            {log.dibuat_pada ? formatDateTime(log.dibuat_pada) : "Baru saja"}
          </td>
          <td className="py-2.5 px-3">
            <button
              type="button"
              onClick={() => setSelectedLog(log)}
              title="Klik untuk memperbesar cuplikan"
              className="block rounded-sm overflow-hidden border border-fg/40 hover:border-admin cursor-pointer transition-colors"
            >
              <ProductImage
                src={log.foto_cuplikan}
                alt="Inference Cuplikan"
                size="sm"
                className="border-0 rounded-none"
              />
            </button>
          </td>
          <td className="py-2.5 px-3">
            <span className="font-bold text-fg block">
              {log.kelas_prediksi?.nama ||
                log.produk_asli?.nama ||
                "Produk Terdeteksi"}
            </span>
            <span className="font-mono text-[10px] text-muted-fg">
              Keyakinan: {pct}%
            </span>
          </td>
          <td className="py-2.5 px-3">
            {log.produk_asli?.nama ? (
              <span className="font-semibold text-fg">{log.produk_asli.nama}</span>
            ) : isCorrect ? (
              <span className="text-muted-fg italic">Sesuai Prediksi</span>
            ) : (
              <span className="text-amber-600 font-semibold">Dikoreksi manual</span>
            )}
          </td>
          <td className="py-2.5 px-3 font-mono text-[10px] text-muted-fg whitespace-nowrap">
            {log.versi_model || "—"}
          </td>
          <td className="py-2.5 px-3 whitespace-nowrap">
            {isCorrect ? (
              <span className="text-emerald-600 font-bold flex items-center gap-1 text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5" /> Diterima
              </span>
            ) : (
              <span className="text-amber-600 font-bold flex items-center gap-1 text-[11px]">
                <AlertTriangle className="w-3.5 h-3.5" /> Dikoreksi
              </span>
            )}
          </td>
          <td className="py-2.5 px-3 text-right whitespace-nowrap">
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={() => setSelectedLog(log)}
                className="p-1.5 rounded-sm border border-fg/30 hover:bg-muted text-muted-fg hover:text-fg cursor-pointer"
                title="Detail Log"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => openKoreksiModal(log)}
                disabled={submittingAction}
                className="p-1.5 rounded-sm border border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer disabled:opacity-50"
                title="Koreksi Status / Produk Asli"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>

              {log.foto_cuplikan &&
                (alreadyPromoted ? (
                  <Badge variant="green" className="text-[10px]">
                    <Check className="w-3 h-3 inline mr-0.5" /> Masuk Dataset
                  </Badge>
                ) : (
                  <button
                    type="button"
                    onClick={() => openPromoteModal(log)}
                    disabled={submittingAction}
                    className="px-2 py-1 rounded-sm border-2 border-fg bg-card hover:bg-admin hover:text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                    title="Konfirmasi kelas & langsung masukkan dataset terverifikasi"
                  >
                    <Plus className="w-3 h-3" /> Data Latih
                  </button>
                ))}

              <button
                type="button"
                onClick={() =>
                  setDeleteConfirm({
                    ids: [log.id],
                    label: `1 log ${
                      log.kelas_prediksi?.nama || log.produk_asli?.nama || "ini"
                    }`,
                  })
                }
                disabled={submittingAction}
                className="p-1.5 rounded-sm border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer disabled:opacity-50"
                title="Hapus Log Inferensi"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </td>
        </tr>
      );
    });
  };

  const renderTableHeader = (
    items: any[],
    selectedIds: string[],
    setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>,
    sticky = false
  ) => {
    const allChecked = items.length > 0 && selectedIds.length === items.length;
    return (
      <thead
        className={`bg-muted border-b-2 border-border font-bold uppercase text-[10px] text-muted-fg ${
          sticky ? "sticky top-0 z-10" : ""
        }`}
      >
        <tr>
          <th className="py-2.5 px-3 text-center w-10">
            <input
              type="checkbox"
              checked={allChecked}
              onChange={() =>
                setSelectedIds(allChecked ? [] : items.map((l) => l.id))
              }
              aria-label="Pilih semua log"
              className="w-3.5 h-3.5 cursor-pointer"
            />
          </th>
          <th className="py-2.5 px-3 whitespace-nowrap">Waktu</th>
          <th className="py-2.5 px-3 whitespace-nowrap">Cuplikan</th>
          <th className="py-2.5 px-3 whitespace-nowrap">
            Tebakan AI &amp; Keyakinan
          </th>
          <th className="py-2.5 px-3 whitespace-nowrap">Pilihan Akhir Kasir</th>
          <th className="py-2.5 px-3 whitespace-nowrap">Model</th>
          <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
          <th className="py-2.5 px-3 text-right whitespace-nowrap">Aksi</th>
        </tr>
      </thead>
    );
  };

  const startItem = totalLogs > 0 ? (page - 1) * pageSize + 1 : 0;
  const endItem = Math.min(page * pageSize, totalLogs);

  return (
    <div className="space-y-5">
      {/* 1. POS Accuracy Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-md border-2 border-fg bg-card shadow-pop-soft space-y-1">
          <span className="text-[10px] uppercase font-bold text-muted-fg tracking-wider">
            Total Identifikasi Kamera POS
          </span>
          <h4 className="font-heading font-black text-2xl">
            {(akurasi.total_deteksi || 0).toLocaleString("id-ID")}
          </h4>
          <p className="text-[11px] text-muted-fg">Deteksi AI pada transaksi dibayar</p>
        </div>

        <div className="p-4 rounded-md border-2 border-fg bg-card shadow-pop-soft space-y-1">
          <span className="text-[10px] uppercase font-bold text-muted-fg tracking-wider">
            Akurat / Diterima Kasir
          </span>
          <h4 className="font-heading font-black text-2xl text-emerald-600">
            {(akurasi.diterima_kasir || 0).toLocaleString("id-ID")}
          </h4>
          <p className="text-[11px] text-muted-fg">Produk langsung masuk transaksi</p>
        </div>

        <div className="p-4 rounded-md border-2 border-fg bg-card shadow-pop-soft space-y-1">
          <span className="text-[10px] uppercase font-bold text-muted-fg tracking-wider">
            Dikoreksi Kasir / Admin
          </span>
          <h4 className="font-heading font-black text-2xl text-amber-600">
            {(akurasi.butuh_koreksi || 0).toLocaleString("id-ID")}
          </h4>
          <p className="text-[11px] text-muted-fg">Produk dikoreksi dari tebakan AI</p>
        </div>

        <div className="p-4 rounded-md border-2 border-fg bg-card shadow-pop-soft space-y-1">
          <span className="text-[10px] uppercase font-bold text-muted-fg tracking-wider">
            Akurasi Lapangan (Field Accuracy)
          </span>
          <h4 className="font-heading font-black text-2xl text-admin">
            {akurasi.akurasi_lapangan_persen != null
              ? `${Number(akurasi.akurasi_lapangan_persen).toFixed(1)}%`
              : "100.0%"}
          </h4>
          <p className="text-[11px] text-muted-fg">Evaluasi real-world POS</p>
        </div>
      </div>

      {/* 2. Header & Unified Filter Bar */}
      <div className="p-4 sm:p-5 rounded-md border-2 border-fg bg-card shadow-pop-soft space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-border pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-admin shrink-0" />
              <h4 className="font-heading font-bold text-base sm:text-lg text-fg">
                Audit Log Inferensi Kasir Real-Time
              </h4>
            </div>
            <p className="text-xs text-muted-fg mt-0.5">
              Hanya deteksi dari transaksi dibayar yang tercatat. Gunakan <strong>Koreksi</strong> bila deteksi AI salah, <strong>+ Data Latih</strong> untuk verifikasi ke dataset, atau centang baris untuk aksi massal.
            </p>
          </div>

          <Button
            size="sm"
            variant="outline"
            icon={RefreshCw}
            onClick={handleRefreshAll}
            disabled={loadingLogs || groupLoading}
            className="shrink-0"
          >
            Refresh
          </Button>
        </div>

        {/* Clean Multi-Filter Controls */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-muted-fg uppercase tracking-wider">
                  Tampilan:
                </span>
                <div className="inline-flex rounded-sm border-2 border-fg bg-muted/50 p-0.5 gap-0.5">
                  {VIEW_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setViewMode(opt.value);
                          setPage(1);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-[6px] transition-all cursor-pointer ${
                          viewMode === opt.value
                            ? "bg-admin text-white shadow-sm"
                            : "text-fg hover:bg-card"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-muted-fg uppercase tracking-wider">
                  Status:
                </span>
                <div className="inline-flex rounded-sm border-2 border-fg bg-muted/50 p-0.5 gap-0.5 flex-wrap">
                  {STATUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setStatusFilter(opt.value);
                        setPage(1);
                      }}
                      className={`px-3 py-1 text-xs font-bold rounded-[6px] transition-all cursor-pointer ${
                        statusFilter === opt.value
                          ? "bg-admin text-white shadow-sm"
                          : "text-fg hover:bg-card"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {viewMode === "per_produk" && (
              <div className="relative w-full lg:w-64">
                <Search className="w-4 h-4 text-muted-fg absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama produk..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-sm border-2 border-fg bg-bg text-fg placeholder:text-muted-fg focus:outline-none focus:ring-2 focus:ring-admin"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-muted-fg uppercase tracking-wider">
                Produk:
              </span>
              <select
                value={selectedKelasFilter}
                onChange={(e) => {
                  setSelectedKelasFilter(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-sm border-2 border-fg bg-bg text-xs font-bold text-fg max-w-[260px] focus:outline-none focus:ring-2 focus:ring-admin"
              >
                <option value="">Semua Produk ({sortedKelasOptions.length})</option>
                {sortedKelasOptions.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama}
                  </option>
                ))}
              </select>
            </div>

            {versiModels.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-muted-fg uppercase tracking-wider">
                  Model:
                </span>
                <select
                  value={selectedModelFilter}
                  onChange={(e) => {
                    setSelectedModelFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-sm border-2 border-fg bg-bg text-xs font-bold text-fg focus:outline-none focus:ring-2 focus:ring-admin"
                >
                  <option value="">Semua Versi</option>
                  {versiModels.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(selectedKelasFilter ||
              selectedModelFilter ||
              statusFilter !== "semua" ||
              searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("semua");
                  setSelectedKelasFilter("");
                  setSelectedModelFilter("");
                  setSearchQuery("");
                  setPage(1);
                }}
                className="text-xs font-bold text-admin hover:underline cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {/* Content: View Mode 1 (Per Produk Cards) vs View Mode 2 (Semua Log Table) */}
        {viewMode === "per_produk" ? (
          groupLoading ? (
            <div className="py-10 text-center text-xs text-muted-fg">
              Mengelompokkan riwayat log inferensi per produk...
            </div>
          ) : filteredGroups.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2 border-2 border-dashed border-border rounded-md">
              <FolderOpen className="w-8 h-8 text-muted-fg" />
              <p className="font-heading font-bold text-sm text-fg">
                Tidak ada log inferensi produk pada filter ini
              </p>
              <p className="text-xs text-muted-fg">
                Ubah filter status, produk, atau kata kunci pencarian untuk melihat data lain.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pt-1">
              {filteredGroups.map((group) => {
                const hasCorrection = group.koreksi_count > 0;
                return (
                  <button
                    key={group.kelas_id || group.nama}
                    type="button"
                    onClick={() => openProductModal(group)}
                    title={group.nama}
                    className={`text-left rounded-md border-2 border-fg bg-card p-3 transition-all cursor-pointer hover:-translate-y-0.5 hover:shadow-pop flex items-center gap-3 ${
                      hasCorrection ? "ring-1 ring-amber-400/70" : ""
                    }`}
                  >
                    <div className="w-14 h-14 rounded-sm border-2 border-fg overflow-hidden bg-muted shrink-0">
                      <ProductImage
                        src={group.thumbnail_url}
                        alt={group.nama}
                        className="w-full h-full border-0 rounded-none"
                        imgClassName="w-full h-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="font-heading font-bold text-sm text-fg truncate">
                        {group.nama}
                      </div>
                      <div className="text-[11px] text-muted-fg truncate">
                        {group.total_log} log · Rata-rata{" "}
                        <strong className="text-fg">{group.avg_skor_yakin}%</strong>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 mt-0.5">
                        {group.diterima_count > 0 && (
                          <Badge
                            variant="green"
                            className="text-[10px] px-2 py-0 border"
                          >
                            {group.diterima_count} Diterima
                          </Badge>
                        )}
                        {group.koreksi_count > 0 && (
                          <Badge
                            variant="yellow"
                            className="text-[10px] px-2 py-0 border"
                          >
                            {group.koreksi_count} Dikoreksi
                          </Badge>
                        )}
                        {group.siap_data_latih_count > 0 && (
                          <Badge
                            variant="purple"
                            className="text-[10px] px-2 py-0 border"
                          >
                            <Sparkles className="w-2.5 h-2.5 inline mr-0.5" />
                            {group.siap_data_latih_count} Siap Latih
                          </Badge>
                        )}
                      </div>

                      <div className="text-[10px] font-semibold text-admin mt-0.5">
                        Klik untuk pilih, koreksi &amp; aksi massal →
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : (
          <div className="space-y-3">
            {renderBatchToolbar(
              rows,
              selectedTableIds,
              setSelectedTableIds,
              selectedKelasFilter
            )}

            <div className="border-2 border-fg rounded-md overflow-hidden bg-card">
              <div className="md:hidden px-3 py-1.5 bg-muted/50 border-b border-border text-[10px] font-semibold text-muted-fg flex items-center justify-between">
                <span>Geser tabel ke samping untuk melihat seluruh kolom</span>
                <span>↔</span>
              </div>
              <div className="overflow-x-auto w-full">
                <table className="w-full min-w-[820px] text-left text-xs font-body">
                  {renderTableHeader(
                    rows,
                    selectedTableIds,
                    setSelectedTableIds,
                    false
                  )}
                  <tbody className="divide-y border-border">
                    {renderLogTableRows(
                      rows,
                      loadingLogs,
                      selectedTableIds,
                      setSelectedTableIds
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {totalLogs > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs pt-1">
                <span className="text-[11px] font-mono text-muted-fg">
                  Menampilkan <strong className="text-fg">{startItem}</strong>–
                  <strong className="text-fg">{endItem}</strong> dari{" "}
                  <strong className="text-fg">{totalLogs}</strong> log
                </span>

                <div className="flex items-center gap-2">
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value) || 20);
                      setPage(1);
                    }}
                    className="px-2 py-1 rounded-sm border-2 border-fg bg-card text-[11px] font-bold"
                  >
                    <option value={10}>10 / hal</option>
                    <option value={20}>20 / hal</option>
                    <option value={50}>50 / hal</option>
                    <option value={100}>100 / hal</option>
                  </select>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={page <= 1 || loadingLogs}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-2 py-1 text-xs font-bold"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </Button>
                    <span className="px-2.5 py-1 rounded-sm border-2 border-fg bg-muted font-mono font-bold text-[11px]">
                      Hal {page} / {totalPages}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={page >= totalPages || loadingLogs}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="px-2 py-1 text-xs font-bold"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Level 2: Audit Log per Produk Terpilih */}
      <Modal
        open={!!activeProductGroup}
        onClose={() => setActiveProductGroup(null)}
        title={
          activeProductGroup
            ? `Audit Log Inferensi: ${activeProductGroup.nama}`
            : "Audit Log Produk"
        }
        className="max-w-5xl"
      >
        {activeProductGroup && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border">
              <div className="flex flex-wrap items-center gap-1.5">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setModalStatus(opt.value);
                      setModalPage(1);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-[6px] border cursor-pointer transition-all ${
                      modalStatus === opt.value
                        ? "bg-admin text-white border-fg"
                        : "bg-muted/60 text-fg border-fg/20 hover:bg-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-fg">Per hal:</span>
                <select
                  value={modalLimit}
                  onChange={(e) => {
                    setModalLimit(Number(e.target.value) || 50);
                    setModalPage(1);
                  }}
                  className="px-2 py-1 rounded-sm border-2 border-fg bg-bg text-xs font-bold"
                >
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>

            {renderBatchToolbar(
              modalRows,
              selectedModalIds,
              setSelectedModalIds,
              activeProductGroup.kelas_id || ""
            )}

            <div className="border-2 border-fg rounded-sm overflow-hidden bg-card max-h-[55vh] overflow-y-auto">
              <table className="w-full min-w-[760px] text-left text-xs font-body">
                {renderTableHeader(
                  modalRows,
                  selectedModalIds,
                  setSelectedModalIds,
                  true
                )}
                <tbody className="divide-y border-border">
                  {renderLogTableRows(
                    modalRows,
                    modalLoading,
                    selectedModalIds,
                    setSelectedModalIds
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-muted-fg">
                Halaman {modalPage} dari {modalTotalPages} (Total{" "}
                <strong className="text-fg">{modalTotal}</strong> log)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={modalPage <= 1 || modalLoading}
                  onClick={() => setModalPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={modalPage >= modalTotalPages || modalLoading}
                  onClick={() =>
                    setModalPage((p) => Math.min(modalTotalPages, p + 1))
                  }
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Detail Log */}
      {selectedLog && (
        <Modal
          open={!!selectedLog}
          onClose={() => setSelectedLog(null)}
          title="Detail Audit Log Inferensi POS"
          className="max-w-md"
        >
          <div className="space-y-3 text-xs font-body">
            <div className="relative aspect-video rounded-sm border-2 border-fg overflow-hidden bg-black flex items-center justify-center">
              <ProductImage
                src={selectedLog.foto_cuplikan}
                alt="Cuplikan"
                className="w-full h-full border-0 rounded-none"
                imgClassName="w-full h-full object-contain"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-muted-fg block">Waktu:</span>
                <span className="font-semibold">
                  {formatDateTime(selectedLog.dibuat_pada)}
                </span>
              </div>
              <div>
                <span className="text-muted-fg block">Versi Model:</span>
                <span className="font-mono font-semibold">
                  {selectedLog.versi_model || "—"}
                </span>
              </div>
              <div>
                <span className="text-muted-fg block">Prediksi AI:</span>
                <span className="font-bold text-admin">
                  {selectedLog.kelas_prediksi?.nama ||
                    selectedLog.produk_asli?.nama ||
                    "Produk Terdeteksi"}
                </span>
              </div>
              <div>
                <span className="text-muted-fg block">Keyakinan AI:</span>
                <span className="font-mono font-bold">
                  {formatConfidencePercent(selectedLog.skor_yakin)}%
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-border flex flex-wrap justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)}>
                Tutup
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={Edit3}
                onClick={() => {
                  const target = selectedLog;
                  setSelectedLog(null);
                  openKoreksiModal(target);
                }}
              >
                Koreksi AI
              </Button>
              <Button
                variant="danger"
                size="sm"
                icon={Trash2}
                onClick={() =>
                  setDeleteConfirm({
                    ids: [selectedLog.id],
                    label: `log ${selectedLog.kelas_prediksi?.nama || "ini"}`,
                  })
                }
              >
                Hapus
              </Button>
              {selectedLog.foto_cuplikan && !selectedLog.sudah_jadi_sampel && (
                <Button
                  variant="admin"
                  size="sm"
                  onClick={() => {
                    const target = selectedLog;
                    setSelectedLog(null);
                    openPromoteModal(target);
                  }}
                  className="font-bold"
                >
                  Jadikan Data Latih
                </Button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Konfirmasi Kelas Tujuan Single Log */}
      {promoteLog && (
        <Modal
          open={!!promoteLog}
          onClose={() => setPromoteLog(null)}
          title="Tambahkan Cuplikan ke Dataset Terverifikasi"
          className="max-w-md"
        >
          <div className="space-y-3 text-xs font-body">
            <div className="relative aspect-video rounded-sm border-2 border-fg overflow-hidden bg-black flex items-center justify-center">
              <ProductImage
                src={promoteLog.foto_cuplikan}
                alt="Cuplikan Data Latih"
                className="w-full h-full border-0 rounded-none"
                imgClassName="w-full h-full object-contain"
              />
            </div>

            <div className="p-2.5 rounded-sm border border-border bg-muted/30 space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-fg">Tebakan AI:</span>
                <span className="font-bold">
                  {promoteLog.kelas_prediksi?.nama || "—"}
                </span>
              </div>
              {promoteLog.produk_asli?.nama && (
                <div className="flex justify-between">
                  <span className="text-muted-fg">Pilihan / Koreksi:</span>
                  <span className="font-bold text-amber-600">
                    {promoteLog.produk_asli.nama}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1">
                Kelas AI Tujuan (Langsung Siap Sync Hugging Face):
              </label>
              <select
                value={promoteKelasId}
                onChange={(e) => setPromoteKelasId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-sm border-2 border-fg bg-card text-xs font-bold focus:outline-none"
              >
                {sortedKelasOptions.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama} ({k.kode_kelas})
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-3 border-t border-border flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPromoteLog(null)}>
                Batal
              </Button>
              <Button
                variant="admin"
                onClick={handleConfirmPromote}
                disabled={submittingAction || !promoteKelasId}
                className="font-bold"
              >
                {submittingAction ? "Menyimpan..." : "Simpan & Langsung Verifikasi"}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Tambah Batch ke Data Latih */}
      {batchPromoteIds && (
        <Modal
          open={!!batchPromoteIds}
          onClose={() => setBatchPromoteIds(null)}
          title={`Tambah ${batchPromoteIds.length} Cuplikan ke Dataset Terverifikasi`}
          className="max-w-md"
        >
          <div className="space-y-3 text-xs font-body">
            <p className="text-muted-fg">
              Seluruh cuplikan yang dipilih akan langsung dimasukkan sebagai sampel latih terverifikasi (siap sinkronisasi Hugging Face).
            </p>
            <div>
              <label className="block text-[11px] font-bold mb-1">
                Kelas AI Tujuan:
              </label>
              <select
                value={batchPromoteKelasId}
                onChange={(e) => setBatchPromoteKelasId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-sm border-2 border-fg bg-card text-xs font-bold focus:outline-none"
              >
                <option value="">
                  Otomatis ikuti kelas prediksi / koreksi tiap log
                </option>
                {sortedKelasOptions.map((k) => (
                  <option key={k.id} value={k.id}>
                    Masukkan semua ke: {k.nama} ({k.kode_kelas})
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-3 border-t border-border flex justify-end gap-2">
              <Button variant="outline" onClick={() => setBatchPromoteIds(null)}>
                Batal
              </Button>
              <Button
                variant="admin"
                disabled={submittingAction}
                onClick={handleConfirmBatchPromote}
              >
                {submittingAction
                  ? "Menyimpan..."
                  : `Simpan ${batchPromoteIds.length} Foto ke Dataset`}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Koreksi Kesalahan Deteksi AI */}
      {koreksiLog && (
        <Modal
          open={!!koreksiLog}
          onClose={() => setKoreksiLog(null)}
          title="Koreksi Status & Produk Asli Log Inferensi"
          className="max-w-md"
        >
          <div className="space-y-3 text-xs font-body">
            <div className="relative aspect-video rounded-sm border-2 border-fg overflow-hidden bg-black flex items-center justify-center">
              <ProductImage
                src={koreksiLog.foto_cuplikan}
                alt="Cuplikan Koreksi"
                className="w-full h-full border-0 rounded-none"
                imgClassName="w-full h-full object-contain"
              />
            </div>

            <div className="p-2.5 rounded-sm border border-border bg-muted/30 flex justify-between">
              <span className="text-muted-fg">Tebakan AI sebelumnya:</span>
              <span className="font-bold">
                {koreksiLog.kelas_prediksi?.nama || "—"} (
                {formatConfidencePercent(koreksiLog.skor_yakin)}%)
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1">
                Status Evaluasi Deteksi:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setKoreksiFlag(true)}
                  className={`px-3 py-2 rounded-sm border-2 font-bold cursor-pointer ${
                    koreksiFlag
                      ? "border-amber-600 bg-amber-50 text-amber-900"
                      : "border-fg/30 bg-card text-muted-fg"
                  }`}
                >
                  Salah Deteksi / Koreksi
                </button>
                <button
                  type="button"
                  onClick={() => setKoreksiFlag(false)}
                  className={`px-3 py-2 rounded-sm border-2 font-bold cursor-pointer ${
                    !koreksiFlag
                      ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                      : "border-fg/30 bg-card text-muted-fg"
                  }`}
                >
                  Sesuai / Diterima
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold mb-1">
                Produk Sebenarnya (Kelas AI):
              </label>
              <select
                value={koreksiKelasId}
                onChange={(e) => setKoreksiKelasId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-sm border-2 border-fg bg-card text-xs font-bold focus:outline-none"
              >
                {sortedKelasOptions.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama} ({k.kode_kelas})
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-3 border-t border-border flex justify-end gap-2">
              <Button variant="outline" onClick={() => setKoreksiLog(null)}>
                Batal
              </Button>
              <Button
                variant="admin"
                disabled={submittingAction}
                onClick={handleConfirmKoreksi}
              >
                {submittingAction ? "Menyimpan..." : "Simpan Koreksi"}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Modal Konfirmasi Hapus Log (Single / Batch) */}
      <ConfirmModal
        open={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Log Inferensi POS"
        message={
          deleteConfirm
            ? `Apakah Anda yakin ingin menghapus permanen ${deleteConfirm.label}? File cuplikan yang belum masuk dataset juga akan dibersihkan.`
            : ""
        }
        confirmText="Ya, Hapus Log"
        variant="danger"
        loading={submittingAction}
      />
    </div>
  );
}
