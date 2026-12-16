/**
 * HakkaAtlas — Root Application
 *
 * Wires all five modes (字音地圖 · 同言線 · 親緣與方言島 · 百年演變 · 驚奇度質檢)
 * around a shared warm-paper state model, lazily loads the static atlas bundle,
 * computes map layers for each mode, and orchestrates the full-bleed AtlasMap,
 * floating left rail, right slide-over Inspector and bottom Comparator drawer.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import {
  ChevronDown,
  ChevronUp,
  Compass,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
} from "lucide-react";
import type {
  AtlasManifest,
  AtlasMapHandle,
  AtlasMode,
  BasemapStyle,
  CharEntry,
  CharIndexFile,
  CharScope,
  CharSlot,
  CompactReading,
  DiachronyFile,
  DialectRecord,
  DisplayScheme,
  DistanceMetric,
  DistancesFile,
  IslandsFile,
  Lang,
  MapArcDatum,
  MapPointDatum,
  MapPolygonDatum,
  MCFeatureSpec,
  MCValuesFile,
  Q2Stratum,
  SurprisalFile,
} from "./types/atlas";
import { pickLang, subgroupLabel, t } from "./i18n/strings";
import {
  CATEGORICAL_PALETTE,
  OTHER_BUCKET_COLOR,
  OTHER_BUCKET_KEY,
  Q2_STRATUM_COLORS,
  QUADRANT_COLORS,
  assignCategoryColors,
  formatReadingLabel,
  formatReadingByScheme,
  interpolateDistanceColor,
  splitHppSlots,
  subgroupColor,
} from "./utils/colors";
import { REGION_PRESET_BY_KEY, computeConvexHull } from "./utils/geo";
import { applyDialectPointPriority } from "./utils/dialects";
import {
  DEFAULT_DISPLAY_SCHEME,
  PREFERRED_MAP_LABEL_SCHEME,
} from "./utils/scheme";
import type { SoundLookupSeed } from "./utils/charLookup";
import {
  getPairwiseDistance,
  loadCharIndex,
  loadDiachrony,
  loadDialects,
  loadDistances,
  loadIslands,
  loadMCFeatures,
  loadMCValues,
  loadManifest,
  loadSurprisal,
  lookupCharData,
} from "./data/loader";
import { TopBar } from "./components/TopBar";
import { BrandMark } from "./components/BrandMark";
import { AboutModal } from "./components/AboutModal";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { AtlasMap } from "./components/AtlasMap";
import { DialectInspector } from "./components/DialectInspector";
import type { ActiveCharContext } from "./components/DialectInspector";
import { ComparatorDrawer } from "./components/ComparatorDrawer";
import {
  CharMapPanel,
  computeCharLegendModel,
  reflexKeyFor,
  scopeDialectsFor,
} from "./components/modes/CharMapPanel";
import type { CharLegendModel } from "./components/modes/CharMapPanel";
import { MobileCharOverlay } from "./components/modes/MobileCharOverlay";
import { IsoglossPanel } from "./components/modes/IsoglossPanel";
import { PhylogenyPanel } from "./components/modes/PhylogenyPanel";
import type { PhylogenySubMode } from "./components/modes/PhylogenyPanel";
import { DiachronyView } from "./components/modes/DiachronyView";
import { Q2_STRATUM_META, SurprisalPanel } from "./components/modes/SurprisalPanel";
import type { SurprisalTab } from "./components/modes/SurprisalPanel";
import { QUADRANT_META, resolveQuadrantKey } from "./components/viz/SurprisalScatter";
import type { QuadrantKey } from "./components/viz/SurprisalScatter";
import { useIsMobile } from "./utils/useIsMobile";

/* ------------------------------------------------------------------ */
/*  Static helpers                                                     */
/* ------------------------------------------------------------------ */

interface AtlasDataBundle {
  manifest: AtlasManifest;
  dialects: DialectRecord[];
  charIndex: CharIndexFile;
  mcFeatures: MCFeatureSpec[];
  mcValues: MCValuesFile;
  distances: DistancesFile;
  islands: IslandsFile;
  diachrony: DiachronyFile;
  surprisal: SurprisalFile;
}

interface CharMapLayerData {
  points: MapPointDatum[];
}

interface IsoMapLayerData {
  points: MapPointDatum[];
  polygons: MapPolygonDatum[];
}

interface PhyMapLayerData {
  points: MapPointDatum[];
  arcs: MapArcDatum[];
}

const MODE_ORDER: AtlasMode[] = ["char", "isogloss", "phylogeny", "diachrony", "surprisal"];
const NO_POINTS: MapPointDatum[] = [];
const NO_ARCS: MapArcDatum[] = [];
const NO_POLYGONS: MapPolygonDatum[] = [];

const ISO_STATE_ZH: Record<string, string> = {
  ALL_ASP: "全送氣",
  MOSTLY_ASP: "多數送氣",
  MIXED: "混雜",
  MOSTLY_UNASP: "多數不送氣",
  TO_PING: "併入陰平",
  TO_SHANG: "併入上聲",
  TO_QU: "併入去聲",
  TO_RU: "併入入聲",
  INDEP: "獨立調類",
  CANON: "規則存古",
  F: "f",
  V: "v/ʋ",
  H: "h",
  K: "k",
  OTHER: "其他",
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
  LABIAL: "雙唇",
  DENTAL: "齒音",
  ALVEOLAR: "齒齦",
  RETROFLEX: "捲舌",
  POSTALVEOLAR: "齦後",
  PALATAL: "齦腭",
  VELAR: "軟腭",
  GLOTTAL: "喉音",
  HIGH: "高接觸",
  MODERATE: "中度接觸",
  LOW: "低接觸",
  ASP: "送氣",
  UNASP: "不送氣",
  VOICED: "濁音",
  FRIC: "擦音",
};

