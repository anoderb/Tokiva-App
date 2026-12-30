"use client";
import { AdminLayout } from "@/components/layout/admin-layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SectionCard } from "@/components/ui/section-card";
import { useToast } from "@/components/ui/toast";
import { useState, useEffect, useCallback } from "react";
import {
  User,
  ShieldCheck,
  Plug,
  Server,
  Save,
  KeyRound,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { authService } from "@/lib/services/auth.service";
import { adminService, type DashboardAdminData } from "@/lib/services/admin.service";
import { aiService } from "@/lib/services/ai.service";
import { formatNumber, getInitials } from "@/lib/format";
import { ChangeEmailForm } from "@/components/shared/change-email-form";
import { SettingsQuickJump } from "@/components/shared/settings-quick-jump";

const ADMIN_SECTIONS = [
  { id: "profil", label: "Profil Administrator", icon: User },
  { id: "keamanan", label: "Keamanan & Kata Sandi", icon: ShieldCheck },
  { id: "integrasi", label: "Integrasi Layanan Cloud", icon: Plug },
  { id: "sistem", label: "Parameter Sistem", icon: Server },
] as const;

export default function AdminPengaturanPage() {
  const { toast } = useToast();
  const { user, refreshSession } = useAuth();

  const [dashboard, setDashboard] = useState<DashboardAdminData | null>(null);
  const [hfStats, setHfStats] = useState<any>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [registrasiTerbuka, setRegistrasiTerbuka] = useState(true);
  const [togglingRegister, setTogglingRegister] = useState(false);
  const [savingProfil, setSavingProfil] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [profilForm, setProfilForm] = useState({
    nama: "",
    telepon: "",
  });

  const [pwdForm, setPwdForm] = useState({
    password_lama: "",
    password_baru: "",
    konfirmasi_password: "",
  });

  const displayName = user?.nama_lengkap || user?.nama || "Administrator Tokiva";

  useEffect(() => {
    if (user) {
      setProfilForm({
        nama: user.nama_lengkap || user.nama || "",
        telepon: user.telepon || "",
      });
    }
  }, [user]);

  const loadSystemStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const [dashRes, hfRes, platRes] = await Promise.all([
        adminService.getDashboard().catch(() => null),
        aiService.getStatsHuggingFace("admin").catch(() => null),
        adminService.getPengaturanPlatform().catch(() => null),
      ]);
      setDashboard(dashRes);
      setHfStats(hfRes);
      if (platRes && typeof platRes.registrasi_terbuka === "boolean") {
        setRegistrasiTerbuka(platRes.registrasi_terbuka);
      }
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    loadSystemStatus();
  }, [loadSystemStatus]);

  const handleSaveProfil = async () => {
    if (!profilForm.nama.trim()) {
      toast.warning("Nama administrator wajib diisi.");
      return;
    }
    setSavingProfil(true);
    try {
      await authService.updateProfil({
        nama_lengkap: profilForm.nama.trim(),
        telepon: profilForm.telepon.trim(),
      });
      await refreshSession();
      toast.success("Profil Superadmin berhasil diperbarui.");
    } catch (err: any) {
      toast.error(err?.message || "Gagal memperbarui profil.");
    } finally {
      setSavingProfil(false);
    }
  };

  const handleSavePassword = async () => {
    if (!pwdForm.password_lama) {
      toast.warning("Kata sandi saat ini wajib diisi untuk verifikasi.");
      return;
    }
    if (!pwdForm.password_baru || pwdForm.password_baru.length < 6) {
      toast.warning("Kata sandi baru minimal 6 karakter.");
      return;
    }
    if (pwdForm.password_baru !== pwdForm.konfirmasi_password) {
      toast.warning("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    setSavingPassword(true);
    try {
      await authService.updatePassword({
        password_lama: pwdForm.password_lama,
        password_baru: pwdForm.password_baru,
      });
      setPwdForm({ password_lama: "", password_baru: "", konfirmasi_password: "" });
      toast.success("Kata sandi akun Superadmin berhasil diperbarui.");
    } catch (err: any) {
      toast.error(err?.message || "Gagal memperbarui kata sandi.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleToggleRegistrasi = async () => {
    const nextVal = !registrasiTerbuka;
    setTogglingRegister(true);
    try {
      const res = await adminService.updatePengaturanPlatform({
        registrasi_terbuka: nextVal,
      });
      setRegistrasiTerbuka(Boolean(res.registrasi_terbuka));
      toast.success(
        res.registrasi_terbuka
          ? "Pendaftaran toko mandiri (/auth/register) diaktifkan."
          : "Pendaftaran toko mandiri (/auth/register) dinonaktifkan."
      );
    } catch (err: any) {
      toast.error(err?.message || "Gagal memperbarui status pendaftaran.");
    } finally {
      setTogglingRegister(false);
    }
  };

  const health = dashboard?.kesehatan_layanan;
  const totalHfSynced = hfStats?.total_tersinkron_hf ?? dashboard?.ai?.tersinkron_hf ?? 0;

  return (
    <AdminLayout title="Pengaturan Sistem" breadcrumb="Panel Admin / Pengaturan Sistem">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold font-heading">
            Pengaturan Akun Superadmin &amp; Infrastruktur Platform
          </h2>
          <p className="text-xs sm:text-[13px] text-muted-fg">
            Kelola profil administrator, keamanan kata sandi, dan pantau integrasi Supabase &amp; Hugging Face.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          icon={RefreshCw}
          onClick={loadSystemStatus}
          disabled={loadingStatus}
        >
          Cek Status Integrasi
        </Button>
      </div>

      <SettingsQuickJump variant="admin" sections={ADMIN_SECTIONS} className="mb-5" />

      <div className="max-w-4xl space-y-5">
        {/* BAGIAN 1: PROFIL */}
        <div id="profil" className="scroll-mt-24">
          <SectionCard
            title="Identitas Akun Superadmin"
            desc="Perbarui informasi profil akun administrator utama Tokiva."
          >
            <div className="flex items-center gap-3.5 mt-2 mb-4 p-3.5 rounded-md border-2 border-border bg-muted">
              <div className="w-12 h-12 rounded-full border-2 border-fg bg-purple-100 text-admin flex items-center justify-center font-heading font-bold text-base">
                {getInitials(displayName)}
              </div>
              <div>
                <div className="font-bold text-sm">{displayName}</div>
                <div className="text-xs text-muted-fg">{user?.email || "-"}</div>
                <Badge variant="purple" className="mt-1">
                  SUPERADMIN
                </Badge>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block font-semibold mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  value={profilForm.nama}
                  onChange={(e) => setProfilForm({ ...profilForm, nama: e.target.value })}
                  className="w-full p-2 rounded-md border-2 border-fg bg-card"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Email Login Aktif</label>
                <input
                  type="email"
                  value={user?.email || ""}
                  disabled
                  className="w-full p-2 rounded-md border-2 border-border bg-muted text-muted-fg"
                />
                <span className="text-[11px] text-muted-fg mt-1 block">
                  Ingin ganti email? Gunakan panel Ubah Email Login di bagian Keamanan di bawah.
                </span>
              </div>
              <div>
                <label className="block font-semibold mb-1">Nomor Telepon</label>
                <input
                  type="text"
                  value={profilForm.telepon}
                  onChange={(e) => setProfilForm({ ...profilForm, telepon: e.target.value })}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full p-2 rounded-md border-2 border-fg bg-card"
                />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border flex justify-end">
              <Button
                icon={Save}
                disabled={savingProfil}
                onClick={handleSaveProfil}
                className="bg-admin hover:bg-purple-700 text-white"
              >
                {savingProfil ? "Menyimpan..." : "Simpan Perubahan Profil"}
              </Button>
            </div>
          </SectionCard>
        </div>

        {/* BAGIAN 2: KEAMANAN */}
        <div id="keamanan" className="scroll-mt-24 space-y-5">
          <SectionCard
            title="Ubah Email Login Superadmin"
            desc="Ganti alamat email untuk masuk ke panel Administrator dengan verifikasi kata sandi saat ini."
          >
            <div className="mt-2">
              <ChangeEmailForm
                currentEmail={user?.email}
                variant="admin"
                onSuccess={refreshSession}
              />
            </div>
          </SectionCard>

          <SectionCard
            title="Perbarui Kata Sandi Superadmin"
            desc="Verifikasi kata sandi saat ini terlebih dahulu sebelum mengganti ke kata sandi baru."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs mt-2">
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Kata Sandi Saat Ini *</label>
                <input
                  type="password"
                  value={pwdForm.password_lama}
                  onChange={(e) => setPwdForm({ ...pwdForm, password_lama: e.target.value })}
                  placeholder="Masukkan kata sandi aktif saat ini"
                  className="w-full p-2 rounded-md border-2 border-fg bg-card"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Kata Sandi Baru *</label>
                <input
                  type="password"
                  value={pwdForm.password_baru}
                  onChange={(e) => setPwdForm({ ...pwdForm, password_baru: e.target.value })}
                  placeholder="Minimal 6 karakter"
                  className="w-full p-2 rounded-md border-2 border-fg bg-card"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Konfirmasi Kata Sandi Baru *</label>
                <input
                  type="password"
                  value={pwdForm.konfirmasi_password}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, konfirmasi_password: e.target.value })
                  }
                  placeholder="Ulangi kata sandi baru"
                  className="w-full p-2 rounded-md border-2 border-fg bg-card"
                />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border flex justify-end">
              <Button
                icon={KeyRound}
                disabled={savingPassword}
                onClick={handleSavePassword}
                className="bg-admin hover:bg-purple-700 text-white"
              >
                {savingPassword ? "Memproses..." : "Perbarui Kata Sandi"}
              </Button>
            </div>
          </SectionCard>
        </div>

        {/* BAGIAN 3: INTEGRASI */}
        <div id="integrasi" className="scroll-mt-24">
          <SectionCard
            title="Status Konektivitas Ekosistem Cloud"
            desc="Integrasi aktif antara Backend Fastify 5, Supabase Cloud, dan Hugging Face Hub."
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mt-2 text-xs">
              {[
                {
                  name: "Supabase PostgreSQL & Auth",
                  provider: "Supabase Cloud",
                  detail: `${dashboard?.tenant?.total_toko ?? 0} Toko · ${
                    dashboard?.pengguna?.total ?? 0
                  } Pengguna terdaftar`,
                  connected: Boolean(health?.database ?? dashboard),
                  status: health?.database ?? dashboard ? "Terhubung" : "Terputus",
                },
                {
                  name: "Supabase Storage Buckets",
                  provider: "produk-media, toko-aset, dataset-raw-temp, ai-models",
                  detail: `Model aktif: ${dashboard?.ai?.model_aktif || "Belum Ada"}`,
                  connected: Boolean(health?.storage ?? dashboard),
                  status: health?.storage ?? dashboard ? "Terhubung" : "Perlu Cek",
                },
                {
                  name: "Hugging Face Dataset Hub",
                  provider: hfStats?.repo_hf || "Belum dikonfigurasi (.env)",
                  detail: `${formatNumber(totalHfSynced)} foto tersinkron di repositori`,
                  connected: Boolean(health?.huggingface ?? hfStats),
                  status: health?.huggingface ?? hfStats ? "Terhubung" : "Belum Terhubung",
                },
                {
                  name: "TensorFlow.js Edge Vision Engine",
                  provider: `@tensorflow/tfjs (${dashboard?.ai?.arsitektur || "MobileNetV3-Large"})`,
                  detail: `${dashboard?.ai?.total_kelas ?? 0} kelas AI terdaftar (${
                    dashboard?.ai?.model_aktif ? "Siap Inferensi" : "Belum Ada Model Aktif"
                  })`,
                  connected: Boolean(dashboard?.ai?.model_aktif),
                  status: dashboard?.ai?.model_aktif ? "Terhubung" : "Menunggu Aktivasi",
                },
              ].map((srv, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-md border-2 border-fg bg-card shadow-pop-soft flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm">{srv.name}</div>
                      <div className="text-[11px] font-mono text-muted-fg">{srv.provider}</div>
                    </div>
                    <Badge variant={srv.connected ? "green" : "yellow"}>{srv.status}</Badge>
                  </div>
                  <div className="text-[11px] text-muted-fg pt-2 border-t border-border">
                    {srv.detail}
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>

        {/* BAGIAN 4: PARAMETER SISTEM */}
        <div id="sistem" className="scroll-mt-24">
          <SectionCard
            title="Konfigurasi Standar Platform Tokiva"
            desc="Kontrol akses pendaftaran mandiri dan parameter operasional arsitektur multi-tenant."
          >
            <div className="mt-2 mb-4 p-3.5 rounded-md border-2 border-fg bg-card shadow-pop-soft flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-fg">
                    Pendaftaran Toko Mandiri (/auth/register)
                  </span>
                  <Badge variant={registrasiTerbuka ? "green" : "gray"}>
                    {registrasiTerbuka ? "Aktif (Dibuka)" : "Nonaktif (Ditutup)"}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-fg leading-relaxed">
                  {registrasiTerbuka
                    ? "Pengunjung umum dapat mendaftarkan toko baru melalui halaman /auth/register. Nonaktifkan bila ingin membatasi akses pendaftaran."
                    : "Pendaftaran baru lewat /auth/register dan API publik sedang ditutup. Superadmin tetap bisa membuat toko baru dari menu Manajemen Toko."}
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={registrasiTerbuka}
                  disabled={togglingRegister}
                  onClick={handleToggleRegistrasi}
                  title={
                    registrasiTerbuka
                      ? "Klik untuk menonaktifkan pendaftaran toko"
                      : "Klik untuk mengaktifkan pendaftaran toko"
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-fg transition-colors duration-200 focus:outline-none ${
                    registrasiTerbuka ? "bg-admin" : "bg-slate-300 dark:bg-slate-700"
                  } ${togglingRegister ? "opacity-50 cursor-wait" : ""}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow border border-fg/30 transition duration-200 mt-[1px] ${
                      registrasiTerbuka ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={togglingRegister}
                  onClick={handleToggleRegistrasi}
                >
                  {togglingRegister
                    ? "Menyimpan..."
                    : registrasiTerbuka
                    ? "Nonaktifkan"
                    : "Aktifkan"}
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { label: "Arsitektur Backend", val: "Fastify 5 + Supabase JS v2 (Port 5000)" },
                { label: "Arsitektur Frontend", val: "Next.js 15 App Router + TypeScript" },
                {
                  label: "Arsitektur Model AI",
                  val: "MobileNetV3-Large Baseline vs +CBAM Attention (TFJS GraphModel)",
                },
                {
                  label: "Resolusi Input Kamera AI",
                  val: "224 x 224 RGB Float32 [0, 255] (Internal Preprocessing [-1, 1])",
                },
                {
                  label: "Isolasi Data Tenant",
                  val: "Multi-Tenant per toko_id + RBAC Guard per Namespace",
                },
                {
                  label: "Metode Autentikasi Kasir",
                  val: "Email & Password atau PIN 6-Digit",
                },
              ].map((item, i) => (
                <div key={i} className="p-3 rounded-md border border-border bg-muted">
                  <div className="text-[10px] text-muted-fg uppercase">{item.label}</div>
                  <div className="font-bold mt-0.5">{item.val}</div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      </div>
    </AdminLayout>
  );
}
