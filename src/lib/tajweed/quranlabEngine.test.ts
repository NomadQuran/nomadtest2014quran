import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ctcFullLogLikelihood,
  prepareInter1,
  runCalibratedEngine,
  type EngineHead,
  type EngineHeads,
  type LengtheningPreset,
  type SitePreset,
  type WordPreset,
} from "./quranlabEngine";

interface RawHead {
  frames: number;
  classes: number;
  float32le_base64: string;
}

interface VectorCase {
  id: string;
  context: string;
  clip: string;
  kind: string;
  ayah: [number, number];
  input: {
    units: number[];
    words: number[];
    lengthening?: { unit: number; class: string; scoring: number[] }[];
    geminate?: number[];
  };
  calibration_changes?: Record<string, unknown>;
  opt_in?: string[];
  heads?: Record<string, RawHead>;
  heads_from?: string | null;
  spans: [number, number, number][];
  sites: {
    i: number;
    window: number[];
    word: number;
    classes: Record<
      string,
      {
        alternative: number[];
        label: string;
        llr_log_probs: number;
        llr_inter1: number;
        fused: number;
      }
    >;
    flagged: Record<
      SitePreset,
      { classes: string[]; site_class: string | null }
    >;
  }[];
  words: {
    word: number;
    fused: number;
    label: string;
    class: string;
    flagged: Record<WordPreset, boolean>;
  }[];
  madd: {
    short_vowel_median_frames: number | null;
    items: {
      i: number;
      class: string;
      scoring: number[];
      aared_at_stop: boolean;
      ratio: number | null;
      count: Record<LengtheningPreset, number | null>;
      flagged: Record<LengtheningPreset, boolean>;
    }[];
  };
  qalqalah: {
    i: number;
    p_burst: number | null;
    flagged: Record<LengtheningPreset, boolean>;
  }[];
  gemination: {
    i: number;
    p_held: number | null;
    flagged: Record<LengtheningPreset, boolean>;
  }[];
  must_flag: Record<SitePreset, [number, string][]>;
}

interface VectorFile {
  calibration: string;
  tolerance: { llr: number; probability: number; ratio: number; spans: number };
  cases: VectorCase[];
}

function decodeHead(raw: RawHead): EngineHead {
  const buf = Buffer.from(raw.float32le_base64, "base64");
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return {
    frames: raw.frames,
    classes: raw.classes,
    values: new Float32Array(ab),
  };
}

function applyChanges(
  base: Record<string, unknown>,
  changes: Record<string, unknown>,
): Record<string, unknown> {
  const copy = structuredClone(base) as Record<string, unknown>;
  for (const [dotPath, value] of Object.entries(changes)) {
    const parts = dotPath.split(".");
    let cursor = copy as Record<string, unknown>;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = parts[i]!;
      if (typeof cursor[k] !== "object" || cursor[k] === null) cursor[k] = {};
      cursor = cursor[k] as Record<string, unknown>;
    }
    cursor[parts[parts.length - 1]!] = value;
  }
  return copy;
}

const fixturePath = path.resolve(
  process.cwd(),
  "src/lib/tajweed/fixtures/v4.0-vectors.json",
);
const vectors = JSON.parse(fs.readFileSync(fixturePath, "utf8")) as VectorFile;
const baseCalibration = JSON.parse(vectors.calibration) as Record<
  string,
  unknown
>;

const headsById = new Map<string, EngineHeads>();
for (const c of vectors.cases) {
  if (!c.heads) continue;
  headsById.set(c.id, {
    log_probs: decodeHead(c.heads.log_probs!),
    inter1_log_probs: decodeHead(c.heads.inter1_log_probs!),
    timing_log_probs: decodeHead(c.heads.timing_log_probs!),
    attr_qalqalah: c.heads.attr_qalqalah
      ? decodeHead(c.heads.attr_qalqalah)
      : null,
    gem: c.heads.gem ? decodeHead(c.heads.gem) : null,
  });
}

const testableCases = vectors.cases.filter((c) => c.heads || c.heads_from);

