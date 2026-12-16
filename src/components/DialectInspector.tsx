import { useEffect, useMemo, useRef, useState } from "react";
import type { JSX, TouchEvent } from "react";
import {
  BookOpen,
  ChevronRight,
  Columns3,
  Compass,
  MapPin,
  Maximize2,
  Minimize2,
  Route,
  Search,
  X,
} from "lucide-react";
import type {
  CharSlot,
  CompactReading,
  CompactMCValue,
  DialectRecord,
  DisplayScheme,
  DistanceMetric,
  DistancesFile,
  IslandAttribution,
  IslandsFile,
  Lang,
  MCFeatureSpec,
  MCValuesFile,
  StackedSegment,
} from "../types/atlas";
import { fmt, pickLang, subgroupLabel, t } from "../i18n/strings";
import {
  formatChaoValue,
  formatReadingByScheme,
  interpolateDistanceColor,
  mixHex,
  subgroupColor,
  withAlpha,
} from "../utils/colors";
import { useIsMobile } from "../utils/useIsMobile";
import { ToneContourChart } from "./viz/ToneContourChart";
import { StackedBar } from "./viz/StackedBar";

export interface ActiveCharContext {
  char: string;
  mcSummary?: string;
  readings: CompactReading[];
  scheme: DisplayScheme;
  slot: CharSlot;
  reflexKey: string | null;
  reflexColor: string | null;
}

export interface DialectInspectorProps {
  /** Selected dialect record (or pass `selectedSlug` and let the inspector resolve it). */
  dialect?: DialectRecord | null;
  selectedSlug?: string | null;
  dialects: DialectRecord[];
  islands?: IslandsFile | null;
  mcFeatures?: MCFeatureSpec[];
  mcValues?: MCValuesFile | null;
  distances?: DistancesFile | null;
  pinnedSlugs?: string[];
  lang?: Lang;
  onTogglePin: (slug: string) => void;
  /** Fly the map to & inspect a neighbour dialect. */
  onSelectDialect?: (slug: string) => void;
  /** Switch to Phylogeny mode with this dialect as the focal variety. */
  onFocusPhylogeny?: (slug: string) => void;
  onClose: () => void;
  /** Mode 1 reading spotlight for the selected character in this dialect. */
  activeCharContext?: ActiveCharContext | null;
  /** Open the single-dialect homophone lookup with this reading as its seed. */
  onLookupHomophones?: (slug: string, reading: CompactReading) => void;
}

type InspectorTab = "overview" | "mc" | "biblio";

const MAX_PINS = 4;

const CODE_ZH: Record<string, string> = {
  ALL_ASP: "七母全送氣",
  MOSTLY_ASP: "多數送氣",
  MIXED: "混雜",
  MOSTLY_UNASP: "多數不送氣",
  TO_PING: "併入陰平",
  TO_SHANG: "併入上聲",
  TO_QU: "併入去聲",
  TO_RU: "併入入聲",
  INDEP: "獨立調類",
  F: "f 聲母",
  V: "v/ʋ 聲母",
  H: "h 聲母",
  K: "k 聲母",
  OTHER: "其他對應",
  PTK: "保留 -p/-t/-k",
  TWO_TYPES: "兩類塞音尾",
  ONE_TYPE: "單一塞音尾",
  GLOTTAL_ONLY: "僅喉塞尾",
  NONE: "無塞音尾",
  M: "保留 -m",
  N: "併入 -n",
  NG: "併入 -ŋ",
  NASAL_V: "鼻化元音",
  ZERO: "韻尾脫落",
  SPLIT: "陰陽分立",
  MERGED: "合流",
  HIGH: "高",
  MODERATE: "中",
  LOW: "低",
  CANON: "規則存古",
  ASP: "送氣",
  UNASP: "不送氣",
  VOICED: "濁音",
  FRIC: "擦音",
  P: "p 尾",
  L: "l 尾",
  W: "w 尾",
  J: "j 尾",
  LABIAL: "雙唇",
  DENTAL: "齒音",
  ALVEOLAR: "齒齦",
  RETROFLEX: "捲舌",
  POSTALVEOLAR: "齦後",
  PALATAL: "齦腭",
  VELAR: "軟腭",
  GLOTTAL: "喉音",
  APICAL: "舌尖元音",
  SYL: "成音節",
  I: "i",
  U: "u",
  OU: "ou",
  O: "o",
  A: "a",
  E: "e",
  AU: "au",
};

function stateTextFor(value: CompactMCValue, feature: MCFeatureSpec, lang: Lang): string {
  const stateCode = value[0];
  const codeSpec = feature.codes.find((c) => c.code === stateCode);
  if (lang === "zh") {
    return CODE_ZH[stateCode] ?? codeSpec?.name ?? stateCode;
  }
  return codeSpec?.name ?? stateCode;
}

