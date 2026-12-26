/**
 * Browser-only wrapper around @quran-lab/tajweedformer (API 4) and our
 * calibrated whole-take feedback engine (src/lib/tajweed/quranlabEngine.ts).
 *
 * Rules enforced:
 * - Dynamically imported inside browser guards (safe under TanStack Start SSR).
 * - Uses VITE_QURANLAB_KEY from environment; never hardcoded.
 * - One TajweedClient per page (singleton promise).
 * - Never passes `analytics` or `audience` to TajweedClient.create().
 * - Runs on the whole take after recording stops via session.finish().
 * - Default preset is `strict` and only `validated` checks show by default.
 * - Never flags ghunna or tafkheem (no readout in v4.0 calibration).
 * - No religious-ruling wording; describes what was heard vs. what the ayah has.
 */

import { getExpectedAyah } from "@/lib/ai/recitationCheck";
import type { PhonemizedAyah } from "@/lib/tajweed/phonemizer";
import {
  runCalibratedEngine,
  type EngineHead,
  type EngineHeads,
  type EngineResult,
  type LengtheningEntry,
  type MaddItemResult,
  type SiteResult,
} from "@/lib/tajweed/quranlabEngine";

export const ENGINE_HEADS = [
  "log_probs",
  "inter1_log_probs",
  "timing_log_probs",
  "attr_qalqalah",
  "gem",
] as const;

export const FEEDBACK_NOTICE =
  "Automatic tajweed feedback can be wrong. It does not replace a qualified teacher.";

export type CalibratedWordStatus = "clear" | "flagged" | "unchecked";

export interface CalibratedFlagDetail {
  id: string;
  ruleId: string;
  label: string;
  message: string;
}

export interface CalibratedWordResult {
  index: number;
  text: string;
  status: CalibratedWordStatus;
  flags: CalibratedFlagDetail[];
}

export interface CalibratedReportData {
  kind: "quranlab";
  heardText: string;
  summary: string;
  notice: string;
  calibrationMissing: boolean;
  preset: "strict";
  flaggedCount: number;
  modelVersion: string;
  contextName: string;
  words: CalibratedWordResult[];
  /** Raw engine output for diagnostics / tests. */
  engineResult?: EngineResult;
}

export interface CheckWithTajweedFormerResult {
  report: CalibratedReportData;
  expected: PhonemizedAyah;
}

type SdkModule = typeof import("@quran-lab/tajweedformer");
type TajweedClient = import("@quran-lab/tajweedformer").TajweedClient;
type TajweedModel = import("@quran-lab/tajweedformer").TajweedModel;
type TajweedHeads = import("@quran-lab/tajweedformer").TajweedHeads;
type TajweedDiagnosis = import("@quran-lab/tajweedformer").TajweedDiagnosis;
type RecitedOutcome = import("@quran-lab/tajweedformer").RecitedOutcome;

let clientPromise: Promise<TajweedClient> | null = null;
let modelPromise: Promise<TajweedModel> | null = null;

function readPublicKey(): string {
  const key = import.meta.env.VITE_QURANLAB_KEY;
  if (typeof key !== "string" || !key.trim()) {
    throw new Error(
      "Quran Lab key is not configured for this build (VITE_QURANLAB_KEY).",
    );
  }
  return key.trim();
}

async function loadSdk(): Promise<SdkModule> {
  if (typeof window === "undefined") {
    throw new Error("TajweedFormer runs only in the browser.");
  }
  return import("@quran-lab/tajweedformer");
}