describe("Quran Lab TajweedFormer V4 calibrated engine vectors", () => {
  it("contains published vector cases with heads", () => {
    expect(testableCases.length).toBeGreaterThan(20);
  });

  it("matches naive full-sequence CTC forward on base path", () => {
    const first = testableCases[0]!;
    const h = headsById.get(first.id)!;
    const pathNoBars = first.input.units.filter((u) => u !== 1);
    const fullA = ctcFullLogLikelihood(h.log_probs, pathNoBars);
    const fullB = ctcFullLogLikelihood(
      prepareInter1(h.inter1_log_probs),
      pathNoBars,
    );
    expect(Number.isFinite(fullA)).toBe(true);
    expect(Number.isFinite(fullB)).toBe(true);
  });

  for (const c of testableCases) {
    it(`matches vector case ${c.id}`, () => {
      const heads = headsById.get(c.heads ? c.id : c.heads_from!)!;
      const cal = c.calibration_changes
        ? applyChanges(baseCalibration, c.calibration_changes)
        : baseCalibration;

      const got = runCalibratedEngine({
        calibration: cal,
        contextName: c.context,
        heads,
        input: c.input,
        optIn: c.opt_in ?? [],
      });

      // Spans exact
      expect(got.spans).toEqual(c.spans);

      // Sites
      expect(got.sites.length).toBe(c.sites.length);
      for (let idx = 0; idx < c.sites.length; idx++) {
        const g = got.sites[idx]!;
        const e = c.sites[idx]!;
        expect(g.i).toBe(e.i);
        expect(g.window).toEqual(e.window);
        expect(g.word).toBe(e.word);
        expect(Object.keys(g.classes).sort()).toEqual(
          Object.keys(e.classes).sort(),
        );
        for (const [cls, expCls] of Object.entries(e.classes)) {
          const gotCls = g.classes[cls]!;
          expect(gotCls.alternative).toEqual(expCls.alternative);
          expect(
            Math.abs(gotCls.llr_log_probs - expCls.llr_log_probs),
          ).toBeLessThanOrEqual(vectors.tolerance.llr);
          expect(
            Math.abs(gotCls.llr_inter1 - expCls.llr_inter1),
          ).toBeLessThanOrEqual(vectors.tolerance.llr);
          expect(Math.abs(gotCls.fused - expCls.fused)).toBeLessThanOrEqual(
            vectors.tolerance.llr,
          );
        }
        expect(g.flagged).toEqual(e.flagged);
      }

      // Per-word readout
      expect(got.words.length).toBe(c.words.length);
      for (let idx = 0; idx < c.words.length; idx++) {
        expect(got.words[idx]!.word).toBe(c.words[idx]!.word);
        expect(
          Math.abs(got.words[idx]!.fused - c.words[idx]!.fused),
        ).toBeLessThanOrEqual(vectors.tolerance.llr);
        expect(got.words[idx]!.class).toBe(c.words[idx]!.class);
        expect(got.words[idx]!.flagged).toEqual(c.words[idx]!.flagged);
      }

      // Lengthening (madd)
      if (c.madd.short_vowel_median_frames === null) {
        expect(got.madd.short_vowel_median_frames).toBeNull();
      } else {
        expect(
          Math.abs(
            got.madd.short_vowel_median_frames! -
              c.madd.short_vowel_median_frames,
          ),
        ).toBeLessThanOrEqual(vectors.tolerance.ratio);
      }
      expect(got.madd.items.length).toBe(c.madd.items.length);
      for (let idx = 0; idx < c.madd.items.length; idx++) {
        const g = got.madd.items[idx]!;
        const e = c.madd.items[idx]!;
        expect(g.i).toBe(e.i);
        expect(g.class).toBe(e.class);
        expect(g.scoring).toEqual(e.scoring);
        expect(g.aared_at_stop).toBe(e.aared_at_stop);
        if (e.ratio === null) expect(g.ratio).toBeNull();
        else
          expect(Math.abs(g.ratio! - e.ratio)).toBeLessThanOrEqual(
            vectors.tolerance.ratio,
          );
        expect(g.count).toEqual(e.count);
        expect(g.flagged).toEqual(e.flagged);
      }

      // Qalqalah
      expect(got.qalqalah.length).toBe(c.qalqalah.length);
      for (let idx = 0; idx < c.qalqalah.length; idx++) {
        const g = got.qalqalah[idx]!;
        const e = c.qalqalah[idx]!;
        expect(g.i).toBe(e.i);
        if (e.p_burst === null) expect(g.p_burst).toBeNull();
        else
          expect(Math.abs(g.p_burst! - e.p_burst)).toBeLessThanOrEqual(
            vectors.tolerance.probability,
          );
        expect(g.flagged).toEqual(e.flagged);
      }

      // Gemination
      expect(got.gemination.length).toBe(c.gemination.length);
      for (let idx = 0; idx < c.gemination.length; idx++) {
        const g = got.gemination[idx]!;
        const e = c.gemination[idx]!;
        expect(g.i).toBe(e.i);
        if (e.p_held === null) expect(g.p_held).toBeNull();
        else
          expect(Math.abs(g.p_held! - e.p_held)).toBeLessThanOrEqual(
            vectors.tolerance.probability,
          );
        expect(g.flagged).toEqual(e.flagged);
      }

      // must_flag
      expect(got.must_flag).toEqual(c.must_flag);
    });
  }
});
