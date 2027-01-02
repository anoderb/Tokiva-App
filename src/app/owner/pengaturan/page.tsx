"use client";

import { useState, useEffect, useCallback } from "react";
import { OwnerLayout } from "@/components/layout/owner-layout";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { SectionCard } from "@/components/ui/section-card";
import { compressImageFileToBase64 } from "@/lib/utils/image";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/components/auth/auth-provider";
import { tokoService } from "@/lib/services/toko.service";
import { authService } from "@/lib/services/auth.service";
import { posService } from "@/lib/services/pos.service";
import { BarcodeScannerModal } from "@/components/shared/barcode-scanner-modal";
import { ChangeEmailForm } from "@/components/shared/change-email-form";
import { ProductImage } from "@/components/shared/product-image";
import { SettingsQuickJump } from "@/components/shared/settings-quick-jump";
import {
  ACCENT_PRESETS,
  ACCENT_STORAGE_KEY,
  DEFAULT_ACCENT_COLOR,
  applyAccentTheme,
  generateHarmoniousAccentColor,
  isValidHexColor,
  normalizeHexColor,
} from "@/lib/theme/accent-theme";
import {
  Store,
  ReceiptText,
  QrCode,
  Shield,
  Save,
  Upload,
  Camera,
  Trash2,
  Sparkles,
  Lock,
  Unlock,
  Palette,
  Dices,
  RotateCcw,
  Check,
  Clock,
} from "lucide-react";

type SavingSection = "info" | "struk" | "qris" | "akun" | "keamanan" | null;

const OWNER_SECTIONS = [
  { id: "info", label: "Informasi Toko", icon: Store },
  { id: "struk", label: "Struk Thermal", icon: ReceiptText },
  { id: "qris", label: "Pembayaran QRIS", icon: QrCode },
  { id: "keamanan", label: "Akun & Keamanan", icon: Shield },
] as const;

