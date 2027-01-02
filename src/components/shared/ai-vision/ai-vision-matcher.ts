import { loadTfjs } from "@/app/admin/ai/hooks/useTfjsModel";
import {
  cosineSimilarity,
  extractDualModelOutputs,
  matchEmbeddingPrototypes,
} from "@/lib/ai/hybrid-embedding";
import type { AIKelas, AIKelasEmbedding, Produk } from "@/types/api";
import type { AiDetectionCandidate } from "./ai-vision-types";

/** Mencocokkan label prediksi model (kode_kelas atau slug) ke entri AIKelas terkait. */
export function findMatchingKelas(
  label: string,
  kelasList: AIKelas[]
): AIKelas | undefined {
  const safeLabel = String(label ?? "").trim();
  if (!safeLabel || !Array.isArray(kelasList) || kelasList.length === 0) {
    return undefined;
  }

  const cleanLabel = safeLabel.toLowerCase().replace(/[_-]/g, " ").trim();
  const slugLabel = safeLabel.toLowerCase().replace(/[^a-z0-9]/g, "");

  const exact = kelasList.find((k) => {
    const namaMaster = (k as any).master?.nama ? String((k as any).master.nama) : "";
    const candidates = [k.nama, k.nama_kelas || "", namaMaster].filter(Boolean);
    return (
      k.kode_kelas.toLowerCase() === safeLabel.toLowerCase() ||
      candidates.some(
        (c) =>
          c.toLowerCase() === cleanLabel ||
          c.toLowerCase().replace(/[^a-z0-9]/g, "") === slugLabel
      )
    );
  });
  if (exact) return exact;

  // Fallback token overlap (mis. slug "amo-sparkling-milk-strawberry-200ml" vs nama "Amo Sparkling Milk Strawberry" berkode CLS-010)
  const labelTokens = cleanLabel.split(/\s+/).filter((w) => w.length >= 3);
  if (labelTokens.length === 0) return undefined;

  let bestKelas: AIKelas | undefined;
  let bestOverlap = 0;
  for (const k of kelasList) {
    const namaStr = String(
      (k as { master?: { nama?: string } }).master?.nama || k.nama || k.nama_kelas || ""
    ).toLowerCase();
    const kTokens = new Set(
      namaStr
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    );
    if (kTokens.size === 0) continue;
    let overlap = 0;
    for (const t of kTokens) {
      if (labelTokens.includes(t)) overlap += 1;
    }
    const minNeeded = Math.max(2, Math.ceil(kTokens.size * 0.75));
    if (overlap >= minNeeded && overlap > bestOverlap) {
      bestOverlap = overlap;
      bestKelas = k;
    }
  }
  return bestKelas;
}

