"use client";

import dynamic from "next/dynamic";
import { OwnerLayout } from "@/components/layout/owner-layout";
import { CashierHeader } from "@/components/layout/cashier-header";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { AlertTriangle, ReceiptText, ShoppingCart, Store } from "lucide-react";
import type { PosMode } from "./pos/pos-types";
import { usePosTerminal } from "./pos/usePosTerminal";
import { PosProductCatalog } from "./pos/pos-product-catalog";
import { PosCartSidebar } from "./pos/pos-cart-sidebar";
import { PosRecentTransactionsCard } from "./pos/pos-recent-transactions";
import { PosPaymentModal } from "./pos/pos-payment-modal";
import { PosUtilityModals } from "./pos/pos-utility-modals";

export type { PosMode };

const BarcodeScannerModal = dynamic(
  () => import("@/components/shared/barcode-scanner-modal").then((m) => m.BarcodeScannerModal),
  { ssr: false }
);
const AiVisionModal = dynamic(
  () => import("@/components/shared/ai-vision-modal").then((m) => m.AiVisionModal),
  { ssr: false }
);
const ThermalReceiptModal = dynamic(
  () => import("@/components/shared/thermal-receipt-modal").then((m) => m.ThermalReceiptModal),
  { ssr: false }
);

function PosShell({
  mode,
  cashierName,
  storeName,
  isShiftActive,
  hideOwnerLayout = false,
  children,
}: {
  mode: PosMode;
  cashierName: string;
  storeName: string;
  isShiftActive: boolean;
  hideOwnerLayout?: boolean;
  children: React.ReactNode;
}) {
  if (mode === "owner") {
    if (hideOwnerLayout) return <>{children}</>;
    return (
      <OwnerLayout
        title="POS Penjualan"
        desc="Transaksi langsung oleh Owner. Stok produk dan laporan penjualan tercatat otomatis."
      >
        {children}
      </OwnerLayout>
    );
  }
  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col font-body">
      <CashierHeader cashierName={cashierName} storeName={storeName} shiftActive={isShiftActive} />
      {children}
    </div>
  );
}

