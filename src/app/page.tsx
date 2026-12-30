"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";

export default function RootPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/auth/login");
      return;
    }
    if (user.peran === "superadmin") {
      router.replace("/admin");
    } else if (user.peran === "kasir") {
      router.replace("/kasir");
    } else {
      router.replace("/owner");
    }
  }, [isLoading, user, router]);

  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col items-center justify-center p-6">
      <div className="w-10 h-10 rounded-full border-4 border-fg border-t-accent animate-spin mb-3" />
      <p className="font-heading text-sm font-bold text-muted-fg">
        Memuat Tokiva...
      </p>
    </div>
  );
}
