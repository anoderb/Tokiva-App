"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { CameraPermissionOverlay } from "@/components/shared/camera-permission-overlay";
import {
  acquireCameraStream,
  attachStreamToVideo,
  checkCameraConsentState,
  formatCameraError,
  markCameraConsentGranted,
  releaseCameraStream,
  resetCameraConsent,
  type CameraStatus,
} from "@/lib/utils/camera";
import { useToast } from "@/components/ui/toast";
import {
  CloudUpload,
  Video,
  Camera,
  Check,
  Trash2,
  X,
  Star,
  Loader2,
  AlertTriangle,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Square,
  Zap,
} from "lucide-react";

export interface DatasetPhotoItem {
  name: string;
  base64: string;
  sudut: string;
}

export type DatasetAcqMode = "upload" | "camera";
export type CameraSubMode = "manual" | "burst" | "video";

const MAX_VIDEO_RECORD_SECONDS = 15;

const DEFAULT_SUDUT_OPTIONS = [
  "Acak (Random)",
  "Depan (Front)",
  "Belakang (Back)",
  "Samping Kiri (Left)",
  "Samping Kanan (Right)",
  "Atas (Top)",
  "Bawah (Bottom)",
  "Sudut Miring 45°",
  "360° Keliling",
];

function captureVideoElementToBase64(video: HTMLVideoElement): string | null {
  if (video.videoWidth === 0 || video.videoHeight === 0) return null;
  const canvas = document.createElement("canvas");
  let targetW = video.videoWidth;
  let targetH = video.videoHeight;
  const maxDim = 640;
  if (targetW > maxDim || targetH > maxDim) {
    if (targetW >= targetH) {
      targetH = Math.round((targetH * maxDim) / targetW);
      targetW = maxDim;
    } else {
      targetW = Math.round((targetW * maxDim) / targetH);
      targetH = maxDim;
    }
  }
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, targetW, targetH);
  return canvas.toDataURL("image/jpeg", 0.85);
}

async function extractVideoFrames(file: File, numFrames = 12): Promise<DatasetPhotoItem[]> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";

    let aborted = false;
    const cleanup = () => {
      aborted = true;
      video.onloadedmetadata = null;
      video.onseeked = null;
      video.onerror = null;
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {}
    };

    const metaTimer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Waktu pemuatan metadata video habis. Coba file MP4/WebM lain."));
    }, 15_000);

    video.onloadedmetadata = async () => {
      window.clearTimeout(metaTimer);
      try {
        const rawDuration = video.duration;
        const duration =
          Number.isFinite(rawDuration) && rawDuration > 0.2 ? rawDuration : 5;
        const step = duration / (numFrames + 1);
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 480;
        const ctx = canvas.getContext("2d");
        const extracted: DatasetPhotoItem[] = [];

        for (let i = 1; i <= numFrames; i++) {
          if (aborted) break;
          await new Promise<void>((res) => {
            let done = false;
            const finishSeek = (captureFrame: boolean) => {
              if (done) return;
              done = true;
              window.clearTimeout(seekTimer);
              video.onseeked = null;
              if (captureFrame && ctx) {
                ctx.drawImage(video, 0, 0, 640, 480);
                extracted.push({
                  name: `frame_${Date.now()}_${i}.jpg`,
                  base64: canvas.toDataURL("image/jpeg", 0.85),
                  sudut: "360° Keliling",
                });
              }
              res();
            };

            const seekTimer = window.setTimeout(() => finishSeek(false), 2500);
            video.onseeked = () => finishSeek(true);
            video.onerror = () => finishSeek(false);
            video.currentTime = Math.min(Math.max(0.05, duration - 0.05), i * step);
          });
        }
        cleanup();
        if (extracted.length === 0) {
          reject(new Error("Tidak ada frame yang berhasil diekstrak dari video."));
          return;
        }
        resolve(extracted);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    video.onerror = () => {
      window.clearTimeout(metaTimer);
      cleanup();
      reject(new Error("Video tidak dapat diproses oleh browser."));
    };
  });
}

