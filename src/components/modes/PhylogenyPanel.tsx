/**
 * PhylogenyPanel — Mode 3 left floating rail content.
 *
 * Sub-mode A · Focal Affinity: searchable focal dialect selector, cladistic /
 * phonetic metric toggle, Top-K geodesic affinity arc slider, continuous
 * mineral distance ramp legend, Holland (2002) δ & Gray (2010) Q-residual
 * badges, expandable MdsScatter card, and ranked Top-K nearest kin list.
 *
 * Sub-mode B · 82 Migration Islands & Founder Attribution (Paper E2): strict
 * island toggle, migration-stream filter pills, homeland-coloured migration
 * arcs toggle, NNLS-component legend and stream summary cards with median
 * displacement, founder retention and Mandarin/Yue/Min contact profiles.
 */
import { useMemo, useState } from "react";
import type { JSX } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  Compass,
  Crosshair,
  GitBranch,
  Info,
  Route,
  Search,
  Waves,
} from "lucide-react";
import type {
  DialectRecord,
  DistanceMetric,
  DistancesFile,
  HomelandCentroid,
  IslandAttribution,
  IslandsFile,
  Lang,
  MigrationStream,
} from "../../types/atlas";
import { pickLang, t } from "../../i18n/strings";
import {
  DISTANCE_RAMP,
  interpolateDistanceColor,
  subgroupColor,
} from "../../utils/colors";
import { getPairwiseDistance } from "../../data/loader";
import MdsScatter from "../viz/MdsScatter";
import StackedBar from "../viz/StackedBar";
import type { StackedSegment } from "../viz/StackedBar";

export type PhylogenySubMode = "affinity" | "islands";

export interface PhylogenyPanelProps {
  dialects: DialectRecord[];
  distances: DistancesFile;
  islands: IslandsFile;
  lang: Lang;
  subMode: PhylogenySubMode;
  onSubModeChange: (mode: PhylogenySubMode) => void;
  focalSlug: string;
  onFocalSlugChange: (slug: string) => void;
  metric: DistanceMetric;
  onMetricChange: (metric: DistanceMetric) => void;
  topK: number;
  onTopKChange: (k: number) => void;
  showMds: boolean;
  onShowMdsChange: (open: boolean) => void;
  strictOnly: boolean;
  onStrictOnlyChange: (strict: boolean) => void;
  islandRegion: string | null;
  onIslandRegionChange: (region: string | null) => void;
  showMigrationArcs: boolean;
  onShowMigrationArcsChange: (show: boolean) => void;
  selectedSlug: string | null;
  hoveredSlug: string | null;
  onSelectDialect: (slug: string) => void;
  onHoverDialect: (slug: string | null) => void;
  onFlyTo: (lon: number, lat: number, zoom?: number) => void;
}

const QUICK_FOCALS: Array<{ slug: string; zh: string; en: string }> = [
  { slug: "meixian", zh: "梅縣", en: "Meixian" },
  { slug: "changting", zh: "長汀", en: "Changting" },
  { slug: "huiyang", zh: "惠陽", en: "Huiyang" },
  { slug: "tw-sixian", zh: "臺灣四縣", en: "Taiwan Sixian" },
  { slug: "mcp:成都龍潭", zh: "成都龍潭", en: "Chengdu Longtan" },
  { slug: "mcp:武寧畬話", zh: "武寧畬話", en: "Wuning She" },
];

const REGION_EN: Record<string, string> = {
  Sichuan_Chongqing: "Sichuan–Chongqing",
  Guangxi: "Guangxi",
  Taiwan: "Taiwan",
  Southeast_Asia: "SE Asia",
  Hainan: "Hainan",
  Guangdong_West_Pearl: "W. Guangdong",
  Hunan_Jiangxi_Zhejiang_Shaanxi: "Hunan–Jiangxi–Zhejiang–Shaanxi",
  Guangdong_East_Enclave: "E. Guangdong enclave",
  Heartland: "Heartland",
  She: "She",
  All_targets: "All targets",
};

const CONTACT_COLORS = {
  mandarin: "#B83B28",
  yue: "#244C6E",
  min: "#2A7B68",
  other: "#D8D1C4",
} as const;

function regionLabel(region: string, lang: Lang): string {
  const ui = t(lang);
  if (lang === "en") return REGION_EN[region] ?? region.replace(/_/g, " ");
  return ui.migrationRegions[region] ?? region;
}

function contactSegments(stream: MigrationStream): StackedSegment[] {
  const m = Math.max(0, stream.contact_mandarin_mean);
  const y = Math.max(0, stream.contact_yue_mean);
  const n = Math.max(0, stream.contact_min_mean);
  const remainder = Math.max(0, 1 - (m + y + n));
  return [
    { key: "mandarin", label: "官話 Mandarin", value: m, color: CONTACT_COLORS.mandarin },
    { key: "yue", label: "粵 Yue", value: y, color: CONTACT_COLORS.yue },
    { key: "min", label: "閩 Min", value: n, color: CONTACT_COLORS.min },
    { key: "other", label: "其他 Other", value: remainder, color: CONTACT_COLORS.other },
  ];
}

function homelandColor(homelands: HomelandCentroid[], key: string): string {
  return homelands.find((h) => h.key === key)?.color ?? "#6C737E";
}

function homelandName(homelands: HomelandCentroid[], key: string, lang: Lang): string {
  const h = homelands.find((item) => item.key === key);
  if (!h) return key === "" ? "—" : key;
  return lang === "en" ? h.name_en : h.name_zh;
}