function pctText(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(1)}%`;
}

function readingMarkLabel(mark: string, lang: Lang): string | null {
  if (mark === "-") return pickLang(lang, "文", "lit.");
  if (mark === "=") return pickLang(lang, "白", "coll.");
  if (mark === "+") return pickLang(lang, "俗", "pop.");
  return null;
}

function MetricMeter({
  label,
  value,
  color,
  max = 1,
  decimals = 3,
}: {
  label: string;
  value: number | null;
  color: string;
  max?: number;
  decimals?: number;
}): JSX.Element {
  const has = value !== null && Number.isFinite(value);
  const cap = Number.isFinite(max) && max > 0 ? max : 1;
  const ratio = has ? Math.max(0, Math.min(1, value / cap)) : 0;
  return (
    <div className="rounded-lg border border-paper-border/80 bg-paper/65 px-2.5 py-2">
      <div className="text-[10px] font-medium tracking-wide text-ink-muted">{label}</div>
      <div className="mt-0.5 font-ipa text-[15px] font-semibold leading-none text-ink tabular-nums">
        {has ? value.toFixed(decimals) : "—"}
      </div>
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-paper-warm">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${ratio * 100}%`,
            minWidth: ratio > 0 ? 3 : 0,
            backgroundColor: color,
          }}
        />
      </div>
    </div>
  );
}

