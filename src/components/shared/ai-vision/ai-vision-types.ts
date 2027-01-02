import type { Produk, ProdukSatuan } from "@/types/api";

export interface AiCartTelemetry {
  versi_model: string;
  prediksi_kelas_id: string;
  skor_yakin: number;
  diterima_kasir: boolean;
  produk_id_asli: string;
  butuh_koreksi: boolean;
  metode_deteksi: "softmax" | "embedding";
  foto_cuplikan?: string | null;
}

export interface AiDetectionCandidate {
  product: Produk;
  confidence: number;
  classLabel: string;
  kelasId?: string;
  detectionMethod?: "softmax" | "embedding";
  confidenceMargin?: number;
  centroidSimilarity?: number | null;
  centroidMinSim?: number | null;
}

export interface SessionScanItem {
  cartItemId: string;
  product: Produk;
  unit: ProdukSatuan | "base";
  unitName: string;
  unitPrice: number;
  qty: number;
  confidence: number;
  classLabel: string;
  kelasId?: string;
  snapshot?: string | null;
  scannedAt: Date;
}

export interface AiVisionModalProps {
  open: boolean;
  onClose: () => void;
  products: Produk[];
  onSelectProduct: (
    product: Produk,
    selectedUnit?: ProdukSatuan | "base",
    metodeInput?: "ai_kamera",
    aiTelemetry?: AiCartTelemetry
  ) => void;
  onUpdateCartQty?: (cartItemId: string, newQty: number, options?: { skipDiscardLog?: boolean }) => void;
  cart?: any[];
}

export const COOLDOWN_SAME_ITEM_MS = 1800;
