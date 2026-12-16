/**
 * HakkaAtlas — Shared TypeScript Contract
 *
 * Mirrors Section 2 (Static Data Schema) and Section 3 (Shared Interface Contract)
 * of WP3_CONTRACT.md verbatim.
 */
import type { MutableRefObject } from "react";

/* ------------------------------------------------------------------ */
/*  Primitives & enums                                                 */
/* ------------------------------------------------------------------ */

export type Lang = "zh" | "en";
export type BasemapStyle = "editorial" | "modern";
export type AtlasMode = "char" | "isogloss" | "phylogeny" | "diachrony" | "surprisal";
export type DisplayScheme = "ipa" | "hpp" | "ipa_value";
export type CharSlot = "onset" | "rhyme" | "coda" | "tone" | "full";
export type CharScope = "all" | "core_taiwan" | "islands" | "she";
export type DistanceMetric = "clad" | "phon";
export type DialectTier = "standard" | "core" | "taiwan" | "mcpdict";
export type RegionPresetKey = "all" | "homeland" | "meihui" | "taiwan" | "islands" | "nanyang";

/* ------------------------------------------------------------------ */
/*  2.1 atlas_manifest.json                                            */
/* ------------------------------------------------------------------ */

export interface AtlasManifest {
  version: string;
  dialects_total: number;
  dialects_modern: number;
  dialects_historical: number;
  mc_features_total: number;
  char_count_total: number;
  char_shards: number;
  island_attributions: number;
  diachronic_tests: number;
  qa_anomalies: number;
  substratum_candidates: number;
  surprisal_audit_rows: number;
}

/* ------------------------------------------------------------------ */
/*  2.2 dialects.json                                                  */
/* ------------------------------------------------------------------ */

export interface ToneSpec {
  name: string;
  value: string;
}

export interface DialectRecord {
  slug: string;
  cldf_id: string;
  name_trad: string;
  name_simp: string;
  tier: DialectTier;
  subgroup: string;
  subgroup_short: string;
  subgroup_en: string;
  location: string;
  province: string;
  lat: number;
  lon: number;
  is_island: boolean;
  is_dispersed: boolean;
  is_she: boolean;
  is_historical: boolean;
  year: number | null;
  tones: Record<string, ToneSpec>;
  char_count: number;
  word_count: number;
  license: string;
  reference: string;
  delta_clad: number | null;
  q_clad: number | null;
  delta_phon: number | null;
  q_phon: number | null;
  mds_clad: [number, number] | null;
  mds_phon: [number, number] | null;
}

/* ------------------------------------------------------------------ */
/*  2.3 char_index.json                                                */
/* ------------------------------------------------------------------ */

export interface FeaturedChar {
  char: string;
  tag_zh: string;
  tag_en: string;
  default_slot: CharSlot;
}

export interface CharIndexFile {
  shards: number;
  featured: FeaturedChar[];
  /** char -> [shard_hex ("00".."7f"), attested_dialect_count, mc_short_summary] */
  chars: Record<string, [string, number, string]>;
  simp_to_trad: Record<string, string>;
}

/* ------------------------------------------------------------------ */
/*  2.4 chars/{00..7f}.json                                            */
/* ------------------------------------------------------------------ */

/** Compact tuple: [hpp, ipa, onset, rhyme, coda, tone, mark] */
export type CompactReading = [string, string, string, string, string, string, string];

export interface MCPosSummary {
  mc_pos: string;
  initial: string;
  voicing: string;
  she: string;
  division: string;
  kaihe: string;
  tone: string;
}

export interface CharEntry {
  mc: MCPosSummary[];
  /** dialect_slug -> array of readings (ordered by seq; index 0 is primary) */
  r: Record<string, CompactReading[]>;
}

/** Result of resolving a user query through char_index + char shard lookup. */
export interface CharLookupResult {
  queryChar: string;
  resolvedChar: string;
  wasSimplified: boolean;
  entry: CharEntry | null;
}

/** Reverse lookup of characters by Middle Chinese position. */
export interface MCLookupPosition extends MCPosSummary {
  rhyme: string;
}

export interface MCLookupFile {
  chars: Record<string, MCLookupPosition[]>;
}

/**
 * One homophone group for one dialect:
 * [hpp, ipa, onset, rhyme, coda, tone, "字|字|…"].
 * The last field is a pipe-joined character list (no Hanzi contains "|").
 */
export type SoundGroup = [string, string, string, string, string, string, string];

export interface SoundLookupFile {
  dialects: Record<string, SoundGroup[]>;
}

/* ------------------------------------------------------------------ */
/*  2.5 mc_features.json                                               */
/* ------------------------------------------------------------------ */