export function PosTerminal({
  mode = "kasir",
  cashierName: cashierNameProp,
  hideOwnerLayout = false,
}: {
  mode?: PosMode;
  cashierName?: string;
  hideOwnerLayout?: boolean;
}) {
  const pos = usePosTerminal({ mode, cashierNameProp });

  return (
    <PosShell
      mode={mode}
      cashierName={pos.cashierName}
      storeName={pos.storeName}
      isShiftActive={pos.isShiftOpen}
      hideOwnerLayout={hideOwnerLayout}
    >
      <div className={`flex-1 min-w-0 max-w-[1700px] w-full mx-auto ${mode === "kasir" ? "p-3 sm:p-4" : ""}`}>
        {!pos.loadingCatalog && pos.isShiftRequired && !pos.isShiftOpen && (
          <div className="mb-3 p-3 rounded-lg border-2 border-amber-500 bg-amber-50 dark:bg-amber-950/40 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-medium text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Shift {mode === "owner" ? "Owner" : "kasir"} belum dibuka. Anda harus membuka shift terlebih dahulu sebelum dapat memproses transaksi.
              </span>
            </div>
            <Button size="sm" onClick={() => pos.setIsShiftModalOpen(true)}>
              Buka Shift Sekarang
            </Button>
          </div>
        )}

        {!pos.loadingCatalog && mode === "owner" && pos.isShiftRequired && pos.isShiftOpen && pos.activeShift && (
          <div className="mb-3 px-3 py-2 rounded-lg border border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/30 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-emerald-800 dark:text-emerald-200">
              Shift POS Owner Aktif · Modal Awal: Rp{Number(pos.activeShift.modal_awal ?? 0).toLocaleString("id-ID")}
            </span>
          </div>
        )}

        <div className="md:hidden w-full flex items-center gap-1 p-1 bg-card border-2 border-fg rounded-full shadow-[2px_2px_0px_#1E293B] mb-2.5">
          <button
            type="button"
            onClick={() => pos.setMobileTab("katalog")}
            className={`flex-1 py-1 px-1.5 text-[11px] font-heading font-bold rounded-full border-2 flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
              pos.mobileTab === "katalog"
                ? "bg-accent text-white border-fg"
                : "bg-transparent text-muted-fg hover:text-fg border-transparent"
            }`}
          >
            <Store className="w-3 h-3 shrink-0" />
            <span>Katalog</span>
          </button>
          <button
            type="button"
            onClick={() => pos.setMobileTab("keranjang")}
            className={`flex-1 py-1 px-1.5 text-[11px] font-heading font-bold rounded-full border-2 flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
              pos.mobileTab === "keranjang"
                ? "bg-accent text-white border-fg"
                : "bg-transparent text-muted-fg hover:text-fg border-transparent"
            }`}
          >
            <ShoppingCart className="w-3 h-3 shrink-0" />
            <span>Keranjang</span>
            {pos.cartTotalQty > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[9px] font-extrabold bg-red-500 text-white border border-fg">
                {pos.cartTotalQty}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => pos.setMobileTab("riwayat")}
            className={`flex-1 py-1 px-1.5 text-[11px] font-heading font-bold rounded-full border-2 flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
              pos.mobileTab === "riwayat"
                ? "bg-accent text-white border-fg"
                : "bg-transparent text-muted-fg hover:text-fg border-transparent"
            }`}
          >
            <ReceiptText className="w-3 h-3 shrink-0" />
            <span>Riwayat</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-3 sm:gap-4 min-w-0 items-stretch md:items-start">
              <PosProductCatalog
                visible={pos.mobileTab === "katalog"}
                products={pos.filteredProducts}
                categories={pos.categories}
                selectedCategory={pos.selectedCategory}
                searchQuery={pos.searchQuery}
                loadingCatalog={pos.loadingCatalog}
                pendingCount={pos.pendingOrders.length}
                onChangeSearch={pos.setSearchQuery}
                onBarcodeEnter={(code) => {
                  pos.handleBarcodeScan(code);
                  pos.setSearchQuery("");
                }}
                onSelectCategory={pos.setSelectedCategory}
                onOpenBarcodeModal={() => pos.setIsBarcodeModalOpen(true)}
                onOpenAiModal={() => pos.setIsAiModalOpen(true)}
                onOpenPendingModal={() => pos.setIsPendingListModalOpen(true)}
                onRefresh={pos.fetchPosData}
                onAddToCart={(product, unit) => pos.addToCart(product, unit, 1, "manual")}
              />

          <aside
            className={`w-full min-w-0 md:w-[320px] lg:w-[360px] xl:w-[390px] shrink-0 flex-col gap-3 sm:gap-4 ${
              mode === "owner" ? "max-md:pb-4" : ""
            } ${pos.mobileTab === "katalog" ? "hidden md:flex" : "flex"}`}
          >
            <PosCartSidebar
              visible={pos.mobileTab === "keranjang"}
              cart={pos.cart}
              cartTotalQty={pos.cartTotalQty}
              cartGrandTotal={pos.cartGrandTotal}
              pendingCount={pos.pendingOrders.length}
              customers={pos.customers}
              selectedCustomerId={pos.selectedCustomerId}
              selectedCustomer={pos.selectedCustomer}
              processingCheckout={pos.processingCheckout}
              onBackToCatalog={() => pos.setMobileTab("katalog")}
              onOpenPendingList={() => pos.setIsPendingListModalOpen(true)}
              onOpenClearCart={() => pos.setIsClearCartModalOpen(true)}
              onOpenAddCustomer={() => pos.setIsAddCustomerModalOpen(true)}
              onSelectCustomer={pos.setSelectedCustomerId}
              onOpenPayDebt={pos.handleOpenPayDebt}
              onUpdateCartQty={pos.updateCartQty}
              onOpenHoldModal={pos.handleOpenHoldModal}
              onOpenPayment={pos.handleOpenPayment}
            />

            <PosRecentTransactionsCard
              visible={pos.mobileTab === "riwayat"}
              mode={mode}
              refreshSignal={pos.txRefreshSignal}
              onMutated={pos.fetchPosData}
              onBackToCatalog={() => pos.setMobileTab("katalog")}
            />
          </aside>
        </div>
      </div>

      <BarcodeScannerModal
        open={pos.isBarcodeModalOpen}
        onClose={() => pos.setIsBarcodeModalOpen(false)}
        onScan={pos.handleBarcodeScan}
        quickShortcuts={pos.barcodeShortcuts}
      />

      <AiVisionModal
        open={pos.isAiModalOpen}
        onClose={() => pos.setIsAiModalOpen(false)}
        products={pos.products}
        cart={pos.cart}
        onSelectProduct={(prod, unit, metode, telemetry) =>
          pos.addToCart(prod, unit || "base", 1, metode || "ai_kamera", telemetry)
        }
        onUpdateCartQty={pos.updateCartQty}
      />

      <PosPaymentModal
        open={pos.isPaymentModalOpen}
        paymentStep={pos.paymentStep}
        paymentMethod={pos.paymentMethod}
        cartGrandTotal={pos.cartGrandTotal}
        cashReceived={pos.cashReceived}
        splitCashAmount={pos.splitCashAmount}
        debtDownPayment={pos.debtDownPayment}
        selectedCustomer={pos.selectedCustomer}
        allocateDebtPayment={pos.allocateDebtPayment}
        debtAllocatedAmount={pos.debtAllocatedAmount}
        processingCheckout={pos.processingCheckout}
        generatingQr={pos.generatingQr}
        qrStatus={pos.qrStatus}
        qrRemainingSec={pos.qrRemainingSec}
        qrRefId={pos.qrRefId}
        dynamicQrImage={pos.dynamicQrImage}
        dynamicQrMerchant={pos.dynamicQrMerchant}
        dynamicQrCity={pos.dynamicQrCity}
        storeName={pos.storeName}
        isQrZoomModalOpen={pos.isQrZoomModalOpen}
        onClose={() => {
          pos.setIsPaymentModalOpen(false);
          pos.setPaymentStep("form");
        }}
            onSelectMethod={pos.setPaymentMethod}
            onChangeCashReceived={pos.setCashReceived}
            onChangeSplitCash={pos.setSplitCashAmount}
            onChangeDebtDownPayment={pos.setDebtDownPayment}
            onToggleAllocateDebt={pos.handleToggleAllocateDebt}
            onChangeDebtAllocated={pos.setDebtAllocatedAmount}
            onConfirmPayment={pos.handleConfirmPayment}
            onRegenerateQr={pos.generateAndShowDynamicQris}
            onBackToForm={() => pos.setPaymentStep("form")}
            onFinalizePayment={pos.executeFinalizePayment}
            onOpenQrZoom={() => pos.setIsQrZoomModalOpen(true)}
            onCloseQrZoom={() => pos.setIsQrZoomModalOpen(false)}
      />

      <ThermalReceiptModal
        open={pos.isReceiptModalOpen}
        onClose={() => pos.setIsReceiptModalOpen(false)}
        data={pos.completedTransaction}
      />

          <PosUtilityModals
            isOwnerMode={mode === "owner"}
            isShiftModalOpen={pos.isShiftModalOpen}
            openShiftCashInput={pos.openShiftCashInput}
            onCloseShiftModal={() => pos.setIsShiftModalOpen(false)}
            onChangeOpenShiftCash={pos.setOpenShiftCashInput}
            onOpenShiftNow={pos.handleOpenShiftNow}
            isAddCustomerModalOpen={pos.isAddCustomerModalOpen}
            newCustNama={pos.newCustNama}
            newCustTelepon={pos.newCustTelepon}
            newCustAlamat={pos.newCustAlamat}
            newCustBatasBon={pos.newCustBatasBon}
            submittingCust={pos.submittingCust}
            onCloseAddCustomer={() => pos.setIsAddCustomerModalOpen(false)}
            onChangeNewCustNama={pos.setNewCustNama}
            onChangeNewCustTelepon={pos.setNewCustTelepon}
            onChangeNewCustAlamat={pos.setNewCustAlamat}
            onChangeNewCustBatasBon={pos.setNewCustBatasBon}
            onSaveQuickCustomer={pos.handleSaveQuickCustomer}
            isPayDebtModalOpen={pos.isPayDebtModalOpen}
            selectedCustomer={pos.selectedCustomer}
            debtPayAmount={pos.debtPayAmount}
            debtPayMethod={pos.debtPayMethod}
            submittingDebtPay={pos.submittingDebtPay}
            onClosePayDebt={() => pos.setIsPayDebtModalOpen(false)}
            onChangeDebtPayAmount={pos.setDebtPayAmount}
            onChangeDebtPayMethod={pos.setDebtPayMethod}
            onSubmitPayDebt={pos.handleSubmitPayDebt}
            isHoldCartModalOpen={pos.isHoldCartModalOpen}
            cartLength={pos.cart.length}
            cartTotalQty={pos.cartTotalQty}
            cartSubtotal={pos.cartSubtotal}
            holdNoteInput={pos.holdNoteInput}
            onCloseHoldModal={() => pos.setIsHoldCartModalOpen(false)}
            onChangeHoldNote={pos.setHoldNoteInput}
            onConfirmHoldCart={pos.handleConfirmHoldCart}
            isPendingListModalOpen={pos.isPendingListModalOpen}
            pendingOrders={pos.pendingOrders}
            onClosePendingList={() => pos.setIsPendingListModalOpen(false)}
            onDeletePendingOrder={pos.handleDeletePendingOrder}
            onResumePendingOrder={pos.handleResumePendingOrder}
          />

      <ConfirmModal
        open={pos.isClearCartModalOpen}
        onClose={() => pos.setIsClearCartModalOpen(false)}
        onConfirm={pos.clearCart}
        title="Kosongkan Keranjang Belanja?"
        message="Seluruh produk di keranjang saat ini akan dihapus."
        confirmText="Ya, Kosongkan"
        variant="danger"
      />
    </PosShell>
  );
}