export default function PengaturanPage() {
  const { toast } = useToast();
  const { user, refreshSession } = useAuth();

  const [savingSection, setSavingSection] = useState<SavingSection>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [isQrisStringUnlocked, setIsQrisStringUnlocked] = useState(false);
  const [qrisDeleteConfirmOpen, setQrisDeleteConfirmOpen] = useState(false);

  const [infoForm, setInfoForm] = useState({
    nama: "",
    pemilik: "",
    telepon: "",
    kota: "",
    alamat: "",
    logo_url: "",
    tema_warna: DEFAULT_ACCENT_COLOR,
    wajib_shift_owner: true,
  });

  const [strukForm, setStrukForm] = useState({
    struk_header: "",
    struk_footer: "",
    lebar_kertas: "58mm" as "58mm" | "80mm",
  });

  // QRIS State
  const [qrisStatusData, setQrisStatusData] = useState<any>(null);
  const [qrisStringInput, setQrisStringInput] = useState("");
  const [qrisFotoUrl, setQrisFotoUrl] = useState("");
  const [isScanQrisModalOpen, setIsScanQrisModalOpen] = useState(false);
  const [testSimulasiModalOpen, setTestSimulasiModalOpen] = useState(false);
  const [simulasiQrData, setSimulasiQrData] = useState<any>(null);
  const [loadingSimulasi, setLoadingSimulasi] = useState(false);

  const [accountForm, setAccountForm] = useState({
    nama_lengkap: "",
    telepon: "",
  });

  const [pwForm, setPwForm] = useState({
    password_lama: "",
    password_baru: "",
    konfirmasi: "",
  });

  useEffect(() => {
    if (user) {
      setAccountForm({
        nama_lengkap: user.nama_lengkap || "",
        telepon: user.telepon || "",
      });
    }
  }, [user]);

  const loadData = useCallback(() => {
    tokoService
      .getProfilToko()
      .then((t) => {
        const temaHex = normalizeHexColor(t.tema_warna);
        setInfoForm({
          nama: t.nama || "",
          pemilik: t.pemilik || "",
          telepon: t.telepon || "",
          kota: t.kota || "",
          alamat: t.alamat || "",
          logo_url: t.logo_url || "",
          tema_warna: temaHex,
          wajib_shift_owner: Boolean(t.wajib_shift_owner ?? true),
        });
        applyAccentTheme(temaHex);
        setStrukForm({
          struk_header: t.struk_header || "",
          struk_footer: t.struk_footer || "Terima kasih telah berbelanja!",
          lebar_kertas: (t.lebar_kertas as "58mm" | "80mm") || "58mm",
        });
        setQrisFotoUrl(t.qris_foto_url || t.qris_url || "");
      })
      .catch(() => {});

    tokoService
      .getQrisStatus()
      .then((res) => {
        setQrisStatusData(res);
        setQrisStringInput(res.qris_string || "");
        if (res.qris_foto_url) setQrisFotoUrl(res.qris_foto_url);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadData();
    return () => {
      if (typeof window !== "undefined") {
        const persisted = window.localStorage.getItem(ACCENT_STORAGE_KEY);
        if (persisted) applyAccentTheme(persisted, false);
      }
    };
  }, [loadData]);

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidHexColor(infoForm.tema_warna)) {
      toast.error("Kode warna tema harus format hex 6 digit, misalnya #0CAF60");
      return;
    }
    const cleanHex = normalizeHexColor(infoForm.tema_warna);
    setSavingSection("info");
    try {
      await tokoService.updateProfilToko({
        ...infoForm,
        logo_url: infoForm.logo_url ? infoForm.logo_url : null,
        tema_warna: cleanHex,
      });
      applyAccentTheme(cleanHex, true);
      await refreshSession();
      toast.success("Informasi profil, logo, dan tema toko berhasil disimpan!");
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan profil toko");
    } finally {
      setSavingSection(null);
    }
  };

  const handleToggleWajibShiftOwner = async (nextVal: boolean) => {
    const prevVal = infoForm.wajib_shift_owner;
    setInfoForm((p) => ({ ...p, wajib_shift_owner: nextVal }));
    setSavingSection("info");
    try {
      await tokoService.updateProfilToko({ wajib_shift_owner: nextVal });
      await refreshSession();
      toast.success(
        nextVal
          ? "Wajib buka shift untuk Owner diaktifkan."
          : "Wajib buka shift khusus Owner dinonaktifkan (Kasir tetap wajib)."
      );
    } catch (err: any) {
      setInfoForm((p) => ({ ...p, wajib_shift_owner: prevVal }));
      toast.error(err?.message || "Gagal memperbarui pengaturan shift Owner");
    } finally {
      setSavingSection(null);
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingLogo(true);
    try {
      const base64 = await compressImageFileToBase64(file, { maxDim: 512, quality: 0.92 });
      const res = await tokoService.uploadMedia(
        {
          file_base64: base64,
          kategori: "logo",
          nama_file: file.name,
        },
        "owner"
      );
      setInfoForm((p) => ({ ...p, logo_url: res.url }));
      toast.info("Logo berhasil diunggah. Klik 'Simpan Informasi Toko' untuk menerapkan.");
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengunggah logo toko");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSelectThemeColor = (rawHex: string) => {
    setInfoForm((p) => ({ ...p, tema_warna: rawHex.toUpperCase() }));
    if (isValidHexColor(rawHex)) {
      applyAccentTheme(rawHex, false);
    }
  };

  const handleGenerateThemeColor = () => {
    const generated = generateHarmoniousAccentColor();
    setInfoForm((p) => ({ ...p, tema_warna: generated }));
    applyAccentTheme(generated, false);
  };

  const handleSaveStruk = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSection("struk");
    try {
      await tokoService.updateStruk(strukForm);
      await refreshSession();
      toast.success("Pengaturan struk thermal berhasil disimpan!");
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan pengaturan struk");
    } finally {
      setSavingSection(null);
    }
  };

  const handleSaveQris = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSection("qris");
    try {
      const cleanString = qrisStringInput.trim();
      await tokoService.updateQRIS({
        qris_string: cleanString || undefined,
        qris_foto_url: qrisFotoUrl || undefined,
      });
      await refreshSession();
      loadData();
      setIsQrisStringUnlocked(false);
      toast.success("Pengaturan QRIS berhasil diverifikasi dan disimpan!");
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan pengaturan QRIS");
    } finally {
      setSavingSection(null);
    }
  };

  const handleHapusQris = () => {
    setQrisDeleteConfirmOpen(true);
  };

  const executeHapusQris = async () => {
    setSavingSection("qris");
    try {
      await tokoService.updateQRIS({
        qris_string: "",
        qris_foto_url: "",
        qris_mid: "",
      });
      setQrisStringInput("");
      setQrisFotoUrl("");
      setQrisDeleteConfirmOpen(false);
      await refreshSession();
      loadData();
      toast.success("QRIS toko berhasil dihapus.");
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus QRIS");
    } finally {
      setSavingSection(null);
    }
  };

  const handleUploadQrisImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const base64 = await compressImageFileToBase64(file, { maxDim: 1024, quality: 0.92 });
      const res = await tokoService.uploadMedia(
        {
          file_base64: base64,
          kategori: "qris",
          nama_file: file.name,
        },
        "owner"
      );
      setQrisFotoUrl(res.url);

      // Dekode otomatis QR Code dari gambar menggunakan ZXing di browser
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const codeReader = new BrowserMultiFormatReader();
        const decodeRes = await codeReader.decodeFromImageUrl(base64);
        const rawText = decodeRes.getText()?.trim();
        if (rawText && rawText.startsWith("000201")) {
          setQrisStringInput(rawText);
          toast.success("Payload QRIS EMVCo berhasil diekstrak otomatis dari gambar!");
        }
      } catch {
        // Bila gambar tidak terbaca otomatis oleh barcode reader
        toast.info("Gambar berhasil diunggah. Pastikan gambar jelas atau pindai dengan kamera jika perlu.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengunggah gambar QRIS");
    }
  };

  const handleSimulasiQrisDinamis = async () => {
    setLoadingSimulasi(true);
    try {
      const data = await posService.generateDynamicQris(15000);
      setSimulasiQrData(data);
      setTestSimulasiModalOpen(true);
    } catch (err: any) {
      toast.error(err?.message || "Gagal menguji konversi QRIS dinamis. Pastikan QRIS statis sudah disimpan.");
    } finally {
      setLoadingSimulasi(false);
    }
  };

  const handleSaveAccountProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountForm.nama_lengkap.trim()) {
      toast.error("Nama lengkap akun Owner wajib diisi");
      return;
    }
    setSavingSection("akun");
    try {
      await authService.updateProfil({
        nama_lengkap: accountForm.nama_lengkap.trim(),
        telepon: accountForm.telepon.trim(),
      });
      await refreshSession();
      toast.success("Profil pribadi akun Owner berhasil diperbarui!");
    } catch (err: any) {
      toast.error(err?.message || "Gagal memperbarui profil akun Owner");
    } finally {
      setSavingSection(null);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwForm.password_lama.trim()) {
      toast.error("Kata sandi saat ini wajib diisi");
      return;
    }
    if (pwForm.password_baru.length < 6) {
      toast.error("Kata sandi baru minimal 6 karakter");
      return;
    }
    if (pwForm.password_baru !== pwForm.konfirmasi) {
      toast.error("Konfirmasi kata sandi tidak cocok");
      return;
    }
    setSavingSection("keamanan");
    try {
      await authService.updatePassword({
        password_lama: pwForm.password_lama,
        password_baru: pwForm.password_baru,
      });
      setPwForm({ password_lama: "", password_baru: "", konfirmasi: "" });
      toast.success("Kata sandi akun Owner berhasil diperbarui!");
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengubah kata sandi");
    } finally {
      setSavingSection(null);
    }
  };

  const isQrisActive = Boolean(qrisStatusData?.qris_aktif && qrisStatusData?.qris_status === "valid");

  return (
    <OwnerLayout
      title="Pengaturan Toko"
      desc="Kelola identitas toko, format cetak struk thermal, konversi QRIS dinamis, dan keamanan akun."
    >
      <SettingsQuickJump sections={OWNER_SECTIONS} className="mb-5" />

      <div className="max-w-3xl space-y-5">
        {/* BAGIAN 1: INFORMASI TOKO */}
        <div id="info" className="scroll-mt-24">
          <SectionCard title="Profil & Identitas Toko">
            <form onSubmit={handleSaveInfo} className="space-y-4 text-xs">
              {/* Logo Toko */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-lg border-2 border-border bg-muted/20">
                <ProductImage
                  src={infoForm.logo_url}
                  alt={infoForm.nama || "Logo Toko"}
                  className="w-20 h-20 rounded-md border-2 border-fg shadow-[3px_3px_0px_var(--shadow-color)] shrink-0"
                  imgClassName="object-contain bg-white"
                  fallback={
                    <div className="w-20 h-20 rounded-md border-2 border-fg bg-accent text-accent-fg shadow-[3px_3px_0px_var(--shadow-color)] flex items-center justify-center font-heading font-extrabold text-2xl shrink-0">
                      {(infoForm.nama?.trim()?.[0] || "T").toUpperCase()}
                    </div>
                  }
                />
                <div className="flex-1 space-y-2">
                  <div>
                    <span className="font-bold text-fg block text-xs">Logo Toko</span>
                    <span className="text-[11px] text-muted-fg block">
                      Tampil di sidebar aplikasi, header kasir, dan bagian atas struk thermal (PNG/JPG/WEBP).
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border-2 border-fg bg-card hover:bg-muted font-bold cursor-pointer shadow-[2px_2px_0px_var(--shadow-color)] transition-colors ${
                        uploadingLogo ? "opacity-60 pointer-events-none" : ""
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5 text-accent" />
                      <span>{uploadingLogo ? "Mengunggah..." : infoForm.logo_url ? "Ganti Logo" : "Unggah Logo"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingLogo}
                        onChange={handleUploadLogo}
                        className="hidden"
                      />
                    </label>
                    {infoForm.logo_url && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        icon={Trash2}
                        onClick={() => setInfoForm((p) => ({ ...p, logo_url: "" }))}
                        className="border-red-500 text-red-600 hover:bg-red-50"
                      >
                        Hapus Logo
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Nama Toko *</label>
                  <input
                    required
                    value={infoForm.nama}
                    onChange={(e) => setInfoForm((p) => ({ ...p, nama: e.target.value }))}
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Nama Pemilik</label>
                  <input
                    value={infoForm.pemilik}
                    onChange={(e) => setInfoForm((p) => ({ ...p, pemilik: e.target.value }))}
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Nomor Telepon Toko</label>
                  <input
                    value={infoForm.telepon}
                    onChange={(e) => setInfoForm((p) => ({ ...p, telepon: e.target.value }))}
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Kota / Kabupaten</label>
                  <input
                    value={infoForm.kota}
                    onChange={(e) => setInfoForm((p) => ({ ...p, kota: e.target.value }))}
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold block mb-1">Alamat Lengkap</label>
                  <textarea
                    rows={2}
                    value={infoForm.alamat}
                    onChange={(e) => setInfoForm((p) => ({ ...p, alamat: e.target.value }))}
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
              </div>

              {/* Tema Warna Toko */}
              <div className="p-3.5 rounded-lg border-2 border-border bg-muted/20 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-accent" />
                    <div>
                      <span className="font-bold text-fg block">Tema Warna Aksen Toko</span>
                      <span className="text-[11px] text-muted-fg block">
                        Pilih warna favorit atau acak warna secara otomatis untuk tampilan Owner &amp; Kasir.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      icon={Dices}
                      onClick={handleGenerateThemeColor}
                    >
                      Generate Warna
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      icon={RotateCcw}
                      onClick={() => handleSelectThemeColor(DEFAULT_ACCENT_COLOR)}
                      title="Kembalikan ke Hijau Default Tokiva"
                    >
                      Reset
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <label
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border-2 border-fg bg-card cursor-pointer shadow-[2px_2px_0px_var(--shadow-color)]"
                    title="Pilih warna kustom"
                  >
                    <input
                      type="color"
                      value={isValidHexColor(infoForm.tema_warna) ? infoForm.tema_warna : DEFAULT_ACCENT_COLOR}
                      onChange={(e) => handleSelectThemeColor(e.target.value)}
                      className="w-6 h-6 p-0 border-0 rounded cursor-pointer bg-transparent"
                    />
                    <span className="font-bold text-[11px]">Pilih Bebas</span>
                  </label>

                  <input
                    type="text"
                    maxLength={7}
                    value={infoForm.tema_warna}
                    onChange={(e) => handleSelectThemeColor(e.target.value)}
                    placeholder="#0CAF60"
                    className="w-24 px-2.5 py-1.5 border-2 border-border rounded-md font-mono text-xs uppercase bg-card outline-none focus:border-accent"
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    {ACCENT_PRESETS.map((preset) => {
                      const selected =
                        isValidHexColor(infoForm.tema_warna) &&
                        normalizeHexColor(infoForm.tema_warna) === preset.hex;
                      return (
                        <button
                          key={preset.hex}
                          type="button"
                          onClick={() => handleSelectThemeColor(preset.hex)}
                          title={`${preset.name} (${preset.hex})`}
                          style={{ backgroundColor: preset.hex }}
                          className={`w-7 h-7 rounded-full border-2 flex items-center justify-center cursor-pointer transition-transform hover:scale-110 ${
                            selected
                              ? "border-fg ring-2 ring-fg/30 scale-110"
                              : "border-fg/60"
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Aturan Wajib Buka Shift Khusus Owner */}
              <div className="p-3.5 rounded-lg border-2 border-border bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-accent mt-0.5 shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-fg">Wajib Buka Shift Untuk Transaksi Owner</span>
                      <Badge variant={infoForm.wajib_shift_owner ? "green" : "yellow"} className="text-[10px]">
                        {infoForm.wajib_shift_owner ? "Wajib" : "Nonaktif"}
                      </Badge>
                    </div>
                    <span className="text-[11px] text-muted-fg block mt-0.5">
                      Saat aktif, Owner harus membuka shift sebelum bertransaksi di POS. Jika dinonaktifkan, hanya Owner yang bisa langsung transaksi tanpa buka shift (<strong>Kasir tetap selalu wajib</strong>).
                    </span>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer shrink-0 select-none">
                  <input
                    type="checkbox"
                    checked={infoForm.wajib_shift_owner}
                    disabled={savingSection === "info"}
                    onChange={(e) => void handleToggleWajibShiftOwner(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-muted border-2 border-fg rounded-full peer peer-checked:bg-accent relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:rounded-full after:bg-card after:border after:border-fg after:transition-transform peer-checked:after:translate-x-5" />
                  <span className="text-xs font-bold text-fg min-w-[54px]">
                    {infoForm.wajib_shift_owner ? "Aktif" : "Nonaktif"}
                  </span>
                </label>
              </div>

              <div className="flex justify-end pt-2 border-t border-border">
                <Button type="submit" icon={Save} disabled={savingSection === "info"}>
                  {savingSection === "info" ? "Menyimpan..." : "Simpan Informasi Toko"}
                </Button>
              </div>
            </form>
          </SectionCard>
        </div>

        {/* BAGIAN 2: STRUK THERMAL */}
        <div id="struk" className="scroll-mt-24">
          <SectionCard title="Format Cetak Struk Thermal (58mm / 80mm)">
            <form onSubmit={handleSaveStruk} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Ukuran Kertas Printer Thermal</label>
                  <select
                    value={strukForm.lebar_kertas}
                    onChange={(e) =>
                      setStrukForm((p) => ({ ...p, lebar_kertas: e.target.value as any }))
                    }
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  >
                    <option value="58mm">58 mm (Standar Mini Thermal)</option>
                    <option value="80mm">80 mm (Lebar Kasir Desktop)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">Sub-Judul (Header) Struk</label>
                  <input
                    value={strukForm.struk_header}
                    onChange={(e) =>
                      setStrukForm((p) => ({ ...p, struk_header: e.target.value }))
                    }
                    placeholder="Contoh: Sedia Sembako & Kebutuhan Harian"
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold block mb-1">Pesan Kaki (Footer) Struk</label>
                <textarea
                  rows={2}
                  value={strukForm.struk_footer}
                  onChange={(e) =>
                    setStrukForm((p) => ({ ...p, struk_footer: e.target.value }))
                  }
                  className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                />
              </div>

              <div className="flex justify-end pt-2 border-t border-border">
                <Button type="submit" icon={Save} disabled={savingSection === "struk"}>
                  {savingSection === "struk" ? "Menyimpan..." : "Simpan Pengaturan Struk"}
                </Button>
              </div>
            </form>
          </SectionCard>
        </div>

        {/* BAGIAN 3: PEMBAYARAN QRIS (1 KARTU TERPADU) */}
        <div id="qris" className="scroll-mt-24">
          <SectionCard
            title="Pembayaran QRIS Dinamis"
            desc="Status verifikasi & konfigurasi QRIS statis toko untuk konversi nominal otomatis saat checkout."
          >
            <div className="space-y-4 text-xs">
              {/* Banner Status Verifikasi QRIS */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-lg border-2 border-fg bg-muted/30">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 border-2 border-fg ${
                      isQrisActive ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    <QrCode className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-fg">
                        {qrisStatusData?.merchant_name || infoForm.nama || "Belum Dikonfigurasi"}
                      </span>
                      <Badge variant={isQrisActive ? "green" : "yellow"}>
                        {isQrisActive ? "Aktif & Terverifikasi" : "Belum Aktif"}
                      </Badge>
                    </div>
                    <div className="text-[11px] text-muted-fg mt-0.5">
                      {isQrisActive
                        ? `Kota: ${qrisStatusData?.merchant_city || infoForm.kota || "-"} · MID: ${
                            qrisStatusData?.qris_mid || qrisStatusData?.qris_info?.merchant_id || "-"
                          }`
                        : "Unggah foto QRIS asli atau pindai dengan kamera untuk mengaktifkan pembayaran otomatis."}
                    </div>
                  </div>
                </div>

                {isQrisActive && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleSimulasiQrisDinamis}
                      disabled={loadingSimulasi}
                      className="border-2 border-fg font-bold text-xs"
                      title="Uji coba konversi QRIS dinamis untuk nominal Rp15.000"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-accent mr-1" />
                      <span>{loadingSimulasi ? "Memproses..." : "Uji Coba Dinamis"}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleHapusQris}
                      disabled={savingSection === "qris"}
                      className="border-2 border-red-500 text-red-600 hover:bg-red-50 font-bold text-xs"
                      title="Hapus QRIS toko"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Form Konfigurasi QRIS Statis */}
              <form onSubmit={handleSaveQris} className="space-y-3.5">
                <p className="text-muted-fg leading-relaxed">
                  Tokiva secara otomatis mengonversi kode QRIS statis toko Anda (BCA, Mandiri, BRI, BNI, GoPay, OVO, ShopeePay, DANA) menjadi <strong>QRIS Dinamis</strong> ber-nominal otomatis saat kasir memproses checkout tanpa potongan biaya pihak ketiga.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="p-3.5 border-2 border-dashed border-border hover:border-fg rounded-lg bg-muted/20 cursor-pointer flex flex-col items-center justify-center text-center gap-2 transition-colors">
                    <Upload className="w-6 h-6 text-accent" />
                    <div>
                      <span className="font-bold block text-fg">Pilih Berkas Foto QRIS</span>
                      <span className="text-[10px] text-muted-fg">PNG, JPG, atau tangkapan layar e-wallet</span>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadQrisImage}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setIsScanQrisModalOpen(true)}
                    className="p-3.5 border-2 border-dashed border-border hover:border-fg rounded-lg bg-muted/20 cursor-pointer flex flex-col items-center justify-center text-center gap-2 transition-colors"
                  >
                    <Camera className="w-6 h-6 text-accent" />
                    <div>
                      <span className="font-bold block text-fg">Pindai Standee via Kamera</span>
                      <span className="text-[10px] text-muted-fg">Arahkan kamera ke stiker / akrilik QRIS</span>
                    </div>
                  </button>
                </div>

                {qrisFotoUrl && (
                  <div className="flex items-center gap-3 p-2.5 bg-card border-2 border-border rounded-lg">
                    <ProductImage
                      src={qrisFotoUrl}
                      alt="Preview QRIS"
                      className="w-16 h-16 object-contain border border-border rounded bg-white"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-xs text-fg block">Foto QRIS Terpilih</span>
                      <span className="text-[11px] text-muted-fg block">
                        Gambar QRIS statis tersimpan aman di penyimpanan terenkripsi.
                      </span>
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <label className="font-bold">
                        String Payload QRIS EMVCo (Otomatis terisi saat discan):
                      </label>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          isQrisStringUnlocked
                            ? "bg-amber-100 text-amber-800 border-amber-400"
                            : "bg-muted text-muted-fg border-border"
                        }`}
                      >
                        {isQrisStringUnlocked ? (
                          <>
                            <Unlock className="w-3 h-3" /> Edit Manual Aktif
                          </>
                        ) : (
                          <>
                            <Lock className="w-3 h-3" /> Terkunci
                          </>
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsQrisStringUnlocked((v) => !v)}
                      className="text-[11px] font-bold text-accent hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {isQrisStringUnlocked ? (
                        <>
                          <Lock className="w-3 h-3" /> Kunci Kembali
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3 h-3" /> Buka Kunci Edit Manual
                        </>
                      )}
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    readOnly={!isQrisStringUnlocked}
                    value={qrisStringInput}
                    onChange={(e) => setQrisStringInput(e.target.value)}
                    placeholder="00020101021126... (Otomatis terisi saat unggah foto atau pindai QRIS)"
                    className={`w-full px-3 py-2 border-2 rounded font-mono text-[11px] outline-none transition-colors ${
                      isQrisStringUnlocked
                        ? "border-amber-400 bg-card focus:border-accent"
                        : "border-border bg-muted/60 text-muted-fg cursor-not-allowed select-all"
                    }`}
                  />
                  {!isQrisStringUnlocked && (
                    <span className="text-[10px] text-muted-fg block mt-1">
                      Form dikunci agar payload QRIS tidak terhapus tidak sengaja. Unggah foto atau pindai kamera akan otomatis memperbarui isi ini.
                    </span>
                  )}
                </div>

                <div className="flex justify-end pt-2 border-t border-border">
                  <Button type="submit" icon={Save} disabled={savingSection === "qris"}>
                    {savingSection === "qris" ? "Menyimpan & Memverifikasi..." : "Simpan & Aktifkan QRIS"}
                  </Button>
                </div>
              </form>
            </div>
          </SectionCard>
        </div>

        {/* BAGIAN 4: AKUN OWNER & KEAMANAN */}
        <div id="keamanan" className="scroll-mt-24 space-y-5">
          <SectionCard
            title="Profil Pribadi Akun Owner"
            desc="Kelola nama tampilan akun Owner serta nomor HP pribadi Owner (terpisah dari nomor telepon toko)."
          >
            <form onSubmit={handleSaveAccountProfile} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Nama Lengkap Akun Owner *</label>
                  <input
                    required
                    value={accountForm.nama_lengkap}
                    onChange={(e) =>
                      setAccountForm((p) => ({ ...p, nama_lengkap: e.target.value }))
                    }
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Nomor HP / Telepon Pribadi</label>
                  <input
                    value={accountForm.telepon}
                    onChange={(e) =>
                      setAccountForm((p) => ({ ...p, telepon: e.target.value }))
                    }
                    placeholder="08xxxxxxxxxx"
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-border">
                <Button type="submit" icon={Save} disabled={savingSection === "akun"}>
                  {savingSection === "akun" ? "Menyimpan..." : "Simpan Profil Akun"}
                </Button>
              </div>
            </form>
          </SectionCard>

          <SectionCard
            title="Ubah Email Login Owner"
            desc="Ganti alamat email untuk masuk sebagai Owner dengan verifikasi kata sandi saat ini."
          >
            <ChangeEmailForm currentEmail={user?.email} onSuccess={refreshSession} />
          </SectionCard>

          <SectionCard title="Ubah Kata Sandi Akun Owner">
            <form onSubmit={handleSavePassword} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold block mb-1">Kata Sandi Saat Ini *</label>
                  <input
                    type="password"
                    required
                    value={pwForm.password_lama}
                    onChange={(e) =>
                      setPwForm((p) => ({ ...p, password_lama: e.target.value }))
                    }
                    placeholder="Masukkan kata sandi saat ini"
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Kata Sandi Baru *</label>
                  <input
                    type="password"
                    required
                    value={pwForm.password_baru}
                    onChange={(e) =>
                      setPwForm((p) => ({ ...p, password_baru: e.target.value }))
                    }
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Konfirmasi Kata Sandi Baru *</label>
                  <input
                    type="password"
                    required
                    value={pwForm.konfirmasi}
                    onChange={(e) => setPwForm((p) => ({ ...p, konfirmasi: e.target.value }))}
                    placeholder="Ulangi kata sandi baru"
                    className="w-full px-3 py-2 border-2 border-border rounded bg-card"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-border">
                <Button type="submit" icon={Save} disabled={savingSection === "keamanan"}>
                  {savingSection === "keamanan" ? "Memperbarui..." : "Perbarui Kata Sandi"}
                </Button>
              </div>
            </form>
          </SectionCard>
        </div>
      </div>

      {/* Modal Pindai QRIS via Kamera */}
      <BarcodeScannerModal
        open={isScanQrisModalOpen}
        onClose={() => setIsScanQrisModalOpen(false)}
        onScan={(scanned) => {
          setQrisStringInput(scanned);
          toast.success("Payload QRIS berhasil dibaca dari kamera!");
        }}
      />

      {/* Modal Simulasi QRIS Dinamis */}
      {testSimulasiModalOpen && simulasiQrData && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setTestSimulasiModalOpen(false)}
        >
          <div
            className="bg-card border-2 border-fg rounded-xl shadow-pop p-5 max-w-sm w-full text-center space-y-3 font-body text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <span className="font-bold text-sm font-heading flex items-center gap-1.5 text-accent">
                <Sparkles className="w-4 h-4" />
                Simulasi QRIS Dinamis
              </span>
              <button
                type="button"
                onClick={() => setTestSimulasiModalOpen(false)}
                className="font-bold text-muted-fg hover:text-fg"
              >
                ✕
              </button>
            </div>

            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 rounded border border-emerald-300 text-emerald-800 dark:text-emerald-200">
              <span className="font-bold block text-sm">Rp15.000</span>
              <span className="text-[10px]">Nominal Transaksi Pas (Terkunci)</span>
            </div>

            <div className="p-3 bg-white border-2 border-slate-900 rounded-lg inline-block shadow-sm mx-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={simulasiQrData.qr_image}
                alt="QRIS Dinamis"
                className="w-48 h-48 object-contain"
              />
            </div>

            <div className="text-[11px] font-mono text-muted-fg space-y-0.5">
              <div className="font-bold text-fg">{simulasiQrData.merchant_name}</div>
              <div>{simulasiQrData.merchant_city || "Indonesia"} · Ref: {simulasiQrData.ref_id}</div>
            </div>

            <p className="text-[10px] text-muted-fg italic">
              Jika dipindai menggunakan BCA, Mandiri, GoPay, OVO, ShopeePay, atau DANA, nominal Rp15.000 otomatis terisi tanpa perlu diketik pembeli!
            </p>

            <Button
              className="w-full mt-2 font-bold"
              size="sm"
              onClick={() => setTestSimulasiModalOpen(false)}
            >
              Tutup Simulasi
            </Button>
          </div>
        </div>
      )}

      <ConfirmModal
        open={qrisDeleteConfirmOpen}
        onClose={() => setQrisDeleteConfirmOpen(false)}
        onConfirm={executeHapusQris}
        loading={savingSection === "qris"}
        title="Hapus Konfigurasi QRIS?"
        message="Apakah Anda yakin ingin menghapus konfigurasi QRIS toko ini? Transaksi POS tidak akan dapat menggunakan QRIS dinamis."
        confirmText="Ya, Hapus QRIS"
        variant="danger"
      />
    </OwnerLayout>
  );
}