function PctRow({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}): JSX.Element {
  const ratio = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] text-ink-secondary">{label}</span>
        <span className="font-ipa text-[11.5px] font-semibold text-ink tabular-nums">
          {pctText(value)}
        </span>
      </div>
      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-paper-warm">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${ratio * 100}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export function DialectInspector({
  dialect: dialectProp,
  selectedSlug,
  dialects,
  islands = null,
  mcFeatures = [],
  mcValues = null,
  distances = null,
  pinnedSlugs = [],
  lang = "zh",
  onTogglePin,
  onSelectDialect,
  onFocusPhylogeny,
  onClose,
  activeCharContext = null,
  onLookupHomophones,
}: DialectInspectorProps): JSX.Element | null {
  const ui = t(lang);
  const isMobile = useIsMobile();
  const [tab, setTab] = useState<InspectorTab>("overview");
  const [kinMetric, setKinMetric] = useState<DistanceMetric>("clad");
  const [showAllMc, setShowAllMc] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const tabAnchorRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const dialect = useMemo<DialectRecord | null>(() => {
    if (dialectProp) return dialectProp;
    if (!selectedSlug) return null;
    return dialects.find((d) => d.slug === selectedSlug) ?? null;
  }, [dialectProp, selectedSlug, dialects]);

  const activeSlug = dialect?.slug ?? null;

  useEffect(() => {
    setTab("overview");
    setKinMetric("clad");
    setShowAllMc(false);
    scrollRef.current?.scrollTo({ top: 0 });
  }, [activeSlug]);

  useEffect(() => {
    if (!isMobile && expanded) setExpanded(false);
  }, [isMobile, expanded]);

  const handleTabChange = (nextTab: InspectorTab): void => {
    setTab(nextTab);
    const scroller = scrollRef.current;
    const anchor = tabAnchorRef.current;
    if (scroller && anchor && scroller.scrollTop > anchor.offsetTop) {
      scroller.scrollTo({ top: anchor.offsetTop });
    }
  };

  const handleDragTouchStart = (event: TouchEvent<HTMLElement>): void => {
    touchStartYRef.current = event.touches[0]?.clientY ?? null;
  };

  const handleDragTouchEnd = (event: TouchEvent<HTMLElement>): void => {
    const startY = touchStartYRef.current;
    touchStartYRef.current = null;
    if (startY === null) return;
    const endY = event.changedTouches[0]?.clientY;
    if (endY === undefined) return;
    const deltaY = endY - startY;
    if (deltaY < -28) {
      setExpanded(true);
    } else if (deltaY > 56 && !expanded) {
      onClose();
    } else if (deltaY > 28 && expanded) {
      setExpanded(false);
    }
  };

  const attribution = useMemo<IslandAttribution | null>(() => {
    if (!activeSlug || !islands) return null;
    return islands.attributions.find((a) => a.slug === activeSlug) ?? null;
  }, [activeSlug, islands]);

  const homelandName = (key: string): string => ui.homelands[key] ?? key;

  const homelandSegments = useMemo<StackedSegment[]>(() => {
    if (!attribution) return [];
    const hs = islands?.homelands ?? [];
    const segs: StackedSegment[] = hs
      .map((h) => {
        const weight = attribution.weights[h.key]?.[0] ?? 0;
        return {
          key: h.key,
          label: homelandName(h.key),
          value: weight,
          color: h.color,
          sublabel: pctText(weight),
        };
      })
      .filter((seg) => seg.value > 0.0005);
    if (segs.length > 0) return segs;
    // Fallback when only top-1 / top-2 weights are populated.
    const fallback: StackedSegment[] = [];
    if (attribution.top1_weight > 0) {
      const color =
        hs.find((h) => h.key === attribution.top1_homeland)?.color ?? "#B83B28";
      fallback.push({
        key: attribution.top1_homeland,
        label: homelandName(attribution.top1_homeland),
        value: attribution.top1_weight,
        color,
        sublabel: pctText(attribution.top1_weight),
      });
    }
    if (attribution.top2_weight > 0) {
      const color =
        hs.find((h) => h.key === attribution.top2_homeland)?.color ?? "#244C6E";
      fallback.push({
        key: attribution.top2_homeland,
        label: homelandName(attribution.top2_homeland),
        value: attribution.top2_weight,
        color,
        sublabel: pctText(attribution.top2_weight),
      });
    }
    return fallback;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attribution, islands, lang]);

  const homelandLegend = useMemo(() => {
    if (!attribution) return [];
    const hs = islands?.homelands ?? [];
    return hs
      .map((h) => ({
        key: h.key,
        label: homelandName(h.key),
        color: h.color,
        weight: attribution.weights[h.key]?.[0] ?? 0,
      }))
      .filter((item) => item.weight > 0.0005)
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 4);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attribution, islands, lang]);

  const kinItems = useMemo(() => {
    if (!activeSlug || !distances) return [];
    const source = kinMetric === "phon" ? distances.nearest_phon : distances.nearest_clad;
    const list = source?.[activeSlug] ?? [];
    const bySlug = new Map<string, DialectRecord>();
    for (const d of dialects) bySlug.set(d.slug, d);
    return list.slice(0, 5).flatMap(([idx, dist]) => {
      const slug = distances.slugs[idx];
      if (!slug) return [];
      return [{ slug, name: bySlug.get(slug)?.name_trad ?? slug, dist }];
    });
  }, [activeSlug, distances, kinMetric, dialects]);

  const mcItems = useMemo(() => {
    if (!activeSlug || !mcValues || mcFeatures.length === 0) return [];
    const out: Array<{ feature: MCFeatureSpec; value: CompactMCValue }> = [];
    for (const feature of mcFeatures) {
      const val = mcValues[feature.id]?.[activeSlug];
      if (val) out.push({ feature, value: val });
    }
    return out;
  }, [activeSlug, mcValues, mcFeatures]);

  const iconicMc = useMemo(() => mcItems.filter((x) => x.feature.is_iconic), [mcItems]);
  const notableMc = useMemo(
    () =>
      mcItems
        .filter((x) => !x.feature.is_iconic)
        .sort((a, b) => {
          const ea = Number.isFinite(a.value[6]) ? a.value[6] : 99;
          const eb = Number.isFinite(b.value[6]) ? b.value[6] : 99;
          return ea - eb || a.feature.id.localeCompare(b.feature.id);
        }),
    [mcItems],
  );
  const visibleNotable = showAllMc ? notableMc : notableMc.slice(0, 12);

  if (!dialect) return null;

  const subColor = subgroupColor(dialect);
  const isPinned = pinnedSlugs.includes(dialect.slug);
  const pinFull = !isPinned && pinnedSlugs.length >= MAX_PINS;

  const badges: Array<{ key: string; label: string; color: string }> = [];
  if (dialect.tier === "standard") {
    badges.push({ key: "standard", label: ui.inspector.badgeStandard, color: "#B83B28" });
  }
  if (dialect.tier === "core") {
    badges.push({ key: "core", label: ui.inspector.badgeCore, color: "#B83B28" });
  }
  if (dialect.tier === "taiwan") {
    badges.push({ key: "taiwan", label: ui.inspector.badgeTaiwan, color: "#244C6E" });
  }
  if (dialect.is_island) {
    badges.push({ key: "island", label: ui.inspector.badgeStrictIsland, color: "#2A7B68" });
  }
  if (dialect.is_dispersed && !dialect.is_island) {
    badges.push({ key: "dispersed", label: ui.inspector.badgeDispersed, color: "#3C7A9E" });
  }
  if (dialect.is_she) {
    badges.push({ key: "she", label: ui.inspector.badgeShe, color: "#C48324" });
  }
  if (dialect.is_historical) {
    badges.push({ key: "historical", label: ui.inspector.badgeHistorical, color: "#6E4B7E" });
  }

  const tabs: Array<{ id: InspectorTab; label: string }> = [
    { id: "overview", label: ui.inspector.overviewTab },
    { id: "mc", label: ui.inspector.mcTab },
    { id: "biblio", label: ui.inspector.biblioTab },
  ];

  const renderMcRow = (item: { feature: MCFeatureSpec; value: CompactMCValue }): JSX.Element => {
    const { feature, value } = item;
    const ratio = Number.isFinite(value[4]) ? Math.max(0, Math.min(1, value[4])) : 0;
    const support = Number.isFinite(value[2]) ? value[2] : 0;
    const total = Number.isFinite(value[3]) ? value[3] : 0;
    const ratioColor = ratio >= 0.75 ? "#2A7B68" : ratio >= 0.5 ? "#C48324" : "#B83B28";
    return (
      <div
        key={feature.id}
        className="rounded-lg border border-paper-border/80 bg-paper/55 px-2.5 py-2 transition-colors hover:border-paper-borderStrong/80"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-[12.5px] font-medium leading-snug text-ink">
                {feature.name}
              </span>
              {feature.is_iconic && (
                <span className="rounded-sm bg-seal-soft px-1 py-px text-[9px] font-semibold leading-none text-seal">
                  {ui.isogloss.iconicBadge}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-muted">
              <span className="font-mono">{feature.id}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{feature.mc_condition}</span>
            </div>
          </div>
          <span
            className="shrink-0 rounded-md border border-paper-border bg-paper-elevated px-1.5 py-0.5 font-ipa text-[12.5px] font-semibold leading-tight text-ink tabular-nums"
            title={ui.isogloss.dominantReflex}
          >
            {value[1] || "—"}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[10.5px] text-ink-secondary">
            {stateTextFor(value, feature, lang)}
          </span>
          <span className="shrink-0 font-ipa text-[10.5px] text-ink-muted tabular-nums">
            {support}/{total}
          </span>
        </div>
        <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-paper-warm">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${ratio * 100}%`, backgroundColor: ratioColor }}
          />
        </div>
      </div>
    );
  };

  return (
    <aside
      aria-label={dialect.name_trad}
      className={[
        "atlas-panel atlas-mobile-sheet atlas-inspector-anim absolute inset-x-0 bottom-0 z-30 flex w-full flex-col overflow-hidden border-x-0 border-b-0 transition-[height,border-radius] duration-200 ease-out md:fixed md:inset-x-auto md:bottom-4 md:right-4 md:top-[64px] md:h-auto md:max-h-none md:w-[388px] md:max-w-[calc(100vw-24px)] md:rounded-2xl md:border",
        expanded ? "h-full rounded-t-none border-t-0" : "h-[84%] rounded-t-2xl",
      ].join(" ")}
    >
      {/* Compact pinned identity bar (drag handle + title + subgroup + sheet controls) */}
      <div
        onTouchStart={handleDragTouchStart}
        onTouchEnd={handleDragTouchEnd}
        className="shrink-0 border-b border-paper-border/80 bg-paper-elevated"
      >
        {/* Mobile drag handle (tap or swipe up/down to toggle full sheet) */}
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={
            expanded
              ? pickLang(lang, "恢復方言面板高度", "Restore panel height")
              : pickLang(lang, "展開方言面板至全屏", "Expand panel to full height")
          }
          className="flex w-full justify-center pb-1 pt-2 md:hidden"
        >
          <span className="h-1 w-10 rounded-full bg-paper-borderStrong/70" />
        </button>

        <div className="flex items-start justify-between gap-2 px-3.5 pb-2.5 pt-0.5 md:px-4 md:pb-3 md:pt-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="font-serif text-[19px] font-semibold leading-tight text-ink md:text-xl">
                {dialect.name_trad}
              </h2>
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold leading-tight"
                style={{
                  backgroundColor: withAlpha(subColor, 0.11),
                  borderColor: withAlpha(subColor, 0.32),
                  color: mixHex(subColor, "#1B2028", 0.25),
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: subColor }}
                  aria-hidden="true"
                />
                {subgroupLabel(lang, dialect.subgroup_short, dialect.subgroup_en)}
              </span>
            </div>
            {/* Keep slug · location in the pinned header on desktop */}
            <div className="mt-1 hidden flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-muted md:flex">
              <span className="font-mono text-[10.5px] tracking-tight">{dialect.slug}</span>
              <span className="text-paper-borderStrong" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin size={11} strokeWidth={1.9} className="shrink-0" aria-hidden="true" />
                <span className="truncate">{dialect.location}</span>
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={
                expanded
                  ? pickLang(lang, "恢復高度", "Restore height")
                  : pickLang(lang, "展開全屏", "Expand full height")
              }
              aria-label={
                expanded
                  ? pickLang(lang, "恢復高度", "Restore height")
                  : pickLang(lang, "展開全屏", "Expand full height")
              }
              className="grid h-7 w-7 place-items-center rounded-full border border-paper-border bg-paper/70 text-ink-secondary transition-colors hover:border-paper-borderStrong hover:bg-paper-warm hover:text-ink md:hidden"
            >
              {expanded ? (
                <Minimize2 size={13} strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <Maximize2 size={13} strokeWidth={1.9} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              title={ui.inspector.closeLabel}
              aria-label={ui.inspector.closeLabel}
              className="grid h-7 w-7 place-items-center rounded-full border border-paper-border bg-paper/70 text-ink-secondary transition-colors hover:border-paper-borderStrong hover:bg-paper-warm hover:text-ink"
            >
              <X size={14} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Unified scroll region: metadata + tone chart scroll smoothly away while tabs dock sticky at top */}
      <div
        ref={scrollRef}
        className="atlas-scroll relative min-h-0 flex-1 overflow-y-auto"
      >
        {/* Mode 1 character reading spotlight (kept at the very top for instant mobile visibility) */}
        {activeCharContext && (() => {
          const ctx = activeCharContext;
          const readings = ctx.readings;
          const primary = readings[0] ?? null;
          const slotLabel = ui.slots[ctx.slot].label;
          const reflexDisplay = ctx.reflexKey ? ctx.reflexKey : "∅";
          const reflexDotColor = ctx.reflexColor ?? "#6C737E";
          const primaryMark = primary ? readingMarkLabel(primary[6] ?? "", lang) : null;

          const altParts: string[] = [];
          if (primary) {
            if (ctx.scheme !== "ipa") {
              const ipa = primary[1] || formatReadingByScheme(primary, "ipa", dialect.tones);
              if (ipa) altParts.push(`IPA ${ipa}`);
            }
            if (ctx.scheme !== "hpp" && primary[0]) {
              altParts.push(`H++ ${primary[0]}`);
            }
            const chaoRaw = dialect.tones[primary[5]]?.value?.trim();
            if (ctx.scheme !== "ipa_value" && chaoRaw && /^[0-5]+$/.test(chaoRaw)) {
              altParts.push(`${pickLang(lang, "調值", "Chao")} ${formatChaoValue(chaoRaw)}`);
            }
          }
          const altLine = altParts.join(" · ");

          return (
            <section
              aria-label={pickLang(lang, "字音對照", "Character reading")}
              className="mx-3.5 mt-2.5 rounded-xl border border-seal/25 bg-seal-soft/30 px-3 py-2.5 md:mx-4"
            >
              <div className="flex items-start gap-2.5">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-seal/25 bg-paper-elevated font-serif text-[23px] font-semibold leading-none text-ink">
                  {ctx.char}
                </div>
                <div className="min-w-0 flex-1">
                  {!primary ? (
                    <>
                      <div className="text-[12px] font-medium leading-snug text-ink-secondary">
                        {pickLang(
                          lang,
                          "此方言未收錄此字",
                          "No reading recorded for this variety",
                        )}
                      </div>
                      {ctx.mcSummary && (
                        <div className="mt-0.5 truncate font-ipa text-[10.5px] text-ink-muted tabular-nums">
                          {ctx.mcSummary}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-ipa text-[19px] font-semibold leading-tight text-ink tabular-nums">
                          {formatReadingByScheme(primary, ctx.scheme, dialect.tones)}
                        </span>
                        {primaryMark && (
                          <span className="inline-flex items-center rounded border border-ochre/30 bg-ochre-soft/80 px-1 py-px text-[9.5px] font-semibold leading-none text-ochre">
                            {primaryMark}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-full border border-seal/25 bg-paper-elevated/85 px-1.5 py-0.5 font-ipa text-[10.5px] font-semibold leading-none text-ink-secondary tabular-nums">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: reflexDotColor }}
                            aria-hidden="true"
                          />
                          {`${slotLabel} ${reflexDisplay}`}
                        </span>
                      </div>
                      {(altLine || ctx.mcSummary) && (
                        <div className="mt-1 font-ipa text-[11px] leading-snug text-ink-secondary tabular-nums">
                          {altLine}
                          {altLine && ctx.mcSummary ? " · " : ""}
                          {ctx.mcSummary && (
                            <span className="text-ink-muted">{ctx.mcSummary}</span>
                          )}
                        </div>
                      )}
                      {onLookupHomophones && primary && (
                        <button
                          type="button"
                          onClick={() => onLookupHomophones(dialect.slug, primary)}
                          title={pickLang(
                            lang,
                            "在字音地圖中以此讀音查同音字",
                            "Look up homophones for this reading",
                          )}
                          className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-seal/25 bg-paper-elevated/85 px-1.5 py-0.5 text-[10px] font-medium text-seal transition-colors hover:border-seal/45 hover:bg-seal-soft/60"
                        >
                          <Search size={10} strokeWidth={2} aria-hidden="true" />
                          {pickLang(lang, "查同音字", "Find homophones")}
                        </button>
                      )}
                      {readings.length > 1 && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          {readings.slice(1).map((reading, idx) => {
                            const formatted = formatReadingByScheme(
                              reading,
                              ctx.scheme,
                              dialect.tones,
                            );
                            const mark = readingMarkLabel(reading[6] ?? "", lang);
                            return (
                              <span
                                key={`${idx}-${reading[0]}-${reading[1]}`}
                                className="inline-flex items-center gap-1 rounded-md border border-paper-border/90 bg-paper-elevated/80 px-1.5 py-0.5 font-ipa text-[11.5px] font-medium leading-none text-ink-secondary tabular-nums"
                              >
                                <span>{formatted || "—"}</span>
                                {mark && (
                                  <span className="rounded-sm border border-ochre/25 bg-ochre-soft/70 px-0.5 text-[8.5px] font-semibold leading-tight text-ochre">
                                    {mark}
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </section>
          );
        })()}

        {/* Metadata, badges, coordinates & action buttons */}
        <div className="border-b border-paper-border/70 px-3.5 py-2.5 md:px-4 md:py-3">
          {/* Mobile compact location + inline coordinates (when no extra badges) */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-ink-muted md:hidden">
            <span className="font-mono text-[10.5px] tracking-tight">{dialect.slug}</span>
            <span className="text-paper-borderStrong" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin size={11} strokeWidth={1.9} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{dialect.location}</span>
            </span>
            {badges.length === 0 && (
              <span
                className="ml-auto inline-flex items-center font-ipa text-[10px] text-ink-muted tabular-nums"
                title={ui.inspector.coordinates}
              >
                {dialect.lat.toFixed(2)}°N · {dialect.lon.toFixed(2)}°E
              </span>
            )}
          </div>

          {/* Badges + coordinates (always shown on desktop; on mobile only when badges exist) */}
          <div
            className={[
              "flex-wrap items-center gap-1",
              badges.length > 0 ? "mt-1.5 flex md:mt-0" : "hidden md:flex",
            ].join(" ")}
          >
            {badges.map((badge) => (
              <span
                key={badge.key}
                className="inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-tight"
                style={{
                  backgroundColor: withAlpha(badge.color, 0.1),
                  borderColor: withAlpha(badge.color, 0.28),
                  color: mixHex(badge.color, "#1B2028", 0.2),
                }}
              >
                {badge.label}
              </span>
            ))}
            <span
              className="ml-auto inline-flex items-center gap-1 font-ipa text-[10.5px] text-ink-muted tabular-nums"
              title={ui.inspector.coordinates}
            >
              {dialect.lat.toFixed(2)}°N · {dialect.lon.toFixed(2)}°E
            </span>
          </div>

          {/* Action bar */}
          <div className="mt-2 flex items-center gap-1.5 md:mt-2.5">
            <button
              type="button"
              onClick={() => onFocusPhylogeny?.(dialect.slug)}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#244C6E]/25 bg-[#E4EDF4]/75 px-2.5 text-[11.5px] font-medium text-[#244C6E] transition-colors hover:border-[#244C6E]/40 hover:bg-[#E4EDF4]"
            >
              <Compass size={13} strokeWidth={1.9} aria-hidden="true" />
              {ui.inspector.focusPhylogeny}
            </button>
            <button
              type="button"
              onClick={() => onTogglePin(dialect.slug)}
              disabled={pinFull}
              title={pinFull ? ui.inspector.compareFull : undefined}
              aria-pressed={isPinned}
              className={[
                "inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-medium transition-colors",
                isPinned
                  ? "border-seal/40 bg-seal-soft/75 text-seal hover:bg-seal-soft"
                  : "border-paper-border bg-paper/70 text-ink-secondary hover:border-seal/35 hover:text-seal",
                pinFull ? "cursor-not-allowed opacity-45" : "",
              ].join(" ")}
            >
              <Columns3 size={13} strokeWidth={1.9} aria-hidden="true" />
              {isPinned ? ui.inspector.removeCompare : ui.inspector.addCompare}
            </button>
          </div>
        </div>

        {/* Tone inventory card (scrolls out cleanly on deep reading; compact staff on phones) */}
        <div className="border-b border-paper-border/70 px-3.5 py-2 md:px-4 md:py-2.5">
          <div className="rounded-xl border border-paper-border/80 bg-paper/70 px-2.5 pb-2 pt-2 md:px-3 md:pb-2.5 md:pt-2.5">
            <div className="atlas-eyebrow mb-1 md:mb-1.5">{ui.inspector.toneTitle}</div>
            <div className="overflow-x-auto">
              <ToneContourChart tones={dialect.tones} compact={isMobile} lang={lang} />
            </div>
          </div>
        </div>

        {/* Sentinel marking the sticky tab dock position */}
        <div ref={tabAnchorRef} aria-hidden="true" />

        {/* Sticky internal tabs */}
        <div
          role="tablist"
          aria-label={dialect.name_trad}
          className="sticky top-0 z-10 flex items-center gap-1 border-b border-paper-border/80 bg-paper-elevated px-3 md:px-3.5"
        >
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(item.id)}
                className={[
                  "-mb-px border-b-2 px-2.5 py-2 text-[12px] font-medium transition-colors",
                  active
                    ? "border-seal text-seal"
                    : "border-transparent text-ink-muted hover:text-ink",
                ].join(" ")}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Tab body */}
        <div className="px-3.5 py-3 pb-6 md:px-4 md:py-3.5 md:pb-5">
        {tab === "overview" && (
          <div className="space-y-4">
            {/* 7-Homeland ancestral mixture */}
            {attribution && (
              <section className="rounded-xl border border-paper-border bg-paper/65 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="atlas-eyebrow">{ui.inspector.islandTitle}</div>
                    <div className="mt-0.5 text-[10.5px] leading-snug text-ink-muted">
                      {ui.inspector.islandSubtitle}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-seal/25 bg-seal-soft/60 px-2 py-0.5 text-[10px] font-semibold text-seal">
                    {ui.inspector.topHomeland} · {homelandName(attribution.top1_homeland)}{" "}
                    {pctText(attribution.top1_weight)}
                  </span>
                </div>

                <div className="mt-2.5">
                  <StackedBar segments={homelandSegments} height={12} />
                </div>

                {homelandLegend.length > 0 && (
                  <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                    {homelandLegend.map((h) => (
                      <div
                        key={h.key}
                        className="flex items-center justify-between gap-1.5 text-[10.5px]"
                      >
                        <span className="inline-flex min-w-0 items-center gap-1.5 text-ink-secondary">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: h.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{h.label}</span>
                        </span>
                        <span className="shrink-0 font-ipa font-semibold text-ink tabular-nums">
                          {pctText(h.weight)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-paper-border/70 pt-2.5 sm:grid-cols-2">
                  <PctRow
                    label={ui.inspector.founderRetention}
                    value={attribution.founder_retention}
                    color="#2A7B68"
                  />
                  <PctRow
                    label={ui.inspector.contactComposite}
                    value={attribution.contact_composite}
                    color="#6C737E"
                  />
                  <PctRow
                    label={ui.inspector.contactMandarin}
                    value={attribution.contact_mandarin}
                    color="#B83B28"
                  />
                  <PctRow
                    label={ui.inspector.contactYue}
                    value={attribution.contact_yue}
                    color="#C48324"
                  />
                  <PctRow
                    label={ui.inspector.contactMin}
                    value={attribution.contact_min}
                    color="#244C6E"
                  />
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-paper-border/70 pt-2.5 text-[10.5px]">
                  <div className="rounded-lg border border-paper-border/70 bg-paper-elevated/70 px-2 py-1.5">
                    <div className="flex items-center gap-1 text-ink-muted">
                      <Route size={11} strokeWidth={1.9} aria-hidden="true" />
                      {ui.inspector.displacement}
                    </div>
                    <div className="mt-0.5 font-ipa text-[13px] font-semibold text-ink tabular-nums">
                      {attribution.displacement_km.toFixed(0)}{" "}
                      <span className="text-[10px] font-normal text-ink-muted">
                        {ui.inspector.km}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-paper-border/70 bg-paper-elevated/70 px-2 py-1.5">
                    <div className="text-ink-muted">{ui.inspector.nearestHomeland}</div>
                    <div className="mt-0.5 truncate font-serif text-[12px] font-semibold text-ink">
                      {attribution.nearest_homeland_name}
                    </div>
                    <div className="mt-0.5 font-ipa text-[10px] text-ink-muted tabular-nums">
                      d = {attribution.nearest_homeland_dist.toFixed(3)} ·{" "}
                      {ui.inspector.bootstrap} {pctText(attribution.top1_bootstrap)}
                    </div>
                  </div>
                </div>
              </section>
            )}
            {/* Dialectometry diagnostics */}
            <section>
              <div className="atlas-eyebrow mb-2">{ui.inspector.diagnosticsTitle}</div>
              <div className="grid grid-cols-2 gap-2">
                <MetricMeter
                  label={ui.inspector.deltaClad}
                  value={dialect.delta_clad}
                  color="#B83B28"
                />
                <MetricMeter
                  label={ui.inspector.deltaPhon}
                  value={dialect.delta_phon}
                  color="#244C6E"
                />
                <MetricMeter
                  label={ui.inspector.qClad}
                  value={dialect.q_clad}
                  color="#C48324"
                  max={0.05}
                  decimals={4}
                />
                <MetricMeter
                  label={ui.inspector.qPhon}
                  value={dialect.q_phon}
                  color="#2A7B68"
                  max={0.05}
                  decimals={4}
                />
              </div>
            </section>

            {/* Top-5 closest kin */}
            <section>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="atlas-eyebrow">{ui.inspector.kinTitle}</div>
                <div className="flex items-center rounded-full border border-paper-border bg-paper-warm/60 p-0.5">
                  {(["clad", "phon"] as const).map((m) => {
                    const active = kinMetric === m;
                    const label =
                      m === "clad" ? ui.inspector.kinClad : ui.inspector.kinPhon;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setKinMetric(m)}
                        aria-pressed={active}
                        className={[
                          "h-6 rounded-full px-2 text-[10.5px] font-medium transition-all",
                          active
                            ? "bg-paper-elevated text-ink shadow-atlasSm"
                            : "text-ink-muted hover:text-ink",
                        ].join(" ")}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {kinItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-2.5 text-[11.5px] text-ink-muted">
                  {ui.inspector.kinEmpty}
                </div>
              ) : (
                <div className="space-y-0.5">
                  {kinItems.map((item, idx) => {
                    const color = interpolateDistanceColor(item.dist, 0, 0.8);
                    return (
                      <button
                        key={item.slug}
                        type="button"
                        onClick={() => onSelectDialect?.(item.slug)}
                        className="group flex w-full items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 text-left transition-colors hover:border-paper-border hover:bg-paper-warm/60"
                      >
                        <span className="w-4 shrink-0 text-center font-ipa text-[11px] text-ink-muted tabular-nums">
                          {idx + 1}
                        </span>
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate font-serif text-[13px] font-medium text-ink">
                          {item.name}
                        </span>
                        <span
                          className="shrink-0 font-ipa text-[12px] font-semibold tabular-nums"
                          style={{ color: mixHex(color, "#1B2028", 0.2) }}
                        >
                          {item.dist.toFixed(3)}
                        </span>
                        <ChevronRight
                          size={12}
                          className="shrink-0 text-ink-muted/50 transition-colors group-hover:text-seal"
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

          </div>
        )}

        {tab === "mc" && (
          <div className="space-y-3.5">
            {mcItems.length === 0 ? (
              <div className="rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-4 text-center text-[11.5px] text-ink-muted">
                {ui.inspector.noMc}
              </div>
            ) : (
              <>
                {iconicMc.length > 0 && (
                  <section>
                    <div className="atlas-eyebrow mb-2">
                      {ui.inspector.mcIconicTitle} · {iconicMc.length}
                    </div>
                    <div className="space-y-1.5">{iconicMc.map(renderMcRow)}</div>
                  </section>
                )}
                {notableMc.length > 0 && (
                  <section>
                    <div className="atlas-eyebrow mb-2">
                      {ui.inspector.mcNotableTitle} · {notableMc.length}
                    </div>
                    <div className="space-y-1.5">{visibleNotable.map(renderMcRow)}</div>
                    {notableMc.length > 12 && (
                      <button
                        type="button"
                        onClick={() => setShowAllMc((v) => !v)}
                        className="mt-2 w-full rounded-lg border border-paper-border bg-paper/60 py-1.5 text-[11.5px] font-medium text-ink-secondary transition-colors hover:border-paper-borderStrong hover:bg-paper-warm/70 hover:text-ink"
                      >
                        {showAllMc
                          ? ui.inspector.mcCollapse
                          : fmt(ui.inspector.mcExpand, { n: notableMc.length - 12 })}
                      </button>
                    )}
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {tab === "biblio" && (
          <div className="space-y-3.5">
            <section>
              <div className="atlas-eyebrow mb-2">{ui.inspector.statsTitle}</div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-paper-border/80 bg-paper/65 px-2.5 py-2">
                  <div className="text-[10px] text-ink-muted">{ui.inspector.charCount}</div>
                  <div className="mt-0.5 font-ipa text-[15px] font-semibold text-ink tabular-nums">
                    {dialect.char_count.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-paper-border/80 bg-paper/65 px-2.5 py-2">
                  <div className="text-[10px] text-ink-muted">{ui.inspector.wordCount}</div>
                  <div className="mt-0.5 font-ipa text-[15px] font-semibold text-ink tabular-nums">
                    {dialect.word_count.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-paper-border/80 bg-paper/65 px-2.5 py-2">
                  <div className="text-[10px] text-ink-muted">{ui.inspector.tier}</div>
                  <div className="mt-0.5 text-[12.5px] font-medium text-ink">
                    {ui.tiers[dialect.tier] ?? dialect.tier}
                  </div>
                </div>
                <div className="rounded-lg border border-paper-border/80 bg-paper/65 px-2.5 py-2">
                  <div className="text-[10px] text-ink-muted">{ui.inspector.license}</div>
                  <div className="mt-0.5 inline-flex items-center rounded-full border border-malachite/25 bg-malachite-soft/70 px-1.5 py-0.5 text-[10.5px] font-medium text-malachite">
                    {dialect.license || "—"}
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-xl border border-paper-border bg-paper/65 p-3">
              <div className="atlas-eyebrow mb-2 flex items-center gap-1.5">
                <BookOpen size={11} strokeWidth={1.9} aria-hidden="true" />
                {ui.inspector.reference}
              </div>
              <p className="text-[12px] leading-relaxed text-ink-secondary">
                {dialect.reference || "—"}
              </p>
            </section>

            <section>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 rounded-xl border border-paper-border/80 bg-paper/50 px-3 py-2.5 text-[11px]">
                <dt className="text-ink-muted">{ui.inspector.cldfId}</dt>
                <dd className="truncate text-right font-mono text-[10.5px] text-ink-secondary">
                  {dialect.cldf_id}
                </dd>
                <dt className="text-ink-muted">{ui.inspector.slug}</dt>
                <dd className="truncate text-right font-mono text-[10.5px] text-ink-secondary">
                  {dialect.slug}
                </dd>
                <dt className="text-ink-muted">{ui.inspector.year}</dt>
                <dd className="text-right font-ipa text-ink-secondary tabular-nums">
                  {dialect.year ?? "—"}
                </dd>
                <dt className="text-ink-muted">{ui.inspector.location}</dt>
                <dd className="text-right text-ink-secondary">{dialect.location}</dd>
                <dt className="text-ink-muted">{ui.inspector.coordinates}</dt>
                <dd className="text-right font-ipa text-ink-secondary tabular-nums">
                  {dialect.lat.toFixed(4)}°N, {dialect.lon.toFixed(4)}°E
                </dd>
              </dl>
            </section>
          </div>
        )}
        </div>
      </div>
    </aside>
  );
}

export default DialectInspector;
