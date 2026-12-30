export const DEFAULT_ACCENT_COLOR = "#0CAF60";
export const ACCENT_STORAGE_KEY = "tokiva-accent-color";

export const ACCENT_PRESETS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: "Hijau Tokiva", hex: "#0CAF60" },
  { name: "Biru Laut", hex: "#2563EB" },
  { name: "Teal Segar", hex: "#0D9488" },
  { name: "Ungu Royal", hex: "#7C3AED" },
  { name: "Indigo", hex: "#4F46E5" },
  { name: "Oranye Hangat", hex: "#EA580C" },
  { name: "Merah Crimson", hex: "#E11D48" },
  { name: "Emas Amber", hex: "#D97706" },
];

export function isValidHexColor(hex?: string | null): hex is string {
  return Boolean(hex && /^#[0-9A-Fa-f]{6}$/.test(hex.trim()));
}

export function normalizeHexColor(hex?: string | null): string {
  if (!isValidHexColor(hex)) return DEFAULT_ACCENT_COLOR;
  return hex.trim().toUpperCase();
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHexColor(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

export function hexToRgbTriplet(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `${r} ${g} ${b}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Hitung warna teks tombol (#FFFFFF atau #0F172A) agar kontras tetap terbaca */
export function computeContrastTextHex(hex: string): "#FFFFFF" | "#0F172A" {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.42 ? "#0F172A" : "#FFFFFF";
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = lNorm - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

/** Generate warna aksen acak yang harmonis dan nyaman di mode terang maupun gelap */
export function generateHarmoniousAccentColor(): string {
  const hue = Math.floor(Math.random() * 360);
  const sat = 66 + Math.floor(Math.random() * 20); // 66% - 85%
  const light = 38 + Math.floor(Math.random() * 14); // 38% - 51%
  return hslToHex(hue, sat, light);
}

/** Terapkan warna tema ke variabel CSS root dan opsional simpan ke localStorage */
export function applyAccentTheme(hex?: string | null, persistLocal = true): string {
  const normalized = normalizeHexColor(hex);
  if (typeof document !== "undefined") {
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty("--accent", normalized);
    rootStyle.setProperty("--accent-rgb", hexToRgbTriplet(normalized));
    rootStyle.setProperty("--accent-fg", computeContrastTextHex(normalized));
  }
  if (persistLocal && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(ACCENT_STORAGE_KEY, normalized);
    } catch {
      // Abaikan kegagalan storage pada mode privat
    }
  }
  return normalized;
}
