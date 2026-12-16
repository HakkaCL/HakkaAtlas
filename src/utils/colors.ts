/**
 * HakkaAtlas — Mineral Cartographic Palette & Color Utilities
 *
 * Every categorical hue is drawn from the 10 bespoke mineral pigments of the
 * "Archival Scholarly Cartography" visual system (no neon / rainbow colors).
 */
import type { CompactReading, DisplayScheme, Q2Stratum, ToneSpec } from "../types/atlas";

/* ------------------------------------------------------------------ */
/*  Canonical palettes (WP3_CONTRACT §1)                               */
/* ------------------------------------------------------------------ */

/** 10 bespoke mineral pigments — NEVER use rainbow/neon colors. */
export const CATEGORICAL_PALETTE: string[] = [
  "#B83B28",
  "#244C6E",
  "#2A7B68",
  "#C48324",
  "#6E4B7E",
  "#3C7A9E",
  "#9E5138",
  "#5C7D36",
  "#B35A7A",
  "#6C737E",
];

/** Continuous distance ramp (closest → most distant). */
export const DISTANCE_RAMP: string[] = [
  "#1F5A58",
  "#4A8E7F",
  "#A8C49B",
  "#E6D39A",
  "#DE9B52",
  "#C25634",
  "#7D2322",
];

/** Sentinel key for the aggregated tail bucket produced by assignCategoryColors. */
export const OTHER_BUCKET_KEY = "__OTHER__";
/** Neutral warm-stone pigment used for the "其他 / Other" bucket. */
export const OTHER_BUCKET_COLOR = "#6C737E";
/** Label of the aggregated tail bucket (bilingual, matching the contract). */
export const OTHER_BUCKET_LABEL = "其他 / Other";

/**
 * Subgroup colors — keyed by canonical Traditional short name, full subgroup
 * name and English label so callers can index with whichever field they hold.
 */
export const SUBGROUP_COLORS: Record<string, string> = {
  // short Traditional labels (DialectRecord.subgroup_short)
  梅惠小片: "#B83B28",
  汀州片: "#244C6E",
  龍華小片: "#C48324",
  雩信片: "#2A7B68",
  寧龍片: "#3C7A9E",
  銅桂片: "#9E5138",
  粵北片: "#6E4B7E",
  粵西片: "#5C7D36",
  海陸片: "#B35A7A",
  方言島: "#6C737E",
  畲話: "#8C6239",
  // full canonical labels (DialectRecord.subgroup)
  "客家話－粵臺片－梅惠小片": "#B83B28",
  "客家話－汀州片": "#244C6E",
  "客家話－粵臺片－龍華小片": "#C48324",
  "客家話－雩信片": "#2A7B68",
  "客家話－寧龍片": "#3C7A9E",
  "客家話－銅桂片": "#9E5138",
  "客家話－粵北片": "#6E4B7E",
  "客家話－粵西片": "#5C7D36",
  "客家話－海陸片": "#B35A7A",
  "客家話－方言島": "#6C737E",
  "客家話－畲話": "#8C6239",
  // English labels (DialectRecord.subgroup_en)
  Meihui: "#B83B28",
  Tingzhou: "#244C6E",
  Longhua: "#C48324",
  Yuxin: "#2A7B68",
  Ninglong: "#3C7A9E",
  Tonggui: "#9E5138",
  Yuebei: "#6E4B7E",
  Yuexi: "#5C7D36",
  Hailu: "#B35A7A",
  Island: "#6C737E",
  She: "#8C6239",
};

export const DEFAULT_SUBGROUP_COLOR = "#6C737E";

/** Four-quadrant QA colors (contract-exact keys). */
export const QUADRANT_COLORS: Record<string, string> = {
  Q1_BUG: "#B83B28",
  Q2_SUBSTRATUM: "#2A7B68",
  Q3_CONVERGENT: "#C48324",
  NORMAL: "#8E97A4",
};

