import type {
  CharIndexFile,
  MCLookupFile,
  MCLookupPosition,
  SoundGroup,
} from "../types/atlas";

/** How the character-map search box resolves its query. */
export type CharLookupMode = "char" | "mc" | "sound";

/** One-shot request from the dialect inspector to open a homophone search. */
export interface SoundLookupSeed {
  slug: string;
  query: string;
  seq: number;
}

export interface MCFilters {
  initial?: string;
  voicing?: string;
  she?: string;
  rhyme?: string;
  division?: string;
  kaihe?: string;
  tone?: string;
}

export type MCFilterField = keyof MCFilters;

/**
 * The source data leaves 開合 empty for rhymes that do not distinguish it
 * (e.g. 東韻).  A normal empty <option> means "any", so use a sentinel to
 * let the UI filter for those unspecified cases explicitly.
 */
export const MC_KAIHE_BLANK = "__blank__";

export interface MCFacets {
  initial: string[];
  voicing: string[];
  she: string[];
  rhyme: string[];
  division: string[];
  kaihe: string[];
  tone: string[];
}

export interface MCMatch {
  char: string;
  /** The MC positions that satisfy the active filters. */
  entries: MCLookupPosition[];
  /** Number of dialect readings recorded for this character in char_index. */
  attested: number;
}

const INITIAL_ORDER = [
  "幫", "滂", "並", "明",
  "端", "透", "定", "泥", "來",
  "知", "徹", "澄", "孃",
  "見", "溪", "羣", "疑",
  "精", "清", "從", "心", "邪",
  "莊", "初", "崇", "生", "俟",
  "章", "昌", "常", "書", "船", "日",
  "影", "曉", "匣", "云", "以",
];
const SHE_ORDER = ["通", "江", "止", "遇", "蟹", "臻", "山", "效", "果", "假", "宕", "梗", "曾", "流", "深", "咸"];
const DIVISION_ORDER = ["一", "二", "三", "四"];
const TONE_ORDER = ["平", "上", "去", "入"];
const VOICING_ORDER = ["全清", "次清", "全濁", "次濁"];

function orderBy(values: Set<string>, order: string[]): string[] {
  const rank = new Map(order.map((value, index) => [value, index]));
  return [...values].sort((a, b) => {
    const ra = rank.get(a) ?? order.length;
    const rb = rank.get(b) ?? order.length;
    return ra - rb || a.localeCompare(b, "zh");
  });
}

export function countActiveMCFilters(filters: MCFilters): number {
  let count = 0;
  for (const value of Object.values(filters)) if (value) count += 1;
  return count;
}

export function mcPositionMatches(pos: MCLookupPosition, filters: MCFilters): boolean {
  if (filters.initial && pos.initial !== filters.initial) return false;
  if (filters.voicing && pos.voicing !== filters.voicing) return false;
  if (filters.she && pos.she !== filters.she) return false;
  if (filters.rhyme && pos.rhyme !== filters.rhyme) return false;
  if (filters.division && pos.division !== filters.division) return false;
  if (filters.tone && pos.tone !== filters.tone) return false;
  if (filters.kaihe) {
    const expected = filters.kaihe === MC_KAIHE_BLANK ? "" : filters.kaihe;
    if (pos.kaihe !== expected) return false;
  }
  return true;
}

export function getMCFacets(lookup: MCLookupFile): MCFacets {
  const initials = new Set<string>();
  const voicings = new Set<string>();
  const shes = new Set<string>();
  const rhymes = new Set<string>();
  const divisions = new Set<string>();
  const kaihes = new Set<string>();
  const tones = new Set<string>();
  for (const positions of Object.values(lookup.chars)) {
    for (const pos of positions) {
      initials.add(pos.initial);
      voicings.add(pos.voicing);
      shes.add(pos.she);
      rhymes.add(pos.rhyme);
      divisions.add(pos.division);
      if (pos.kaihe) kaihes.add(pos.kaihe);
      tones.add(pos.tone);
    }
  }
  return {
    initial: orderBy(initials, INITIAL_ORDER),
    voicing: orderBy(voicings, VOICING_ORDER),
    she: orderBy(shes, SHE_ORDER),
    rhyme: [...rhymes].sort((a, b) => a.localeCompare(b, "zh")),
    division: orderBy(divisions, DIVISION_ORDER),
    kaihe: orderBy(kaihes, ["開", "合"]),
    tone: orderBy(tones, TONE_ORDER),
  };
}

/**
 * Filter the MC lookup index.  No active filter intentionally returns an
 * empty set: the complete 14k-character index is not a useful result list.
 */
