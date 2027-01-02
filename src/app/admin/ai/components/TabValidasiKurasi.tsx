"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { ProductImage } from "@/components/shared/product-image";
import { useToast } from "@/components/ui/toast";
import { aiService, type SampelKelasSummaryItem } from "@/lib/services/ai.service";
import type { AIKelas, AISampel } from "@/types/api";
import {
  CheckSquare,
  Check,
  CheckCheck,
  Trash2,
  ArrowRightLeft,
  RefreshCw,
  Search,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Image as ImageIcon,
} from "lucide-react";

type StatusFilter = "menunggu" | "terverifikasi" | "semua";
type SourceFilter = "semua" | "owner" | "kasir" | "admin";

interface TabValidasiKurasiProps {
  kelasList: AIKelas[];
  sampelList?: AISampel[];
  totalSampel?: number;
  onRefresh: () => void;
}

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "semua", label: "Semua" },
  { value: "menunggu", label: "Menunggu Kurasi" },
  { value: "terverifikasi", label: "Terverifikasi" },
];

const SOURCE_OPTIONS: { value: SourceFilter; label: string }[] = [
  { value: "semua", label: "Semua" },
  { value: "owner", label: "Owner Toko (Produk Baru)" },
  { value: "kasir", label: "Koreksi Kasir POS" },
  { value: "admin", label: "Kamera / Admin" },
];

function formatSumberBadge(sumber?: string | null): {
  label: string;
  variant: "purple" | "blue" | "gray";
} {
  const s = (sumber || "").toLowerCase();
  if (s === "owner_produk" || s === "owner_studio" || s === "owner") {
    return { label: "Owner Toko", variant: "purple" };
  }
  if (s === "koreksi_kasir" || s === "kasir") {
    return { label: "Koreksi Kasir", variant: "blue" };
  }
  return { label: "Admin", variant: "gray" };
}

function buildStatusQueryParams(status: StatusFilter, sumber: SourceFilter) {
  return {
    status: status === "menunggu" ? ("menunggu" as const) : undefined,
    terverifikasi: status === "terverifikasi" ? true : undefined,
    sumber: sumber !== "semua" ? sumber : undefined,
  };
}

