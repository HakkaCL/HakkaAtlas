/**
 * HakkaAtlas — Memoized Static Data Loader
 *
 * All fetches use relative `./data/...` URLs so the atlas works identically at
 * the domain root (`/`) and beneath a GitHub Pages repository subpath.
 */
import type {
  AtlasManifest,
  CharEntry,
  CharIndexFile,
  CharLookupResult,
  CompactReading,
  DiachronyFile,
  DialectRecord,
  DistanceMetric,
  DistancesFile,
  IslandsFile,
  MCFeatureSpec,
  MCLookupFile,
  MCValuesFile,
  SoundLookupFile,
  SurprisalFile,
} from "../types/atlas";

const DATA_ROOT = "./data";

async function fetchJson<T>(relativePath: string): Promise<T> {
  const url = `${DATA_ROOT}/${relativePath}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HakkaAtlas data request failed (${res.status} ${res.statusText}): ${url}`);
  }
  return (await res.json()) as T;
}

/* ------------------------------------------------------------------ */
/*  Memoized document loaders                                         */
/* ------------------------------------------------------------------ */

let manifestPromise: Promise<AtlasManifest> | null = null;
let dialectsPromise: Promise<DialectRecord[]> | null = null;
let charIndexPromise: Promise<CharIndexFile> | null = null;
let mcFeaturesPromise: Promise<MCFeatureSpec[]> | null = null;
let mcValuesPromise: Promise<MCValuesFile> | null = null;
let distancesPromise: Promise<DistancesFile> | null = null;
let islandsPromise: Promise<IslandsFile> | null = null;
let diachronyPromise: Promise<DiachronyFile> | null = null;
let surprisalPromise: Promise<SurprisalFile> | null = null;
let mcLookupPromise: Promise<MCLookupFile> | null = null;
let soundLookupPromise: Promise<SoundLookupFile> | null = null;

const shardPromises = new Map<string, Promise<Record<string, CharEntry>>>();

export function loadManifest(): Promise<AtlasManifest> {
  if (!manifestPromise) manifestPromise = fetchJson<AtlasManifest>("atlas_manifest.json");
  return manifestPromise;
}

export function loadDialects(): Promise<DialectRecord[]> {
  if (!dialectsPromise) dialectsPromise = fetchJson<DialectRecord[]>("dialects.json");
  return dialectsPromise;
}

export function loadCharIndex(): Promise<CharIndexFile> {
  if (!charIndexPromise) charIndexPromise = fetchJson<CharIndexFile>("char_index.json");
  return charIndexPromise;
}

/** Shard index for a Hanzi: `ord(ch) % 128` formatted as two lowercase hex digits. */
export function charShardHex(ch: string): string {
  const cp = ch.codePointAt(0);
  if (cp === undefined) return "00";
  return (cp % 128).toString(16).padStart(2, "0");
}

export function loadCharShard(shardHex: string): Promise<Record<string, CharEntry>> {
  const hex = shardHex.trim().toLowerCase().padStart(2, "0");
  if (!/^[0-9a-f]{2}$/.test(hex)) {
    return Promise.reject(new Error(`Invalid character shard id: ${shardHex}`));
  }
  let p = shardPromises.get(hex);
  if (!p) {
    p = fetchJson<Record<string, CharEntry>>(`chars/${hex}.json`);
    shardPromises.set(hex, p);
  }
  return p;
}

/**
 * Resolve a user-typed character (simplified or traditional) to its attested
 * traditional form and full character entry.
 */
export async function lookupCharData(inputChar: string): Promise<CharLookupResult> {
  const queryChar = Array.from(inputChar.trim())[0] ?? "";
  if (!queryChar) {
    return { queryChar: "", resolvedChar: "", wasSimplified: false, entry: null };
  }

  const index = await loadCharIndex();
  const has = (ch: string): boolean => Object.prototype.hasOwnProperty.call(index.chars, ch);

  let resolvedChar = queryChar;
  // Prefer the canonical traditional headword whenever the input is a
  // simplified character listed in simp_to_trad (even if a low-coverage
  // simplified entry also exists in the corpus index).
  const mapped = index.simp_to_trad[queryChar];
  if (mapped && mapped !== queryChar && (has(mapped) || !has(queryChar))) {
    resolvedChar = mapped;
  } else if (!has(queryChar)) {
    const fallback = index.simp_to_trad[queryChar];
    if (fallback) resolvedChar = fallback;
  }
  const wasSimplified = resolvedChar !== queryChar;
  const meta = index.chars[resolvedChar];
  if (!meta) {
    return { queryChar, resolvedChar, wasSimplified, entry: null };
  }

  const shard = await loadCharShard(meta[0]);
  const entry = Object.prototype.hasOwnProperty.call(shard, resolvedChar)
    ? shard[resolvedChar]
    : null;
  return { queryChar, resolvedChar, wasSimplified, entry };
}