interface DatasetPhotoStudioProps {
  active: boolean;
  items: DatasetPhotoItem[];
  onChangeItems: (
    updater: DatasetPhotoItem[] | ((prev: DatasetPhotoItem[]) => DatasetPhotoItem[])
  ) => void;
  title?: string;
  subtitle?: string;
  defaultSudut?: string;
  sudutOptions?: string[];
  videoFrameCount?: number;
  burstIntervalMs?: number;
  requiredHint?: boolean;
  allowCoverSelect?: boolean;
  coverBase64?: string | null;
  onSelectCover?: (base64: string) => void;
  onRemoveItem?: (index: number) => void;
  onClearAll?: () => void;
}

export function DatasetPhotoStudio({
  active,
  items,
  onChangeItems,
  title = "Foto & Video Produk (Bahan Latih AI)",
  subtitle = "Unggah foto/video dari perangkat atau ambil langsung dengan kamera.",
  defaultSudut = "Acak (Random)",
  sudutOptions = DEFAULT_SUDUT_OPTIONS,
  videoFrameCount = 12,
  burstIntervalMs = 1200,
  requiredHint = false,
  allowCoverSelect = false,
  coverBase64 = null,
  onSelectCover,
  onRemoveItem,
  onClearAll,
}: DatasetPhotoStudioProps) {
  const { toast } = useToast();

  const [acqMode, setAcqMode] = useState<DatasetAcqMode>("upload");
  const [camSubMode, setCamSubMode] = useState<CameraSubMode>("manual");
  const [selectedSudut, setSelectedSudut] = useState<string>(defaultSudut);
  const [isExtractingVideo, setIsExtractingVideo] = useState<boolean>(false);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  const [camStatus, setCamStatus] = useState<CameraStatus>("idle");
  const [camError, setCamError] = useState<string | null>(null);
  const [isCamDenied, setIsCamDenied] = useState<boolean>(false);
  const [isAutoBursting, setIsAutoBursting] = useState<boolean>(false);
  const [isRecordingVideo, setIsRecordingVideo] = useState<boolean>(false);
  const [recordSeconds, setRecordSeconds] = useState<number>(0);

  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camSessionRef = useRef<number>(0);
  const burstIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordTickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordFrameRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedCountRef = useRef<number>(0);
  const snapCamPhotoRef = useRef<(customSudut?: string, silent?: boolean) => void>(() => {});

  const clearRecordTimers = useCallback(() => {
    if (recordTickRef.current) {
      clearInterval(recordTickRef.current);
      recordTickRef.current = null;
    }
    if (recordFrameRef.current) {
      clearInterval(recordFrameRef.current);
      recordFrameRef.current = null;
    }
    if (recordStopTimeoutRef.current) {
      clearTimeout(recordStopTimeoutRef.current);
      recordStopTimeoutRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    mediaRecorderRef.current = null;
    setIsRecordingVideo(false);
    setRecordSeconds(0);
  }, []);

  const stopCamera = useCallback(() => {
    camSessionRef.current += 1;
    if (burstIntervalRef.current) {
      clearInterval(burstIntervalRef.current);
      burstIntervalRef.current = null;
    }
    setIsAutoBursting(false);
    clearRecordTimers();
    releaseCameraStream(camStreamRef.current, camVideoRef.current);
    camStreamRef.current = null;
    setCamStatus("idle");
  }, [clearRecordTimers]);

  const startCamera = useCallback(
    async (isUserGesture = false) => {
      const sessionId = ++camSessionRef.current;
      releaseCameraStream(camStreamRef.current, camVideoRef.current);
      camStreamRef.current = null;

      setCamError(null);
      setIsCamDenied(false);
      setCamStatus("starting");

      if (isUserGesture) {
        markCameraConsentGranted();
      }

      try {
        const stream = await acquireCameraStream({
          facingMode: "environment",
          width: 1280,
          height: 720,
        });

        if (sessionId !== camSessionRef.current || !camVideoRef.current) {
          releaseCameraStream(stream, null);
          return;
        }

        camStreamRef.current = stream;
        await attachStreamToVideo(camVideoRef.current, stream);

        if (sessionId !== camSessionRef.current) {
          releaseCameraStream(stream, camVideoRef.current);
          camStreamRef.current = null;
          return;
        }

        markCameraConsentGranted();
        setCamStatus("active");
        toast.info("Kamera siap. Pilih foto manual, auto-burst, atau rekam 15 detik.");
      } catch (err: unknown) {
        if (sessionId !== camSessionRef.current) return;
        const { message, isPermissionDenied } = formatCameraError(err);
        if (isPermissionDenied) {
          resetCameraConsent();
        }
        setCamError(message);
        setIsCamDenied(isPermissionDenied);
        setCamStatus("error");
        toast.error(message);
      }
    },
    [toast]
  );

  useEffect(() => {
    if (!active || acqMode !== "camera") {
      stopCamera();
      return;
    }

    let cancelled = false;
    const sessionId = ++camSessionRef.current;

    const initCam = async () => {
      const consent = await checkCameraConsentState();
      if (cancelled || sessionId !== camSessionRef.current) return;

      if (consent === "unsupported") {
        setCamError(
          "Browser tidak mendukung akses kamera atau halaman tidak dibuka melalui HTTPS / localhost."
        );
        setIsCamDenied(false);
        setCamStatus("error");
        return;
      }

      if (consent === "denied") {
        resetCameraConsent();
        setCamError(
          "Izin akses kamera ditolak oleh browser. Aktifkan izin kamera untuk mengambil foto atau video."
        );
        setIsCamDenied(true);
        setCamStatus("error");
        return;
      }

      if (consent === "needs_consent") {
        setCamStatus("needs_consent");
        return;
      }

      await startCamera(false);
    };

    initCam();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [active, acqMode, startCamera, stopCamera]);

  useEffect(() => {
    if (!active) {
      setAcqMode("upload");
      setSelectedIndices([]);
      setPreviewIndex(null);
    }
  }, [active]);

  useEffect(() => {
    setSelectedIndices((prev) => prev.filter((idx) => idx >= 0 && idx < items.length));
    setPreviewIndex((prev) => {
      if (prev === null) return null;
      if (items.length === 0) return null;
      return Math.min(prev, items.length - 1);
    });
  }, [items.length]);

  useEffect(() => {
    if (previewIndex === null) return;
    const handleArrowNav = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setPreviewIndex((prev) => (prev === null ? null : (prev - 1 + items.length) % items.length));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setPreviewIndex((prev) => (prev === null ? null : (prev + 1) % items.length));
      }
    };
    window.addEventListener("keydown", handleArrowNav);
    return () => window.removeEventListener("keydown", handleArrowNav);
  }, [previewIndex, items.length]);

  const snapCamPhoto = useCallback(
    (customSudut?: string, silent = false) => {
      if (!camVideoRef.current) return;
      const base64 = captureVideoElementToBase64(camVideoRef.current);
      if (!base64) return;

      const labelSudut = customSudut || selectedSudut;
      onChangeItems((prev) => [
        ...prev,
        {
          name: `snap_${Date.now()}_${prev.length + 1}.jpg`,
          base64,
          sudut: labelSudut,
        },
      ]);

      if (allowCoverSelect && !coverBase64 && onSelectCover) {
        onSelectCover(base64);
      }

      if (!silent) {
        toast.success(`Foto (${labelSudut}) tersimpan!`);
      }
    },
    [selectedSudut, onChangeItems, allowCoverSelect, coverBase64, onSelectCover, toast]
  );

  useEffect(() => {
    snapCamPhotoRef.current = snapCamPhoto;
  }, [snapCamPhoto]);

  const toggleAutoBurst = () => {
    if (isRecordingVideo) return;
    if (isAutoBursting) {
      if (burstIntervalRef.current) {
        clearInterval(burstIntervalRef.current);
        burstIntervalRef.current = null;
      }
      setIsAutoBursting(false);
      toast.info("Mode burst dihentikan.");
    } else {
      setIsAutoBursting(true);
      snapCamPhotoRef.current(selectedSudut, true);
      burstIntervalRef.current = setInterval(() => {
        snapCamPhotoRef.current(selectedSudut, true);
      }, burstIntervalMs);
      toast.info(
        `Mode burst aktif (foto tiap ${(burstIntervalMs / 1000).toFixed(1)} dtk). Putar produk perlahan.`
      );
    }
  };

  const stopVideoRecording = useCallback(
    (completed = false) => {
      if (recordedCountRef.current === 0) {
        snapCamPhotoRef.current("360° Keliling", true);
        recordedCountRef.current = 1;
      }
      const totalCaptured = recordedCountRef.current;
      clearRecordTimers();
      toast.success(
        completed
          ? `Rekaman 15 detik selesai (${totalCaptured} foto tersimpan).`
          : `Rekaman dihentikan (${totalCaptured} foto tersimpan).`
      );
    },
    [clearRecordTimers, toast]
  );

  const startVideoRecording15s = () => {
    if (!camStreamRef.current || isAutoBursting || isRecordingVideo) return;

    recordedCountRef.current = 0;
    setIsRecordingVideo(true);
    setRecordSeconds(0);

    // Jalankan MediaRecorder bila didukung browser sebagai indikator rekaman standar
    if (typeof MediaRecorder !== "undefined") {
      try {
        const mimeCandidates = ["video/webm;codecs=vp8", "video/webm", "video/mp4"];
        const supportedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
        const recorder = supportedMime
          ? new MediaRecorder(camStreamRef.current, { mimeType: supportedMime })
          : new MediaRecorder(camStreamRef.current);
        mediaRecorderRef.current = recorder;
        recorder.start();
      } catch {}
    }

    const frameTarget = Math.max(8, Math.min(20, videoFrameCount));
    const frameIntervalMs = Math.max(500, Math.floor((MAX_VIDEO_RECORD_SECONDS * 1000) / frameTarget));

    snapCamPhotoRef.current("360° Keliling", true);
    recordedCountRef.current = 1;

    recordFrameRef.current = setInterval(() => {
      if (recordedCountRef.current < frameTarget) {
        snapCamPhotoRef.current("360° Keliling", true);
        recordedCountRef.current += 1;
      }
    }, frameIntervalMs);

    recordTickRef.current = setInterval(() => {
      setRecordSeconds((prev) => Math.min(MAX_VIDEO_RECORD_SECONDS, prev + 1));
    }, 1000);

    recordStopTimeoutRef.current = setTimeout(() => {
      stopVideoRecording(true);
    }, MAX_VIDEO_RECORD_SECONDS * 1000);

    toast.info("Merekam video 15 detik... Putar kemasan produk perlahan 360°.");
  };

  // Upload File Terpadu (Foto Multi-File & Video sekaligus dalam 1 kotak)
  const handleUnifiedFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (files.length === 0) return;

    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    const videoFiles = files.filter((f) => f.type.startsWith("video/"));

    if (imageFiles.length === 0 && videoFiles.length === 0) {
      toast.error("Pilih file gambar (JPG, PNG, WEBP) atau video (MP4, WebM, MOV).");
      return;
    }

    let addedPhotos = 0;
    let addedVideoFrames = 0;

    if (imageFiles.length > 0) {
      const { compressImageFileToBase64 } = await import("@/lib/utils/image");
      const newImages: DatasetPhotoItem[] = [];
      for (const f of imageFiles) {
        try {
          const base64 = await compressImageFileToBase64(f, { maxDim: 640, quality: 0.85 });
          newImages.push({
            name: f.name,
            base64,
            sudut: selectedSudut,
          });
        } catch {}
      }
      if (newImages.length > 0) {
        onChangeItems((prev) => [...prev, ...newImages]);
        if (allowCoverSelect && !coverBase64 && onSelectCover) {
          onSelectCover(newImages[0].base64);
        }
        addedPhotos = newImages.length;
      }
    }

    if (videoFiles.length > 0) {
      setIsExtractingVideo(true);
      try {
        toast.info(`Mengambil ${videoFrameCount} frame dari video produk...`);
        for (const vf of videoFiles) {
          const frames = await extractVideoFrames(vf, videoFrameCount);
          onChangeItems((prev) => [...prev, ...frames]);
          if (allowCoverSelect && !coverBase64 && frames.length > 0 && onSelectCover) {
            onSelectCover(frames[0].base64);
          }
          addedVideoFrames += frames.length;
        }
      } catch (err: any) {
        toast.error(err?.message || "Gagal memproses file video");
      } finally {
        setIsExtractingVideo(false);
      }
    }

    if (addedPhotos > 0 && addedVideoFrames > 0) {
      toast.success(`${addedPhotos} foto dan ${addedVideoFrames} frame video berhasil ditambahkan!`);
    } else if (addedPhotos > 0) {
      toast.success(`${addedPhotos} foto berhasil ditambahkan.`);
    } else if (addedVideoFrames > 0) {
      toast.success(`${addedVideoFrames} frame dari video berhasil ditambahkan!`);
    }
  };

  const handleRemove = (index: number) => {
    if (onRemoveItem) {
      onRemoveItem(index);
      return;
    }
    const removed = items[index];
    const next = items.filter((_, idx) => idx !== index);
    onChangeItems(next);
    if (allowCoverSelect && onSelectCover && coverBase64 === removed?.base64) {
      onSelectCover(next[0]?.base64 || "");
    }
  };

  const toggleSelectIndex = (index: number) => {
    setSelectedIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIndices(checked ? items.map((_, i) => i) : []);
  };

  const handleDeleteSelected = () => {
    if (selectedIndices.length === 0) return;
    const indexSet = new Set(selectedIndices);
    const removedCover =
      allowCoverSelect &&
      Boolean(coverBase64) &&
      items.some((it, idx) => indexSet.has(idx) && it.base64 === coverBase64);
    const next = items.filter((_, idx) => !indexSet.has(idx));
    const deletedCount = selectedIndices.length;
    onChangeItems(next);
    setSelectedIndices([]);
    if (removedCover && onSelectCover) {
      onSelectCover(next[0]?.base64 || "");
    }
    toast.info(`${deletedCount} foto terpilih dihapus dari daftar.`);
  };

  const handleClear = () => {
    setSelectedIndices([]);
    setPreviewIndex(null);
    if (onClearAll) {
      onClearAll();
      return;
    }
    onChangeItems([]);
    if (allowCoverSelect && onSelectCover && coverBase64) {
      onSelectCover("");
    }
  };

  return (
    <div className="space-y-3">
      {/* Studio Header & Angle Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="font-heading font-bold text-xs block text-fg">{title}</span>
          <span className="text-[10px] text-muted-fg font-medium">{subtitle}</span>
        </div>
        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <label className="text-[11px] font-bold text-muted-fg whitespace-nowrap">Sudut:</label>
          <select
            value={selectedSudut}
            onChange={(e) => setSelectedSudut(e.target.value)}
            className="px-2 py-1 text-xs border-2 border-fg rounded-sm bg-card font-bold cursor-pointer"
          >
            {sudutOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 2 Pilihan Sederhana: Unggah File atau Kamera */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          title="Unggah Foto atau Video"
          onClick={() => {
            setAcqMode("upload");
            stopCamera();
          }}
          className={`py-2 sm:py-2.5 px-2.5 rounded-sm border-2 border-fg font-heading font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer touch-manipulation whitespace-nowrap ${
            acqMode === "upload"
              ? "bg-accent text-accent-fg shadow-pop-soft"
              : "bg-card hover:bg-muted text-fg"
          }`}
        >
          <CloudUpload className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>Unggah File</span>
        </button>

        <button
          type="button"
          title="Gunakan Kamera"
          onClick={() => setAcqMode("camera")}
          className={`py-2 sm:py-2.5 px-2.5 rounded-sm border-2 border-fg font-heading font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer touch-manipulation whitespace-nowrap ${
            acqMode === "camera"
              ? "bg-accent text-accent-fg shadow-pop-soft"
              : "bg-card hover:bg-muted text-fg"
          }`}
        >
          <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span>Kamera</span>
        </button>
      </div>

      {/* Mode 1: Unggah File Gabungan (Foto + Video) */}
      {acqMode === "upload" && (
        <label
          className={`border-2 border-dashed border-fg/50 hover:border-fg rounded-md p-4 bg-muted/30 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-muted/60 transition-all ${
            isExtractingVideo ? "opacity-60 pointer-events-none" : ""
          }`}
        >
          {isExtractingVideo ? (
            <Loader2 className="w-7 h-7 text-accent animate-spin mb-1" />
          ) : (
            <CloudUpload className="w-7 h-7 text-accent mb-1" />
          )}
          <span className="font-bold text-xs">
            {isExtractingVideo
              ? `Memproses video menjadi ${videoFrameCount} foto produk...`
              : "Pilih Foto atau Video Produk dari Perangkat"}
          </span>
          <span className="text-[11px] text-muted-fg mt-0.5">
            Bisa pilih banyak foto (JPG, PNG, WEBP) atau video produk (MP4, MOV). Sudut default:{" "}
            <strong className="text-fg">{selectedSudut}</strong>
          </span>
          <input
            type="file"
            accept="image/*,video/*"
            multiple
            disabled={isExtractingVideo}
            onChange={handleUnifiedFileUpload}
            className="hidden"
          />
        </label>
      )}

      {/* Mode 2: Kamera Terpadu (Foto Manual, Auto-Burst, Rekam Video 15 Detik) */}
      {acqMode === "camera" && (
        <div className="space-y-2 p-2.5 rounded-md bg-muted/40 border border-border">
          <div className="relative min-h-[220px] rounded-sm overflow-hidden border-2 border-fg bg-slate-950 flex justify-center items-center">
            <video
              ref={camVideoRef}
              playsInline
              muted
              autoPlay
              className={`w-full max-h-56 object-contain transition-opacity duration-200 ${
                camStatus === "active" ? "opacity-100" : "opacity-0"
              }`}
            />
            <CameraPermissionOverlay
              status={camStatus}
              errorMessage={camError}
              isPermissionDenied={isCamDenied}
              title="Izin Kamera Produk"
              description="Tokiva membutuhkan akses kamera untuk memotret atau merekam video produk langsung."
              startingText="Menyalakan Kamera..."
              onRequestConsent={() => startCamera(true)}
              onRetry={() => startCamera(true)}
            />
            {camStatus === "active" && isAutoBursting && (
              <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-amber-500 text-black font-bold text-[10px] animate-pulse flex items-center gap-1 z-10">
                <span className="w-2 h-2 rounded-full bg-black animate-ping" />
                AUTO-BURST ({(burstIntervalMs / 1000).toFixed(1)} dtk)
              </div>
            )}
            {camStatus === "active" && isRecordingVideo && (
              <div className="absolute top-2 left-2 px-2.5 py-0.5 rounded bg-red-600 text-white font-bold text-[11px] flex items-center gap-1.5 z-10">
                <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                MEREKAM {recordSeconds} / {MAX_VIDEO_RECORD_SECONDS} dtk
              </div>
            )}
            {camStatus === "active" && (
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setAcqMode("upload");
                }}
                className="absolute top-2 right-2 px-2.5 py-1.5 rounded bg-black/75 hover:bg-black text-white text-[11px] font-bold flex items-center gap-1 z-10 cursor-pointer touch-manipulation whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
                <span>Tutup</span>
              </button>
            )}
          </div>

          {camStatus === "active" && (
            <div className="space-y-2 pt-1">
              {/* Pemilih Mode Kamera (terpisah dari tombol jepret agar tidak kepencet di HP) */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-sm border-2 border-fg bg-card">
                {(
                  [
                    { id: "manual", label: "Foto", icon: Camera },
                    { id: "burst", label: "Burst", icon: Zap },
                    { id: "video", label: "Video 15d", icon: Video },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const activeMode = camSubMode === m.id;
                  const locked = isAutoBursting || isRecordingVideo;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={locked}
                      onClick={() => setCamSubMode(m.id)}
                      className={`py-1.5 sm:py-2 px-1.5 sm:px-2 rounded-[6px] text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer touch-manipulation whitespace-nowrap disabled:opacity-50 ${
                        activeMode
                          ? "bg-fg text-bg shadow-sm"
                          : "text-muted-fg hover:text-fg hover:bg-muted/60"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 1 Tombol Aksi Utama (Ramah Jempol Mobile, Proporsional) */}
              {camSubMode === "manual" && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => snapCamPhoto()}
                  icon={Camera}
                  className="w-full h-11 sm:h-12 px-3 text-xs sm:text-sm font-bold touch-manipulation"
                >
                  <span>Ambil Foto</span>
                  <span className="hidden sm:inline"> ({selectedSudut})</span>
                </Button>
              )}

              {camSubMode === "burst" && (
                <Button
                  type="button"
                  size="sm"
                  variant={isAutoBursting ? "danger" : "primary"}
                  onClick={toggleAutoBurst}
                  icon={isAutoBursting ? Square : Zap}
                  className="w-full h-11 sm:h-12 px-3 text-xs sm:text-sm font-bold touch-manipulation"
                >
                  {isAutoBursting ? (
                    "Stop Auto-Burst"
                  ) : (
                    <>
                      <span>Mulai Mode Burst</span>
                      <span className="hidden sm:inline">
                        {" "}
                        ({(burstIntervalMs / 1000).toFixed(1)} dtk/foto)
                      </span>
                    </>
                  )}
                </Button>
              )}

              {camSubMode === "video" && (
                <Button
                  type="button"
                  size="sm"
                  variant={isRecordingVideo ? "danger" : "primary"}
                  onClick={
                    isRecordingVideo
                      ? () => stopVideoRecording(false)
                      : startVideoRecording15s
                  }
                  icon={isRecordingVideo ? Square : Video}
                  className="w-full h-11 sm:h-12 px-3 text-xs sm:text-sm font-bold touch-manipulation"
                >
                  {isRecordingVideo
                    ? `Stop Rekam (${recordSeconds} / ${MAX_VIDEO_RECORD_SECONDS} dtk)`
                    : "Mulai Rekam Video 15 Detik"}
                </Button>
              )}

              <p className="text-[10px] text-muted-fg text-center">
                {camSubMode === "manual"
                  ? "Ketuk tombol di atas setiap kali ingin memotret. Pindah ke Burst atau Video di bar mode."
                  : camSubMode === "burst"
                    ? "Kamera memotret otomatis secara berkala sampai Anda mengetuk Stop."
                    : "Rekam putaran kemasan hingga 15 detik; frame otomatis masuk ke daftar foto."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Preview Strip / Grid */}
      <div className="space-y-2 pt-1 border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="font-heading font-bold text-xs">
              Foto Terkumpul ({items.length})
            </span>
            {items.length > 0 ? (
              <Badge variant="green" className="text-[10px]">
                <Check className="w-3 h-3 mr-0.5 inline" /> Siap Disimpan
              </Badge>
            ) : requiredHint ? (
              <Badge variant="yellow" className="text-[10px]">
                Minimal 1 Foto
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {items.length > 0 && (
              <>
                <label className="inline-flex items-center gap-1 text-[11px] font-bold text-fg cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={items.length > 0 && selectedIndices.length === items.length}
                    onChange={(e) => toggleSelectAll(e.target.checked)}
                    className="rounded border-fg accent-accent cursor-pointer"
                  />
                  <span>Pilih Semua</span>
                </label>

                {selectedIndices.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDeleteSelected}
                    className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Hapus Terpilih ({selectedIndices.length})</span>
                  </button>
                )}

                {allowCoverSelect && (
                  <span className="text-[10px] text-muted-fg hidden sm:inline">
                    Klik ★ untuk Sampul · Klik foto untuk Perbesar
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleClear}
                  className="text-[11px] text-red-500 hover:text-red-700 font-bold flex items-center gap-1 cursor-pointer hover:underline"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus Semua</span>
                </button>
              </>
            )}
          </div>
        </div>

        {items.length > 0 ? (
          <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2 max-h-48 overflow-y-auto p-1.5 border-2 border-border rounded-md bg-card">
            {items.map((f, i) => {
              const isCover = allowCoverSelect && coverBase64 === f.base64;
              const isSelected = selectedIndices.includes(i);
              return (
                <div
                  key={i}
                  onClick={() => setPreviewIndex(i)}
                  className={`group relative aspect-square rounded-sm overflow-hidden border-2 transition-all cursor-pointer ${
                    isSelected
                      ? "border-accent ring-2 ring-accent"
                      : isCover
                        ? "border-amber-500 ring-2 ring-amber-400"
                        : "border-fg/40 hover:border-fg"
                  }`}
                  title="Klik foto untuk memperbesar pratinjau"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={f.base64}
                    alt={f.name || `Frame ${i + 1}`}
                    className="w-full h-full object-cover"
                  />

                  <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                    <Maximize2 className="w-4 h-4 text-white drop-shadow" />
                  </div>

                  <input
                    type="checkbox"
                    checked={isSelected}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggleSelectIndex(i)}
                    title="Tandai foto ini untuk dihapus"
                    className="absolute top-1 left-1 w-3.5 h-3.5 rounded border-fg accent-accent cursor-pointer z-10 shadow"
                  />

                  {allowCoverSelect && onSelectCover && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCover(f.base64);
                      }}
                      title={isCover ? "Sampul Utama Katalog" : "Jadikan Sampul Utama"}
                      className={`absolute top-1 left-6 p-0.5 rounded transition-all cursor-pointer z-10 ${
                        isCover
                          ? "bg-amber-400 text-black shadow"
                          : "bg-black/60 text-white hover:text-amber-400 opacity-80 group-hover:opacity-100"
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${isCover ? "fill-black" : ""}`} />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemove(i);
                    }}
                    title="Hapus foto ini"
                    className="absolute top-1 right-1 p-0.5 rounded bg-red-600 text-white hover:bg-red-700 opacity-80 group-hover:opacity-100 transition-all cursor-pointer z-10"
                  >
                    <X className="w-3 h-3" />
                  </button>

                  <div className="absolute bottom-0 inset-x-0 bg-black/75 px-1 py-0.5 text-[9px] text-white truncate text-center font-mono">
                    {f.sudut}
                  </div>
                </div>
              );
            })}
          </div>
        ) : requiredHint ? (
          <div className="p-2.5 rounded-sm border border-amber-300 bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Minimal 1 foto produk diperlukan agar kasir AI bisa mengenali produk ini saat checkout.
            </span>
          </div>
        ) : null}
      </div>

      {/* Modal Pratinjau Foto Dataset */}
      {(() => {
        const previewItem =
          previewIndex !== null && previewIndex >= 0 && previewIndex < items.length
            ? items[previewIndex]
            : null;
        if (previewIndex === null || !previewItem) return null;
        const isPreviewSelected = selectedIndices.includes(previewIndex);
        const isPreviewCover = allowCoverSelect && coverBase64 === previewItem.base64;

        return (
          <Modal
            open
            onClose={() => setPreviewIndex(null)}
            title={`Pratinjau Foto (${previewIndex + 1} / ${items.length})`}
            className="max-w-2xl"
          >
            <div className="space-y-3 text-xs">
              <div className="relative rounded-md border-2 border-fg bg-slate-950 overflow-hidden flex items-center justify-center min-h-[260px] max-h-[60vh]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewItem.base64}
                  alt={previewItem.name || `Frame ${previewIndex + 1}`}
                  className="max-h-[58vh] w-full object-contain"
                />
                {items.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewIndex((previewIndex - 1 + items.length) % items.length)
                      }
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 border-fg bg-card/90 text-fg flex items-center justify-center shadow cursor-pointer hover:bg-card"
                      title="Foto Sebelumnya"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewIndex((previewIndex + 1) % items.length)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full border-2 border-fg bg-card/90 text-fg flex items-center justify-center shadow cursor-pointer hover:bg-card"
                      title="Foto Berikutnya"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-sm border border-border bg-muted/40">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <Badge variant="blue" className="text-[10px]">
                    Sudut: {previewItem.sudut}
                  </Badge>
                  {isPreviewCover && (
                    <Badge variant="yellow" className="text-[10px]">
                      ★ Sampul Utama
                    </Badge>
                  )}
                  <span className="font-mono text-[11px] text-muted-fg truncate max-w-[240px]">
                    {previewItem.name}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-border bg-card font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPreviewSelected}
                      onChange={() => toggleSelectIndex(previewIndex)}
                      className="rounded border-fg accent-accent cursor-pointer"
                    />
                    <span>Tandai Hapus</span>
                  </label>

                  {allowCoverSelect && onSelectCover && (
                    <Button
                      type="button"
                      size="sm"
                      variant={isPreviewCover ? "primary" : "outline"}
                      icon={Star}
                      onClick={() => onSelectCover(previewItem.base64)}
                    >
                      {isPreviewCover ? "Sampul Aktif" : "Jadikan Sampul"}
                    </Button>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    icon={Trash2}
                    onClick={() => handleRemove(previewIndex)}
                  >
                    Hapus Foto
                  </Button>
                </div>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}