interface NeighborEntry {
  dialect: DialectRecord;
  dist: number;
}

export function PhylogenyPanel({
  dialects,
  distances,
  islands,
  lang,
  subMode,
  onSubModeChange,
  focalSlug,
  onFocalSlugChange,
  metric,
  onMetricChange,
  topK,
  onTopKChange,
  showMds,
  onShowMdsChange,
  strictOnly,
  onStrictOnlyChange,
  islandRegion,
  onIslandRegionChange,
  showMigrationArcs,
  onShowMigrationArcsChange,
  selectedSlug,
  hoveredSlug,
  onSelectDialect,
  onHoverDialect,
  onFlyTo,
}: PhylogenyPanelProps): JSX.Element {
  const ui = t(lang);
  const [query, setQuery] = useState("");

  const modernDialects = useMemo(
    () => dialects.filter((d) => !d.is_historical),
    [dialects]
  );
  const dialectBySlug = useMemo(() => {
    const map = new Map<string, DialectRecord>();
    for (const d of dialects) map.set(d.slug, d);
    return map;
  }, [dialects]);
  const modernBySlug = useMemo(() => {
    const map = new Map<string, DialectRecord>();
    for (const d of modernDialects) map.set(d.slug, d);
    return map;
  }, [modernDialects]);

  const focal =
    modernBySlug.get(focalSlug) ??
    dialectBySlug.get("meixian") ??
    modernDialects[0];

  const searchMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return modernDialects
      .filter((d) => {
        const haystack = `${d.name_trad} ${d.name_simp} ${d.slug} ${d.location} ${d.subgroup_short} ${d.subgroup_en}`.toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 10);
  }, [modernDialects, query]);

  const neighbors = useMemo<NeighborEntry[]>(() => {
    if (!focal || !distances.slugs.includes(focal.slug)) return [];
    const out: NeighborEntry[] = [];
    for (const d of modernDialects) {
      if (d.slug === focal.slug) continue;
      const dist = getPairwiseDistance(distances, focal.slug, d.slug, metric);
      if (dist === null) continue;
      out.push({ dialect: d, dist });
    }
    out.sort((a, b) => a.dist - b.dist || a.dialect.name_trad.localeCompare(b.dialect.name_trad));
    return out;
  }, [focal, modernDialects, distances, metric]);

  const topNeighbors = useMemo(() => neighbors.slice(0, topK), [neighbors, topK]);
  const rampMax = useMemo(() => {
    const m = topNeighbors.length > 0 ? topNeighbors[topNeighbors.length - 1].dist : 0;
    return m > 0 ? m : 1;
  }, [topNeighbors]);

  const focalDelta = focal
    ? metric === "clad"
      ? focal.delta_clad
      : focal.delta_phon
    : null;
  const focalQ = focal
    ? metric === "clad"
      ? focal.q_clad
      : focal.q_phon
    : null;

  const chooseFocal = (slug: string, fly = true): void => {
    onFocalSlugChange(slug);
    setQuery("");
    const target = modernBySlug.get(slug);
    if (fly && target) onFlyTo(target.lon, target.lat, 6.2);
  };

  /* ----------------------- Sub-mode B derived ----------------------- */

  const targetStreams = useMemo(
    () =>
      islands.streams
        .filter((s) => s.region !== "Heartland" && s.region !== "She" && s.region !== "All_targets")
        .slice()
        .sort((a, b) => b.n - a.n),
    [islands.streams]
  );
  const nonTargetStreams = useMemo(
    () => islands.streams.filter((s) => s.region === "Heartland" || s.region === "She"),
    [islands.streams]
  );

  const filteredAttributions = useMemo<IslandAttribution[]>(() => {
    return islands.attributions.filter((a) => {
      if (strictOnly && !a.is_strict_island) return false;
      if (islandRegion && a.migration_region !== islandRegion) return false;
      return true;
    });
  }, [islands.attributions, strictOnly, islandRegion]);

  const homelandCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of filteredAttributions) {
      counts.set(a.top1_homeland, (counts.get(a.top1_homeland) ?? 0) + 1);
    }
    return counts;
  }, [filteredAttributions]);

  const strictTotal = islands.attributions.filter((a) => a.is_strict_island).length;
  const totalAttributions = islands.attributions.length;
  const regionStreamCount = islands.streams.length;

  const handleSelectIsland = (a: IslandAttribution): void => {
    onSelectDialect(a.slug);
    const d = dialectBySlug.get(a.slug);
    onFlyTo(d?.lon ?? a.lon, d?.lat ?? a.lat, 6.8);
  };

  const toggleRegion = (region: string | null): void => {
    onIslandRegionChange(islandRegion === region ? null : region);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header & sub-mode switch */}
      <div className="shrink-0 border-b border-paper-border/80 px-3.5 pb-3 pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="atlas-eyebrow flex items-center gap-1.5 text-seal/90">
              <Compass size={12} strokeWidth={2} aria-hidden="true" />
              {pickLang(lang, "親緣計量與溯源", "Phylogeny & Attribution")}
            </div>
            <h2 className="mt-1 font-serif text-[17px] font-semibold leading-tight tracking-tight text-ink">
              {pickLang(lang, "親緣距離場與方言島", "Affinity Field & Islands")}
            </h2>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={pickLang(lang, "親緣模式", "Phylogeny sub-mode")}
          className="mt-2.5 grid grid-cols-2 gap-1 rounded-xl border border-paper-border bg-paper-warm/60 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subMode === "affinity"}
            onClick={() => onSubModeChange("affinity")}
            className={[
              "rounded-lg px-2 py-1.5 text-left leading-tight transition-all duration-150",
              subMode === "affinity"
                ? "bg-paper-elevated text-ink shadow-atlasSm"
                : "text-ink-muted hover:text-ink-secondary",
            ].join(" ")}
          >
            <span className="flex items-center gap-1 text-[11.5px] font-semibold">
              <GitBranch
                size={11}
                className={subMode === "affinity" ? "text-seal" : "text-ink-muted"}
                aria-hidden="true"
              />
              {pickLang(lang, "親緣距離場", "Focal Affinity")}
            </span>
            <span className="mt-0.5 block pl-4 text-[9px] opacity-75">
              {pickLang(lang, "焦點方言 · 最近 K 親緣", "Focal dialect · Top-K kin")}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === "islands"}
            onClick={() => onSubModeChange("islands")}
            className={[
              "rounded-lg px-2 py-1.5 text-left leading-tight transition-all duration-150",
              subMode === "islands"
                ? "bg-paper-elevated text-ink shadow-atlasSm"
                : "text-ink-muted hover:text-ink-secondary",
            ].join(" ")}
          >
            <span className="flex items-center gap-1 text-[11.5px] font-semibold">
              <Waves
                size={11}
                className={subMode === "islands" ? "text-malachite" : "text-ink-muted"}
                aria-hidden="true"
              />
              {pickLang(lang, "方言島溯源", "82 Islands")}
            </span>
            <span className="mt-0.5 block pl-4 text-[9px] opacity-75">
              {pickLang(lang, "6 個 Top-1 祖源 · 遷徙支流", "6 top-1 homelands · migration streams")}
            </span>
          </button>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="atlas-scroll min-h-0 flex-1 overflow-y-auto px-3.5 pb-5 pt-3">
        {subMode === "affinity" ? (
          <div className="space-y-3">
            {/* Focal selector */}
            <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3 shadow-atlasSm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="atlas-eyebrow">
                    {pickLang(lang, "焦點方言", "Focal variety")}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3 className="font-serif text-[19px] font-semibold leading-tight text-ink">
                      {focal ? focal.name_trad : "—"}
                    </h3>
                    {focal && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-medium text-paper-elevated"
                        style={{ backgroundColor: subgroupColor(focal) }}
                      >
                        {lang === "en" ? focal.subgroup_en : focal.subgroup_short}
                      </span>
                    )}
                  </div>
                  {focal && (
                    <div className="mt-0.5 truncate font-mono text-[9px] text-ink-muted">
                      {focal.slug} · {focal.location}
                    </div>
                  )}
                </div>
                {focal && (
                  <button
                    type="button"
                    onClick={() => onFlyTo(focal.lon, focal.lat, 6.2)}
                    title={pickLang(lang, "飛往焦點方言", "Fly to focal variety")}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-paper-border bg-paper/70 text-ink-secondary transition hover:border-seal/40 hover:text-seal"
                  >
                    <Crosshair size={13} strokeWidth={1.9} aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Search input */}
              <div className="relative mt-2.5">
                <Search
                  size={13}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && searchMatches.length > 0) {
                      event.preventDefault();
                      chooseFocal(searchMatches[0].slug);
                    }
                    if (event.key === "Escape") setQuery("");
                  }}
                  placeholder={pickLang(
                    lang,
                    "搜尋方言（名稱、代碼或地點）…",
                    "Search dialects (name, slug, place)…"
                  )}
                  aria-label={pickLang(lang, "搜尋焦點方言", "Search focal dialect")}
                  className="atlas-input py-1.5 pr-7 text-[12px]"
                  style={{ paddingLeft: 28 }}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label={ui.common.clear}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[13px] leading-none text-ink-muted hover:text-ink"
                  >
                    ×
                  </button>
                )}
              </div>

              {query.trim() !== "" && (
                <div className="atlas-scroll mt-1.5 max-h-[168px] overflow-y-auto rounded-lg border border-paper-border bg-paper/70">
                  {searchMatches.length === 0 ? (
                    <div className="px-2.5 py-2 text-[11px] text-ink-muted">
                      {pickLang(lang, "找不到符合的現代方言點", "No matching modern varieties")}
                    </div>
                  ) : (
                    searchMatches.map((d) => {
                      const dist = focal
                        ? getPairwiseDistance(distances, focal.slug, d.slug, metric)
                        : null;
                      return (
                        <button
                          key={d.slug}
                          type="button"
                          onClick={() => chooseFocal(d.slug)}
                          className="flex w-full items-center justify-between gap-2 border-b border-paper-border/50 px-2.5 py-1.5 text-left last:border-b-0 hover:bg-paper-warm/70"
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span
                              className="inline-block h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: subgroupColor(d) }}
                            />
                            <span className="truncate font-serif text-[12px] font-medium text-ink">
                              {d.name_trad}
                            </span>
                            <span className="truncate text-[9.5px] text-ink-muted">
                              {lang === "en" ? d.subgroup_en : d.subgroup_short}
                            </span>
                          </span>
                          {dist !== null && (
                            <span className="shrink-0 font-ipa text-[10px] tabular-nums text-ink-secondary">
                              {dist.toFixed(3)}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {/* Quick chips */}
              <div className="mt-2.5 flex flex-wrap gap-1">
                {QUICK_FOCALS.map((chip) => {
                  const exists = modernBySlug.has(chip.slug);
                  if (!exists) return null;
                  const active = focal?.slug === chip.slug;
                  return (
                    <button
                      key={chip.slug}
                      type="button"
                      onClick={() => chooseFocal(chip.slug)}
                      aria-pressed={active}
                      className={[
                        "rounded-full border px-2 py-0.5 text-[10px] font-medium leading-tight transition-all duration-150",
                        active
                          ? "border-seal/45 bg-seal-soft/75 text-seal"
                          : "border-paper-border bg-paper/70 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                      ].join(" ")}
                    >
                      {lang === "en" ? chip.en : chip.zh}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Metric toggle + Top-K slider */}
            <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3 shadow-atlasSm">
              <div className="atlas-eyebrow">
                {pickLang(lang, "距離度量", "Distance metric")}
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-paper-border bg-paper-warm/60 p-1">
                {(
                  [
                    {
                      key: "clad" as const,
                      zh: "96 特徵分支距離",
                      en: "Cladistic distance",
                      subZh: "Cladistic",
                      subEn: "96 MC features",
                    },
                    {
                      key: "phon" as const,
                      zh: "CLTS 語音距離",
                      en: "Phonetic distance",
                      subZh: "Phonetic",
                      subEn: "CLTS alignment",
                    },
                  ]
                ).map((opt) => {
                  const active = metric === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onMetricChange(opt.key)}
                      aria-pressed={active}
                      className={[
                        "rounded-md px-2 py-1.5 text-left leading-tight transition-all duration-150",
                        active
                          ? "bg-paper-elevated text-ink shadow-atlasSm"
                          : "text-ink-muted hover:text-ink-secondary",
                      ].join(" ")}
                    >
                      <span className="block text-[11px] font-semibold">
                        {lang === "en" ? opt.en : opt.zh}
                      </span>
                      <span className="mt-0.5 block font-mono text-[8.5px] uppercase tracking-wide opacity-70">
                        {lang === "en" ? opt.subEn : opt.subZh}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="phylo-topk"
                    className="text-[10.5px] font-medium text-ink-secondary"
                  >
                    {pickLang(lang, "親緣弧線 Top-K", "Affinity arcs Top-K")}
                  </label>
                  <span className="rounded-full bg-paper-warm px-2 py-0.5 font-ipa text-[10.5px] font-semibold tabular-nums text-ink">
                    K = {topK}
                  </span>
                </div>
                <input
                  id="phylo-topk"
                  type="range"
                  min={3}
                  max={15}
                  step={1}
                  value={topK}
                  onChange={(event) => onTopKChange(Number.parseInt(event.target.value, 10))}
                  aria-label={pickLang(lang, "最近親緣弧線數量 K", "Number of nearest affinity arcs K")}
                  className="mt-1.5 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-paper-border accent-seal"
                />
                <div className="mt-1 flex justify-between font-mono text-[8.5px] text-ink-muted">
                  <span>3</span>
                  <span>6</span>
                  <span>9</span>
                  <span>12</span>
                  <span>15</span>
                </div>
              </div>
            </section>

            {/* Focal δ & Q badges */}
            <section className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-paper-border bg-paper-elevated/90 p-2.5">
                <div className="text-[9px] font-medium text-ink-muted">
                  {metric === "clad"
                    ? ui.inspector.deltaClad
                    : ui.inspector.deltaPhon}
                </div>
                <div className="mt-0.5 font-ipa text-[17px] font-semibold leading-none tabular-nums text-ink">
                  {focalDelta !== null ? focalDelta.toFixed(4) : "—"}
                </div>
                <div className="mt-1 text-[8.5px] text-ink-muted">
                  Holland (2002) δ ·{" "}
                  {pickLang(
                    lang,
                    "四元組樹狀性（愈高愈網狀）",
                    "quartet treelikeness (higher = reticulate)"
                  )}
                </div>
              </div>
              <div className="rounded-xl border border-paper-border bg-paper-elevated/90 p-2.5">
                <div className="text-[9px] font-medium text-ink-muted">
                  {metric === "clad" ? ui.inspector.qClad : ui.inspector.qPhon}
                </div>
                <div className="mt-0.5 font-ipa text-[17px] font-semibold leading-none tabular-nums text-ink">
                  {focalQ !== null ? focalQ.toFixed(4) : "—"}
                </div>
                <div className="mt-1 text-[8.5px] text-ink-muted">
                  Gray (2010) Q-residual ·{" "}
                  {pickLang(
                    lang,
                    "平均歸一四點殘差（愈高愈網狀）",
                    "mean-1-rescaled four-point residual (higher = reticulate)"
                  )}
                </div>
              </div>
            </section>

            {/* Expansion: inline MDS scatter */}
            <section className="overflow-hidden rounded-xl border border-paper-border bg-paper-elevated/90 shadow-atlasSm">
              <button
                type="button"
                onClick={() => onShowMdsChange(!showMds)}
                aria-expanded={showMds}
                className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-paper-warm/40"
              >
                <span className="flex items-center gap-1.5">
                  <span className="grid h-5 w-5 place-items-center rounded bg-indigoAtlas-soft text-indigoAtlas">
                    <Compass size={11} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-[11.5px] font-semibold text-ink">
                      {pickLang(lang, "MDS 二維親緣投影", "2-D MDS affinity projection")}
                    </span>
                    <span className="block text-[9px] text-ink-muted">
                      {pickLang(lang, "225 現代點 · 與地圖即時同步", "225 modern varieties · synced with map")}
                    </span>
                  </span>
                </span>
                <ChevronDown
                  size={14}
                  className={[
                    "text-ink-muted transition-transform duration-200",
                    showMds ? "rotate-180" : "",
                  ].join(" ")}
                  aria-hidden="true"
                />
              </button>
              {showMds && (
                <div className="border-t border-paper-border/70 px-2.5 pb-2.5 pt-2">
                  <MdsScatter
                    dialects={dialects}
                    metric={metric}
                    focalSlug={focal?.slug ?? focalSlug}
                    selectedSlug={selectedSlug}
                    hoveredSlug={hoveredSlug}
                    onSelectDialect={onSelectDialect}
                    onHoverDialect={onHoverDialect}
                    lang={lang}
                    height={238}
                  />
                </div>
              )}
            </section>

            {/* Continuous distance ramp legend */}
            <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3">
              <div className="flex items-center justify-between text-[9.5px] text-ink-muted">
                <span className="inline-flex items-center gap-1 font-medium text-ink-secondary">
                  <Info size={10} aria-hidden="true" />
                  {pickLang(lang, "親緣距離色階", "Affinity distance ramp")}
                </span>
                <span className="font-ipa tabular-nums">
                  {metric === "clad" ? ui.phylogeny.metricClad : ui.phylogeny.metricPhon}
                </span>
              </div>
              <div
                className="mt-1.5 h-2.5 w-full rounded-full"
                style={{
                  background: `linear-gradient(90deg, ${DISTANCE_RAMP.join(", ")})`,
                }}
                aria-hidden="true"
              />
              <div className="mt-1 flex items-center justify-between font-ipa text-[9.5px] tabular-nums text-ink-muted">
                <span>0.00 {ui.phylogeny.rampClosest}</span>
                <span>
                  {rampMax.toFixed(2)} {pickLang(lang, "最遠", "farthest")}
                </span>
              </div>
            </section>

            {/* Ranked Top-K closest kin list */}
            <section>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="atlas-eyebrow">
                  {pickLang(lang, `最近親緣 Top ${topNeighbors.length}`, `Nearest kin · Top ${topNeighbors.length}`)}
                </div>
                <span className="font-mono text-[8.5px] uppercase tracking-wide text-ink-muted">
                  {metric === "clad" ? "Cladistic" : "Phonetic"}
                </span>
              </div>
              {topNeighbors.length === 0 ? (
                <div className="rounded-xl border border-dashed border-paper-border bg-paper-elevated/70 px-3 py-4 text-center text-[11px] text-ink-muted">
                  {ui.inspector.kinEmpty}
                </div>
              ) : (
                <ol className="space-y-1">
                  {topNeighbors.map((item, index) => {
                    const d = item.dialect;
                    const color = interpolateDistanceColor(item.dist, 0, rampMax);
                    const barPct = Math.max(4, Math.min(100, (item.dist / rampMax) * 100));
                    const isHovered = hoveredSlug === d.slug;
                    const isSelected = selectedSlug === d.slug;
                    return (
                      <li
                        key={d.slug}
                        onMouseEnter={() => onHoverDialect(d.slug)}
                        onMouseLeave={() =>
                          onHoverDialect(null)
                        }
                      >
                        <div
                          className={[
                            "group flex items-center gap-1 rounded-lg border px-1.5 py-1.5 transition-all duration-150",
                            isSelected
                              ? "border-seal/45 bg-seal-soft/30"
                              : isHovered
                                ? "border-paper-borderStrong bg-paper-warm/70"
                                : "border-transparent hover:border-paper-border hover:bg-paper-warm/50",
                          ].join(" ")}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectDialect(d.slug);
                              onFlyTo(d.lon, d.lat, 7);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                            title={pickLang(
                              lang,
                              `檢視 ${d.name_trad}（${d.subgroup_short}）`,
                              `Inspect ${d.name_trad}`
                            )}
                          >
                            <span className="w-4 shrink-0 text-right font-mono text-[9px] tabular-nums text-ink-muted">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <span
                              className="h-6 w-1 shrink-0 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="flex items-baseline justify-between gap-1.5">
                                <span className="truncate font-serif text-[12.5px] font-semibold text-ink">
                                  {d.name_trad}
                                </span>
                                <span className="shrink-0 font-ipa text-[11px] font-semibold tabular-nums text-ink-secondary">
                                  {item.dist.toFixed(4)}
                                </span>
                              </span>
                              <span className="mt-0.5 flex items-center gap-1.5">
                                <span className="shrink-0 text-[8.5px] text-ink-muted">
                                  {lang === "en" ? d.subgroup_en : d.subgroup_short}
                                </span>
                                <span className="h-1 flex-1 overflow-hidden rounded-full bg-paper-warm">
                                  <span
                                    className="block h-full rounded-full"
                                    style={{ width: `${barPct}%`, backgroundColor: color }}
                                  />
                                </span>
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              chooseFocal(d.slug, true);
                            }}
                            title={pickLang(lang, "設為親緣焦點", "Set as focal variety")}
                            aria-label={pickLang(lang, `將 ${d.name_trad} 設為親緣焦點`, `Set ${d.name_trad} as focal`)}
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink-muted opacity-0 transition hover:bg-paper-elevated hover:text-seal focus-visible:opacity-100 group-hover:opacity-100"
                          >
                            <Crosshair size={12} strokeWidth={1.9} aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-paper-warm/50 px-2 py-1.5 text-[9.5px] leading-relaxed text-ink-muted">
                <ArrowUpRight size={11} className="mt-0.5 shrink-0" aria-hidden="true" />
                {pickLang(
                  lang,
                  "點擊任何親緣方言可檢視詳情並飛往地圖位置；點擊右上角準星可將其在親緣場中設為新焦點。",
                  "Click any kin to inspect and fly to it; click the crosshair to re-centre the affinity field on it."
                )}
              </p>
            </section>
          </div>
        ) : (
          /* ============================================================ */
          /* Sub-mode B — 82 migration islands & founder attribution       */
          /* ============================================================ */
          <div className="space-y-3">
            {/* Strict vs all toggle */}
            <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3 shadow-atlasSm">
              <div className="flex items-center justify-between gap-2">
                <div className="atlas-eyebrow">
                  {pickLang(lang, "方言島範圍", "Island scope")}
                </div>
                <span className="font-ipa text-[9.5px] tabular-nums text-ink-muted">
                  {filteredAttributions.length} / {totalAttributions}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-paper-border bg-paper-warm/60 p-1">
                <button
                  type="button"
                  onClick={() => onStrictOnlyChange(true)}
                  aria-pressed={strictOnly}
                  className={[
                    "rounded-md px-2 py-1.5 text-left leading-tight transition-all duration-150",
                    strictOnly
                      ? "bg-paper-elevated text-ink shadow-atlasSm"
                      : "text-ink-muted hover:text-ink-secondary",
                  ].join(" ")}
                >
                  <span className="block text-[11px] font-semibold">
                    {pickLang(lang, `僅 ${strictTotal} 嚴格方言島`, `Strict ${strictTotal} islands`)}
                  </span>
                  <span className="mt-0.5 block font-mono text-[8.5px] opacity-70">
                    {pickLang(lang, "Strict islands", "is_island = true")}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onStrictOnlyChange(false)}
                  aria-pressed={!strictOnly}
                  className={[
                    "rounded-md px-2 py-1.5 text-left leading-tight transition-all duration-150",
                    !strictOnly
                      ? "bg-paper-elevated text-ink shadow-atlasSm"
                      : "text-ink-muted hover:text-ink-secondary",
                  ].join(" ")}
                >
                  <span className="block text-[11px] font-semibold">
                    {pickLang(lang, `全部 ${totalAttributions} 遷徙擴散點`, `All ${totalAttributions} dispersed`)}
                  </span>
                  <span className="mt-0.5 block font-mono text-[8.5px] opacity-70">
                    {pickLang(lang, "All attribution targets", "Paper E2 full set")}
                  </span>
                </button>
              </div>
            </section>

            {/* Migration stream filter pills */}
            <section>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="atlas-eyebrow">
                  {pickLang(lang, "遷徙支流 · Migration stream", "Migration stream")}
                </div>
                {islandRegion && (
                  <button
                    type="button"
                    onClick={() => onIslandRegionChange(null)}
                    className="text-[9.5px] font-medium text-seal hover:underline"
                  >
                    {pickLang(lang, "清除支流篩選", "Clear stream filter")}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => onIslandRegionChange(null)}
                  aria-pressed={islandRegion === null}
                  className={[
                    "rounded-full border px-2 py-0.5 text-[10px] font-medium leading-tight transition-all duration-150",
                    islandRegion === null
                      ? "border-seal/50 bg-seal text-paper-elevated"
                      : "border-paper-border bg-paper-elevated/80 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                  ].join(" ")}
                >
                  {pickLang(lang, `全部 ${regionStreamCount} 支流`, `All ${regionStreamCount} streams`)}
                  <span className="ml-1 font-ipa text-[9px] tabular-nums opacity-75">
                    {totalAttributions}
                  </span>
                </button>
                {targetStreams.map((stream) => {
                  const active = islandRegion === stream.region;
                  return (
                    <button
                      key={stream.region}
                      type="button"
                      onClick={() => toggleRegion(stream.region)}
                      aria-pressed={active}
                      title={`${t("zh").migrationRegions[stream.region] ?? stream.region} · ${REGION_EN[stream.region] ?? stream.region}`}
                      className={[
                        "rounded-full border px-2 py-0.5 text-[10px] font-medium leading-tight transition-all duration-150",
                        active
                          ? "border-seal/50 bg-seal text-paper-elevated"
                          : "border-paper-border bg-paper-elevated/80 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                      ].join(" ")}
                    >
                      {regionLabel(stream.region, lang)}
                      <span className="ml-1 font-ipa text-[9px] tabular-nums opacity-75">
                        {stream.n}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Migration arcs toggle + NNLS-component legend */}
            <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3">
              <button
                type="button"
                onClick={() => onShowMigrationArcsChange(!showMigrationArcs)}
                aria-pressed={showMigrationArcs}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <span className="flex items-center gap-1.5">
                  <Route
                    size={12}
                    className={showMigrationArcs ? "text-seal" : "text-ink-muted"}
                    aria-hidden="true"
                  />
                  <span className="text-[11px] font-semibold text-ink">
                    {pickLang(lang, "顯示溯源遷徙弧線", "Show migration arcs")}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={[
                    "relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-200",
                    showMigrationArcs ? "bg-seal" : "bg-paper-border",
                  ].join(" ")}
                >
                  <span
                    className={[
                      "inline-block h-3 w-3 rounded-full bg-paper-elevated shadow-sm transition-transform duration-200",
                      showMigrationArcs ? "translate-x-3.5" : "translate-x-0.5",
                    ].join(" ")}
                  />
                </span>
              </button>

              <div className="mt-2.5 border-t border-paper-border/70 pt-2.5">
                <div className="atlas-eyebrow mb-1.5">
                  {pickLang(lang, "NNLS 祖源成分（7）", "NNLS admixture components (7)")}
                  <span className="ml-1 font-sans text-[8.5px] font-normal normal-case tracking-normal text-ink-muted">
                    {pickLang(lang, "· 數字為 Top-1 歸屬數", "· number = top-1 assignments")}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                  {islands.homelands.map((h) => (
                    <div
                      key={h.key}
                      className="flex items-center justify-between gap-1.5 text-[10px]"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-white/30"
                          style={{ backgroundColor: h.color }}
                        />
                        <span className="truncate text-ink-secondary">
                          {lang === "en" ? h.name_en : h.name_zh}
                        </span>
                      </span>
                      <span className="shrink-0 font-ipa text-[9.5px] tabular-nums text-ink-muted">
                        {homelandCounts.get(h.key) ?? 0}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-1.5 text-[9px] leading-snug text-ink-muted">
                  {pickLang(
                    lang,
                    "數字為目前篩選下的 Top-1 歸屬數；7 個候選成分都在 NNLS 基底中，Top-1 為 0 不等於權重為 0。",
                    "Numbers are top-1 assignments under the current filter; all seven candidate components stay in the NNLS basis, and zero top-1 does not mean zero weight."
                  )}
                </p>
              </div>
            </section>

            {/* Filtered attributions preview / empty notice */}
            {filteredAttributions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-paper-border bg-paper-elevated/70 px-3 py-4 text-center text-[11px] leading-relaxed text-ink-muted">
                {pickLang(
                  lang,
                  "此支流在「僅嚴格方言島」條件下沒有符合的方言島（例如臺灣六腔均屬擴散型）。請切換至全部 82 遷徙點。",
                  "No strict islands match this stream under the strict filter (e.g. all six Taiwan varieties are dispersed). Switch to all 82 targets."
                )}
              </div>
            ) : (
              <section>
                <div className="mb-1.5 flex items-center justify-between">
                  <div className="atlas-eyebrow">
                    {pickLang(
                      lang,
                      `方言島點位（${filteredAttributions.length}）`,
                      `Attributed varieties (${filteredAttributions.length})`
                    )}
                  </div>
                  <span className="text-[9px] text-ink-muted">
                    {pickLang(lang, "點擊飛往", "Click to fly")}
                  </span>
                </div>
                <div className="atlas-scroll max-h-[178px] space-y-1 overflow-y-auto pr-0.5">
                  {filteredAttributions
                    .slice()
                    .sort((a, b) => b.displacement_km - a.displacement_km)
                    .map((a) => {
                      const color = homelandColor(islands.homelands, a.top1_homeland);
                      const isHovered = hoveredSlug === a.slug;
                      const isSelected = selectedSlug === a.slug;
                      return (
                        <button
                          key={a.slug}
                          type="button"
                          onClick={() => handleSelectIsland(a)}
                          onMouseEnter={() => onHoverDialect(a.slug)}
                          onMouseLeave={() => onHoverDialect(null)}
                          className={[
                            "flex w-full items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-left transition-all duration-150",
                            isSelected
                              ? "border-seal/45 bg-seal-soft/30"
                              : isHovered
                                ? "border-paper-borderStrong bg-paper-warm/70"
                                : "border-transparent hover:border-paper-border hover:bg-paper-warm/50",
                          ].join(" ")}
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span
                              className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span className="truncate font-serif text-[12px] font-semibold text-ink">
                              {a.name_trad}
                            </span>
                            <span className="shrink-0 rounded-full bg-paper-warm px-1.5 py-[1px] text-[8px] text-ink-muted">
                              {a.is_strict_island
                                ? pickLang(lang, "嚴格島", "strict")
                                : pickLang(lang, "擴散點", "dispersed")}
                            </span>
                          </span>
                          <span className="shrink-0 font-ipa text-[10px] tabular-nums text-ink-secondary">
                            {Math.round(a.displacement_km).toLocaleString("en-US")} km
                          </span>
                        </button>
                      );
                    })}
                </div>
              </section>
            )}

            {/* Stream summary cards */}
            <section>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="atlas-eyebrow">
                  {pickLang(lang, "遷徙支流摘要 · Paper E2", "Migration stream summaries · Paper E2")}
                </div>
                <span className="text-[9px] text-ink-muted">
                  {pickLang(lang, "點擊卡片篩選", "Click card to filter")}
                </span>
              </div>

              {/* Shared contact legend */}
              <div className="mb-2 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-lg bg-paper-warm/45 px-2 py-1 text-[9px] text-ink-muted">
                <span className="font-medium text-ink-secondary">
                  {pickLang(lang, "接觸剖面", "Contact")}
                </span>
                {(
                  [
                    ["mandarin", pickLang(lang, "官話", "Mandarin")],
                    ["yue", pickLang(lang, "粵語", "Yue")],
                    ["min", pickLang(lang, "閩語", "Min")],
                    ["other", pickLang(lang, "其他", "Other")],
                  ] as const
                ).map(([key, label]) => (
                  <span key={key} className="inline-flex items-center gap-1">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: CONTACT_COLORS[key] }}
                    />
                    {label}
                  </span>
                ))}
              </div>

              <div className="space-y-2">
                {targetStreams.map((stream) => {
                  const active = islandRegion === stream.region;
                  const domColor = stream.dominant_homeland
                    ? homelandColor(islands.homelands, stream.dominant_homeland)
                    : "#C8BFB0";
                  const domName = stream.dominant_homeland
                    ? homelandName(islands.homelands, stream.dominant_homeland, lang)
                    : "—";
                  const shownCount = islands.attributions.filter((a) => {
                    if (a.migration_region !== stream.region) return false;
                    if (strictOnly && !a.is_strict_island) return false;
                    return true;
                  }).length;
                  return (
                    <button
                      key={stream.region}
                      type="button"
                      onClick={() => toggleRegion(stream.region)}
                      aria-pressed={active}
                      className={[
                        "block w-full rounded-xl border p-3 text-left shadow-atlasSm transition-all duration-150",
                        active
                          ? "border-seal/50 bg-seal-soft/25 ring-1 ring-seal/15"
                          : "border-paper-border bg-paper-elevated/90 hover:border-paper-borderStrong hover:bg-paper-elevated",
                      ].join(" ")}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-serif text-[13.5px] font-semibold leading-tight text-ink">
                            {regionLabel(stream.region, lang)}
                          </div>
                          <div className="mt-0.5 font-mono text-[8.5px] uppercase tracking-wide text-ink-muted">
                            {REGION_EN[stream.region] ?? stream.region} · {stream.n}{" "}
                            {pickLang(lang, "點", "pts")} ({stream.n_strict_islands}{" "}
                            {pickLang(lang, "嚴格", "strict")})
                            {strictOnly && shownCount !== stream.n_strict_islands
                              ? ` · ${pickLang(lang, "篩選後", "shown")} ${shownCount}`
                              : ""}
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-paper-border bg-paper/70 px-1.5 py-0.5 text-[9px] text-ink-secondary">
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: domColor }}
                          />
                          {domName}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <div className="rounded-lg bg-paper/70 px-2 py-1.5">
                          <div className="text-[8.5px] text-ink-muted">
                            {pickLang(lang, "遷徙位移中位數", "Median displacement")}
                          </div>
                          <div className="mt-0.5 font-ipa text-[13px] font-semibold leading-none tabular-nums text-ink">
                            {Math.round(stream.displacement_km_median).toLocaleString("en-US")}
                            <span className="ml-0.5 font-sans text-[9px] font-normal text-ink-muted">km</span>
                          </div>
                        </div>
                        <div className="rounded-lg bg-paper/70 px-2 py-1.5">
                          <div className="text-[8.5px] text-ink-muted">
                            {pickLang(lang, "平均祖語保留率", "Mean founder retention")}
                          </div>
                          <div className="mt-0.5 font-ipa text-[13px] font-semibold leading-none tabular-nums text-malachite">
                            {(stream.founder_retention_mean * 100).toFixed(1)}
                            <span className="ml-0.5 font-sans text-[9px] font-normal text-ink-muted">%</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2">
                        <StackedBar segments={contactSegments(stream)} height={8} />
                        <div className="mt-1 flex items-center justify-between font-ipa text-[8.5px] tabular-nums text-ink-muted">
                          <span>{pickLang(lang, "官話", "Mandarin")} {(stream.contact_mandarin_mean * 100).toFixed(0)}%</span>
                          <span>{pickLang(lang, "粵", "Yue")} {(stream.contact_yue_mean * 100).toFixed(0)}%</span>
                          <span>{pickLang(lang, "閩", "Min")} {(stream.contact_min_mean * 100).toFixed(0)}%</span>
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* Heartland & She reference streams */}
                {nonTargetStreams.length > 0 && (
                  <div className="rounded-xl border border-paper-border bg-paper-elevated/70 p-3">
                    <div className="atlas-eyebrow mb-1.5">
                      {pickLang(lang, "原鄉與畬話對照組", "Heartland & She reference")}
                    </div>
                    <div className="space-y-2">
                      {nonTargetStreams.map((stream) => (
                        <div key={stream.region}>
                          <div className="flex items-center justify-between text-[10.5px]">
                            <span className="font-serif font-semibold text-ink">
                              {regionLabel(stream.region, lang)}
                              <span className="ml-1 font-sans text-[9px] font-normal text-ink-muted">
                                n = {stream.n}
                              </span>
                            </span>
                            <span className="font-ipa text-[9.5px] tabular-nums text-ink-secondary">
                              {pickLang(lang, "保留", "ret.")}{" "}
                              {(stream.founder_retention_mean * 100).toFixed(0)}% ·{" "}
                              {pickLang(lang, "官話", "Mand.")}{" "}
                              {(stream.contact_mandarin_mean * 100).toFixed(0)}%
                            </span>
                          </div>
                          <div className="mt-1">
                            <StackedBar segments={contactSegments(stream)} height={6} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            <p className="flex items-start gap-1.5 rounded-lg bg-paper-warm/50 px-2 py-1.5 text-[9.5px] leading-relaxed text-ink-muted">
              <Info size={11} className="mt-0.5 shrink-0" aria-hidden="true" />
              {pickLang(
                lang,
                "弧線自各原鄉質心連向方言島，顏色代表第一祖源；地圖點半徑按遷徙位移縮放。",
                "Arcs connect each homeland centroid to its attributed island, coloured by top-1 homeland; point radii scale with displacement."
              )}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default PhylogenyPanel;