export function getTajweedClient(): Promise<TajweedClient> {
  if (!clientPromise) {
    clientPromise = (async () => {
      const { TajweedClient } = await loadSdk();
      return TajweedClient.create({
        key: readPublicKey(),
      });
    })().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  return clientPromise;
}

export async function getTajweedModel(
  onProgress?: (progress: number) => void,
): Promise<{ client: TajweedClient; model: TajweedModel }> {
  const client = await getTajweedClient();
  if (!modelPromise) {
    modelPromise = (async () => {
      if (onProgress) {
        await client.prefetch({
          onProgress: ({ bytesDone, bytesTotal }) => {
            if (bytesTotal > 0) onProgress(Math.min(1, bytesDone / bytesTotal));
          },
        });
      }
      return client.model();
    })().catch((err) => {
      modelPromise = null;
      throw err;
    });
  }
  const model = await modelPromise;
  return { client, model };
}

/** Prefetch the protected model ahead of first use (safe no-op if unavailable). */
export function warmTajweedModel(): void {
  if (typeof window === "undefined") return;
  if (!import.meta.env.VITE_QURANLAB_KEY) return;
  void getTajweedModel().catch(() => undefined);
}

/** Decode any browser audio blob to 16 kHz mono Float32Array; always closes AudioContext. */
async function decodeTo16k(blob: Blob): Promise<Float32Array> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const ctx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  } finally {
    await ctx.close();
  }
  const sampleCount = Math.max(1, Math.ceil(decoded.duration * 16000));
  const off = new OfflineAudioContext(1, sampleCount, 16000);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  return (await off.startRendering()).getChannelData(0);
}

function toEngineHead(heads: TajweedHeads, name: string): EngineHead | null {
  const h = heads.get(name);
  if (!h) return null;
  return {
    frames: h.frames,
    classes: h.classes,
    values: h.values,
  };
}

function describeSiteClass(cls: string): string {
  switch (cls) {
    case "vowel_sub":
      return "Vowel sound difference";
    case "vowel_del":
      return "Vowel not heard";
    case "vowel_ins":
      return "Extra vowel heard";
    case "short_to_long":
      return "Vowel sounded longer";
    case "long_to_short":
      return "Vowel sounded shorter";
    case "cons_sub":
      return "Letter sound difference";
    case "cons_del":
      return "Letter not heard";
    default:
      return "Sound difference";
  }
}

function formatSiteMessage(
  site: SiteResult,
  cls: string,
  tokenName: (id: number) => string,
): string {
  const detail = site.classes[cls];
  const expectedText = site.window.map(tokenName).join(" ");
  const heardText = detail?.alternative.map(tokenName).join(" ") ?? "";
  if (!heardText) {
    return `Heard nothing where the ayah has "${expectedText}".`;
  }
  return `Heard "${heardText}" where the ayah has "${expectedText}".`;
}

function formatMaddMessage(
  item: MaddItemResult,
  tokenName: (id: number) => string,
  unitId: number,
): string {
  const heardCount = item.count.strict;
  const accepted = item.scoring.join(", ");
  const vowel = tokenName(unitId);
  return `Heard lengthening "${vowel}" around ${heardCount} counts; expected ${accepted} counts.`;
}