/** Mengonversi label model mentah (slug kode_kelas) menjadi nama produk yang terbaca manusia. */
export function resolveAiClassDisplayName(
  rawLabel: string,
  kelasList: AIKelas[] = [],
  products: Produk[] = []
): string {
  const safe = String(rawLabel ?? "").trim();
  if (!safe) return "Produk Tidak Dikenal";

  if (/^kelas_\d+$/i.test(safe)) {
    const idxNum = safe.replace(/\D/g, "");
    return `Produk #${Number(idxNum) + 1}`;
  }

  const matchedKelas = findMatchingKelas(safe, kelasList);
  if (matchedKelas) {
    const fromProd = products.find(
      (p) =>
        (matchedKelas.master_id && p.master_id === matchedKelas.master_id) ||
        (matchedKelas.barcode && p.barcode === matchedKelas.barcode) ||
        p.ai_kelas_id === matchedKelas.id
    );
    if (fromProd?.nama) return fromProd.nama;
    const masterNama = (matchedKelas as any).master?.nama;
    if (masterNama) return String(masterNama);
    if (matchedKelas.nama) return matchedKelas.nama;
  }

  // Fallback rapi Title Case jika label berupa slug tanpa entri kelas
  return safe
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

/** Mencocokkan label prediksi model AI dengan katalog produk toko yang sedang aktif. */
export function matchAiLabelToProduct(
  label: string,
  kelasList: AIKelas[],
  products: Produk[]
): { product: Produk | null; kelas?: AIKelas } {
  const safeLabel = String(label ?? "").trim();
  if (!safeLabel) return { product: null };

  const cleanLabel = safeLabel.toLowerCase().replace(/[_-]/g, " ").trim();
  const slugLabel = safeLabel.toLowerCase().replace(/[^a-z0-9]/g, "");

  const matchedKelas = findMatchingKelas(safeLabel, kelasList);

  if (matchedKelas) {
    const byMaster = products.find(
      (p) =>
        (matchedKelas.master_id && p.master_id === matchedKelas.master_id) ||
        (matchedKelas.barcode && p.barcode === matchedKelas.barcode) ||
        p.ai_kelas_id === matchedKelas.id
    );
    if (byMaster) return { product: byMaster, kelas: matchedKelas };
  }

  if (slugLabel.length >= 4) {
    const exactSlugMatch = products.find(
      (p) => `${p.nama} ${p.merek || ""}`.toLowerCase().replace(/[^a-z0-9]/g, "") === slugLabel
    );
    if (exactSlugMatch) return { product: exactSlugMatch, kelas: matchedKelas };
  }

  const tokens = cleanLabel.split(/\s+/).filter((w) => w.length >= 3);
  if (tokens.length === 0) return { product: null, kelas: matchedKelas };

  let bestProd: Produk | null = null;
  let bestScore = 0;

  for (const p of products) {
    const pTokens = new Set(
      `${p.nama} ${p.merek || ""}`
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    );
    let score = 0;
    for (const t of tokens) {
      if (pTokens.has(t)) score += 1;
    }
    const minRequired = tokens.length >= 2 ? Math.min(2, tokens.length) : 1;
    if (score >= minRequired && score > bestScore) {
      bestScore = score;
      bestProd = p;
    }
  }

  return { product: bestProd, kelas: matchedKelas };
}

function disposePredictionOutput(out: any) {
  if (!out) return;
  if (typeof out.dispose === "function") {
    out.dispose();
  } else if (Array.isArray(out)) {
    out.forEach((t) => t?.dispose?.());
  } else if (typeof out === "object") {
    Object.values(out).forEach((t: any) => t?.dispose?.());
  }
}

/** Menjalankan inferensi gambar TFJS 224x224 (v1 Softmax / v2 Dual-Output Hybrid) dan mengembalikan top-3 kandidat unik. */
export async function runVisionPrediction({
  imgSource,
  model,
  rawClasses,
  tfModule,
  kelasList,
  products,
  storeEmbeddings,
  enableHybridEmbedding = false,
  embeddingMinSimilarity = 78,
  expectedEmbeddingDim = 256,
  classCentroids = null,
}: {
  imgSource: HTMLVideoElement | HTMLImageElement;
  model: any;
  rawClasses: string[];
  tfModule: any;
  kelasList: AIKelas[];
  products: Produk[];
  storeEmbeddings?: AIKelasEmbedding[];
  enableHybridEmbedding?: boolean;
  embeddingMinSimilarity?: number;
  expectedEmbeddingDim?: number;
  classCentroids?: Record<string, { centroid: number[]; mean_sim?: number; min_sim?: number }> | null;
}): Promise<{ candidates: AiDetectionCandidate[]; ms: number; tfModule: any } | null> {
  if (!model) return null;
  const t0 = performance.now();
  let inputTensor: any = null;
  let predOutput: any = null;
  try {
    const tf = tfModule || (await loadTfjs());
    inputTensor = tf.tidy(() => {
      const raw = tf.browser.fromPixels(imgSource);
      const resized = tf.image.resizeBilinear(raw, [224, 224]);
      return resized.toFloat().expandDims(0);
    });
    predOutput = model.predict(inputTensor);
    const { probs, embedding } = extractDualModelOutputs(
      predOutput,
      rawClasses.length,
      expectedEmbeddingDim
    );
    inputTensor?.dispose?.();
    inputTensor = null;
    disposePredictionOutput(predOutput);
    predOutput = null;

    const effectiveClasses =
      rawClasses.length > 0 ? rawClasses : Array.from({ length: probs.length }, (_, i) => `Kelas_${i}`);

    const indexed = probs
      .map((p, idx) => ({ prob: p, idx, label: effectiveClasses[idx] || `kelas_${idx}` }))
      .sort((a, b) => b.prob - a.prob)
      .slice(0, 5);

    const top1Prob = indexed[0]?.prob ?? 0;
    const top2Prob = indexed[1]?.prob ?? 0;
    const softmaxMarginPct = Number(((top1Prob - top2Prob) * 100).toFixed(1));

    const centroidLookup =
      (classCentroids as any)?.classes && typeof (classCentroids as any).classes === "object"
        ? (classCentroids as any).classes
        : classCentroids;

    const getCentroidStats = (label: string): { sim: number | null; minSim: number | null } => {
      if (!embedding || !centroidLookup || !label) return { sim: null, minSim: null };
      const entry = centroidLookup[label];
      if (!entry || !Array.isArray(entry.centroid) || entry.centroid.length !== embedding.length) {
        return { sim: null, minSim: null };
      }
      return {
        sim: cosineSimilarity(embedding, entry.centroid),
        minSim: typeof entry.min_sim === "number" ? entry.min_sim : null,
      };
    };

    const softmaxCandidates: AiDetectionCandidate[] = [];
    const seenSoftmaxProductIds = new Set<string>();
    for (const item of indexed) {
      const { product, kelas } = matchAiLabelToProduct(item.label, kelasList, products);
      if (product && !seenSoftmaxProductIds.has(product.id)) {
        seenSoftmaxProductIds.add(product.id);
        const conf = Math.min(99.9, Math.max(1, Number((item.prob * 100).toFixed(1))));
        const { sim, minSim } = getCentroidStats(item.label);
        softmaxCandidates.push({
          product,
          confidence: conf,
          classLabel: product.nama || kelas?.nama || item.label,
          kelasId: kelas?.id || product.ai_kelas_id || undefined,
          detectionMethod: "softmax",
          confidenceMargin: softmaxCandidates.length === 0 ? softmaxMarginPct : undefined,
          centroidSimilarity: sim,
          centroidMinSim: minSim,
        });
      }
      if (softmaxCandidates.length >= 3) break;
    }

    let embeddingCandidates: AiDetectionCandidate[] = [];
    let preferEmbeddingFirst = false;

    if (
      enableHybridEmbedding &&
      embedding &&
      embedding.length > 0 &&
      Array.isArray(storeEmbeddings) &&
      storeEmbeddings.length > 0
    ) {
      const minSimRatio =
        embeddingMinSimilarity > 1 ? embeddingMinSimilarity / 100 : embeddingMinSimilarity;
      const embHits = matchEmbeddingPrototypes({
        queryEmbedding: embedding,
        storeEmbeddings,
        products,
        minSimilarityRatio: Math.max(0.5, Math.min(0.95, minSimRatio)),
      });

      embeddingCandidates = embHits
        .filter((hit): hit is typeof hit & { product: Produk } => Boolean(hit.product))
        .map((hit) => ({
          product: hit.product,
          confidence: hit.confidence,
          classLabel: hit.classLabel,
          kelasId: hit.kelasId || hit.product.ai_kelas_id || undefined,
          detectionMethod: "embedding" as const,
        }));

      if (embHits.length > 0 && embeddingCandidates.length > 0) {
        const topEmbedHit = embHits[0];
        const topSoftmaxItem = indexed[0];
        const centroidLookup =
          (classCentroids as any)?.classes && typeof (classCentroids as any).classes === "object"
            ? (classCentroids as any).classes
            : classCentroids;
        const topSoftmaxCentroid = topSoftmaxItem
          ? centroidLookup?.[topSoftmaxItem.label]?.centroid
          : undefined;
        const simToTrainedCentroid =
          topSoftmaxCentroid && topSoftmaxCentroid.length === embedding.length
            ? cosineSimilarity(embedding, topSoftmaxCentroid)
            : null;

        preferEmbeddingFirst =
          softmaxCandidates.length === 0 ||
          (topSoftmaxItem?.prob ?? 0) < 0.75 ||
          (simToTrainedCentroid !== null && topEmbedHit.similarity > simToTrainedCentroid + 0.05);
      }
    }

    const usedProductIds = new Set<string>();
    const topCandidates: AiDetectionCandidate[] = [];
    const orderedSources = preferEmbeddingFirst
      ? [...embeddingCandidates, ...softmaxCandidates]
      : [...softmaxCandidates, ...embeddingCandidates];

    for (const cand of orderedSources) {
      if (!usedProductIds.has(cand.product.id)) {
        usedProductIds.add(cand.product.id);
        topCandidates.push(cand);
      }
      if (topCandidates.length >= 3) break;
    }

    return { candidates: topCandidates, ms: Math.round(performance.now() - t0), tfModule: tf };
  } catch (inferErr) {
    console.error("Gagal inferensi:", inferErr);
    return null;
  } finally {
    try {
      inputTensor?.dispose?.();
      disposePredictionOutput(predOutput);
    } catch {
      // ignore cleanup error
    }
  }
}

/** Validasi berlapis kelayakan auto-add (skor tinggi + margin Top-1/Top-2 + kecocokan centroid). */
export function isAutoAddEligible(
  candidate: AiDetectionCandidate | null,
  {
    highThresholdPct = 85,
    minMarginPct = 20,
    minCentroidFallback = 0.72,
    autoAddEnabled = true,
  }: {
    highThresholdPct?: number;
    minMarginPct?: number;
    minCentroidFallback?: number;
    autoAddEnabled?: boolean;
  } = {}
): boolean {
  if (!candidate || !autoAddEnabled) return false;
  if (candidate.detectionMethod === "embedding") return false;
  if (candidate.confidence < highThresholdPct) return false;

  if (
    typeof candidate.confidenceMargin === "number" &&
    candidate.confidenceMargin < minMarginPct
  ) {
    return false;
  }

  if (typeof candidate.centroidSimilarity === "number") {
    const minReq =
      typeof candidate.centroidMinSim === "number"
        ? Math.max(0.65, Math.min(0.75, candidate.centroidMinSim - 0.03))
        : minCentroidFallback;
    if (candidate.centroidSimilarity < minReq) {
      return false;
    }
  }

  return true;
}