export interface MCCodeSpec {
  code: string;
  name: string;
  description: string;
}

export type MCDomain = "initial" | "final" | "coda" | "tone" | "isogloss";

export interface MCFeatureSpec {
  id: string;
  name: string;
  domain: MCDomain;
  description: string;
  mc_condition: string;
  target_slot: string;
  codes: MCCodeSpec[];
  is_iconic: boolean;
}

/* ------------------------------------------------------------------ */
/*  2.6 mc_values.json                                                 */
/* ------------------------------------------------------------------ */

/** [state_code, dominant_reflex, support, total, ratio, secondary_reflex, entropy] */
export type CompactMCValue = [string, string, number, number, number, string, number];

export type MCValuesFile = Record<string, Record<string, CompactMCValue>>;

/* ------------------------------------------------------------------ */
/*  2.7 distances.json                                                 */
/* ------------------------------------------------------------------ */

export interface DistancesFile {
  slugs: string[];
  /** Upper-triangular row-major quantized integers (0..10000 => distance = val / 10000) */
  clad_upper: number[];
  phon_upper: number[];
  nearest_clad: Record<string, Array<[number, number]>>;
  nearest_phon: Record<string, Array<[number, number]>>;
}

/* ------------------------------------------------------------------ */
/*  2.8 islands.json                                                   */
/* ------------------------------------------------------------------ */

export interface HomelandCentroid {
  key: string;
  name_zh: string;
  name_en: string;
  lat: number;
  lon: number;
  color: string;
}

export interface IslandAttribution {
  slug: string;
  cldf_id: string;
  name_trad: string;
  location: string;
  lat: number;
  lon: number;
  is_strict_island: boolean;
  is_dispersed: boolean;
  migration_region: string;
  top1_homeland: string;
  top1_weight: number;
  top2_homeland: string;
  top2_weight: number;
  top1_bootstrap: number;
  nearest_homeland_slug: string;
  nearest_homeland_name: string;
  nearest_homeland_dist: number;
  homeland_lat: number;
  homeland_lon: number;
  displacement_km: number;
  founder_retention: number;
  contact_mandarin: number;
  contact_yue: number;
  contact_min: number;
  contact_composite: number;
  weights: Record<string, [number, number, number]>;
}

export interface MigrationStream {
  region: string;
  n: number;
  n_strict_islands: number;
  founder_retention_mean: number;
  contact_mandarin_mean: number;
  contact_yue_mean: number;
  contact_min_mean: number;
  displacement_km_median: number;
  dominant_homeland: string;
}

export interface IslandsFile {
  homelands: HomelandCentroid[];
  attributions: IslandAttribution[];
  streams: MigrationStream[];
}

/* ------------------------------------------------------------------ */
/*  2.9 diachrony.json                                                 */
/* ------------------------------------------------------------------ */

export interface DiachronicAxisPoint {
  slug: string;
  label_zh: string;
  label_en: string;
  year: number;
  lat: number;
  lon: number;
}

export interface DiachronicAxisMeta {
  axis: "A1" | "A2" | "A3";
  title_zh: string;
  title_en: string;
  span_years: string;
  points: DiachronicAxisPoint[];
  summary_zh: string;
  summary_en: string;
}

export interface DiachronicShiftRow {
  axis: "A1" | "A2" | "A3";
  span_id: string;
  span_label: string;
  year1: number;
  year2: number;
  primary_span: boolean;
  variable: string;
  variable_label: string;
  family: string;
  n_chars: number;
  old_rate: number;
  new_rate: number;
  delta_pp: number;
  old_ci: [number, number];
  new_ci: [number, number];
  holm_q: number | null;
  sig_holm: boolean;
  transcription_sensitive: boolean;
  n_innovated: number;
  n_reverted: number;
}

export interface ChangedCharExample {
  char: string;
  axis: "A1" | "A2" | "A3";
  variable: string;
  old_bipa: string;
  new_bipa: string;
  hakka_freq: number | null;
  mc_pos: string;
}

export interface LexicalDiffusionRow {
  axis: string;
  span_id: string;
  variable: string;
  n_chars: number;
  beta_freq: number | null;
  p_value: number | null;
  direction: string;
}

export interface DiachronyFile {
  axes: DiachronicAxisMeta[];
  shifts: DiachronicShiftRow[];
  examples: ChangedCharExample[];
  diffusion: LexicalDiffusionRow[];
}

/* ------------------------------------------------------------------ */
/*  2.10 surprisal.json                                                */
/* ------------------------------------------------------------------ */

export interface QAAnomalyRow {
  candidate_id: string;
  dialect_slug: string;
  tsv_file: string;
  line_no: number;
  char: string;
  raw_cell: string;
  bug_category: string;
  evidence_summary: string;
  suggested_fix: string;
  confidence: string;
}