export function queryMCLookup(
  lookup: MCLookupFile | null,
  charIndex: CharIndexFile | null,
  filters: MCFilters,
): MCMatch[] {
  if (!lookup || countActiveMCFilters(filters) === 0) return [];
  const out: MCMatch[] = [];
  for (const [char, positions] of Object.entries(lookup.chars)) {
    const entries = positions.filter((pos) => mcPositionMatches(pos, filters));
    if (entries.length === 0) continue;
    out.push({
      char,
      entries,
      attested: charIndex?.chars[char]?.[1] ?? 0,
    });
  }
  out.sort((a, b) => b.attested - a.attested || a.char.localeCompare(b.char, "zh"));
  return out;
}

/* ------------------------------------------------------------------ */
/*  Single-dialect homophone lookup                                    */
/* ------------------------------------------------------------------ */

export interface SoundFilters {
  /** Free text matched against both IPA and H++ syllables. */
  query?: string;
  onset?: string;
  rhyme?: string;
  coda?: string;
  tone?: string;
}

export interface SoundGroupView {
  hpp: string;
  ipa: string;
  onset: string;
  rhyme: string;
  coda: string;
  tone: string;
  chars: string[];
}

export function parseSoundGroup(group: SoundGroup): SoundGroupView {
  return {
    hpp: group[0],
    ipa: group[1],
    onset: group[2],
    rhyme: group[3],
    coda: group[4],
    tone: group[5],
    chars: group[6] ? group[6].split("|") : [],
  };
}

export function normalizeSoundQuery(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, "");
}

/**
 * Check a syllable group against the query text (case-insensitive substring
 * over IPA or H++) and the optional onset / rhyme / coda / tone facets.
 */
export function soundGroupMatches(group: SoundGroup, filters: SoundFilters): boolean {
  const query = normalizeSoundQuery(filters.query);
  if (query && !group[0].toLowerCase().includes(query) && !group[1].toLowerCase().includes(query)) {
    return false;
  }
  if (filters.onset && group[2] !== filters.onset) return false;
  if (filters.rhyme && group[3] !== filters.rhyme) return false;
  if (filters.coda && group[4] !== filters.coda) return false;
  if (filters.tone && group[5] !== filters.tone) return false;
  return true;
}

export function countActiveSoundFilters(filters: SoundFilters): number {
  let count = normalizeSoundQuery(filters.query) ? 1 : 0;
  if (filters.onset) count += 1;
  if (filters.rhyme) count += 1;
  if (filters.coda) count += 1;
  if (filters.tone) count += 1;
  return count;
}

export function querySoundGroups(groups: SoundGroup[], filters: SoundFilters): SoundGroup[] {
  if (countActiveSoundFilters(filters) === 0) return [];
  // Filter the structured facets first, then apply the free-text syllable.
  // An exact IPA/H++ syllable match wins over substring matches: typing
  // "ng2" should find the 魚/吾/梧 group, not every syllable ending in "ng2".
  const facetMatches = groups.filter((group) =>
    soundGroupMatches(group, { ...filters, query: undefined }),
  );
  const query = normalizeSoundQuery(filters.query);
  if (!query) return facetMatches;
  const exact = facetMatches.filter(
    (group) => group[0].toLowerCase() === query || group[1].toLowerCase() === query,
  );
  if (exact.length > 0) return exact;
  return facetMatches.filter(
    (group) =>
      group[0].toLowerCase().includes(query) || group[1].toLowerCase().includes(query),
  );
}

export interface SoundFacets {
  onset: string[];
  rhyme: string[];
  coda: string[];
  tone: string[];
}

function byFrequency(values: Map<string, number>): string[] {
  return [...values.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh"))
    .map(([value]) => value);
}

export function getSoundFacets(groups: SoundGroup[]): SoundFacets {
  const onsets = new Map<string, number>();
  const rhymes = new Map<string, number>();
  const codas = new Map<string, number>();
  const tones = new Map<string, number>();
  for (const group of groups) {
    onsets.set(group[2], (onsets.get(group[2]) ?? 0) + 1);
    rhymes.set(group[3], (rhymes.get(group[3]) ?? 0) + 1);
    codas.set(group[4], (codas.get(group[4]) ?? 0) + 1);
    tones.set(group[5], (tones.get(group[5]) ?? 0) + 1);
  }
  return {
    onset: byFrequency(onsets),
    rhyme: byFrequency(rhymes),
    coda: byFrequency(codas),
    tone: [...tones.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
  };
}