function parseHashParams(): URLSearchParams {
  if (typeof window === "undefined") return new URLSearchParams();
  return new URLSearchParams(window.location.hash.replace(/^#/, ""));
}

function readInitialMode(): AtlasMode {
  const raw = parseHashParams().get("mode");
  return raw && (MODE_ORDER as string[]).includes(raw) ? (raw as AtlasMode) : "char";
}

function readInitialLang(): Lang {
  return parseHashParams().get("lang") === "en" ? "en" : "zh";
}

function readInitialBasemap(): BasemapStyle {
  return parseHashParams().get("basemap") === "modern" ? "modern" : "editorial";
}

function clampNumber(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function isoStateLabel(feature: MCFeatureSpec, code: string, lang: Lang): string {
  const spec = feature.codes.find((c) => c.code === code);
  if (lang === "zh") return ISO_STATE_ZH[code] ?? spec?.name ?? code;
  return spec?.name ?? code;
}

function subgroupText(lang: Lang, d: DialectRecord): string {
  return subgroupLabel(lang, d.subgroup_short, d.subgroup_en);
}

/* ------------------------------------------------------------------ */
/*  Loading skeleton & error views                                     */
/* ------------------------------------------------------------------ */

function ArchivalLoadingSkeleton({ lang }: { lang: Lang }): JSX.Element {
  const ui = t(lang);
  return (
    <div className="flex h-screen h-[100dvh] w-screen flex-col overflow-hidden bg-paper">
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-paper-border bg-paper-elevated/95 px-3.5">
        <div className="flex items-center gap-2.5">
          <BrandMark size={30} className="h-[30px] w-[30px] shrink-0" />
          <div className="flex flex-col justify-center leading-none">
            <div className="font-serif text-[17px] font-semibold tracking-[0.015em] text-ink">
              {ui.brand.name}
            </div>
            <div className="mt-1 text-[10.5px] tracking-[0.04em] text-ink-muted">
              {ui.brand.subtitle}
            </div>
          </div>
        </div>
        <div className="atlas-skeleton hidden h-8 w-[330px] rounded-full sm:block" />
        <div className="atlas-skeleton h-8 w-[130px] rounded-full" />
      </header>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#DDE6EC]">
        <div
          className="absolute inset-0 opacity-50"
          style={{
            backgroundImage: "radial-gradient(#C8BFB0 0.7px, transparent 0.7px)",
            backgroundSize: "26px 26px",
          }}
          aria-hidden="true"
        />
        <div className="atlas-panel relative z-10 w-[min(430px,calc(100vw-32px))] rounded-2xl p-7 text-center">
          <BrandMark size={48} className="mx-auto h-12 w-12" />
          <div className="mt-3 font-serif text-[24px] font-semibold tracking-tight text-ink">
            {ui.brand.name}
          </div>
          <div className="mt-1 font-serif text-[13px] text-ink-secondary">
            {ui.brand.subtitle}
          </div>
          <div className="mt-5 text-[11.5px] text-ink-muted">{ui.common.loading}</div>
          <div className="mt-3 space-y-2" aria-hidden="true">
            <div className="atlas-skeleton mx-auto h-2 w-full rounded-full" />
            <div className="atlas-skeleton mx-auto h-2 w-4/5 rounded-full" />
            <div className="atlas-skeleton mx-auto h-2 w-3/5 rounded-full" />
          </div>
          <div className="mt-4 font-mono text-[9px] uppercase tracking-[0.18em] text-ink-muted/80">
            {ui.brand.edition}
          </div>
        </div>
      </div>
    </div>
  );
}

function LoadErrorView({ lang, message }: { lang: Lang; message: string }): JSX.Element {
  const ui = t(lang);
  return (
    <div className="flex h-screen h-[100dvh] w-screen items-center justify-center bg-paper p-6">
      <div className="atlas-panel w-full max-w-md rounded-2xl p-6 text-center">
        <BrandMark size={40} className="mx-auto h-10 w-10" />
        <h1 className="mt-3 font-serif text-[18px] font-semibold text-ink">
          {ui.errors.dataLoad}
        </h1>
        <p className="mt-1.5 break-words text-[11.5px] leading-relaxed text-ink-secondary">
          {message}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-seal/40 bg-seal-soft/70 px-3.5 py-1.5 text-[12px] font-medium text-seal transition hover:bg-seal-soft"
        >
          <RotateCcw size={12} strokeWidth={2} aria-hidden="true" />
          {pickLang(lang, "重新載入", "Reload")}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  App                                                                */
/* ------------------------------------------------------------------ */

export function App(): JSX.Element {
  /* --------------------------- Global state --------------------------- */
  const [mode, setMode] = useState<AtlasMode>(() => readInitialMode());
  const [lang, setLang] = useState<Lang>(() => readInitialLang());
  const [basemap, setBasemap] = useState<BasemapStyle>(() => readInitialBasemap());
  const [selectedSlug, setSelectedSlug] = useState<string | null>(() => {
    const slug = parseHashParams().get("slug");
    return slug && slug.trim() ? slug : null;
  });
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [pinnedSlugs, setPinnedSlugs] = useState<string[]>([]);
  const [leftRailOpen, setLeftRailOpen] = useState(true);
  const isMobile = useIsMobile();
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [comparatorOpen, setComparatorOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState<boolean>(
    () => parseHashParams().get("about") === "1"
  );
  const [exporting, setExporting] = useState(false);
  const [flyToTarget, setFlyToTarget] = useState<{
    lon: number;
    lat: number;
    zoom: number;
    seq: number;
  } | null>(null);
  const flySeqRef = useRef(0);
  const mapRefHandle = useRef<AtlasMapHandle | null>(null);

  /* --------------------------- Data loading --------------------------- */
  const [data, setData] = useState<AtlasDataBundle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    Promise.all([
      loadManifest(),
      loadDialects(),
      loadCharIndex(),
      loadMCFeatures(),
      loadMCValues(),
      loadDistances(),
      loadIslands(),
      loadDiachrony(),
      loadSurprisal(),
    ])
      .then(
        ([
          manifest,
          dialects,
          charIndex,
          mcFeatures,
          mcValues,
          distances,
          islands,
          diachrony,
          surprisal,
        ]) => {
          if (cancelled) return;
          setData({
            manifest,
            dialects,
            charIndex,
            mcFeatures,
            mcValues,
            distances,
            islands,
            diachrony,
            surprisal,
          });
        }
      )
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* --------------------------- Mode 1 state --------------------------- */
  const [selectedChar, setSelectedChar] = useState<string>(() => {
    const raw = parseHashParams().get("char");
    return raw && raw.trim() ? Array.from(raw.trim())[0] : "魚";
  });
  const [charSlot, setCharSlot] = useState<CharSlot>("onset");
  const [charScheme, setCharScheme] = useState<DisplayScheme>(DEFAULT_DISPLAY_SCHEME);
  const [charScope, setCharScope] = useState<CharScope>("all");
  const [charIncludeHistorical, setCharIncludeHistorical] = useState(false);
  const [showPlaceLabels, setShowPlaceLabels] = useState(true);
  const [soundLookupSeed, setSoundLookupSeed] = useState<SoundLookupSeed | null>(null);
  const [activeReflex, setActiveReflex] = useState<string | null>(null);
  const [hoveredReflex, setHoveredReflex] = useState<string | null>(null);
  const [charEntryState, setCharEntryState] = useState<{
    char: string;
    entry: CharEntry | null;
  } | null>(null);

  /* --------------------------- Mode 2 state --------------------------- */
  const [isoFeatureId, setIsoFeatureId] = useState<string>("ISO_05");
  const [isoActiveState, setIsoActiveState] = useState<string | null>(null);
  const [isoHoveredState, setIsoHoveredState] = useState<string | null>(null);
  const [isoShowHull, setIsoShowHull] = useState(false);

  /* --------------------------- Mode 3 state --------------------------- */
  const [phySubMode, setPhySubMode] = useState<PhylogenySubMode>("affinity");
  const [focalSlug, setFocalSlug] = useState<string>("meixian");
  const [phyMetric, setPhyMetric] = useState<DistanceMetric>("clad");
  const [phyTopK, setPhyTopK] = useState<number>(8);
  const [showMds, setShowMds] = useState<boolean>(true);
  const [islandStrictOnly, setIslandStrictOnly] = useState<boolean>(false);
  const [islandRegion, setIslandRegion] = useState<string | null>(null);
  const [showMigrationArcs, setShowMigrationArcs] = useState<boolean>(true);

  /* --------------------------- Mode 5 state --------------------------- */
  const [surpTab, setSurpTab] = useState<SurprisalTab>("q2");
  const [surpQ2Stratum, setSurpQ2Stratum] = useState<"all" | Q2Stratum>("all");
  const [activeSubstratumRank, setActiveSubstratumRank] = useState<number | null>(null);
  const [activeQuadrant, setActiveQuadrant] = useState<QuadrantKey | null>(null);

  /* --------------------------- Derived lookups ------------------------ */
  const dialectBySlug = useMemo(() => {
    const map = new Map<string, DialectRecord>();
    if (data) for (const d of data.dialects) map.set(d.slug, d);
    return map;
  }, [data]);

  const selectedDialect = useMemo<DialectRecord | null>(() => {
    if (!selectedSlug) return null;
    return dialectBySlug.get(selectedSlug) ?? null;
  }, [selectedSlug, dialectBySlug]);

  const flyTo = useCallback((lon: number, lat: number, zoom = 5.6): void => {
    flySeqRef.current += 1;
    setFlyToTarget({ lon, lat, zoom, seq: flySeqRef.current });
  }, []);

  /* --------------------------- Effects -------------------------------- */

  // Resolve simplified URL characters once the index is available.
  useEffect(() => {
    if (!data) return;
    if (selectedChar && !Object.prototype.hasOwnProperty.call(data.charIndex.chars, selectedChar)) {
      const trad = data.charIndex.simp_to_trad[selectedChar];
      if (trad && Object.prototype.hasOwnProperty.call(data.charIndex.chars, trad)) {
        setSelectedChar(trad);
      }
    }
  }, [data, selectedChar]);

  // Load the character entry for Mode 1 so App and CharMapPanel share one fetch.
  useEffect(() => {
    if (!data || mode !== "char" || !selectedChar) return;
    let cancelled = false;
    lookupCharData(selectedChar)
      .then((res) => {
        if (!cancelled) setCharEntryState({ char: selectedChar, entry: res.entry });
      })
      .catch(() => {
        if (!cancelled) setCharEntryState({ char: selectedChar, entry: null });
      });
    return () => {
      cancelled = true;
    };
  }, [data, mode, selectedChar]);

  // Camera defaults when entering a mode (and on first atlas load).
  useEffect(() => {
    if (!data) return;
    if (mode === "char") {
      flyTo(115.6, 24.4, 5.8);
    } else if (mode === "isogloss") {
      flyTo(115.6, 24.7, 5.8);
    } else if (mode === "phylogeny") {
      if (phySubMode === "islands") {
        const preset = REGION_PRESET_BY_KEY.islands;
        flyTo(preset.lon, preset.lat, preset.zoom);
      } else {
        const focal = dialectBySlug.get(focalSlug);
        if (focal && !focal.is_historical) flyTo(focal.lon, focal.lat, 5.6);
        else flyTo(115.6, 24.4, 5.6);
      }
    } else if (mode === "surprisal") {
      flyTo(110.8, 24.2, 4.2);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, mode]);

  // Escape closes About first, then the mobile sheet, Inspector, and Comparator drawer.
  useEffect(() => {
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      if (aboutOpen) {
        setAboutOpen(false);
        return;
      }
      if (mobileSheetOpen) {
        setMobileSheetOpen(false);
        return;
      }
      if (selectedSlug) {
        setSelectedSlug(null);
        return;
      }
      if (comparatorOpen) setComparatorOpen(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [aboutOpen, selectedSlug, comparatorOpen, mobileSheetOpen]);

  // Never leave the mobile control sheet mounted after rotating to desktop.
  useEffect(() => {
    if (!isMobile && mobileSheetOpen) setMobileSheetOpen(false);
  }, [isMobile, mobileSheetOpen]);

  // Lightweight URL hash state sync (#mode=char&char=魚&s...).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (mode !== "char") params.set("mode", mode);
    if (lang !== "zh") params.set("lang", lang);
    if (basemap !== "editorial") params.set("basemap", basemap);
    if (mode === "char" && selectedChar && selectedChar !== "魚") {
      params.set("char", selectedChar);
    }
    if (selectedSlug) params.set("slug", selectedSlug);
    if (mode === "phylogeny" && focalSlug !== "meixian") params.set("focal", focalSlug);
    if (aboutOpen) params.set("about", "1");
    const query = params.toString();
    const nextHash = query ? `#${query}` : "";
    if (window.location.hash !== nextHash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}${nextHash}`
      );
    }
  }, [mode, lang, basemap, selectedChar, selectedSlug, focalSlug, aboutOpen]);

  // Keep in sync when the user edits the URL hash directly.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleHashChange = (): void => {
      const params = parseHashParams();
      const nextMode = params.get("mode");
      if (nextMode && (MODE_ORDER as string[]).includes(nextMode)) {
        setMode(nextMode as AtlasMode);
        setHoveredSlug(null);
      }
      const nextLang = params.get("lang");
      if (nextLang === "en" || nextLang === "zh") setLang(nextLang);
      const nextBasemap = params.get("basemap");
      if (nextBasemap === "modern" || nextBasemap === "editorial") {
        setBasemap(nextBasemap);
      }
      const nextChar = params.get("char");
      if (nextChar && nextChar.trim()) {
        setSelectedChar(Array.from(nextChar.trim())[0]);
        setActiveReflex(null);
        setHoveredReflex(null);
      }
      const nextSlug = params.get("slug");
      if (nextSlug !== null) setSelectedSlug(nextSlug.trim() || null);
      const nextFocal = params.get("focal");
      if (nextFocal && nextFocal.trim()) setFocalSlug(nextFocal.trim());
      setAboutOpen(params.get("about") === "1");
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  /* --------------------------- Mode 1 layers -------------------------- */
  const charMapLayer = useMemo<CharMapLayerData>(() => {
    if (!data || mode !== "char") return { points: NO_POINTS };
    const scoped = scopeDialectsFor(data.dialects, charScope, charIncludeHistorical);
    const entryLoaded = charEntryState?.char === selectedChar;
    const entry = entryLoaded ? charEntryState.entry : null;

    const counts = new Map<string, number>();
    if (entry) {
      for (const d of scoped) {
        const reading = entry.r[d.slug]?.[0];
        if (!reading) continue;
        const key = reflexKeyFor(reading, charSlot, charScheme, d.tones);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    const countsArr = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const { colorMap } = assignCategoryColors(countsArr, 9);
    const slotLabel = t(lang).slots[charSlot].label;

    const points: MapPointDatum[] = scoped.map((d) => {
      const reading = entry?.r[d.slug]?.[0] ?? null;
      const base = {
        slug: d.slug,
        lat: d.lat,
        lon: d.lon,
        // Character mode labels the point with its local reading rather than
        // the place name, preferring H++ (falling back to IPA when H++ is
        // missing). Empty labels are filtered out of the symbol layer, so
        // points without a reading stay unlabeled.
        label: reading
          ? formatReadingLabel(reading, PREFERRED_MAP_LABEL_SCHEME, d.tones)
          : "",
        tooltipTitle: d.name_trad,
        tooltipSubtitle: `${subgroupText(lang, d)} · ${d.location}`,
      };

      if (!entryLoaded) {
        return {
          ...base,
          color: "#B8B0A2",
          radius: d.is_historical ? 4.4 : 3.5,
          opacity: 0.62,
          tooltipBadge: pickLang(lang, "記音載入中…", "Loading readings…"),
          tooltipExtra: d.is_historical
            ? pickLang(lang, "歷史文獻斷面", "Historical textual stratum")
            : d.reference,
          categoryKey: "loading",
        };
      }

      if (!entry || !reading) {
        return {
          ...base,
          color: "#C8BFB0",
          radius: d.is_historical ? 3.8 : 3.2,
          opacity: activeReflex || hoveredReflex ? 0.16 : 0.5,
          tooltipBadge: pickLang(lang, "未收錄此字", "No reading recorded"),
          tooltipExtra: d.location,
          categoryKey: "__missing__",
        };
      }

      const key = reflexKeyFor(reading, charSlot, charScheme, d.tones);
      const color = colorMap.get(key) ?? OTHER_BUCKET_COLOR;
      const matchesReflex = (target: string | null): boolean => {
        if (target === null) return false;
        if (target === OTHER_BUCKET_KEY) return color === OTHER_BUCKET_COLOR;
        return key === target;
      };
      const dimmedByActive = activeReflex !== null && !matchesReflex(activeReflex);
      const dimmedByHover =
        activeReflex === null && hoveredReflex !== null && !matchesReflex(hoveredReflex);
      const dimmed = dimmedByActive || dimmedByHover;
      const emphasized =
        (activeReflex !== null && matchesReflex(activeReflex)) ||
        (hoveredReflex !== null && matchesReflex(hoveredReflex));

      const formatted = formatReadingByScheme(reading, charScheme, d.tones);
      const ipa = formatReadingByScheme(reading, "ipa", d.tones);
      const reflexDisplay = key === "" ? "∅" : key;
      const hppSlots = charScheme === "hpp" && reading[0] ? splitHppSlots(reading[0]) : null;
      const slotSummary = hppSlots
        ? `${hppSlots.onset}-${hppSlots.rhyme}-${hppSlots.coda} · T${hppSlots.tone}`
        : reading[2] || reading[3] || reading[4]
          ? `${reading[2] || "∅"}-${reading[3] || "∅"}-${reading[4] || "∅"} · T${reading[5] || "—"}`
          : null;
      const valueExtra = [
        ipa && ipa !== formatted ? `IPA ${ipa}` : null,
        charScheme !== "hpp" ? `H++ ${reading[0] || "—"}` : null,
        slotSummary,
      ]
        .filter(Boolean)
        .join(" · ");

      return {
        ...base,
        color: dimmed ? "#B8B0A2" : color,
        radius:
          (d.is_historical ? 4.8 : 5.1) +
          (emphasized && !dimmed ? 1.8 : 0) -
          (charScope === "all" ? 0.35 : 0),
        opacity: dimmed ? 0.14 : 1,
        tooltipBadge: `${d.is_historical ? pickLang(lang, "歷史 · ", "Historical · ") : ""}${slotLabel} ${reflexDisplay}`,
        tooltipValue: formatted || "—",
        tooltipExtra: valueExtra,
        categoryKey: key,
        isHighlighted: emphasized && !dimmed,
      };
    });

    return { points };
  }, [
    data,
    mode,
    charScope,
    charIncludeHistorical,
    charEntryState,
    selectedChar,
    charSlot,
    charScheme,
    activeReflex,
    hoveredReflex,
    lang,
  ]);

  // Shared legend/count model for Mode 1 (same scoped dialects, reflex keys and
  // colour assignment as charMapLayer so mobile legend pills match map dots).
  const charLegendModel = useMemo<CharLegendModel>(() => {
    if (!data || mode !== "char") return { legend: [], total: 0 };
    const entryLoaded = charEntryState?.char === selectedChar;
    const entry = entryLoaded ? (charEntryState?.entry ?? null) : null;
    const scoped = scopeDialectsFor(data.dialects, charScope, charIncludeHistorical);
    return computeCharLegendModel(entry, scoped, charSlot, charScheme);
  }, [
    data,
    mode,
    charEntryState,
    selectedChar,
    charScope,
    charIncludeHistorical,
    charSlot,
    charScheme,
  ]);

  // Reading spotlight context for DialectInspector in Mode 1.
  const activeCharContext = useMemo<ActiveCharContext | null>(() => {
    if (mode !== "char" || !selectedDialect || !selectedChar) return null;
    const entryLoaded = charEntryState?.char === selectedChar;
    const entry = entryLoaded ? (charEntryState?.entry ?? null) : null;
    const readings = entry?.r[selectedDialect.slug] ?? [];
    const primary = readings[0] ?? null;
    const reflexKey = primary
      ? reflexKeyFor(primary, charSlot, charScheme, selectedDialect.tones)
      : null;
    let reflexColor: string | null = null;
    if (reflexKey !== null) {
      const direct = charLegendModel.legend.find((row) => row.key === reflexKey);
      const other = charLegendModel.legend.find((row) => row.key === OTHER_BUCKET_KEY);
      reflexColor = direct?.color ?? other?.color ?? OTHER_BUCKET_COLOR;
    }
    const mcSummary =
      data?.charIndex.chars[selectedChar]?.[2]?.trim() ||
      entry?.mc?.[0]?.mc_pos ||
      undefined;
    return {
      char: selectedChar,
      mcSummary,
      readings,
      scheme: charScheme,
      slot: charSlot,
      reflexKey,
      reflexColor,
    };
  }, [
    mode,
    selectedDialect,
    selectedChar,
    charEntryState,
    charSlot,
    charScheme,
    charMapLayer,
    charLegendModel,
    data,
  ]);

  /* --------------------------- Mode 2 layers -------------------------- */
  const isoMapLayer = useMemo<IsoMapLayerData>(() => {
    if (!data || mode !== "isogloss") return { points: NO_POINTS, polygons: NO_POLYGONS };
    const { dialects, mcFeatures, mcValues } = data;
    const feature =
      mcFeatures.find((f) => f.id === isoFeatureId) ?? mcFeatures[0] ?? null;
    if (!feature) return { points: NO_POINTS, polygons: NO_POLYGONS };
    const featureValues = mcValues[feature.id] ?? {};
    const codeIndex = new Map<string, number>();
    feature.codes.forEach((code, i) => codeIndex.set(code.code, i));
    const colorForCode = (code: string): string => {
      const idx = codeIndex.get(code);
      return CATEGORICAL_PALETTE[(idx !== undefined && idx >= 0 ? idx : 9) % CATEGORICAL_PALETTE.length];
    };
    const domainLabel = t(lang).domains[feature.domain];
    const points: MapPointDatum[] = [];
    const coordsByState = new Map<string, Array<[number, number]>>();

    for (const d of dialects) {
      if (d.is_historical) continue;
      const val = featureValues[d.slug];
      if (!val) {
        points.push({
          slug: d.slug,
          lat: d.lat,
          lon: d.lon,
          color: "#C8BFB0",
          radius: 3.1,
          opacity: isoActiveState || isoHoveredState ? 0.14 : 0.5,
          tooltipTitle: d.name_trad,
          tooltipSubtitle: `${subgroupText(lang, d)} · ${d.location}`,
          tooltipBadge: pickLang(lang, "未收錄此特徵", "Feature not recorded"),
          categoryKey: "__missing__",
        });
        continue;
      }
      const [code, reflex, support, total, ratio, secondary] = val;
      const matchesActive = isoActiveState === null || isoActiveState === code;
      const matchesHover = isoHoveredState === null || isoHoveredState === code;
      const dimmed =
        !matchesActive ||
        (isoActiveState === null && isoHoveredState !== null && !matchesHover);
      const emphasized =
        (isoActiveState !== null && matchesActive) ||
        (isoHoveredState !== null && matchesHover);
      const color = colorForCode(code);
      const stateLabel = isoStateLabel(feature, code, lang);

      const details = [
        `${pickLang(lang, "支持", "support")} ${support}/${total}`,
        `${(ratio * 100).toFixed(0)}%`,
        secondary ? `${pickLang(lang, "次讀", "secondary")} ${secondary}` : null,
      ]
        .filter(Boolean)
        .join(" · ");

      points.push({
        slug: d.slug,
        lat: d.lat,
        lon: d.lon,
        color: dimmed ? "#B8B0A2" : color,
        radius: (emphasized ? 6.4 : 4.25) - (dimmed ? 0.8 : 0),
        opacity: dimmed ? 0.15 : 0.96,
        tooltipTitle: d.name_trad,
        tooltipSubtitle: `${subgroupText(lang, d)} · ${d.location}`,
        tooltipBadge: `${domainLabel} · ${stateLabel}`,
        tooltipValue: reflex || "—",
        tooltipExtra: details,
        categoryKey: code,
        isHighlighted: emphasized && !dimmed,
      });

      if (!dimmed) {
        let arr = coordsByState.get(code);
        if (!arr) {
          arr = [];
          coordsByState.set(code, arr);
        }
        arr.push([d.lon, d.lat]);
      }
    }

    const polygons: MapPolygonDatum[] = [];
    if (isoShowHull) {
      for (const [code, coords] of coordsByState) {
        if (coords.length < 3) continue;
        const ring = computeConvexHull(coords);
        if (ring.length < 4) continue;
        const color = colorForCode(code);
        polygons.push({
          id: `hull-${feature.id}-${code}`,
          coordinates: ring,
          fillColor: color,
          strokeColor: color,
          label: `${feature.name} · ${isoStateLabel(feature, code, lang)}`,
        });
      }
    }

    return { points, polygons };
  }, [data, mode, isoFeatureId, isoActiveState, isoHoveredState, isoShowHull, lang]);

  /* --------------------------- Mode 3 layers -------------------------- */
  const phyMapLayer = useMemo<PhyMapLayerData>(() => {
    if (!data || mode !== "phylogeny") return { points: NO_POINTS, arcs: NO_ARCS };
    const { dialects, distances, islands } = data;
    const modern = dialects.filter((d) => !d.is_historical);

    if (phySubMode === "affinity") {
      const focal = dialectBySlug.get(focalSlug) ?? null;
      const focalValid =
        focal !== null && !focal.is_historical && distances.slugs.includes(focal.slug);

      if (!focal || !focalValid) {
        const points: MapPointDatum[] = modern.map((d) => ({
          slug: d.slug,
          lat: d.lat,
          lon: d.lon,
          color: subgroupColor(d),
          radius: 4,
          opacity: 0.78,
          tooltipTitle: d.name_trad,
          tooltipSubtitle: `${subgroupText(lang, d)} · ${d.location}`,
          categoryKey: d.subgroup_short,
        }));
        return { points, arcs: NO_ARCS };
      }

      const withDistances: Array<{ dialect: DialectRecord; dist: number }> = [];
      for (const d of modern) {
        if (d.slug === focal.slug) continue;
        const dist = getPairwiseDistance(distances, focal.slug, d.slug, phyMetric);
        if (dist !== null) withDistances.push({ dialect: d, dist });
      }
      withDistances.sort(
        (a, b) => a.dist - b.dist || a.dialect.name_trad.localeCompare(b.dialect.name_trad)
      );
      const top = withDistances.slice(0, phyTopK);
      const rampMax = top.length > 0 && top[top.length - 1].dist > 0 ? top[top.length - 1].dist : 1;
      const rankBySlug = new Map<string, { rank: number; dist: number }>();
      top.forEach((item, idx) => rankBySlug.set(item.dialect.slug, { rank: idx + 1, dist: item.dist }));
      const distBySlug = new Map<string, number>();
      for (const item of withDistances) distBySlug.set(item.dialect.slug, item.dist);

      const focalDelta =
        phyMetric === "clad" ? focal.delta_clad : focal.delta_phon;
      const points: MapPointDatum[] = modern.map((d) => {
        const baseSubtitle = `${subgroupText(lang, d)} · ${d.location}`;
        if (d.slug === focal.slug) {
          return {
            slug: d.slug,
            lat: d.lat,
            lon: d.lon,
            color: "#B83B28",
            radius: 8.8,
            opacity: 1,
            strokeColor: "#FBF9F4",
            strokeWidth: 2.4,
            tooltipTitle: d.name_trad,
            tooltipSubtitle: `${subgroupText(lang, d)} · ${pickLang(lang, "親緣焦點方言", "Focal variety")}`,
            tooltipBadge: pickLang(lang, "焦距中心", "Focal centre"),
            tooltipValue: focalDelta !== null ? `δ ${focalDelta.toFixed(4)}` : "δ —",
            tooltipExtra: d.location,
            categoryKey: "focal",
            isHighlighted: true,
          };
        }
        const rankInfo = rankBySlug.get(d.slug);
        const dist = distBySlug.get(d.slug);
        if (rankInfo) {
          const color = interpolateDistanceColor(rankInfo.dist, 0, rampMax);
          const rankFrac = top.length > 1 ? (rankInfo.rank - 1) / (top.length - 1) : 0;
          return {
            slug: d.slug,
            lat: d.lat,
            lon: d.lon,
            color,
            radius: 6.6 - rankFrac * 1.8,
            opacity: 0.98,
            tooltipTitle: d.name_trad,
            tooltipSubtitle: baseSubtitle,
            tooltipBadge: `Top ${rankInfo.rank} · ${pickLang(lang, "最近親緣", "nearest kin")}`,
            tooltipValue: `d = ${rankInfo.dist.toFixed(4)}`,
            tooltipExtra: `${pickLang(lang, "與", "to")} ${focal.name_trad} · ${subgroupText(lang, d)}`,
            categoryKey: "affinity-top",
            isHighlighted: true,
          };
        }
        return {
          slug: d.slug,
          lat: d.lat,
          lon: d.lon,
          color: subgroupColor(d),
          radius: 3.4,
          opacity: 0.46,
          tooltipTitle: d.name_trad,
          tooltipSubtitle: baseSubtitle,
          tooltipBadge: subgroupText(lang, d),
          tooltipValue:
            dist !== undefined ? `d = ${dist.toFixed(4)}` : undefined,
          tooltipExtra: d.location,
          categoryKey: d.subgroup_short,
        };
      });

      const arcs: MapArcDatum[] = top.map((item, idx) => {
        const rankFrac = top.length > 1 ? idx / (top.length - 1) : 0;
        return {
          id: `aff-${focal.slug}-${item.dialect.slug}`,
          from: [focal.lon, focal.lat],
          to: [item.dialect.lon, item.dialect.lat],
          color: interpolateDistanceColor(item.dist, 0, rampMax),
          width: 2.7 - rankFrac * 1.15,
          opacity: 0.86 - rankFrac * 0.28,
          label: `${focal.name_trad} → ${item.dialect.name_trad} · ${item.dist.toFixed(4)}`,
        };
      });

      return { points, arcs };
    }

    /* ------------------- Sub-mode B: migration islands ------------------ */
    const filtered = islands.attributions.filter((a) => {
      if (islandStrictOnly && !a.is_strict_island) return false;
      if (islandRegion && a.migration_region !== islandRegion) return false;
      return true;
    });
    const homelandByKey = new Map(islands.homelands.map((h) => [h.key, h]));
    const top1Counts = new Map<string, number>();
    for (const a of filtered) {
      top1Counts.set(a.top1_homeland, (top1Counts.get(a.top1_homeland) ?? 0) + 1);
    }

    const points: MapPointDatum[] = filtered.map((a) => {
      const homeland = homelandByKey.get(a.top1_homeland);
      const color = homeland?.color ?? "#6C737E";
      const homelandName =
        lang === "en"
          ? homeland?.name_en ?? a.top1_homeland
          : homeland?.name_zh ?? a.top1_homeland;
      const regionName =
        lang === "en"
          ? a.migration_region.replace(/_/g, " ")
          : t("zh").migrationRegions[a.migration_region] ?? a.migration_region;
      const dispFrac = clampNumber(a.displacement_km / 2600, 0, 1);
      const radius = 5.1 + dispFrac * 2.4 + (a.is_strict_island ? 0.5 : 0);
      return {
        slug: a.slug,
        lat: a.lat,
        lon: a.lon,
        color,
        radius,
        opacity: islandStrictOnly ? 0.98 : a.is_strict_island ? 0.95 : 0.62,
        tooltipTitle: a.name_trad,
        tooltipSubtitle: `${regionName} · ${a.location}`,
        tooltipBadge: `${homelandName} ${(a.top1_weight * 100).toFixed(0)}%`,
        tooltipValue: `距 ${Math.round(a.displacement_km).toLocaleString("en-US")} km`,
        tooltipExtra: `${pickLang(lang, "保留", "retention")} ${(a.founder_retention * 100).toFixed(0)}% · ${pickLang(lang, "官話", "Mand.")} ${(a.contact_mandarin * 100).toFixed(0)}% · ${pickLang(lang, "粵", "Yue")} ${(a.contact_yue * 100).toFixed(0)}% · ${pickLang(lang, "閩", "Min")} ${(a.contact_min * 100).toFixed(0)}%`,
        categoryKey: a.top1_homeland,
        isHighlighted: a.is_strict_island,
      };
    });

    const homelandPoints: MapPointDatum[] = islands.homelands.map((h) => ({
      slug: `homeland:${h.key}`,
      lat: h.lat,
      lon: h.lon,
      color: h.color,
      radius: 8.2,
      opacity: 1,
      strokeColor: "#FBF9F4",
      strokeWidth: 2.2,
      tooltipTitle: lang === "en" ? `${h.name_en} (${h.name_zh})` : `${h.name_zh}（${h.name_en}）`,
      tooltipSubtitle: pickLang(lang, "祖源地質心 · Homeland centroid", "Ancestral homeland centroid"),
      tooltipBadge: pickLang(lang, "七原鄉之一", "One of 7 homelands"),
      tooltipValue: `${top1Counts.get(h.key) ?? 0} ${pickLang(lang, "點第一祖源", "top-1 attributions")}`,
      tooltipExtra: `${h.lat.toFixed(2)}°N, ${h.lon.toFixed(2)}°E`,
      categoryKey: "homeland",
      isHighlighted: true,
    }));

    const arcs: MapArcDatum[] = [];
    if (showMigrationArcs) {
      for (const a of filtered) {
        const homeland = homelandByKey.get(a.top1_homeland);
        const color = homeland?.color ?? "#6C737E";
        const dispFrac = clampNumber(a.displacement_km / 2600, 0, 1);
        arcs.push({
          id: `mig-${a.slug}`,
          from: [a.homeland_lon, a.homeland_lat],
          to: [a.lon, a.lat],
          color,
          width: 1.25 + dispFrac * 0.85,
          opacity: 0.42 + a.top1_weight * 0.35,
          label: `${homeland ? (lang === "en" ? homeland.name_en : homeland.name_zh) : a.top1_homeland} → ${a.name_trad}`,
        });
      }
    }

    return { points: [...points, ...homelandPoints], arcs };
  }, [
    data,
    mode,
    phySubMode,
    focalSlug,
    phyMetric,
    phyTopK,
    islandStrictOnly,
    islandRegion,
    showMigrationArcs,
    dialectBySlug,
    lang,
  ]);

  /* --------------------------- Mode 5 layers -------------------------- */
  const surpMapLayer = useMemo<MapPointDatum[]>(() => {
    if (!data || mode !== "surprisal") return NO_POINTS;
    const { dialects, surprisal } = data;
    const modern = dialects.filter((d) => !d.is_historical);

    const activeSubstratum =
      activeSubstratumRank === null
        ? null
        : surprisal.substratum.find((r) => r.rank === activeSubstratumRank) ?? null;
    const sharingSlugs = activeSubstratum
      ? new Set(activeSubstratum.dialect_slugs)
      : null;

    interface QuantumAgg {
      count: number;
      maxMc: number;
      maxPeer: number;
      quadrantCounts: Map<string, number>;
    }
    const auditAgg = new Map<string, QuantumAgg>();
    if (surpTab === "scatter") {
      for (const row of surprisal.top500) {
        const qKey = resolveQuadrantKey(row.quadrant);
        if (activeQuadrant !== null && qKey !== activeQuadrant) continue;
        let agg = auditAgg.get(row.dialect_slug);
        if (!agg) {
          agg = { count: 0, maxMc: 0, maxPeer: 0, quadrantCounts: new Map() };
          auditAgg.set(row.dialect_slug, agg);
        }
        agg.count += 1;
        agg.maxMc = Math.max(agg.maxMc, row.surp_mc);
        agg.maxPeer = Math.max(agg.maxPeer, row.surp_peer);
        agg.quadrantCounts.set(qKey, (agg.quadrantCounts.get(qKey) ?? 0) + 1);
      }
    }

    const dominantQuadrant = (agg: QuantumAgg): string => {
      let best = "NORMAL";
      let bestCount = -1;
      for (const key of ["Q1_BUG", "Q2_SUBSTRATUM", "Q3_CONVERGENT"]) {
        const c = agg.quadrantCounts.get(key) ?? 0;
        if (c > bestCount) {
          best = key;
          bestCount = c;
        }
      }
      return best;
    };

    return modern.map((d) => {
      const base = {
        slug: d.slug,
        lat: d.lat,
        lon: d.lon,
        tooltipTitle: d.name_trad,
        tooltipSubtitle: `${subgroupText(lang, d)} · ${d.location}`,
      };

      if (surpTab === "q2") {
        const count = surprisal.dialect_substratum_counts[d.slug] ?? 0;
        if (activeSubstratum && sharingSlugs) {
          const sMeta = Q2_STRATUM_META[activeSubstratum.stratum];
          if (sharingSlugs.has(d.slug)) {
            return {
              ...base,
              color: sMeta.color,
              radius: 6.2,
              opacity: 1,
              tooltipBadge: "Q2 · " + (lang === "en" ? sMeta.enShort : sMeta.zhShort),
              tooltipValue: activeSubstratum.example_ipa,
              tooltipExtra: `${activeSubstratum.char} · ${pickLang(lang, "普", "Mand.")} ${activeSubstratum.mandarin_pinyin} · ${activeSubstratum.mc_pos} · ${activeSubstratum.n_dialects} ${pickLang(lang, "點共享", "sharing dialects")}`,
              categoryKey: "q2-sharing",
              isHighlighted: true,
            };
          }
          return {
            ...base,
            color: "#C8BFB0",
            radius: 2.7,
            opacity: 0.38,
            tooltipBadge:
              count > 0
                ? `${count} ${pickLang(lang, "項泛客異讀", "pan-Hakka irregulars")}`
                : pickLang(lang, "未共享此候選", "Not sharing this candidate"),
            tooltipExtra: d.location,
            categoryKey: "muted",
          };
        }
        return {
          ...base,
          color: subgroupColor(d),
          radius: 4.0,
          opacity: 0.84,
          tooltipBadge:
            count > 0
              ? `${count} ${pickLang(lang, "項泛客異讀", "pan-Hakka irregulars")}`
              : pickLang(lang, "泛客異讀掃描", "Pan-Hakka scan"),
          tooltipExtra: d.location,
          categoryKey: d.subgroup_short,
        };
      }

      if (surpTab === "q1") {
        const count = surprisal.dialect_qa_counts[d.slug] ?? 0;
        if (count > 0) {
          return {
            ...base,
            color: "#B83B28",
            radius: 4.3 + Math.min(3.2, count * 0.55),
            opacity: 0.94,
            tooltipBadge: `${count} ${pickLang(lang, "項上游勘誤", "upstream anomalies")}`,
            tooltipValue: `${count}`,
            tooltipExtra: `${subgroupText(lang, d)} · ${d.location}`,
            categoryKey: "qa",
            isHighlighted: count >= 4,
          };
        }
        return {
          ...base,
          color: "#B8B0A2",
          radius: 2.9,
          opacity: 0.42,
          tooltipBadge: pickLang(lang, "無勘誤紀錄", "No recorded anomalies"),
          tooltipExtra: d.location,
          categoryKey: "muted",
        };
      }

      // Scatter tab
      const agg = auditAgg.get(d.slug);
      if (agg) {
        const qKey = activeQuadrant ?? dominantQuadrant(agg);
        const color = QUADRANT_COLORS[qKey] ?? QUADRANT_COLORS.NORMAL;
        const meta = qKey in QUADRANT_META ? QUADRANT_META[qKey as QuadrantKey] : null;
        const badge = meta
          ? lang === "en"
            ? meta.shortEn
            : meta.shortZh
          : activeQuadrant
            ? activeQuadrant
            : pickLang(lang, "四象限審計", "Quadrant audit");
        return {
          ...base,
          color,
          radius: 4.3 + Math.min(4.2, agg.count * 0.75),
          opacity: 0.94,
          tooltipBadge: badge,
          tooltipValue: `${agg.count}`,
          tooltipExtra: `${pickLang(lang, "最高", "max")} MC ${agg.maxMc.toFixed(1)} · Peer ${agg.maxPeer.toFixed(1)} bits · ${d.location}`,
          categoryKey: qKey,
          isHighlighted: true,
        };
      }
      return {
        ...base,
        color: "#C8BFB0",
        radius: 2.7,
        opacity: activeQuadrant !== null ? 0.2 : 0.34,
        tooltipBadge: activeQuadrant
          ? pickLang(lang, "此象限無審計讀音", "No audited reading in this quadrant")
          : pickLang(lang, "無 Top-500 審計讀音", "No top-500 audited reading"),
        tooltipExtra: d.location,
        categoryKey: "muted",
      };
    });
  }, [data, mode, surpTab, activeSubstratumRank, activeQuadrant, lang]);

  /* --------------------------- Handlers ------------------------------- */
  const handleSelectChar = useCallback(
    (char: string, defaultSlot?: CharSlot): void => {
      setSelectedChar(char);
      if (defaultSlot) setCharSlot(defaultSlot);
      setActiveReflex(null);
      setHoveredReflex(null);
      // Phone UX: tapping a featured character chip reveals the refreshed map.
      if (isMobile && defaultSlot) setMobileSheetOpen(false);
    },
    [isMobile]
  );

  const handleCharSlotChange = useCallback((next: CharSlot): void => {
    setCharSlot(next);
    setActiveReflex(null);
    setHoveredReflex(null);
  }, []);

  const handleCharSchemeChange = useCallback((next: DisplayScheme): void => {
    setCharScheme(next);
    setActiveReflex(null);
    setHoveredReflex(null);
  }, []);

  const handleTogglePin = useCallback((slug: string): void => {
    setPinnedSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 4) return prev;
      return [...prev, slug];
    });
  }, []);

  const handleSelectDialect = useCallback(
    (slug: string): void => {
      if (!dialectBySlug.has(slug)) return;
      setSelectedSlug(slug);
      if (isMobile) setMobileSheetOpen(false);
      if (mode === "phylogeny" && phySubMode === "affinity") {
        const d = dialectBySlug.get(slug);
        if (d && !d.is_historical) setFocalSlug(slug);
      }
    },
    [dialectBySlug, mode, phySubMode, isMobile]
  );

  const handleSelectInspectorDialect = useCallback(
    (slug: string): void => {
      setSelectedSlug(slug);
      if (isMobile) setMobileSheetOpen(false);
      const d = dialectBySlug.get(slug);
      if (d) flyTo(d.lon, d.lat, 6.8);
    },
    [dialectBySlug, flyTo, isMobile]
  );

  const handleLookupHomophones = useCallback(
    (slug: string, reading: CompactReading): void => {
      const query = reading[1] || reading[0];
      if (!query) return;
      setSoundLookupSeed({ slug, query, seq: Date.now() });
      if (isMobile) {
        setSelectedSlug(null);
        setMobileSheetOpen(true);
      } else {
        setLeftRailOpen(true);
      }
    },
    [isMobile]
  );

  const handleSoundLookupSeedConsumed = useCallback((): void => {
    setSoundLookupSeed(null);
  }, []);

  const handleModeChange = useCallback((nextMode: AtlasMode): void => {
    setMode(nextMode);
    setHoveredSlug(null);
    setComparatorOpen(false);
    setMobileSheetOpen(false);
  }, []);

  const handleFocusPhylogeny = useCallback(
    (slug: string): void => {
      const d = dialectBySlug.get(slug);
      setPhySubMode("affinity");
      if (d && !d.is_historical) setFocalSlug(slug);
      setComparatorOpen(false);
      setMobileSheetOpen(false);
      setMode("phylogeny");
    },
    [dialectBySlug]
  );

  const handleToggleComparator = useCallback((): void => {
    setComparatorOpen((prev) => {
      const next = !prev;
      if (next) setSelectedSlug(null);
      return next;
    });
    if (isMobile) setMobileSheetOpen(false);
  }, [isMobile]);

  const handleExportPng = useCallback((): void => {
    const handle = mapRefHandle.current;
    if (!handle) return;
    const ui = t(lang);
    let title: string;
    if (mode === "char") {
      title = `HakkaAtlas · ${selectedChar} · ${ui.modes.char.label}`;
    } else if (mode === "diachrony") {
      title = pickLang(lang, "HakkaAtlas · 百年演變 1860–2024", "HakkaAtlas · Diachrony 1860–2024");
    } else if (mode === "phylogeny") {
      title = `HakkaAtlas · ${ui.modes.phylogeny.label}`;
    } else {
      title = `HakkaAtlas · ${ui.modes[mode].label}`;
    }
    setExporting(true);
    try {
      handle.exportPng(title);
    } finally {
      window.setTimeout(() => setExporting(false), 1000);
    }
  }, [mode, lang, selectedChar]);

  const handleIsoFeatureSelect = useCallback((id: string): void => {
    setIsoFeatureId(id);
    setIsoActiveState(null);
    setIsoHoveredState(null);
  }, []);

  const handlePhySubModeChange = useCallback(
    (nextSub: PhylogenySubMode): void => {
      setPhySubMode(nextSub);
      setHoveredSlug(null);
      if (nextSub === "islands") {
        const preset = REGION_PRESET_BY_KEY.islands;
        flyTo(preset.lon, preset.lat, preset.zoom);
      } else {
        const focal = dialectBySlug.get(focalSlug);
        if (focal && !focal.is_historical) flyTo(focal.lon, focal.lat, 5.6);
        else flyTo(115.6, 24.4, 5.6);
      }
    },
    [dialectBySlug, focalSlug, flyTo]
  );

  const handlePhyTopKChange = useCallback((k: number): void => {
    setPhyTopK(clampNumber(Math.round(k), 3, 15));
  }, []);

  const handleMobileFlyTo = useCallback(
    (lon: number, lat: number, zoom?: number): void => {
      flyTo(lon, lat, zoom);
      setMobileSheetOpen(false);
    },
    [flyTo]
  );

  const handleMobilePhySubModeChange = useCallback(
    (nextSub: PhylogenySubMode): void => {
      handlePhySubModeChange(nextSub);
      setMobileSheetOpen(false);
    },
    [handlePhySubModeChange]
  );

  // Curated dialect tiers outrank co-located MCPDict points when the map
  // hit-tests or paints overlapping markers (see utils/dialects.ts).
  const prioritizedMapPoints = useMemo<MapPointDatum[]>(() => {
    if (!data || mode === "diachrony") return NO_POINTS;
    const raw =
      mode === "char"
        ? charMapLayer.points
        : mode === "isogloss"
          ? isoMapLayer.points
          : mode === "phylogeny"
            ? phyMapLayer.points
            : surpMapLayer;
    return applyDialectPointPriority(raw, data.dialects);
  }, [data, mode, charMapLayer, isoMapLayer, phyMapLayer, surpMapLayer]);

  /* --------------------------- Early returns -------------------------- */
  if (loadError) {
    return <LoadErrorView lang={lang} message={loadError} />;
  }
  if (!data) {
    return <ArchivalLoadingSkeleton lang={lang} />;
  }

  const ui = t(lang);
  const mapPoints = prioritizedMapPoints;
  const mapArcs = mode === "phylogeny" ? phyMapLayer.arcs : NO_ARCS;
  const mapPolygons = mode === "isogloss" ? isoMapLayer.polygons : NO_POLYGONS;
  const charEntryForPanel =
    charEntryState && charEntryState.char === selectedChar
      ? charEntryState.entry
      : undefined;

  const railWidthClass = mode === "surprisal" ? "w-[390px]" : "w-[348px]";

  const mobileContentStyle = isMobile
    ? { marginBottom: "calc(56px + env(safe-area-inset-bottom, 0px))" }
    : undefined;

  /* ---- Mobile peek-bar summaries ---------------------------------- */
  const activeFeature =
    data.mcFeatures.find((f) => f.id === isoFeatureId) ?? data.mcFeatures[0] ?? null;
  const isoActiveLabel =
    activeFeature && isoActiveState
      ? isoStateLabel(activeFeature, isoActiveState, lang)
      : null;
  const focalDialectRecord = dialectBySlug.get(focalSlug) ?? null;
  const activeSubstratumRow =
    activeSubstratumRank === null
      ? null
      : data.surprisal.substratum.find((row) => row.rank === activeSubstratumRank) ?? null;
  const activeQuadrantText = activeQuadrant
    ? ui.quadrants[activeQuadrant] ?? activeQuadrant
    : null;
  const phyPeekMetric =
    phyMetric === "clad"
      ? pickLang(lang, "分支距離", "Cladistic")
      : pickLang(lang, "語音距離", "Phonetic");
  const surpTabLabel =
    surpTab === "q2"
      ? pickLang(lang, "Q2 泛客異讀", "Q2 Pan-Hakka")
      : surpTab === "q1"
        ? pickLang(lang, "Q1 上游勘誤", "Q1 QA Errors")
        : pickLang(lang, "Top-500 散點", "Top-500 Scatter");
  const surpPeekTitle =
    surpTab === "q2"
      ? activeSubstratumRow
        ? `${surpTabLabel} · ${activeSubstratumRow.char}${
            lang === "en"
              ? ` (${Q2_STRATUM_META[activeSubstratumRow.stratum].enShort})`
              : `（${Q2_STRATUM_META[activeSubstratumRow.stratum].zhShort}）`
          }`
        : `${surpTabLabel} (${data.surprisal.substratum.length})`
      : surpTab === "q1"
        ? `${surpTabLabel} (${data.surprisal.qa_rows.length})`
        : `${surpTabLabel} (${data.surprisal.top500.length})`;
  const surpPeekSub =
    surpTab === "q2"
      ? activeSubstratumRow
        ? `${activeSubstratumRow.n_dialects} ${ui.common.points} · ${activeSubstratumRow.example_ipa} · ${pickLang(lang, "普", "Mand.")} ${activeSubstratumRow.mandarin_pinyin}`
        : `${data.surprisal.substratum.length} ${pickLang(lang, "項 · 含現代推普與官話分層", "items · Mandarin-stratified")}`
      : surpTab === "q1"
        ? `${data.surprisal.qa_rows.length} ${pickLang(lang, "項勘誤", "anomalies")}`
        : activeQuadrantText ??
          `${data.surprisal.top500.length} ${pickLang(lang, "筆審計讀音", "audited readings")}`;

  /* ---- Shared mode panel (desktop rail + mobile sheet) ------------- */
  const modePanel = (
    <>
      {mode === "char" && (
        <CharMapPanel
          lang={lang}
          dialects={data.dialects}
          charIndex={data.charIndex}
          selectedChar={selectedChar}
          onSelectChar={handleSelectChar}
          entry={charEntryForPanel}
          slot={charSlot}
          onSlotChange={handleCharSlotChange}
          scheme={charScheme}
          onSchemeChange={handleCharSchemeChange}
          scope={charScope}
          onScopeChange={setCharScope}
          includeHistorical={charIncludeHistorical}
          onIncludeHistoricalChange={setCharIncludeHistorical}
          showPlaceLabels={showPlaceLabels}
          onShowPlaceLabelsChange={setShowPlaceLabels}
          activeReflex={activeReflex}
          onActiveReflexChange={setActiveReflex}
          hoveredReflex={hoveredReflex}
          onHoverReflex={setHoveredReflex}
          soundLookupSeed={soundLookupSeed}
          onSoundLookupSeedConsumed={handleSoundLookupSeedConsumed}
          onMobileAutoClose={isMobile ? () => setMobileSheetOpen(false) : undefined}
        />
      )}
      {mode === "isogloss" && (
        <IsoglossPanel
          lang={lang}
          mcFeatures={data.mcFeatures}
          mcValues={data.mcValues}
          dialects={data.dialects}
          selectedFeatureId={isoFeatureId}
          onSelectFeature={handleIsoFeatureSelect}
          activeState={isoActiveState}
          onActiveStateChange={setIsoActiveState}
          hoveredState={isoHoveredState}
          onHoverState={setIsoHoveredState}
          showHull={isoShowHull}
          onShowHullChange={setIsoShowHull}
          showPlaceLabels={showPlaceLabels}
          onShowPlaceLabelsChange={setShowPlaceLabels}
        />
      )}
      {mode === "phylogeny" && (
        <PhylogenyPanel
          dialects={data.dialects}
          distances={data.distances}
          islands={data.islands}
          lang={lang}
          subMode={phySubMode}
          onSubModeChange={isMobile ? handleMobilePhySubModeChange : handlePhySubModeChange}
          focalSlug={focalSlug}
          onFocalSlugChange={setFocalSlug}
          metric={phyMetric}
          onMetricChange={setPhyMetric}
          topK={phyTopK}
          onTopKChange={handlePhyTopKChange}
          showMds={showMds}
          onShowMdsChange={setShowMds}
          strictOnly={islandStrictOnly}
          onStrictOnlyChange={setIslandStrictOnly}
          islandRegion={islandRegion}
          onIslandRegionChange={setIslandRegion}
          showMigrationArcs={showMigrationArcs}
          onShowMigrationArcsChange={setShowMigrationArcs}
          selectedSlug={selectedSlug}
          hoveredSlug={hoveredSlug}
          onSelectDialect={handleSelectInspectorDialect}
          onHoverDialect={setHoveredSlug}
          onFlyTo={isMobile ? handleMobileFlyTo : flyTo}
        />
      )}
      {mode === "surprisal" && (
        <SurprisalPanel
          surprisal={data.surprisal}
          dialects={data.dialects}
          lang={lang}
          tab={surpTab}
          onTabChange={setSurpTab}
          activeSubstratumRank={activeSubstratumRank}
          onActiveSubstratumChange={setActiveSubstratumRank}
          activeQuadrant={activeQuadrant}
          onActiveQuadrantChange={setActiveQuadrant}
          q2Stratum={surpQ2Stratum}
          onQ2StratumChange={setSurpQ2Stratum}
          selectedSlug={selectedSlug}
          onSelectDialect={handleSelectInspectorDialect}
          onFlyTo={isMobile ? handleMobileFlyTo : flyTo}
        />
      )}
    </>
  );

  return (
    <div className="flex h-screen h-[100dvh] w-screen flex-col overflow-hidden bg-paper text-ink">
      <TopBar
        mode={mode}
        onModeChange={handleModeChange}
        lang={lang}
        onLangChange={setLang}
        basemap={basemap}
        onBasemapChange={setBasemap}
        pinnedSlugs={pinnedSlugs}
        comparatorOpen={comparatorOpen}
        onToggleComparator={handleToggleComparator}
        onExportPng={handleExportPng}
        exporting={exporting}
        aboutOpen={aboutOpen}
        onToggleAbout={() => setAboutOpen((prev) => !prev)}
      />

      {mode === "diachrony" ? (
        <div className="relative min-h-0 flex-1 overflow-hidden" style={mobileContentStyle}>
          <DiachronyView
            diachrony={data.diachrony}
            dialects={data.dialects}
            lang={lang}
            basemap={basemap}
            mapRefHandle={mapRefHandle}
          />
          <ComparatorDrawer
            open={comparatorOpen}
            pinnedSlugs={pinnedSlugs}
            dialects={data.dialects}
            distances={data.distances}
            mcFeatures={data.mcFeatures}
            mcValues={data.mcValues}
            lang={lang}
            onTogglePin={handleTogglePin}
            onClose={() => setComparatorOpen(false)}
            onSelectDialect={handleSelectInspectorDialect}
          />
        </div>
      ) : (
        <main
          className="relative min-h-0 flex-1 overflow-hidden"
          style={mobileContentStyle}
          aria-label={ui.modes[mode].label}
        >
          {/* Full-bleed cartographic canvas */}
          <div className="absolute inset-0">
            <AtlasMap
              points={mapPoints}
              arcs={mapArcs}
              polygons={mapPolygons}
              selectedSlug={selectedSlug}
              hoveredSlug={hoveredSlug}
              pinnedSlugs={pinnedSlugs}
              basemap={basemap}
              showPlaceLabels={showPlaceLabels}
              onShowPlaceLabelsChange={setShowPlaceLabels}
              pointLabelKind={mode === "char" ? "reading" : "place"}
              lang={lang}
              flyToTarget={flyToTarget}
              onSelectDialect={handleSelectDialect}
              onHoverDialect={setHoveredSlug}
              mapRefHandle={mapRefHandle}
              leftOffsetPx={
                !isMobile && leftRailOpen ? (mode === "surprisal" ? 402 : 360) : 0
              }
              rightOffsetPx={!isMobile && selectedDialect ? 400 : 0}
              hideCameraBar={comparatorOpen || (isMobile && mode === "char")}
              isMobile={isMobile}
              bottomOffsetPx={
                isMobile
                  ? mode === "char" &&
                    !selectedDialect &&
                    !mobileSheetOpen &&
                    !comparatorOpen
                    ? 126
                    : 78
                  : 0
              }
              topOffsetPx={
                isMobile &&
                mode === "char" &&
                !selectedDialect &&
                !mobileSheetOpen &&
                !comparatorOpen
                  ? 86
                  : 0
              }
            />
          </div>

          {/* Collapsible floating left rail (desktop / tablet) */}
          {!isMobile && (leftRailOpen ? (
            <aside
              className={[
                "atlas-panel animate-atlas-slide-left absolute bottom-3 left-3 top-3 z-20 flex max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl",
                railWidthClass,
              ].join(" ")}
              aria-label={pickLang(lang, "控制面板", "Control panel")}
            >
              <button
                type="button"
                onClick={() => setLeftRailOpen(false)}
                title={pickLang(lang, "收起側欄，檢視全幅地圖", "Collapse panel to view the full map")}
                aria-label={pickLang(lang, "收起側欄", "Collapse panel")}
                className="absolute right-2 top-2 z-30 grid h-7 w-7 place-items-center rounded-lg border border-paper-border bg-paper-elevated/90 text-ink-muted shadow-atlasSm transition hover:border-paper-borderStrong hover:text-ink"
              >
                <PanelLeftClose size={14} strokeWidth={1.9} aria-hidden="true" />
              </button>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{modePanel}</div>
            </aside>
          ) : (
            <button
              type="button"
              onClick={() => setLeftRailOpen(true)}
              title={pickLang(lang, "展開控制面板", "Open control panel")}
              className="atlas-panel absolute left-3 top-3 z-20 inline-flex h-9 items-center gap-2 rounded-full px-3 text-[12px] font-medium text-ink-secondary transition hover:text-ink"
            >
              <PanelLeftOpen size={15} strokeWidth={1.9} aria-hidden="true" />
              <span className="font-serif text-[12.5px]">{ui.modes[mode].label}</span>
            </button>
          ))}

          {/* Mobile Mode 1: direct search/slot bar + live interactive legend dock */}
          {isMobile &&
            mode === "char" &&
            !mobileSheetOpen &&
            !selectedDialect &&
            !comparatorOpen && (
              <MobileCharOverlay
                lang={lang}
                charIndex={data.charIndex}
                selectedChar={selectedChar}
                entryLoading={!charEntryState || charEntryState.char !== selectedChar}
                slot={charSlot}
                onSlotChange={handleCharSlotChange}
                scheme={charScheme}
                onSchemeChange={handleCharSchemeChange}
                scope={charScope}
                includeHistorical={charIncludeHistorical}
                activeReflex={activeReflex}
                onActiveReflexChange={setActiveReflex}
                legendModel={charLegendModel}
                onSelectChar={handleSelectChar}
                onOpenSheet={() => setMobileSheetOpen(true)}
              />
            )}

          {/* Mobile: Apple-Maps-style peek bar for other modes (hidden while inspector / comparator open) */}
          {isMobile &&
            mode !== "char" &&
            !mobileSheetOpen &&
            !selectedDialect &&
            !comparatorOpen && (
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              aria-expanded={false}
              aria-label={pickLang(lang, "展開控制面板", "Open control panel")}
              className="atlas-panel animate-atlas-fade absolute inset-x-2.5 bottom-2 z-20 block rounded-2xl px-3.5 py-2.5 text-left shadow-atlas transition-colors duration-150 hover:border-paper-borderStrong"
            >
              <span
                aria-hidden="true"
                className="mx-auto mb-1.5 block h-1 w-9 rounded-full bg-paper-borderStrong/65"
              />
              <span className="flex items-center gap-2.5">
                {mode === "isogloss" && (
                  <>
                    <span className="grid h-10 min-w-[52px] shrink-0 place-items-center rounded-xl border border-paper-border bg-paper px-2 font-mono text-[10.5px] font-semibold text-indigoAtlas">
                      {isoFeatureId}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-serif text-[13.5px] font-semibold leading-tight text-ink">
                        {activeFeature ? activeFeature.name : ui.modes.isogloss.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-ink-secondary">
                        {activeFeature ? ui.domains[activeFeature.domain] : ui.domains.all}
                        {" · "}
                        {isoActiveLabel ??
                          pickLang(lang, "點選切換特徵與圖例", "Tap to switch feature & legend")}
                      </span>
                    </span>
                  </>
                )}
                {mode === "phylogeny" && (
                  <>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-paper-border bg-paper text-seal">
                      <Compass size={17} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-serif text-[13.5px] font-semibold leading-tight text-ink">
                        {phySubMode === "islands"
                          ? `${pickLang(lang, "方言島溯源", "Migration islands")} · ${
                              data.islands.attributions.length
                            } ${ui.common.points}`
                          : lang === "en"
                            ? `Focal: ${focalDialectRecord?.name_trad ?? focalSlug} · ${phyPeekMetric}`
                            : `焦點：${focalDialectRecord?.name_trad ?? focalSlug} · ${phyPeekMetric}`}
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-ink-secondary">
                        {phySubMode === "islands"
                          ? islandStrictOnly
                            ? ui.phylogeny.strictOnly
                            : ui.phylogeny.allDispersed
                          : `${ui.phylogeny.kinTitle} · Top ${phyTopK}`}
                      </span>
                    </span>
                  </>
                )}
                {mode === "surprisal" && (
                  <>
                    <span
                      className={[
                        "grid h-10 min-w-[46px] shrink-0 place-items-center rounded-xl border border-paper-border bg-paper px-2 font-mono text-[10.5px] font-semibold",
                        surpTab === "q2"
                          ? activeSubstratumRow
                            ? ""
                            : "text-malachite"
                          : surpTab === "q1"
                            ? "text-seal"
                            : "text-indigoAtlas",
                      ].join(" ")}
                      style={
                        surpTab === "q2" && activeSubstratumRow
                          ? { color: Q2_STRATUM_COLORS[activeSubstratumRow.stratum] }
                          : undefined
                      }
                    >
                      {surpTab === "q2" ? "Q2" : surpTab === "q1" ? "Q1" : "500"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-serif text-[13.5px] font-semibold leading-tight text-ink">
                        {surpPeekTitle}
                      </span>
                      <span className="mt-0.5 block truncate text-[10.5px] text-ink-secondary">
                        {surpPeekSub}
                      </span>
                    </span>
                  </>
                )}
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-seal/35 bg-seal-soft/65 px-2.5 py-1 text-[11px] font-semibold text-seal">
                  {pickLang(lang, "展開", "Controls")}
                  <ChevronUp size={12} strokeWidth={2.1} aria-hidden="true" />
                </span>
              </span>
            </button>
          )}

          {/* Mobile: slide-up control sheet over the map */}
          {isMobile && mobileSheetOpen && (
            <>
              <button
                type="button"
                aria-label={pickLang(lang, "收起控制面板", "Close control panel")}
                onClick={() => setMobileSheetOpen(false)}
                className="absolute inset-0 z-20 cursor-default bg-ink/15 backdrop-blur-[1px]"
              />
              <section
                role="dialog"
                aria-modal="true"
                aria-label={ui.modes[mode].label}
                className="animate-atlas-slide-up-sheet absolute inset-x-0 bottom-0 z-30 flex h-[72%] max-h-[calc(100%-52px)] flex-col overflow-hidden rounded-t-2xl border-t border-paper-border bg-paper-elevated shadow-atlas"
              >
                <div className="shrink-0 border-b border-paper-border/80 px-4 pb-2.5 pt-2">
                  <div
                    aria-hidden="true"
                    className="mx-auto mb-2 h-1 w-9 rounded-full bg-paper-borderStrong/65"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-serif text-[15px] font-semibold leading-tight text-ink">
                        {ui.modes[mode].label}
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-ink-muted">
                        {ui.modes[mode].subtitle}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileSheetOpen(false)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-seal/35 bg-seal-soft/65 px-3 text-[11.5px] font-semibold text-seal transition-colors hover:bg-seal-soft"
                    >
                      {pickLang(lang, "收起看地圖", "Back to map")}
                      <ChevronDown size={12} strokeWidth={2.1} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  {modePanel}
                </div>
              </section>
            </>
          )}

          {/* Right slide-over dialect Inspector */}
          {selectedDialect && (
            <DialectInspector
              dialect={selectedDialect}
              dialects={data.dialects}
              islands={data.islands}
              mcFeatures={data.mcFeatures}
              mcValues={data.mcValues}
              distances={data.distances}
              pinnedSlugs={pinnedSlugs}
              lang={lang}
              onTogglePin={handleTogglePin}
              onSelectDialect={handleSelectInspectorDialect}
              onFocusPhylogeny={handleFocusPhylogeny}
              onClose={() => setSelectedSlug(null)}
              activeCharContext={activeCharContext}
              onLookupHomophones={handleLookupHomophones}
            />
          )}

          {/* Bottom comparator drawer */}
          <ComparatorDrawer
            open={comparatorOpen}
            pinnedSlugs={pinnedSlugs}
            dialects={data.dialects}
            distances={data.distances}
            mcFeatures={data.mcFeatures}
            mcValues={data.mcValues}
            lang={lang}
            onTogglePin={handleTogglePin}
            onClose={() => setComparatorOpen(false)}
            onSelectDialect={handleSelectInspectorDialect}
          />
        </main>
      )}

      {/* Phone bottom tab bar (hidden from md upwards) */}
      <MobileBottomNav mode={mode} onModeChange={handleModeChange} lang={lang} />

      {/* About dialog / archival monograph sheet */}
      <AboutModal
        open={aboutOpen}
        lang={lang}
        manifest={data.manifest}
        onClose={() => setAboutOpen(false)}
        onSelectMode={handleModeChange}
      />
    </div>
  );
}

export default App;
