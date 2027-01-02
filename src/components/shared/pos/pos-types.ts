import type { Produk } from "@/types/api";
import type { AiCartTelemetry } from "../ai-vision/ai-vision-types";

export type PosMode = "kasir" | "owner";
export type PaymentMethod = "cash" | "qris" | "split" | "debt";

export interface CartItem {
  cartItemId: string;
  product: Produk;
  qty: number;
  selectedUnit: string;
  multiplier: number;
  unitPrice: number;
  subtotal: number;
  metodeInput: "manual" | "barcode" | "ai_kamera";
  aiTelemetry?: AiCartTelemetry;
}

export interface PendingCartOrder {
  id: string;
  label: string;
  customerId: string;
  customerName: string;
  items: CartItem[];
  totalQty: number;
  subtotal: number;
  createdAt: string;
  cashierName: string;
}