export function loadMCFeatures(): Promise<MCFeatureSpec[]> {
  if (!mcFeaturesPromise) mcFeaturesPromise = fetchJson<MCFeatureSpec[]>("mc_features.json");
  return mcFeaturesPromise;
}

/** Lazily loaded reverse-lookup index for 中古地位查字. */
export function loadMCLookup(): Promise<MCLookupFile> {
  if (!mcLookupPromise) mcLookupPromise = fetchJson<MCLookupFile>("mc_lookup.json");
  return mcLookupPromise;
}

/** Lazily loaded single-dialect homophone index for 同音字查字. */
export function loadSoundLookup(): Promise<SoundLookupFile> {
  if (!soundLookupPromise) soundLookupPromise = fetchJson<SoundLookupFile>("sound_lookup.json");
  return soundLookupPromise;
}

export function loadMCValues(): Promise<MCValuesFile> {
  if (!mcValuesPromise) mcValuesPromise = fetchJson<MCValuesFile>("mc_values.json");
  return mcValuesPromise;
}

export function loadDistances(): Promise<DistancesFile> {
  if (!distancesPromise) distancesPromise = fetchJson<DistancesFile>("distances.json");
  return distancesPromise;
}

export function loadIslands(): Promise<IslandsFile> {
  if (!islandsPromise) islandsPromise = fetchJson<IslandsFile>("islands.json");
  return islandsPromise;
}

export function loadDiachrony(): Promise<DiachronyFile> {
  if (!diachronyPromise) diachronyPromise = fetchJson<DiachronyFile>("diachrony.json");
  return diachronyPromise;
}

export function loadSurprisal(): Promise<SurprisalFile> {
  if (!surprisalPromise) surprisalPromise = fetchJson<SurprisalFile>("surprisal.json");
  return surprisalPromise;
}

/* ------------------------------------------------------------------ */
/*  Pairwise dialectometry distance decoding                           */
/* ------------------------------------------------------------------ */

const slugIndexCache = new WeakMap<DistancesFile, Map<string, number>>();

function getSlugIndex(distances: DistancesFile): Map<string, number> {
  let idxMap = slugIndexCache.get(distances);
  if (!idxMap) {
    idxMap = new Map<string, number>();
    distances.slugs.forEach((slug, i) => idxMap!.set(slug, i));
    slugIndexCache.set(distances, idxMap);
  }
  return idxMap;
}

/**
 * Decode a pairwise distance from the upper-triangular row-major matrix in
 * `distances.json`. Returns `null` when either slug is not part of the 225
 * modern varieties; identical slugs yield 0.
 */
export function getPairwiseDistance(
  distances: DistancesFile,
  slugA: string,
  slugB: string,
  metric: DistanceMetric = "clad",
): number | null {
  if (slugA === slugB) {
    const idxMap = getSlugIndex(distances);
    return idxMap.has(slugA) ? 0 : null;
  }
  const idxMap = getSlugIndex(distances);
  const a = idxMap.get(slugA);
  const b = idxMap.get(slugB);
  if (a === undefined || b === undefined) return null;

  const i = Math.min(a, b);
  const j = Math.max(a, b);
  const n = distances.slugs.length;
  const rowStart = i * (2 * n - i - 1) / 2;
  const offset = rowStart + (j - i - 1);
  const upper = metric === "phon" ? distances.phon_upper : distances.clad_upper;
  const quantized = upper[offset];
  if (quantized === undefined) return null;
  return quantized / 10000;
}

/** Convenience helper: primary reading of a dialect for a character entry. */
export function primaryReading(entry: CharEntry | null, slug: string): CompactReading | null {
  if (!entry) return null;
  const readings = entry.r[slug];
  if (!readings || readings.length === 0) return null;
  return readings[0];
}