function buildCalibratedReport(params: {
  expected: PhonemizedAyah;
  heardText: string;
  engineResult: EngineResult;
  modelVersion: string;
  contextName: string;
  tokenName: (id: number) => string;
}): { report: CalibratedReportData; outcome: RecitedOutcome } {
  const {
    expected,
    heardText,
    engineResult,
    modelVersion,
    contextName,
    tokenName,
  } = params;

  const flagsByWord = new Map<number, CalibratedFlagDetail[]>();
  const ruleIds = new Set<string>();
  let totalFlags = 0;

  // Site flags (strict preset, already status-gated by runCalibratedEngine)
  for (const site of engineResult.sites) {
    const strictFlag = site.flagged.strict;
    if (!strictFlag || !strictFlag.site_class) continue;
    const cls = strictFlag.site_class;
    const list = flagsByWord.get(site.word) ?? [];
    list.push({
      id: `site-${site.i}-${cls}`,
      ruleId: cls,
      label: describeSiteClass(cls),
      message: formatSiteMessage(site, cls, tokenName),
    });
    flagsByWord.set(site.word, list);
    ruleIds.add(cls);
    totalFlags++;
  }

  // Lengthening (madd) flags at strict preset
  for (const item of engineResult.madd.items) {
    if (!item.flagged.strict) continue;
    const wordIdx = engineResult.path_word[item.i] ?? 0;
    const unitId = engineResult.path[item.i] ?? 0;
    const list = flagsByWord.get(wordIdx) ?? [];
    list.push({
      id: `madd-${item.i}`,
      ruleId: "madd",
      label: "Lengthening difference",
      message: formatMaddMessage(item, tokenName, unitId),
    });
    flagsByWord.set(wordIdx, list);
    ruleIds.add("madd");
    totalFlags++;
  }

  // Per-word readout (only when no site/madd flag already explains that word)
  for (const w of engineResult.words) {
    if (!w.flagged.strict) continue;
    if (flagsByWord.has(w.word)) continue;
    const cls = w.class || "word";
    flagsByWord.set(w.word, [
      {
        id: `word-${w.word}`,
        ruleId: cls,
        label: "Worth another listen",
        message:
          "The model heard a difference inside this word compared with the ayah.",
      },
    ]);
    ruleIds.add(cls);
    totalFlags++;
  }

  const words: CalibratedWordResult[] = expected.words.map((w, idx) => {
    const flags = flagsByWord.get(idx) ?? [];
    return {
      index: w.index,
      text: w.text,
      status: flags.length > 0 ? "flagged" : "clear",
      flags,
    };
  });

  const summary =
    totalFlags === 0
      ? "No strong differences stood out at the strict setting. Listen back alongside the reciter to double-check."
      : totalFlags === 1
        ? "1 place stood out compared with the ayah at the strict setting. Listen closely to the highlighted word."
        : `${totalFlags} places stood out compared with the ayah at the strict setting. Listen closely to the highlighted words.`;

  const outcome: RecitedOutcome =
    totalFlags === 0
      ? { correct: true }
      : { correct: false, mistakes: totalFlags, rules: Array.from(ruleIds) };

  return {
    report: {
      kind: "quranlab",
      heardText,
      summary,
      notice: FEEDBACK_NOTICE,
      calibrationMissing: false,
      preset: "strict",
      flaggedCount: totalFlags,
      modelVersion,
      contextName,
      words,
      engineResult,
    },
    outcome,
  };
}

/**
 * Check a recorded ayah take with TajweedFormer V4 and the calibrated whole-take engine.
 */
