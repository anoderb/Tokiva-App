"use client";

import { ProductImage } from "@/components/shared/product-image";
import type { Kategori, Produk, ProdukSatuan } from "@/types/api";
import { Clock, Package, RefreshCw, Scan, Search, Sparkles } from "lucide-react";

/** Area kiri terminal POS: pencarian, pemicu barcode/AI/pending, filter kategori, dan grid produk */
export function PosProductCatalog({
  visible,
  products,
  categories,
  selectedCategory,
  searchQuery,
  loadingCatalog,
  pendingCount,
  onChangeSearch,
  onBarcodeEnter,
  onSelectCategory,
  onOpenBarcodeModal,
  onOpenAiModal,
  onOpenPendingModal,
  onRefresh,
  onAddToCart,
}: {
  visible: boolean;
  products: Produk[];
  categories: Kategori[];
  selectedCategory: string;
  searchQuery: string;
  loadingCatalog: boolean;
  pendingCount: number;
  onChangeSearch: (q: string) => void;
  onBarcodeEnter: (code: string) => void;
  onSelectCategory: (catId: string) => void;
  onOpenBarcodeModal: () => void;
  onOpenAiModal: () => void;
  onOpenPendingModal: () => void;
  onRefresh: () => void;
  onAddToCart: (product: Produk, unit: ProdukSatuan | "base") => void;
}) {
  return (
    <section className={`w-full md:flex-1 min-w-0 ${visible ? "block" : "hidden md:block"}`}>
      {/* SEARCH & ACTION TOOLBAR */}
      <div className="flex flex-col xl:flex-row xl:items-center gap-2 mb-2.5 sm:mb-3">
        <div className="relative w-full xl:flex-1 min-w-0">
          <Search className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-muted-fg" />
          <input
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && searchQuery.trim()) {
                e.preventDefault();
                onBarcodeEnter(searchQuery.trim());
                onChangeSearch("");
              }
            }}
            placeholder="Cari produk, SKU, atau barcode..."
            className="w-full pl-8 sm:pl-9 pr-8 py-1.5 sm:py-2 border-2 border-fg/80 focus:border-accent rounded-full text-xs sm:text-[13px] font-body outline-none bg-card shadow-[2px_2px_0px_#1E293B] transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => onChangeSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-fg hover:text-fg font-bold text-xs cursor-pointer"
            >
              ×
            </button>
          )}
        </div>

        <div className="w-full xl:w-auto flex items-center gap-1.5 shrink-0 min-w-0">
          <button
            onClick={onOpenBarcodeModal}
            className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-full border-2 border-fg bg-card hover:bg-muted text-fg font-heading font-bold text-[11px] sm:text-xs shadow-[2px_2px_0px_#1E293B] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 flex-1 xl:flex-none min-w-0 transition-all whitespace-nowrap"
            title="Scan Barcode"
          >
            <Scan className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-accent shrink-0" />
            <span>Barcode</span>
          </button>

          <button
            onClick={onOpenAiModal}
            className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-full border-2 border-fg bg-accent text-white font-heading font-bold text-[11px] sm:text-xs shadow-[2px_2px_0px_#1E293B] hover:brightness-105 active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 flex-1 xl:flex-none min-w-0 transition-all whitespace-nowrap"
            title="Identifikasi AI"
          >
            <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>Scan AI</span>
          </button>

          <button
            type="button"
            onClick={onOpenPendingModal}
            className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-full border-2 border-fg font-heading font-bold text-[11px] sm:text-xs shadow-[2px_2px_0px_#1E293B] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer flex items-center justify-center gap-1 sm:gap-1.5 flex-1 xl:flex-none min-w-0 transition-all whitespace-nowrap ${
              pendingCount > 0
                ? "bg-amber-400 text-slate-950 hover:bg-amber-300"
                : "bg-card hover:bg-muted text-fg"
            }`}
            title="Daftar Transaksi Pending (Ditunda)"
          >
            <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span>Pending</span>
            <span
              className={`px-1 sm:px-1.5 py-0.2 rounded-full text-[9px] sm:text-[10px] font-extrabold border shrink-0 ${
                pendingCount > 0
                  ? "bg-slate-950 text-amber-300 border-slate-950"
                  : "bg-muted text-muted-fg border-fg/25"
              }`}
            >
              {pendingCount}
            </span>
          </button>

          <button
            onClick={onRefresh}
            className="p-1.5 sm:p-2 rounded-full border-2 border-fg bg-card hover:bg-muted text-fg shadow-[2px_2px_0px_#1E293B] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer shrink-0 transition-all"
            title="Muat Ulang Katalog"
          >
            <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${loadingCatalog ? "animate-spin text-accent" : ""}`} />
          </button>
        </div>
      </div>

      {/* CATEGORY FILTER PILLS */}
      <div className="w-full max-w-full flex items-center gap-1.5 mb-2.5 sm:mb-3 overflow-x-auto pt-0.5 pb-1 px-0.5 no-scrollbar">
        <button
          onClick={() => onSelectCategory("Semua")}
          className={`px-2.5 sm:px-3.5 py-0.5 sm:py-1 rounded-full border-2 text-[11px] sm:text-xs font-heading cursor-pointer transition-all whitespace-nowrap shrink-0 ${
            selectedCategory === "Semua"
              ? "bg-accent text-white border-fg font-bold shadow-[2px_2px_0px_#1E293B]"
              : "border-fg/25 bg-card hover:border-fg hover:bg-muted text-fg font-semibold"
          }`}
        >
          Semua
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => onSelectCategory(cat.id)}
            className={`px-2.5 sm:px-3.5 py-0.5 sm:py-1 rounded-full border-2 text-[11px] sm:text-xs font-heading cursor-pointer transition-all whitespace-nowrap shrink-0 ${
              selectedCategory === cat.id
                ? "bg-accent text-white border-fg font-bold shadow-[2px_2px_0px_#1E293B]"
                : "border-fg/25 bg-card hover:border-fg hover:bg-muted text-fg font-semibold"
            }`}
          >
            {cat.nama}
          </button>
        ))}
      </div>

      {/* PRODUCT CARDS GRID */}
      {loadingCatalog ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-3">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 rounded-md border-2 border-border bg-card animate-pulse p-3 flex flex-col justify-between"
            >
              <div className="w-12 h-12 rounded bg-muted" />
              <div className="space-y-2">
                <div className="h-3 bg-muted rounded w-3/4" />
                <div className="h-4 bg-muted rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="p-10 text-center bg-card border-2 border-dashed border-border rounded-lg text-muted-fg text-sm">
          Tidak ada produk yang cocok dengan pencarian atau filter kategori.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-3">
          {products.map((p) => {
            const stockNum = Number(p.stok || 0);
            const isOutOfStock = stockNum <= 0;
            const multiUnits = p.satuan_tambahan || p.produk_satuan || [];
            const hasMulti = multiUnits.length > 0;

            return (
              <div
                key={p.id}
                className={`min-w-0 p-2 sm:p-3 rounded-md border-2 border-fg bg-card shadow-pop-soft transition-all flex flex-col justify-between ${
                  isOutOfStock
                    ? "opacity-55 cursor-not-allowed bg-muted"
                    : "hover:-translate-x-0.5 hover:-translate-y-0.5"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
                    <ProductImage
                      src={p.foto_url}
                      alt={p.nama}
                      className="w-10 h-10 sm:w-14 sm:h-14 rounded-md border border-border shrink-0"
                    />
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {isOutOfStock ? (
                        <span className="text-[9px] sm:text-[10px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                          Habis
                        </span>
                      ) : (
                        hasMulti && (
                          <span className="text-[8px] sm:text-[9px] font-bold text-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300 px-1 sm:px-1.5 py-0.5 rounded border border-emerald-300">
                            Grosir
                          </span>
                        )
                      )}
                    </div>
                  </div>

                  <div className="text-[11px] sm:text-[13px] font-semibold truncate leading-tight" title={p.nama}>
                    {p.nama}
                  </div>

                  <div className="text-accent font-bold text-xs sm:text-sm mt-0.5 truncate">
                    Rp{Number(p.harga_jual).toLocaleString("id-ID")}{" "}
                    <span className="text-[9px] sm:text-[10px] text-muted-fg font-normal">/{p.satuan_dasar}</span>
                  </div>

                  {hasMulti && (
                    <div className="flex flex-wrap gap-1 mt-1.5 min-w-0">
                      {multiUnits.map((mu) => (
                        <button
                          key={mu.id}
                          disabled={isOutOfStock}
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddToCart(p, mu);
                          }}
                          className="max-w-full text-[8.5px] sm:text-[9px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 px-1 sm:px-1.5 py-0.5 rounded flex items-center gap-1 transition-colors cursor-pointer min-w-0"
                          title={`Beli 1 ${mu.nama_satuan} (Isi ${mu.isi_konversi} ${p.satuan_dasar})`}
                        >
                          <Package className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">
                            {mu.nama_satuan}: Rp{Number(mu.harga_jual).toLocaleString("id-ID")}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="text-[9.5px] sm:text-[10px] text-muted-fg mt-2 pt-1.5 border-t border-border flex items-center justify-between gap-1">
                  <div className="min-w-0 truncate">
                    <span className="hidden sm:inline">Stok: </span>
                    <strong className="text-fg font-bold">{stockNum}</strong>{" "}
                    <span className="text-[9px] text-muted-fg">{p.satuan_dasar}</span>
                  </div>
                  <button
                    disabled={isOutOfStock}
                    onClick={() => onAddToCart(p, "base")}
                    className="px-2 sm:px-2.5 py-0.5 sm:py-1 rounded bg-accent text-white font-bold text-[9.5px] sm:text-[10px] border border-fg hover:brightness-105 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    + {p.satuan_dasar}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