/** Q2 pan-Hakka irregular strata — three mineral pigments plus slate quarantine. */
export const Q2_STRATUM_COLORS: Record<Q2Stratum, string> = {
  native: "#2A7B68",                  // malachite — pan-Hakka native / archaic
  mandarin_modern: "#C48324",         // ochre — modern Putonghua source hypothesis
  mandarin_historical: "#244C6E",     // indigo — historical Guanhua / Mandarin-aligned
  mandarin_unattested_hist: "#6B7280", // muted slate — quarantined, historically unattested
};

/** Resolve a Q2 stratum to its pigment (fallback: native malachite). */
export function q2StratumColor(stratum: Q2Stratum | string | null | undefined): string {
  if (stratum && stratum in Q2_STRATUM_COLORS) {
    return Q2_STRATUM_COLORS[stratum as Q2Stratum];
  }
  return "#2A7B68";
}

/** Resolve any quadrant label (including dataset aliases) to its mineral color. */
export function quadrantColor(quadrant: string | null | undefined): string {
  if (!quadrant) return QUADRANT_COLORS.NORMAL;
  if (quadrant in QUADRANT_COLORS) return QUADRANT_COLORS[quadrant];
  if (quadrant.startsWith("Q1")) return QUADRANT_COLORS.Q1_BUG;
  if (quadrant.startsWith("Q2")) return QUADRANT_COLORS.Q2_SUBSTRATUM;
  if (quadrant.startsWith("Q3")) return QUADRANT_COLORS.Q3_CONVERGENT;
  return QUADRANT_COLORS.NORMAL;
}

/** Resolve subgroup color from any of the subgroup label fields. */
export function subgroupColor(dialect: {
  subgroup_short?: string;
  subgroup?: string;
  subgroup_en?: string;
}): string {
  return (
    SUBGROUP_COLORS[dialect.subgroup_short ?? ""] ??
    SUBGROUP_COLORS[dialect.subgroup ?? ""] ??
    SUBGROUP_COLORS[dialect.subgroup_en ?? ""] ??
    DEFAULT_SUBGROUP_COLOR
  );
}

/* ------------------------------------------------------------------ */
/*  Hex / RGB primitives                                               */
/* ------------------------------------------------------------------ */

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const n = Number.parseInt(h.slice(0, 6), 16);
  if (!Number.isFinite(n)) return [108, 115, 126];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

export function mixHex(a: string, b: string, t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return rgbToHex(r1 + (r2 - r1) * u, g1 + (g2 - g1) * u, b1 + (b2 - b1) * u);
}

/* ------------------------------------------------------------------ */
/*  Continuous distance ramp interpolation                             */
/* ------------------------------------------------------------------ */

/**
 * Smooth RGB interpolation along the 7-stop DISTANCE_RAMP.
 * `dist` is normalized/clamped against [minD, maxD].
 */
export function interpolateDistanceColor(dist: number, minD = 0, maxD = 1): string {
  const span = maxD - minD;
  let t: number;
  if (!Number.isFinite(dist)) {
    t = 0;
  } else if (!Number.isFinite(span) || span <= 0) {
    t = 0;
  } else {
    t = (dist - minD) / span;
  }
  t = Math.max(0, Math.min(1, t));

  const n = DISTANCE_RAMP.length;
  const scaled = t * (n - 1);
  const idx = Math.min(n - 2, Math.floor(scaled));
  const frac = scaled - idx;
  const [r1, g1, b1] = hexToRgb(DISTANCE_RAMP[idx]);
  const [r2, g2, b2] = hexToRgb(DISTANCE_RAMP[idx + 1]);
  return rgbToHex(r1 + (r2 - r1) * frac, g1 + (g2 - g1) * frac, b1 + (b2 - b1) * frac);
}

/* ------------------------------------------------------------------ */
/*  Categorical bucketing (top 9 + Other)                              */
/* ------------------------------------------------------------------ */

export interface CategoryLegendItem {
  key: string;
  label: string;
  count: number;
  color: string;
}

export interface CategoryColorResult {
  colorMap: Map<string, string>;
  legend: CategoryLegendItem[];
}