export type Q2Stratum =
  | "native"
  | "mandarin_modern"
  | "mandarin_historical"
  | "mandarin_unattested_hist";

export interface SubstratumRow {
  rank: number;
  char: string;
  mc_pos: string;
  n_dialects: number;
  shared_reflex: string;
  mc_expected: string;
  mean_mc_surp: number;
  mean_peer_surp: number;
  global_share: number;
  dialect_slugs: string[];
  example_ipa: string;
  mandarin_pinyin: string;
  diff_dims: string;
  mandarin_match_dims: string;
  hist_1860_1926_ipa: string;
  hist_char_attested?: boolean;
  hist_attested_irregular: boolean;
  stratum: Q2Stratum;
}

export interface Top500AuditRow {
  rank: number;
  dialect_slug: string;
  dialect_name: string;
  tier_label: string;
  char: string;
  raw_ipa: string;
  mc_pos: string;
  surp_mc: number;
  surp_peer: number;
  surp_comb: number;
  peer_agreement: number;
  consensus_ipa: string;
  observed_syllable: string;
  mc_expected_syllable: string;
  quadrant: string;
  subtype: string;
  evidence: string;
}

export interface SurprisalFile {
  qa_rows: QAAnomalyRow[];
  substratum: SubstratumRow[];
  top500: Top500AuditRow[];
  dialect_qa_counts: Record<string, number>;
  dialect_substratum_counts: Record<string, number>;
}

/* ------------------------------------------------------------------ */
/*  Section 3 — Shared Component Interfaces                            */
/* ------------------------------------------------------------------ */

export interface MapPointDatum {
  slug: string;
  lat: number;
  lon: number;
  color: string;
  radius?: number;
  /** Higher = drawn and hit-tested first when map markers overlap (dialect tier tie-breaker). */
  priority?: number;
  opacity?: number;
  strokeColor?: string;
  strokeWidth?: number;
  label?: string;
  categoryKey?: string;
  tooltipTitle: string;
  tooltipSubtitle?: string;
  tooltipBadge?: string;
  tooltipValue?: string;
  tooltipExtra?: string;
  isHighlighted?: boolean;
}

export interface MapArcDatum {
  id: string;
  from: [number, number]; // [lon, lat]
  to: [number, number]; // [lon, lat]
  color: string;
  width?: number;
  opacity?: number;
  label?: string;
}

export interface MapPolygonDatum {
  id: string;
  coordinates: Array<[number, number]>; // ring [lon, lat]
  fillColor: string;
  strokeColor: string;
  label?: string;
}

export interface AtlasMapHandle {
  exportPng: (title: string) => void;
  flyTo: (lon: number, lat: number, zoom: number) => void;
}

export interface AtlasMapProps {
  points: MapPointDatum[];
  arcs?: MapArcDatum[];
  polygons?: MapPolygonDatum[];
  selectedSlug?: string | null;
  hoveredSlug?: string | null;
  pinnedSlugs?: string[];
  basemap: BasemapStyle;
  showPlaceLabels?: boolean;
  onShowPlaceLabelsChange?: (show: boolean) => void;
  /** "reading": labels are character readings; "place": dialect place names. */
  pointLabelKind?: "place" | "reading";
  lang: Lang;
  flyToTarget?: { lon: number; lat: number; zoom: number; seq: number } | null;
  onSelectDialect?: (slug: string) => void;
  onHoverDialect?: (slug: string | null) => void;
  mapRefHandle?: MutableRefObject<AtlasMapHandle | null>;
  compact?: boolean;
  /** Safe horizontal insets (px) so camera bar, zoom controls & tooltips never collide with floating rails/inspector. */
  leftOffsetPx?: number;
  rightOffsetPx?: number;
  hideCameraBar?: boolean;
  /** Phone layout (< 768px): top scrollable camera pills, compact attribution & sheet-aware controls. */
  isMobile?: boolean;
  /** Vertical clearance (px) above the collapsed mobile peek bar for the zoom stack. */
  bottomOffsetPx?: number;
  /** Vertical offset (px) from the top for the mobile attribution pill (clears mobile overlays). */
  topOffsetPx?: number;
}

export interface ToneContourChartProps {
  tones: Record<string, ToneSpec>;
  compact?: boolean;
  lang?: Lang;
}

export interface StackedSegment {
  key: string;
  label: string;
  value: number;
  color: string;
  sublabel?: string;
}

export interface StackedBarProps {
  segments: StackedSegment[];
  activeKey?: string | null;
  onSelect?: (key: string | null) => void;
  height?: number;
}
