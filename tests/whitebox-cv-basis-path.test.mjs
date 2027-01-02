import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("../node_modules/typescript");

function loadTsModule(relPath, customRequire) {
  const absPath = path.resolve(process.cwd(), relPath);
  const src = fs.readFileSync(absPath, "utf-8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const fn = new Function("exports", "require", "module", "__filename", "__dirname", outputText);
  fn(mod.exports, customRequire, mod, absPath, path.dirname(absPath));
  return mod.exports;
}

const hybridMod = loadTsModule("src/lib/ai/hybrid-embedding.ts", require);
const matcherMod = loadTsModule("src/components/shared/ai-vision/ai-vision-matcher.ts", (id) => {
  if (id === "@/lib/ai/hybrid-embedding") return hybridMod;
  if (id === "@/app/admin/ai/hooks/useTfjsModel") {
    return { loadTfjs: async () => createMockTf() };
  }
  return require(id);
});

const { runVisionPrediction, isAutoAddEligible } = matcherMod;

function createTensor(values) {
  const arr = Float32Array.from(values);
  return {
    dataSync: () => arr,
    dispose: () => {},
  };
}

function createMockTf(tracker = { disposed: 0 }) {
  return {
    tidy: (fn) => fn(),
    browser: { fromPixels: () => ({}) },
    image: {
      resizeBilinear: () => ({
        toFloat: () => ({
          expandDims: () => ({
            dispose: () => {
              tracker.disposed += 1;
            },
          }),
        }),
      }),
    },
  };
}

const sampleProducts = [
  {
    id: "prod-1",
    nama: "Indomie Goreng",
    merek: "Indomie",
    satuan_dasar: "pcs",
    harga_jual: 3500,
    ai_kelas_id: "cls-1",
    master_id: "m-1",
  },
  {
    id: "prod-2",
    nama: "Teh Pucuk Harum 350ml",
    merek: "Mayora",
    satuan_dasar: "botol",
    harga_jual: 4000,
    ai_kelas_id: "cls-2",
    master_id: "m-2",
  },
];

const sampleKelas = [
  { id: "cls-1", kode_kelas: "indomie-goreng", nama: "Indomie Goreng", master_id: "m-1" },
  { id: "cls-2", kode_kelas: "teh-pucuk-350ml", nama: "Teh Pucuk Harum 350ml", master_id: "m-2" },
];

test("WB-01: runVisionPrediction Basis Path Testing (5 Independent Paths)", async (t) => {
  await t.test("Jalur 1 (1-2-3-12): Model null langsung mengembalikan null", async () => {
    const res = await runVisionPrediction({
      imgSource: {},
      model: null,
      rawClasses: ["indomie-goreng"],
      tfModule: createMockTf(),
      kelasList: sampleKelas,
      products: sampleProducts,
    });
    assert.equal(res, null);
  });

  await t.test("Jalur 2 (1-2-4-11-12): Error saat predict() ditangani blok catch dan tensor dibersihkan", async () => {
    const tracker = { disposed: 0 };
    const origErr = console.error;
    console.error = () => {};
    try {
      const res = await runVisionPrediction({
        imgSource: {},
        model: {
          predict: () => {
            throw new Error("Simulated WebGL tensor failure");
          },
        },
        rawClasses: ["indomie-goreng"],
        tfModule: createMockTf(tracker),
        kelasList: sampleKelas,
        products: sampleProducts,
      });
      assert.equal(res, null);
      assert.equal(tracker.disposed, 1);
    } finally {
      console.error = origErr;
    }
  });

  await t.test("Jalur 3 (1-2-4-5-6-8-10-12): Softmax v1 tanpa kecocokan produk aktif -> candidates kosong", async () => {
    const res = await runVisionPrediction({
      imgSource: {},
      model: { predict: () => createTensor([0.92, 0.08]) },
      rawClasses: ["produk-tidak-terdaftar", "lainnya"],
      tfModule: createMockTf(),
      kelasList: sampleKelas,
      products: sampleProducts,
      enableHybridEmbedding: false,
    });
    assert.ok(res);
    assert.deepEqual(res.candidates, []);
  });

  await t.test("Jalur 4 (1-2-4-5-6-7-6-8-10-12): Softmax v1 mencocokkan produk ke kandidat Top-3", async () => {
    const res = await runVisionPrediction({
      imgSource: {},
      model: { predict: () => createTensor([0.88, 0.12]) },
      rawClasses: ["indomie-goreng", "teh-pucuk-350ml"],
      tfModule: createMockTf(),
      kelasList: sampleKelas,
      products: sampleProducts,
      enableHybridEmbedding: false,
    });
    assert.ok(res);
    assert.equal(res.candidates.length, 2);
    assert.equal(res.candidates[0].product.id, "prod-1");
    assert.equal(res.candidates[0].detectionMethod, "softmax");
    assert.equal(res.candidates[0].confidence, 88);
  });

  await t.test("Jalur 5 (1-2-4-5-6-7-6-8-9-10-12): Model v2 Hybrid aktif evaluasi embedding & centroid", async () => {
    const embVec = [1, 0, 0, 0];
    const res = await runVisionPrediction({
      imgSource: {},
      model: {
        predict: () => [createTensor([0.45, 0.55]), createTensor(embVec)],
      },
      rawClasses: ["indomie-goreng", "teh-pucuk-350ml"],
      tfModule: createMockTf(),
      kelasList: sampleKelas,
      products: sampleProducts,
      enableHybridEmbedding: true,
      embeddingMinSimilarity: 78,
      expectedEmbeddingDim: 4,
      storeEmbeddings: [
        {
          id: "emb-1",
          kelas_id: "cls-1",
          produk_id: "prod-1",
          status: "aktif",
          embedding: {
            centroid: [0.99, 0.1, 0, 0],
            prototypes: [[1, 0, 0, 0]],
          },
          kelas: {
            id: "cls-1",
            kode_kelas: "indomie-goreng",
            nama: "Indomie Goreng",
          },
        },
      ],
      classCentroids: {
        "teh-pucuk-350ml": { centroid: [0, 1, 0, 0] },
      },
    });
    assert.ok(res);
    assert.ok(res.candidates.length >= 1);
    assert.equal(res.candidates[0].product.id, "prod-1");
    assert.equal(res.candidates[0].detectionMethod, "embedding");
  });
});

// Faithful state-machine evaluator matching updated useAiVisionScanner.ts (multi-layer auto-add & deferred telemetry)
function evaluateDetectionTick(
  state,
  candidates,
  now,
  highThreshold = 0.85,
  mediumThreshold = 0.25,
  cooldownMs = 2000,
  minMarginPct = 20,
  requiredConsecutiveHits = 3
) {
  const top = candidates[0] || null;
  const isEmbeddingHit = top?.detectionMethod === "embedding";
  const allowAutoAddTier1 = isAutoAddEligible(top, {
    highThresholdPct: Math.max(80, highThreshold * 100),
    minMarginPct,
    autoAddEnabled: state.autoAdd,
  });

  if (top && allowAutoAddTier1) {
    state.emptyFrameCount = 0;
    const isSameProduct = state.lastScannedId === top.product.id;
    const timeSinceLast = now - state.lastScannedTime;

    if (isSameProduct && timeSinceLast < cooldownMs) {
      state.cooldownSec = Math.max(0, Math.round((cooldownMs - timeSinceLast) / 100) / 10);
      state.lockingProgress = null;
      return { action: "COOLDOWN_HOLD", path: "1-2-3-4-5-13" };
    }

    const nextCount =
      state.consecutiveHits.id === top.product.id
        ? state.consecutiveHits.count + 1
        : 1;
    state.consecutiveHits = { id: top.product.id, count: nextCount };

    if (nextCount >= requiredConsecutiveHits) {
      state.lastScannedId = top.product.id;
      state.lastScannedTime = now;
      state.cooldownSec = 0;
      state.lockingProgress = null;
      state.consecutiveHits = { id: top.product.id, count: 0 };
      state.alternativePicks = [];
      state.queuedCartTelemetry.push({ productId: top.product.id, confidence: top.confidence, accepted: true });
      return { action: "AUTO_ADD_AND_QUEUE_TELEMETRY", path: "1-2-3-4-5-6-7-13" };
    }
    state.lockingProgress = { name: top.product.nama, hits: nextCount, required: requiredConsecutiveHits };
    return { action: "LOCKING_FRAMES", path: "1-2-3-4-5-6-13" };
  }
  if (top && (isEmbeddingHit || top.confidence >= mediumThreshold * 100)) {
    state.consecutiveHits = { id: "", count: 0 };
    state.lockingProgress = null;
    state.alternativePicks = candidates.slice(0, 3);
    state.cooldownSec = 0;
    return { action: "SHOW_CANDIDATES", path: "1-2-3-8-9-13" };
  }
  state.consecutiveHits = { id: "", count: 0 };
  state.lockingProgress = null;
  state.alternativePicks = [];
  state.emptyFrameCount += 1;
  if (state.emptyFrameCount >= 2) {
    state.lastScannedId = null;
    state.cooldownSec = 0;
    state.consecutiveHits = { id: "", count: 0 };
    return { action: "RESET_EMPTY_STATE", path: "1-2-3-8-10-11-12-13" };
  }
  return { action: "IGNORE_EMPTY_FRAME_1", path: "1-2-3-8-10-11-13" };
}

test("WB-02: Evaluasi Keyakinan Berlapis, Cooldown & Antrean Telemetri (6 Independent Paths + Guards)", async (t) => {
  const mkState = (overrides = {}) => ({
    autoAdd: true,
    emptyFrameCount: 0,
    consecutiveHits: { id: "", count: 0 },
    lastScannedId: null,
    lastScannedTime: 0,
    cooldownSec: 0,
    lockingProgress: null,
    alternativePicks: [],
    queuedCartTelemetry: [],
    ...overrides,
  });

  const hiCand = [{
    product: sampleProducts[0],
    confidence: 91.5,
    classLabel: "indomie-goreng",
    detectionMethod: "softmax",
    confidenceMargin: 45,
    centroidSimilarity: 0.88,
    centroidMinSim: 0.78,
  }];
  const ambiguousHiCand = [{
    product: sampleProducts[0],
    confidence: 86.0,
    classLabel: "indomie-goreng",
    detectionMethod: "softmax",
    confidenceMargin: 12, // Top-1 vs Top-2 selisih < 20%
    centroidSimilarity: 0.88,
    centroidMinSim: 0.78,
  }];
  const oodHiCand = [{
    product: sampleProducts[0],
    confidence: 89.0,
    classLabel: "indomie-goreng",
    detectionMethod: "softmax",
    confidenceMargin: 40,
    centroidSimilarity: 0.52, // Jauh dari centroid terlatih (< 0.75)
    centroidMinSim: 0.78,
  }];
  const medCand = [{ product: sampleProducts[1], confidence: 52.0, classLabel: "teh-pucuk-350ml", detectionMethod: "softmax" }];
  const lowCand = [{ product: sampleProducts[1], confidence: 12.0, classLabel: "teh-pucuk-350ml", detectionMethod: "softmax" }];

  await t.test("Jalur 1 (1-2-3-4-5-13): Tier-1 produk sama masih masa cooldown -> ditahan", () => {
    const st = mkState({ lastScannedId: "prod-1", lastScannedTime: 1000 });
    const out = evaluateDetectionTick(st, hiCand, 1600);
    assert.equal(out.action, "COOLDOWN_HOLD");
    assert.equal(out.path, "1-2-3-4-5-13");
    assert.ok(st.cooldownSec > 0);
  });

  await t.test("Jalur 2 (1-2-3-4-5-6-13): Tier-1 produk baru frame ke-1 & ke-2 -> mengunci (tidak lagi auto-add 1 frame)", () => {
    const st = mkState({ lastScannedId: null });
    const out1 = evaluateDetectionTick(st, hiCand, 4000);
    assert.equal(out1.action, "LOCKING_FRAMES");
    assert.equal(out1.path, "1-2-3-4-5-6-13");
    assert.equal(st.consecutiveHits.count, 1);
    assert.equal(st.lockingProgress?.hits, 1);

    const out2 = evaluateDetectionTick(st, hiCand, 4300);
    assert.equal(out2.action, "LOCKING_FRAMES");
    assert.equal(st.consecutiveHits.count, 2);
    assert.equal(st.queuedCartTelemetry.length, 0);
  });

  await t.test("Jalur 3 (1-2-3-4-5-6-7-13): Tier-1 terkonfirmasi >= 3 frame -> auto-add & antre telemetri (belum kirim ke log)", () => {
    const st = mkState({ lastScannedId: null, consecutiveHits: { id: "prod-1", count: 2 } });
    const out = evaluateDetectionTick(st, hiCand, 4600);
    assert.equal(out.action, "AUTO_ADD_AND_QUEUE_TELEMETRY");
    assert.equal(out.path, "1-2-3-4-5-6-7-13");
    assert.equal(st.queuedCartTelemetry.length, 1);
    assert.equal(st.lastScannedId, "prod-1");
  });

  await t.test("Jalur 4 (1-2-3-8-9-13): Tier-2 medium confidence / margin sempit / OOD -> tampilkan kandidat manual", () => {
    const st = mkState();
    const outMed = evaluateDetectionTick(st, medCand, 4500);
    assert.equal(outMed.action, "SHOW_CANDIDATES");
    assert.equal(outMed.path, "1-2-3-8-9-13");

    const outAmb = evaluateDetectionTick(mkState(), ambiguousHiCand, 4600);
    assert.equal(outAmb.action, "SHOW_CANDIDATES");

    const outOod = evaluateDetectionTick(mkState(), oodHiCand, 4700);
    assert.equal(outOod.action, "SHOW_CANDIDATES");
  });

  await t.test("Jalur 5 (1-2-3-8-10-11-13): Confidence < 25% frame kosong ke-1 -> bersihkan alternatif saja", () => {
    const st = mkState({ lastScannedId: "prod-1", emptyFrameCount: 0 });
    const out = evaluateDetectionTick(st, lowCand, 5000);
    assert.equal(out.action, "IGNORE_EMPTY_FRAME_1");
    assert.equal(out.path, "1-2-3-8-10-11-13");
    assert.equal(st.lastScannedId, "prod-1");
  });

  await t.test("Jalur 6 (1-2-3-8-10-11-12-13): Frame kosong >= 2 berturut-turut -> reset state scan", () => {
    const st = mkState({ lastScannedId: "prod-1", emptyFrameCount: 1, consecutiveHits: { id: "prod-1", count: 1 } });
    const out = evaluateDetectionTick(st, [], 5500);
    assert.equal(out.action, "RESET_EMPTY_STATE");
    assert.equal(out.path, "1-2-3-8-10-11-12-13");
    assert.equal(st.lastScannedId, null);
    assert.equal(st.consecutiveHits.count, 0);
  });
});