/**
 * Assign mineral pigments to the `maxBuckets` (default 9) most frequent distinct
 * values, pooling the long tail into an "其他 / Other" bucket in #6C737E.
 */
export function assignCategoryColors(
  counts: Array<[string, number]>,
  maxBuckets = 9,
): CategoryColorResult {
  const cap = Math.max(1, Math.min(maxBuckets, CATEGORICAL_PALETTE.length));
  const sorted = counts
    .filter(([, count]) => Number.isFinite(count) && count > 0)
    .slice()
    .sort((a, b) => b[1] - a[1]);

  const colorMap = new Map<string, string>();
  const legend: CategoryLegendItem[] = [];

  if (sorted.length === 0) return { colorMap, legend };

  const top = sorted.slice(0, cap);
  const tail = sorted.slice(cap);

  top.forEach(([key, count], i) => {
    const color = CATEGORICAL_PALETTE[i];
    colorMap.set(key, color);
    legend.push({
      key,
      label: key === "" ? "∅" : key,
      count,
      color,
    });
  });

  if (tail.length > 0) {
    let tailCount = 0;
    for (const [key, count] of tail) {
      colorMap.set(key, OTHER_BUCKET_COLOR);
      tailCount += count;
    }
    legend.push({
      key: OTHER_BUCKET_KEY,
      label: OTHER_BUCKET_LABEL,
      count: tailCount,
      color: OTHER_BUCKET_COLOR,
    });
  }

  return { colorMap, legend };
}

/* ------------------------------------------------------------------ */
/*  IPA / H++ / Chao tone formatting                                   */
/* ------------------------------------------------------------------ */

const SUPERSCRIPT_MAP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
};

/** Convert ASCII digits (e.g. Chao "213") to Unicode superscripts ("²¹³"). */
export function toSuperscript(value: string): string {
  let out = "";
  for (const ch of value) {
    out += SUPERSCRIPT_MAP[ch] ?? ch;
  }
  return out;
}

/** Format a Chao tone value string (e.g. "31") as superscripts when numeric. */
export function formatChaoValue(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (!/^[0-5]+$/.test(trimmed)) return trimmed;
  return toSuperscript(trimmed);
}

/** Format a tone-class digit (e.g. "2") as its superscript Chao value ("¹¹"). */
export function formatToneClass(tone: string, tones: Record<string, ToneSpec>): string {
  const spec = tones[tone];
  const value = spec?.value?.trim();
  if (value && /^[0-5]+$/.test(value)) return toSuperscript(value);
  return tone === "∅" || tone === "" ? "" : tone;
}

/**
 * Format a compact reading tuple [hpp, ipa, onset, rhyme, coda, tone, mark]
 * for the chosen display scheme.
 *
 * - `ipa`: bare IPA syllable (`"ŋ̍2"`)
 * - `hpp`: Hakka Phonetic Plus ASCII orthography (`"ng2"`)
 * - `ipa_value`: IPA with the tone-class digit replaced by superscript Chao
 *   pitch values resolved from the dialect's `tones` inventory (`"ŋ̍¹¹"`).
 */
export function formatReadingByScheme(
  reading: CompactReading,
  scheme: DisplayScheme,
  tones: Record<string, ToneSpec>,
): string {
  const [hpp, ipa, , , , tone] = reading;
  if (scheme === "hpp") return hpp ?? "";
  if (scheme === "ipa") return ipa ?? "";

  // scheme === "ipa_value"
  const spec = tones[tone];
  const value = spec?.value?.trim();
  if (!tone || tone === "∅" || !value || !/^[0-5]+$/.test(value)) return ipa ?? "";

  let stem = ipa ?? "";
  if (tone && stem.endsWith(tone)) {
    stem = stem.slice(0, -tone.length);
  } else if (!/\d$/.test(stem)) {
    // Tone class is not encoded as a trailing digit (rare irregular notation):
    // leave the IPA untouched rather than corrupting it.
    return ipa ?? "";
  } else {
    stem = stem.replace(/\d+$/, "");
  }
  return `${stem}${toSuperscript(value)}`;
}