export function TabValidasiKurasi({
  kelasList,
  onRefresh,
}: TabValidasiKurasiProps) {
  const { toast } = useToast();

  // Level 1: Ringkasan per Produk/Kelas
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("menunggu");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [groupLoading, setGroupLoading] = useState(true);
  const [groups, setGroups] = useState<SampelKelasSummaryItem[]>([]);
  const [groupSummary, setGroupSummary] = useState({
    total_kelas: 0,
    total_sampel: 0,
    total_menunggu: 0,
    total_terverifikasi: 0,
  });

  // Level 2: Modal Kurasi Foto per Produk
  const [activeGroup, setActiveGroup] = useState<SampelKelasSummaryItem | null>(null);
  const [modalStatus, setModalStatus] = useState<StatusFilter>("menunggu");
  const [modalSource, setModalSource] = useState<SourceFilter>("semua");
  const [modalPage, setModalPage] = useState(1);
  const [modalLimit, setModalLimit] = useState(24);
  const [modalTotal, setModalTotal] = useState(0);
  const [modalTotalPages, setModalTotalPages] = useState(1);
  const [modalLoading, setModalLoading] = useState(false);
  const [sampelItems, setSampelItems] = useState<AISampel[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyAction, setBusyAction] = useState(false);

  // Lightbox Preview & Action Sub-modals
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [moveTargetIds, setMoveTargetIds] = useState<string[]>([]);
  const [targetKelasId, setTargetKelasId] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<{
    ids: string[];
    label: string;
  } | null>(null);

  const loadGroupedSummary = useCallback(async () => {
    setGroupLoading(true);
    try {
      const res = await aiService.getSampelGroupSummary(
        buildStatusQueryParams(statusFilter, sourceFilter),
        "admin"
      );
      setGroups(res?.items || []);
      setGroupSummary(
        res?.summary || {
          total_kelas: 0,
          total_sampel: 0,
          total_menunggu: 0,
          total_terverifikasi: 0,
        }
      );
    } catch (err: any) {
      toast.error(err?.message || "Gagal memuat ringkasan sampel per produk");
    } finally {
      setGroupLoading(false);
    }
  }, [statusFilter, sourceFilter, toast]);

  useEffect(() => {
    loadGroupedSummary();
  }, [loadGroupedSummary]);

  const loadModalSamples = useCallback(
    async (
      group: SampelKelasSummaryItem | null,
      status: StatusFilter,
      source: SourceFilter,
      page: number,
      limit: number
    ) => {
      if (!group) return;
      setModalLoading(true);
      try {
        const res = await aiService.getSampelList(
          {
            ...(group.kelas_id ? { kelas_id: group.kelas_id } : {}),
            ...buildStatusQueryParams(status, source),
            page,
            limit,
          },
          "admin"
        );
        const items = res?.items || [];
        const total = res?.meta?.total ?? res?.pagination?.total ?? items.length;
        const totalPages = Math.max(
          1,
          res?.meta?.totalPages ??
            res?.pagination?.total_pages ??
            Math.ceil(total / limit)
        );
        setSampelItems(items);
        setModalTotal(total);
        setModalTotalPages(totalPages);
        setSelectedIds([]);
        setLightboxIndex(null);
      } catch (err: any) {
        toast.error(err?.message || "Gagal memuat foto sampel produk");
      } finally {
        setModalLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (!activeGroup) return;
    loadModalSamples(activeGroup, modalStatus, modalSource, modalPage, modalLimit);
  }, [activeGroup, modalStatus, modalSource, modalPage, modalLimit, loadModalSamples]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
      } else if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev !== null && prev < sampelItems.length - 1 ? prev + 1 : prev
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, sampelItems.length]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) =>
      `${g.nama || ""} ${g.kode_kelas || ""} ${g.kategori || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [groups, searchQuery]);

  const openGroupModal = (group: SampelKelasSummaryItem) => {
    setActiveGroup(group);
    setModalStatus(statusFilter);
    setModalSource(sourceFilter);
    setModalPage(1);
    setSelectedIds([]);
    setLightboxIndex(null);
  };

  const closeGroupModal = () => {
    setActiveGroup(null);
    setSampelItems([]);
    setSelectedIds([]);
    setLightboxIndex(null);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectPage = () => {
    if (selectedIds.length === sampelItems.length && sampelItems.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(sampelItems.map((s) => s.id));
    }
  };

  const refreshAfterMutation = async () => {
    await Promise.all([
      loadGroupedSummary(),
      activeGroup
        ? loadModalSamples(
            activeGroup,
            modalStatus,
            modalSource,
            modalPage,
            modalLimit
          )
        : Promise.resolve(),
    ]);
    onRefresh();
  };

  const handleVerifySamples = async (ids: string[]) => {
    if (!ids.length) return;
    setBusyAction(true);
    try {
      await aiService.verifikasiSampel(
        { sampel_ids: ids, terverifikasi: true, status: "diterima" },
        "admin"
      );
      toast.success(`${ids.length} sampel berhasil diverifikasi`);
      await refreshAfterMutation();
    } catch (err: any) {
      toast.error(err?.message || "Gagal memverifikasi sampel");
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirm || !deleteConfirm.ids.length) return;
    setBusyAction(true);
    try {
      await aiService.deleteSampelBatch(deleteConfirm.ids, "admin");
      toast.success(`${deleteConfirm.ids.length} sampel berhasil ditolak & dihapus`);
      setDeleteConfirm(null);
      await refreshAfterMutation();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus sampel");
    } finally {
      setBusyAction(false);
    }
  };

  const openMoveModal = (ids: string[]) => {
    if (!ids.length) return;
    setMoveTargetIds(ids);
    const defaultTarget =
      kelasList.find((k) => k.id !== activeGroup?.kelas_id)?.id ||
      kelasList[0]?.id ||
      "";
    setTargetKelasId(defaultTarget);
    setMoveModalOpen(true);
  };

  const handleConfirmMoveClass = async () => {
    if (!moveTargetIds.length || !targetKelasId) return;
    setBusyAction(true);
    try {
      await aiService.ubahKelasSampel(moveTargetIds, targetKelasId, "admin");
      toast.success(`${moveTargetIds.length} sampel dipindahkan ke kelas tujuan`);
      setMoveModalOpen(false);
      setMoveTargetIds([]);
      await refreshAfterMutation();
    } catch (err: any) {
      toast.error(err?.message || "Gagal memindahkan kelas sampel");
    } finally {
      setBusyAction(false);
    }
  };

  const pendingInPageIds = useMemo(
    () => sampelItems.filter((s) => !s.terverifikasi).map((s) => s.id),
    [sampelItems]
  );

  const lightboxSample =
    lightboxIndex !== null && sampelItems[lightboxIndex]
      ? sampelItems[lightboxIndex]
      : null;

  return (
    <div className="flex flex-col gap-4">
      {/* Header Card */}
      <div className="bg-card rounded-md border-2 border-fg shadow-pop p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-admin shrink-0" />
            <h2 className="font-heading font-extrabold text-base sm:text-lg text-fg">
              Inbox Validasi Kualitas & Kurasi Sampel Masuk
            </h2>
          </div>
          <p className="text-xs text-muted-fg mt-1">
            Dikelompokkan per nama produk agar ringkas dan bebas spam. Klik kartu produk untuk memeriksa dan mengkurasi foto satu per satu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Badge variant="purple" className="text-[11px]">
            {groupSummary.total_kelas} Produk
          </Badge>
          {groupSummary.total_menunggu > 0 && (
            <Badge variant="yellow" className="text-[11px]">
              {groupSummary.total_menunggu} Menunggu
            </Badge>
          )}
          <Badge variant="green" className="text-[11px]">
            {groupSummary.total_terverifikasi.toLocaleString("id-ID")} Valid
          </Badge>
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={loadGroupedSummary}
            disabled={groupLoading}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-card rounded-md border-2 border-fg shadow-pop p-4 flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-muted-fg uppercase tracking-wider w-14">
              Status:
            </span>
            <div className="inline-flex rounded-sm border-2 border-fg bg-muted/50 p-0.5 flex-wrap gap-0.5">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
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

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-muted-fg absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama produk / kategori..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-sm border-2 border-fg bg-bg text-fg placeholder:text-muted-fg focus:outline-none focus:ring-2 focus:ring-admin"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-muted-fg uppercase tracking-wider w-14">
            Sumber:
          </span>
          <div className="inline-flex rounded-sm border-2 border-fg bg-muted/50 p-0.5 flex-wrap gap-0.5">
            {SOURCE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSourceFilter(opt.value)}
                className={`px-3 py-1 text-xs font-bold rounded-[6px] transition-all cursor-pointer ${
                  sourceFilter === opt.value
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

      {/* Level 1 Grid: Compact Cards per Nama Produk */}
      {groupLoading ? (
        <div className="bg-card rounded-md border-2 border-fg p-10 text-center text-xs text-muted-fg">
          Memuat daftar produk & sampel masuk...
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="bg-card rounded-md border-2 border-fg p-10 text-center flex flex-col items-center gap-2">
          <FolderOpen className="w-8 h-8 text-muted-fg" />
          <p className="font-heading font-bold text-sm text-fg">
            Tidak ada sampel produk pada filter ini
          </p>
          <p className="text-xs text-muted-fg">
            Coba ubah filter status/sumber atau kata kunci pencarian.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredGroups.map((group) => {
            const hasPending = group.menunggu_count > 0;
            const showMixedTotals = group.menunggu_count > 0 && group.terverifikasi_count > 0;
            return (
              <button
                key={group.kelas_id || group.nama}
                type="button"
                onClick={() => openGroupModal(group)}
                title={group.nama}
                className={`text-left rounded-md border-2 border-fg bg-card p-3 transition-all cursor-pointer hover:-translate-y-0.5 hover:shadow-pop flex items-center gap-3 ${
                  hasPending ? "ring-1 ring-amber-400/60" : ""
                }`}
              >
                <div className="w-14 h-14 rounded-sm border-2 border-fg overflow-hidden bg-muted shrink-0 relative">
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
                    {group.kategori || group.kode_kelas || "Dataset Produk AI"}
                  </div>

                  <div className="flex flex-wrap items-center gap-1 mt-0.5">
                    {group.menunggu_count > 0 && (
                      <Badge
                        variant="yellow"
                        className="text-[10px] px-2 py-0 border"
                      >
                        {group.menunggu_count} Menunggu
                      </Badge>
                    )}
                    {group.terverifikasi_count > 0 && (
                      <Badge
                        variant="green"
                        className="text-[10px] px-2 py-0 border"
                      >
                        {group.terverifikasi_count} Valid
                      </Badge>
                    )}
                    {group.owner_count > 0 && (
                      <Badge
                        variant="purple"
                        className="text-[10px] px-2 py-0 border"
                      >
                        Owner ({group.owner_count})
                      </Badge>
                    )}
                    {group.kasir_count > 0 && (
                      <Badge
                        variant="blue"
                        className="text-[10px] px-2 py-0 border"
                      >
                        Kasir ({group.kasir_count})
                      </Badge>
                    )}
                  </div>

                  <div className="text-[10px] font-semibold text-admin mt-0.5 flex items-center gap-1">
                    <ImageIcon className="w-3 h-3 shrink-0" />
                    <span>
                      {showMixedTotals
                        ? `Total ${group.total_sampel} foto · Klik untuk kurasi`
                        : statusFilter === "menunggu"
                          ? "Klik untuk kurasi →"
                          : "Klik untuk periksa →"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Level 2 Modal: Kurasi Gambar Milik Produk Terpilih */}
      <Modal
        open={!!activeGroup}
        onClose={closeGroupModal}
        title={
          activeGroup
            ? `Kurasi Sampel: ${activeGroup.nama}`
            : "Kurasi Sampel Produk"
        }
        className="max-w-5xl"
      >
        {activeGroup && (
          <div className="flex flex-col gap-3">
            {/* Info & Filter Bar di Dalam Modal */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-2 border-b border-fg/15">
              <div className="flex flex-wrap items-center gap-1.5">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setModalStatus(opt.value);
                      setModalPage(1);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border cursor-pointer transition-all ${
                      modalStatus === opt.value
                        ? "bg-admin text-white border-fg"
                        : "bg-muted/50 text-fg border-fg/20 hover:bg-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <span className="text-muted-fg mx-1">|</span>
                {SOURCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setModalSource(opt.value);
                      setModalPage(1);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border cursor-pointer transition-all ${
                      modalSource === opt.value
                        ? "bg-fg text-bg border-fg"
                        : "bg-muted/50 text-fg border-fg/20 hover:bg-muted"
                    }`}
                  >
                    {opt.value === "owner"
                      ? "Owner"
                      : opt.value === "kasir"
                      ? "Kasir"
                      : opt.value === "admin"
                      ? "Admin"
                      : "Semua Sumber"}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-fg">Per halaman:</span>
                <select
                  value={modalLimit}
                  onChange={(e) => {
                    setModalLimit(Number(e.target.value));
                    setModalPage(1);
                  }}
                  className="px-2 py-1 text-xs rounded-lg border-2 border-fg bg-bg text-fg font-bold"
                >
                  <option value={24}>24</option>
                  <option value={48}>48</option>
                  <option value={96}>96</option>
                </select>
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/40 rounded-xl border border-fg/20 p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSelectPage}
                  disabled={sampelItems.length === 0}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold rounded-lg border-2 border-fg bg-card hover:bg-muted cursor-pointer disabled:opacity-50"
                >
                  <input
                    type="checkbox"
                    checked={
                      sampelItems.length > 0 &&
                      selectedIds.length === sampelItems.length
                    }
                    readOnly
                    className="pointer-events-none"
                  />
                  <span>
                    Pilih Halaman ({selectedIds.length}/{sampelItems.length})
                  </span>
                </button>

                {pendingInPageIds.length > 0 && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={CheckCheck}
                    disabled={busyAction}
                    onClick={() => handleVerifySamples(pendingInPageIds)}
                  >
                    Terima Semua Halaman ({pendingInPageIds.length})
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedIds.length > 0 && (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      icon={Check}
                      disabled={busyAction}
                      onClick={() => handleVerifySamples(selectedIds)}
                    >
                      Terima ({selectedIds.length})
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={ArrowRightLeft}
                      disabled={busyAction}
                      onClick={() => openMoveModal(selectedIds)}
                    >
                      Ubah Kelas
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      icon={Trash2}
                      disabled={busyAction}
                      onClick={() =>
                        setDeleteConfirm({
                          ids: selectedIds,
                          label: `${selectedIds.length} sampel terpilih`,
                        })
                      }
                    >
                      Tolak & Hapus ({selectedIds.length})
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Thumbnail Grid Kompak */}
            {modalLoading ? (
              <div className="py-12 text-center text-xs text-muted-fg">
                Memuat foto sampel produk...
              </div>
            ) : sampelItems.length === 0 ? (
              <div className="py-10 text-center flex flex-col items-center gap-2 text-xs text-muted-fg">
                <p>
                  {modalStatus === "menunggu"
                    ? `Semua sampel menunggu untuk produk ${activeGroup.nama} sudah dikurasi.`
                    : `Tidak ada foto pada status/sumber ini untuk produk ${activeGroup.nama}.`}
                </p>
                {modalStatus === "menunggu" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setModalStatus("terverifikasi");
                      setModalPage(1);
                    }}
                  >
                    Lihat Foto Terverifikasi
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 max-h-[58vh] overflow-y-auto pr-1">
                {sampelItems.map((item, idx) => {
                  const isSelected = selectedIds.includes(item.id);
                  const sumberInfo = formatSumberBadge(item.sumber);
                  return (
                    <div
                      key={item.id}
                      className={`group rounded-sm border-2 overflow-hidden bg-card flex flex-col transition-all ${
                        isSelected
                          ? "border-admin ring-2 ring-admin/40"
                          : "border-fg/40 hover:border-fg"
                      }`}
                    >
                      <div
                        className="aspect-square relative bg-muted cursor-pointer overflow-hidden"
                        onClick={() => setLightboxIndex(idx)}
                      >
                        <ProductImage
                          src={item.foto_url}
                          alt={item.nama_file || activeGroup.nama}
                          className="w-full h-full border-0 rounded-none"
                          imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />

                        {/* Checkbox Pojok Kiri Atas */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelect(item.id);
                          }}
                          aria-label="Pilih foto"
                          className="absolute top-1.5 left-1.5 w-5 h-5 rounded bg-card/90 border border-fg flex items-center justify-center cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            readOnly
                            className="w-3.5 h-3.5 pointer-events-none"
                          />
                        </button>

                        {/* Hint Zoom */}
                        <div className="absolute bottom-1.5 right-1.5 p-1 rounded bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                          <ZoomIn className="w-3 h-3" />
                        </div>

                        {/* Badge Status Pojok Kanan Atas */}
                        <span
                          className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold border border-fg ${
                            item.terverifikasi
                              ? "bg-lime-100 text-lime-800"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {item.terverifikasi ? "Valid" : "Menunggu"}
                        </span>
                      </div>

                      {/* Info & Aksi Cepat Bawah Foto */}
                      <div className="p-1.5 flex flex-col gap-1 border-t border-fg/15">
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <Badge
                            variant={sumberInfo.variant}
                            className="text-[9px] px-1.5 py-0 border truncate max-w-[90px]"
                          >
                            {sumberInfo.label}
                          </Badge>
                          <span className="text-muted-fg truncate text-[9px]">
                            {item.sudut_ambil || item.sudut || "Umum"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 pt-0.5">
                          {!item.terverifikasi && (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleVerifySamples([item.id])}
                              title="Terima / Verifikasi"
                              className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded bg-lime-100 hover:bg-lime-200 text-lime-900 border border-fg/40 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" />
                              Terima
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => openMoveModal([item.id])}
                            title="Ubah Kelas Produk"
                            className="p-1 rounded bg-muted hover:bg-tertiary text-fg border border-fg/40 cursor-pointer disabled:opacity-50"
                          >
                            <ArrowRightLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() =>
                              setDeleteConfirm({
                                ids: [item.id],
                                label: item.nama_file || "1 foto sampel ini",
                              })
                            }
                            title="Tolak & Hapus Permanen"
                            className="p-1 rounded bg-red-50 hover:bg-red-100 text-red-700 border border-red-300 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Modal */}
            <div className="flex items-center justify-between pt-2 border-t border-fg/15 text-xs">
              <span className="text-muted-fg">
                Menampilkan halaman {modalPage} dari {modalTotalPages} (Total{" "}
                <span className="font-bold text-fg">{modalTotal}</span> foto)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={modalPage <= 1 || modalLoading}
                  onClick={() => setModalPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={modalPage >= modalTotalPages || modalLoading}
                  onClick={() =>
                    setModalPage((p) => Math.min(modalTotalPages, p + 1))
                  }
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Preview Lightbox Modal */}
      <Modal
        open={lightboxSample !== null}
        onClose={() => setLightboxIndex(null)}
        title={lightboxSample?.nama_file || "Pratinjau Foto Sampel"}
        className="max-w-2xl"
      >
        {lightboxSample && lightboxIndex !== null && (
          <div className="flex flex-col gap-3">
            <div className="relative bg-black/5 dark:bg-black/40 rounded-xl border-2 border-fg overflow-hidden flex items-center justify-center h-[56vh]">
              <ProductImage
                src={lightboxSample.foto_url}
                alt={lightboxSample.nama_file}
                className="w-full h-full border-0 rounded-none"
                imgClassName="w-full h-full object-contain"
              />

              {lightboxIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxIndex(lightboxIndex - 1)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-card/90 border-2 border-fg shadow cursor-pointer hover:bg-card"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}
              {lightboxIndex < sampelItems.length - 1 && (
                <button
                  type="button"
                  onClick={() => setLightboxIndex(lightboxIndex + 1)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-card/90 border-2 border-fg shadow cursor-pointer hover:bg-card"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={lightboxSample.terverifikasi ? "green" : "yellow"}>
                  {lightboxSample.terverifikasi ? "Terverifikasi" : "Menunggu Kurasi"}
                </Badge>
                <Badge variant={formatSumberBadge(lightboxSample.sumber).variant}>
                  {formatSumberBadge(lightboxSample.sumber).label}
                </Badge>
                <span className="text-muted-fg">
                  Sudut: <strong className="text-fg">{lightboxSample.sudut_ambil || lightboxSample.sudut || "Umum"}</strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                {!lightboxSample.terverifikasi && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Check}
                    disabled={busyAction}
                    onClick={() => handleVerifySamples([lightboxSample.id])}
                  >
                    Terima
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  icon={ArrowRightLeft}
                  disabled={busyAction}
                  onClick={() => openMoveModal([lightboxSample.id])}
                >
                  Ubah Kelas
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={Trash2}
                  disabled={busyAction}
                  onClick={() =>
                    setDeleteConfirm({
                      ids: [lightboxSample.id],
                      label: lightboxSample.nama_file || "1 foto sampel ini",
                    })
                  }
                >
                  Hapus
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Ubah Kelas */}
      <Modal
        open={moveModalOpen}
        onClose={() => setMoveModalOpen(false)}
        title={`Pindahkan ${moveTargetIds.length} Sampel ke Kelas Lain`}
        className="max-w-md"
      >
        <div className="flex flex-col gap-3 text-xs">
          <p className="text-muted-fg">
            Pilih produk/kelas AI tujuan untuk sampel yang salah label atau perlu dipindahkan:
          </p>
          <select
            value={targetKelasId}
            onChange={(e) => setTargetKelasId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border-2 border-fg bg-bg text-fg font-semibold text-xs"
          >
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama} ({k.kode_kelas})
              </option>
            ))}
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMoveModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!targetKelasId || busyAction}
              onClick={handleConfirmMoveClass}
            >
              Simpan Perubahan
            </Button>
          </div>
        </div>
      </Modal>

      {/* Konfirmasi Hapus */}
      <ConfirmModal
        open={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleDeleteConfirm}
        title="Tolak & Hapus Sampel Foto"
        message={
          deleteConfirm
            ? `Apakah Anda yakin ingin menolak dan menghapus permanen ${deleteConfirm.label}?`
            : ""
        }
        confirmText="Ya, Tolak & Hapus"
        variant="danger"
        loading={busyAction}
      />
    </div>
  );
}
