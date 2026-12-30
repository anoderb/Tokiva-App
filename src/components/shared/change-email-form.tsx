"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { authService } from "@/lib/services/auth.service";

interface ChangeEmailFormProps {
  currentEmail?: string | null;
  variant?: "default" | "admin";
  onSuccess?: () => Promise<void> | void;
}

export function ChangeEmailForm({
  currentEmail,
  variant = "default",
  onSuccess,
}: ChangeEmailFormProps) {
  const { toast } = useToast();
  const [newEmail, setNewEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error("Masukkan alamat email baru yang valid");
      return;
    }
    if (cleanEmail === String(currentEmail || "").trim().toLowerCase()) {
      toast.error("Email baru tidak boleh sama dengan email saat ini");
      return;
    }
    if (!currentPassword.trim()) {
      toast.error("Kata sandi saat ini wajib diisi untuk verifikasi");
      return;
    }

    setSaving(true);
    try {
      await authService.updateEmail({
        email_baru: cleanEmail,
        password_konfirmasi: currentPassword,
      });
      setNewEmail("");
      setCurrentPassword("");
      await onSuccess?.();
      toast.success(`Email login berhasil diubah ke ${cleanEmail}`);
    } catch (err: any) {
      toast.error(err?.message || "Gagal memperbarui email akun");
    } finally {
      setSaving(false);
    }
  };

  const inputBorder = variant === "admin" ? "border-fg" : "border-border";

  return (
    <form onSubmit={handleSubmit} className="space-y-3 text-xs">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="font-bold block mb-1">Email Login Saat Ini</label>
          <input
            type="email"
            disabled
            value={currentEmail || ""}
            className="w-full px-3 py-2 border-2 border-border rounded bg-muted text-muted-fg font-mono"
          />
        </div>
        <div>
          <label className="font-bold block mb-1">Email Baru *</label>
          <input
            type="email"
            required
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="nama.baru@email.com"
            className={`w-full px-3 py-2 border-2 ${inputBorder} rounded bg-card outline-none focus:border-accent`}
          />
        </div>
        <div>
          <label className="font-bold block mb-1">Kata Sandi Saat Ini *</label>
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Verifikasi kata sandi"
            className={`w-full px-3 py-2 border-2 ${inputBorder} rounded bg-card outline-none focus:border-accent`}
          />
        </div>
      </div>

      <div className="flex justify-end pt-2 border-t border-border">
        <Button
          type="submit"
          icon={Mail}
          disabled={saving}
          variant={variant === "admin" ? "admin" : "primary"}
        >
          {saving ? "Menyimpan..." : "Perbarui Email"}
        </Button>
      </div>
    </form>
  );
}