/**
 * Format a reading for a map-point label. The active scheme wins; if that
 * transcription is unavailable for a rare reading, fall back to the other
 * one (H++ preferred) instead of dropping the label entirely.
 */
export function formatReadingLabel(
  reading: CompactReading,
  scheme: DisplayScheme,
  tones: Record<string, ToneSpec>,
): string {
  const shown = formatReadingByScheme(reading, scheme, tones).trim();
  if (shown) return shown;
  const fallback = scheme === "hpp" ? reading[1] : reading[0];
  return (fallback || reading[1] || reading[0] || "").trim();
}

/* ------------------------------------------------------------------ */
/*  H++ syllable slot splitter (mirrors PyHakka canonical H++ grammar) */
/* ------------------------------------------------------------------ */

const HPP_ONSETS_ORDERED = [
  "zh", "ch", "sh", "rh", "ng", "nj", "ny", "bb", "dd", "gg", "gh",
  "zz", "jj", "hh", "sl", "th",
  "b", "p", "m", "f", "v", "d", "t", "n", "l", "r",
  "g", "k", "h", "z", "c", "s", "j", "q", "x", "'",
] as const;

const HPP_SYLLABIC = new Set(["ng", "nj", "m", "n", "v", "l"]);
const HPP_TONE_RE = /([0-9]+(?:[a-c]|\*[0-9]*)?)$/;
const HPP_VOWEL_RE = /[aeiouy]/;
const HPP_SINGLE_CODAS = new Set(["m", "n", "b", "d", "g", "h"]);

export interface HppSlots {
  onset: string;
  rhyme: string;
  coda: string;
  tone: string;
}

/**
 * Split a canonical ASCII H++ syllable (e.g. `"hag7"`, `"ng2"`, `"hiunnh7"`,
 * `"njieen2"`) into `(onset, rhyme, coda, tone)` using `"∅"` for zero onset
 * or open coda, matching the IPA slot convention.
 */
export function splitHppSlots(rawHpp: string): HppSlots {
  const first = (rawHpp ?? "").trim().split(/\s+/)[0]?.split("~")[0] ?? "";
  if (!first) return { onset: "∅", rhyme: "∅", coda: "∅", tone: "∅" };

  const toneMatch = HPP_TONE_RE.exec(first);
  const tone = toneMatch ? toneMatch[1] : "∅";
  const base = toneMatch ? first.slice(0, toneMatch.index) : first;
  if (!base) return { onset: "∅", rhyme: "∅", coda: "∅", tone };

  if (HPP_SYLLABIC.has(base)) {
    return { onset: "∅", rhyme: base, coda: "∅", tone };
  }

  let onset = "∅";
  let rhyme = base;
  for (const cand of HPP_ONSETS_ORDERED) {
    if (base.startsWith(cand) && base.length > cand.length) {
      const rem = base.slice(cand.length);
      if (
        HPP_VOWEL_RE.test(rem) ||
        HPP_SYLLABIC.has(rem) ||
        (rem.endsWith("h") && HPP_SYLLABIC.has(rem.slice(0, -1)))
      ) {
        onset = cand;
        rhyme = rem;
        break;
      }
    }
  }

  let coda = "∅";
  if (rhyme.endsWith("nnh") && rhyme.length > 3) {
    coda = "h";
  } else if (rhyme.endsWith("nn") && rhyme.length > 2) {
    coda = "∅";
  } else if (
    rhyme.endsWith("ng") &&
    rhyme.length > 2 &&
    HPP_VOWEL_RE.test(rhyme.slice(0, -2))
  ) {
    coda = "ng";
  } else if (rhyme.length > 1 && HPP_SINGLE_CODAS.has(rhyme[rhyme.length - 1])) {
    const pref = rhyme.slice(0, -1);
    if (HPP_VOWEL_RE.test(pref) || HPP_SYLLABIC.has(pref)) {
      coda = rhyme[rhyme.length - 1];
    }
  }

  return { onset, rhyme, coda, tone };
}
