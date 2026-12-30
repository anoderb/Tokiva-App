import type { Metadata } from "next";
import { Outfit, Plus_Jakarta_Sans } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import { NavigationProgress } from "@/components/ui/navigation-progress";
import { AuthProvider } from "@/components/auth/auth-provider";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-heading", weight: ["600", "700", "800"] });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body", weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "Tokiva — POS untuk Toko Kelontong",
  description: "Sistem Point of Sale modern dengan identifikasi produk berbasis AI.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={`${outfit.variable} ${jakarta.variable}`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var stored = localStorage.getItem('tokiva-theme');
                  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                  if (stored === 'dark' || (!stored && prefersDark)) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                  var savedAccent = localStorage.getItem('tokiva-accent-color');
                  if (savedAccent && /^#[0-9A-Fa-f]{6}$/.test(savedAccent)) {
                    var hex = savedAccent.toUpperCase();
                    var r = parseInt(hex.slice(1, 3), 16);
                    var g = parseInt(hex.slice(3, 5), 16);
                    var b = parseInt(hex.slice(5, 7), 16);
                    var lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
                    document.documentElement.style.setProperty('--accent', hex);
                    document.documentElement.style.setProperty('--accent-rgb', r + ' ' + g + ' ' + b);
                    document.documentElement.style.setProperty('--accent-fg', lum > 0.58 ? '#0F172A' : '#FFFFFF');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="bg-bg text-fg min-h-screen antialiased transition-colors duration-150">
        <NavigationProgress />
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