export async function checkWithTajweedFormer(
  surah: number,
  ayah: number,
  audioBlob: Blob,
  onProgress?: (progress: number) => void,
  signal?: AbortSignal,
): Promise<CheckWithTajweedFormerResult> {
  const samples = await decodeTo16k(audioBlob);
  signal?.throwIfAborted();

  const expected = await getExpectedAyah(surah, ayah);
  if (!expected) {
    throw new Error("Could not load the verse text for comparison.");
  }

  const { client, model } = await getTajweedModel(onProgress);
  signal?.throwIfAborted();

  const diagnosis = await client.diagnose();
  const contextName = diagnosis.context ?? model.defaultContext;

  const session = model.session({
    context: contextName,
    sampleRate: 16000,
    heads: [...ENGINE_HEADS],
  });

  let cancelled = false;
  const onAbort = () => {
    cancelled = true;
    void session.cancel().catch(() => undefined);
  };
  signal?.addEventListener("abort", onAbort, { once: true });

  let heads: TajweedHeads;
  try {
    const CHUNK = 16000;
    for (let offset = 0; offset < samples.length; offset += CHUNK) {
      if (cancelled) signal?.throwIfAborted();
      session.push(
        samples.subarray(offset, Math.min(samples.length, offset + CHUNK)),
      );
    }
    heads = await session.finish();
  } finally {
    signal?.removeEventListener("abort", onAbort);
  }
  signal?.throwIfAborted();

  const heardText = heads.decoded().text;

  // Per ref/engine.md: when calibration or reference is absent, show what was heard and judge nothing.
  if (!model.calibration || !model.reference) {
    session.reportRecited(surah, ayah, ayah);
    return {
      expected,
      report: {
        kind: "quranlab",
        heardText,
        summary:
          "Showing what was heard. Calibrated checks are unavailable for this model build.",
        notice: FEEDBACK_NOTICE,
        calibrationMissing: true,
        preset: "strict",
        flaggedCount: 0,
        modelVersion: model.version,
        contextName,
        words: expected.words.map((w) => ({
          index: w.index,
          text: w.text,
          status: "unchecked",
          flags: [],
        })),
      },
    };
  }

  const refUnits = await model.reference.units(surah, ayah);

  // Build mapping from units() indices (with word bars) to path indices (without word bars)
  const origToPath = new Int32Array(refUnits.units.length).fill(-1);
  let pathCursor = 0;
  for (let i = 0; i < refUnits.units.length; i++) {
    if (refUnits.units[i] === 1) continue;
    origToPath[i] = pathCursor++;
  }

  // Best-effort reference pack fetch for lengthening (madd) and gemination metadata
  const lengthening: LengtheningEntry[] = [];
  const geminate: number[] = [];
  try {
    if (!model.reference.isDownloaded) {
      await model.reference.fetch();
    }
    const refWords = await model.reference.words(surah, ayah);
    for (const w of refWords) {
      for (let uIdx = 0; uIdx < w.flags.length; uIdx++) {
        const origIdx = w.offset + uIdx;
        const pIdx = origToPath[origIdx] ?? -1;
        if (pIdx >= 0 && w.flags[uIdx]?.geminate) {
          geminate.push(pIdx);
        }
      }
      for (const m of w.madd) {
        if (!m.maddLetter) continue;
        if (m.maddClass === "consonant_length") continue;
        const origIdx = w.offset + m.unit;
        const pIdx = origToPath[origIdx] ?? -1;
        if (pIdx >= 0 && m.accepted.length > 0) {
          lengthening.push({
            unit: pIdx,
            class: m.maddClass,
            scoring: m.accepted,
          });
        }
      }
    }
  } catch {
    // Fall back to units-only checking if the optional reference pack could not download
  }

  const lp = toEngineHead(heads, "log_probs");
  const i1 = toEngineHead(heads, "inter1_log_probs");
  const tm = toEngineHead(heads, "timing_log_probs");
  if (!lp || !i1 || !tm) {
    throw new Error(
      "Required acoustic heads were missing from the model output.",
    );
  }

  const engineHeads: EngineHeads = {
    log_probs: lp,
    inter1_log_probs: i1,
    timing_log_probs: tm,
    attr_qalqalah: toEngineHead(heads, "attr_qalqalah"),
    gem: toEngineHead(heads, "gem"),
  };

  const tokenName = (id: number) => model.tokens.name(id) ?? String(id);
  const engineResult = runCalibratedEngine({
    calibration: model.calibration.json as Record<string, unknown>,
    contextName,
    heads: engineHeads,
    input: {
      units: refUnits.units,
      words: refUnits.words,
      lengthening,
      geminate,
    },
    optIn: [], // Only validated checks show by default
    tokenName,
  });

  const { report, outcome } = buildCalibratedReport({
    expected,
    heardText,
    engineResult,
    modelVersion: model.version,
    contextName,
    tokenName,
  });

  session.reportRecited(surah, ayah, ayah, { outcome });

  return { expected, report };
}

export interface SampleClipCheckResult {
  clipName: string;
  finalText: string;
  diagnosis: TajweedDiagnosis;
  modelVersion: string;
}

/**
 * Development self-test using the model's bundled sample clip (`?quranlab-sample`).
 */
export async function runSampleClipCheck(
  onProgress?: (progress: number) => void,
): Promise<SampleClipCheckResult> {
  const { client, model } = await getTajweedModel(onProgress);
  const clip = model.sampleClips[0];
  if (!clip) {
    throw new Error("No sample clip is available on the loaded model.");
  }
  const session = await model.listen({
    from: clip,
    backend: "cpu",
    pace: "fast",
    heads: [...ENGINE_HEADS],
  });
  let finalText = "";
  for await (const chunk of session.chunks) {
    if (chunk.decoded.text) finalText = chunk.decoded.text;
  }
  const heads = await session.finish();
  const decoded = heads.decoded();
  if (decoded.text) finalText = decoded.text;
  const diagnosis = await client.diagnose();
  return {
    clipName: clip.name,
    finalText,
    diagnosis,
    modelVersion: model.version,
  };
}
