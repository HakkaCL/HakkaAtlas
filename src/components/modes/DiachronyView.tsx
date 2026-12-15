/**
 * DiachronyView — Mode 4 "百年演變" dedicated archival split-stage layout.
 *
 * Left column (348px, scrollable): three diachronic axis cards, a compact
 * AtlasMap trajectory corridor, and axis KPI cards (tracked tokens, Holm-
 * significant shifts, lexical-diffusion frequency effect).
 *
 * Right main stage (flex-1, scrollable): editorial header, primary/sub span
 * switcher pills, family filter, transcription-sensitive toggle, the Tufte
 * DiachronySlopeChart card, attested changed-character specimen cards and an
 * interactive cross-era character lookup bar.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, JSX, MutableRefObject } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Eye,
  EyeOff,
  History,
  Layers,
  MapPin,
  MoveHorizontal,
  Search,
  TrendingUp,
} from "lucide-react";
import type {
  AtlasMapHandle,
  BasemapStyle,
  CharLookupResult,
  CompactReading,
  DiachronicAxisMeta,
  DiachronicShiftRow,
  DiachronyFile,
  DialectRecord,
  Lang,
  MapArcDatum,
  MapPointDatum,
} from "../../types/atlas";
import { pickLang } from "../../i18n/strings";
import { lookupCharData } from "../../data/loader";
import { mixHex } from "../../utils/colors";
import AtlasMap from "../AtlasMap";
import {
  DIACHRONY_FAMILY_META,
  DiachronySlopeChart,
  diachronyFamilyBucket,
} from "../viz/DiachronySlopeChart";
import type { DiachronyFamilyBucket } from "../viz/DiachronySlopeChart";

export interface DiachronyViewProps {
  diachrony: DiachronyFile;
  dialects: DialectRecord[];
  lang: Lang;
  basemap: BasemapStyle;
  mapRefHandle?: MutableRefObject<AtlasMapHandle | null>;
}

type AxisCode = "A1" | "A2" | "A3";
type FamilyFilter = "all" | DiachronyFamilyBucket;

const AXIS_ORDER: AxisCode[] = ["A2", "A1", "A3"];
const AXIS_SHORT_LABELS: Record<AxisCode, { zh: string; en: string }> = {
  A1: { zh: "梅縣", en: "Meixian" },
  A2: { zh: "新安", en: "Xin'an" },
  A3: { zh: "汀州", en: "Tingzhou" },
};
const FAMILY_FILTERS: FamilyFilter[] = ["all", "initial", "coda", "final", "tone"];
const LOOKUP_EXAMPLES = ["飛", "魚", "客", "話", "侯", "日", "月"];

const SPAN_LABELS_ZH: Record<string, string> = {
  A1_core4_1900_1926: "核心四點 1900–1926",
  A1_core4_1900_2020: "核心四點 1900–2020",
  A1_core4_1926_1995: "核心四點 1926–1995",
  A1_core4_1995_2020: "核心四點 1995–2020",
  A1_pair_1900_1995: "梅縣 1900–1995",
  A1_pair_1900_2020: "梅縣 1900–2020（主跨度）",
  A1_pair_1926_1995: "梅縣 1926–1995",
  A1_pair_1995_2020: "梅縣同城 1995–2020",
  A2_1860_baoan: "1860 新安 → 2004 寶安",
  A2_1860_danshui: "1860 新安 → 2024 淡水",
  A2_1860_hk: "1860 新安 → 2020 香港新界",
  A2_1860_hy1987: "1860 新安 → 1987 惠陽",
  A2_core5_1860_baoan: "核心五點 1860 → 2004 寶安",
  A2_core5_1860_danshui: "核心五點 1860 → 2024 淡水",
  A2_core5_1860_hk: "核心五點 1860 → 2020 香港新界",
  A2_core5_1860_hy1987: "核心五點 1860 → 1987 惠陽",
  A3_1919_changting: "1919 汀州 → 2023 長汀",
};

interface SpanSummary {
  span_id: string;
  span_label: string;
  year1: number;
  year2: number;
  primary_span: boolean;
  n_rows: number;
}

function spanLabel(
  span: SpanSummary,
  lang: Lang
): string {
  if (lang === "en") {
    return `${span.span_label}${span.primary_span ? "" : " · sub-span"}`;
  }
  return (
    SPAN_LABELS_ZH[span.span_id] ??
    `${span.span_label}（${span.year1}–${span.year2}）`
  );
}

function takeaway(axis: DiachronicAxisMeta, lang: Lang): string {
  const raw = (lang === "en" ? axis.summary_en : axis.summary_zh).trim();
  if (!raw) return "";
  const sep = lang === "en" ? ". " : "。";
  const idx = raw.indexOf(sep);
  let first = idx >= 0 ? raw.slice(0, idx + (lang === "en" ? 0 : 1)) : raw;
  const limit = lang === "en" ? 112 : 64;
  if (first.length > limit) first = `${first.slice(0, limit).trimEnd()}…`;
  return first;
}

function formatBipa(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

function directionLabel(direction: string, lang: Lang): string {
  if (/low/i.test(direction)) return pickLang(lang, "低頻先變", "Low-frequency first");
  if (/high/i.test(direction)) return pickLang(lang, "高頻先變", "High-frequency first");
  return direction || pickLang(lang, "詞頻效應", "Frequency effect");
}

function formatP(p: number | null): string {
  if (p === null || !Number.isFinite(p)) return "—";
  if (p < 0.001) return "p < 0.001";
  return `p = ${p.toFixed(3)}`;
}

function axisViewport(axis: DiachronicAxisMeta): { lon: number; lat: number; zoom: number } {
  const pts = axis.points;
  if (pts.length === 0) return { lon: 115.6, lat: 24.4, zoom: 7.5 };
  const lons = pts.map((p) => p.lon);
  const lats = pts.map((p) => p.lat);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const lon = (minLon + maxLon) / 2;
  const lat = (minLat + maxLat) / 2;
  const span = Math.max(maxLon - minLon, maxLat - minLat);
  const zoom = span > 0.35 ? 8.05 : span > 0.12 ? 8.8 : 9.2;
  return { lon, lat, zoom };
}

function lookupPrimary(
  entry: CharLookupResult["entry"],
  slug: string
): { primary: CompactReading | null; extras: CompactReading[] } {
  const list = entry?.r[slug] ?? [];
  if (list.length === 0) return { primary: null, extras: [] };
  return { primary: list[0], extras: list.slice(1) };
}

export function DiachronyView({
  diachrony,
  dialects,
  lang,
  basemap,
  mapRefHandle,
}: DiachronyViewProps): JSX.Element {
  const [activeAxis, setActiveAxis] = useState<AxisCode>("A2");
  const [selectedSpanId, setSelectedSpanId] = useState<string>("");
  const [familyFilter, setFamilyFilter] = useState<FamilyFilter>("all");
  const [hideSensitive, setHideSensitive] = useState(false);
  const [selectedVariable, setSelectedVariable] = useState<string | null>(null);
  const [flySeq, setFlySeq] = useState(0);
  const [lookupInput, setLookupInput] = useState("侯");
  const [lookupResult, setLookupResult] = useState<CharLookupResult | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const lookupSectionRef = useRef<HTMLDivElement | null>(null);

  const dialectBySlug = useMemo(() => {
    const map = new Map<string, DialectRecord>();
    for (const d of dialects) map.set(d.slug, d);
    return map;
  }, [dialects]);

  const axisMeta = useMemo<DiachronicAxisMeta>(() => {
    return (
      diachrony.axes.find((a) => a.axis === activeAxis) ??
      diachrony.axes[0]
    );
  }, [diachrony.axes, activeAxis]);

  const axisShifts = useMemo<DiachronicShiftRow[]>(
    () => diachrony.shifts.filter((s) => s.axis === activeAxis),
    [diachrony.shifts, activeAxis]
  );

  const spans = useMemo<SpanSummary[]>(() => {
    const map = new Map<string, SpanSummary>();
    for (const row of axisShifts) {
      const existing = map.get(row.span_id);
      if (existing) {
        existing.n_rows += 1;
      } else {
        map.set(row.span_id, {
          span_id: row.span_id,
          span_label: row.span_label,
          year1: row.year1,
          year2: row.year2,
          primary_span: row.primary_span,
          n_rows: 1,
        });
      }
    }
    return Array.from(map.values());
  }, [axisShifts]);

  const primarySpans = useMemo(
    () => spans.filter((s) => s.primary_span),
    [spans]
  );
  const subSpans = useMemo(
    () => spans.filter((s) => !s.primary_span),
    [spans]
  );

  // Ensure a valid span is always selected when the active axis changes.
  useEffect(() => {
    const axisSpans = spans;
    if (axisSpans.length === 0) {
      setSelectedSpanId("");
      return;
    }
    if (!axisSpans.some((s) => s.span_id === selectedSpanId)) {
      const primary = axisSpans.find((s) => s.primary_span) ?? axisSpans[0];
      setSelectedSpanId(primary.span_id);
    }
  }, [spans, selectedSpanId]);

  const currentSpan = useMemo<SpanSummary | null>(() => {
    return (
      spans.find((s) => s.span_id === selectedSpanId) ??
      primarySpans[0] ??
      spans[0] ??
      null
    );
  }, [spans, primarySpans, selectedSpanId]);

  const spanRows = useMemo<DiachronicShiftRow[]>(() => {
    if (!currentSpan) return [];
    return axisShifts.filter((s) => s.span_id === currentSpan.span_id);
  }, [axisShifts, currentSpan]);

  const filteredRows = useMemo<DiachronicShiftRow[]>(() => {
    return spanRows.filter((row) => {
      if (hideSensitive && row.transcription_sensitive) return false;
      if (familyFilter !== "all" && diachronyFamilyBucket(row) !== familyFilter) {
        return false;
      }
      return true;
    });
  }, [spanRows, familyFilter, hideSensitive]);

  const familyCounts = useMemo(() => {
    const counts: Record<FamilyFilter, number> = {
      all: 0,
      initial: 0,
      coda: 0,
      final: 0,
      tone: 0,
    };
    for (const row of spanRows) {
      if (hideSensitive && row.transcription_sensitive) continue;
      counts.all += 1;
      counts[diachronyFamilyBucket(row)] += 1;
    }
    return counts;
  }, [spanRows, hideSensitive]);

  const variableLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of diachrony.shifts) {
      if (!map.has(s.variable)) map.set(s.variable, s.variable_label);
    }
    for (const e of diachrony.examples) {
      if (!map.has(e.variable)) {
        map.set(e.variable, e.variable.replace(/_/g, " "));
      }
    }
    return map;
  }, [diachrony.shifts, diachrony.examples]);

  const axisExamples = useMemo(
    () =>
      diachrony.examples.filter(
        (e) => e.axis === activeAxis && (selectedVariable === null || e.variable === selectedVariable)
      ),
    [diachrony.examples, activeAxis, selectedVariable]
  );

  const totalExamplesOnAxis = useMemo(
    () => diachrony.examples.filter((e) => e.axis === activeAxis).length,
    [diachrony.examples, activeAxis]
  );

  // KPIs
  const trackedTokens = useMemo(
    () => spanRows.reduce((sum, r) => sum + r.n_chars, 0),
    [spanRows]
  );
  const sigCount = useMemo(
    () => spanRows.filter((r) => r.sig_holm).length,
    [spanRows]
  );
  const diffusionKpi = useMemo(() => {
    if (!currentSpan) return null;
    const spanDiff = diachrony.diffusion.filter(
      (r) => r.axis === activeAxis && r.span_id === currentSpan.span_id
    );
    const scope =
      spanDiff.length > 0
        ? spanDiff
        : diachrony.diffusion.filter((r) => r.axis === activeAxis);
    if (scope.length === 0) return null;
    const main =
      scope.find((r) => r.variable === "ANY_INNOVATION") ??
      scope
        .slice()
        .sort(
          (a, b) =>
            (a.p_value ?? Number.POSITIVE_INFINITY) -
            (b.p_value ?? Number.POSITIVE_INFINITY)
        )[0];
    const sig = scope.filter((r) => r.p_value !== null && r.p_value < 0.05).length;
    return { main, sig, nRows: scope.length, usesSelectedSpan: spanDiff.length > 0 };
  }, [diachrony.diffusion, activeAxis, currentSpan]);

  // Mini-map layers for the active axis corridor
  const orderedAxisPoints = useMemo(() => {
    return axisMeta.points.slice().sort((a, b) => a.year - b.year);
  }, [axisMeta.points]);

  const timelineColor = (index: number, total: number): string => {
    if (total <= 1) return "#B83B28";
    return mixHex("#244C6E", "#B83B28", index / (total - 1));
  };

  const miniMapPoints = useMemo<MapPointDatum[]>(() => {
    return orderedAxisPoints.map((p, i) => {
      const color = timelineColor(i, orderedAxisPoints.length);
      const isHistorical =
        Boolean(dialectBySlug.get(p.slug)?.is_historical) || p.year < 1950;
      const name = lang === "en" ? p.label_en : p.label_zh;
      return {
        slug: p.slug,
        lat: p.lat,
        lon: p.lon,
        color,
        radius: isHistorical ? 6.2 : 7.2,
        opacity: 0.98,
        strokeColor: "#FBF9F4",
        strokeWidth: 2,
        tooltipTitle: name,
        tooltipSubtitle: `${p.year} · ${isHistorical ? pickLang(lang, "歷史文獻斷面", "Historical stratum") : pickLang(lang, "現代調查點", "Modern survey point")}`,
        tooltipBadge: isHistorical ? pickLang(lang, "歷史", "Historical") : pickLang(lang, "現代", "Modern"),
        tooltipValue: `${p.lat.toFixed(2)}°N, ${p.lon.toFixed(2)}°E`,
        isHighlighted: i === orderedAxisPoints.length - 1,
      };
    });
  }, [orderedAxisPoints, dialectBySlug, lang]);

  const miniMapArcs = useMemo<MapArcDatum[]>(() => {
    if (orderedAxisPoints.length < 2) return [];
    const origin = orderedAxisPoints[0];
    const arcs: MapArcDatum[] = [];
    for (let i = 1; i < orderedAxisPoints.length; i += 1) {
      const target = orderedAxisPoints[i];
      const sameSpot =
        Math.abs(target.lat - origin.lat) < 0.004 &&
        Math.abs(target.lon - origin.lon) < 0.004;
      if (sameSpot) continue;
      arcs.push({
        id: `dia-${activeAxis}-${origin.slug}-${target.slug}`,
        from: [origin.lon, origin.lat],
        to: [target.lon, target.lat],
        color: timelineColor(i, orderedAxisPoints.length),
        width: 2,
        opacity: 0.82,
        label: `${origin.label_zh} → ${target.label_zh}`,
      });
    }
    return arcs;
  }, [orderedAxisPoints, activeAxis]);

  const axisView = useMemo(() => axisViewport(axisMeta), [axisMeta]);

  useEffect(() => {
    // Bump camera sequence whenever the active axis changes so the compact map flies.
    setFlySeq((seq) => seq + 1);
  }, [activeAxis, basemap]);

  const flyToTarget = useMemo(
    () => ({ lon: axisView.lon, lat: axisView.lat, zoom: axisView.zoom, seq: flySeq }),
    [axisView, flySeq]
  );

  // Debounced character lookup
  useEffect(() => {
    const trimmed = lookupInput.trim();
    const ch = Array.from(trimmed)[0] ?? "";
    if (!ch) {
      setLookupResult(null);
      setLookupLoading(false);
      setLookupError(null);
      return;
    }
    let cancelled = false;
    setLookupLoading(true);
    setLookupError(null);
    const timer = window.setTimeout(() => {
      lookupCharData(ch)
        .then((res) => {
          if (cancelled) return;
          setLookupResult(res);
          setLookupLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setLookupResult(null);
          setLookupLoading(false);
          setLookupError(
            pickLang(lang, "字音資料載入失敗，請稍後再試。", "Failed to load character data.")
          );
        });
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [lookupInput, lang]);

  const handleAxisSelect = (axis: AxisCode): void => {
    if (axis === activeAxis) return;
    setActiveAxis(axis);
    setSelectedVariable(null);
    setFamilyFilter("all");
    const firstPrimary =
      diachrony.shifts.find((s) => s.axis === axis && s.primary_span)?.span_id ?? "";
    setSelectedSpanId(firstPrimary);
  };

  const handleSpanSelect = (spanId: string): void => {
    setSelectedSpanId(spanId);
    setSelectedVariable(null);
  };

  const handleVariableSelect = (variable: string | null): void => {
    setSelectedVariable(variable);
  };

  const handleExamplePick = (ch: string): void => {
    setLookupInput(ch);
    window.setTimeout(() => {
      lookupSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 40);
  };

  const lookupCells = useMemo(() => {
    const entry = lookupResult?.entry ?? null;
    let lastIpa: string | null = null;
    return orderedAxisPoints.map((p) => {
      const { primary, extras } = lookupPrimary(entry, p.slug);
      const ipa = primary?.[1] ?? "";
      const changed = ipa !== "" && lastIpa !== null && ipa !== lastIpa;
      if (ipa !== "") lastIpa = ipa;
      const isHist =
        Boolean(dialectBySlug.get(p.slug)?.is_historical) || p.year < 1950;
      return { point: p, primary, extras, ipa, changed, isHist };
    });
  }, [lookupResult, orderedAxisPoints, dialectBySlug]);

  const activeVariableLabel = selectedVariable
    ? variableLabels.get(selectedVariable) ?? selectedVariable
    : null;

  const axisTitle = lang === "en" ? axisMeta.title_en : axisMeta.title_zh;

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-y-auto bg-paper text-ink lg:flex-row lg:overflow-hidden">
      {/* ============================================================ */}
      {/* LEFT COLUMN — axis selector, trajectory map, KPIs             */}
      {/* ============================================================ */}
      <aside className="atlas-scroll block w-full shrink-0 space-y-3.5 border-b border-paper-border bg-paper-elevated/70 px-4 pb-6 pt-4 lg:h-full lg:w-[348px] lg:overflow-y-auto lg:border-b-0 lg:border-r lg:pb-4">
        <div>
          <div className="atlas-eyebrow flex items-center gap-1.5 text-seal/90">
            <History size={12} strokeWidth={2} aria-hidden="true" />
            {pickLang(lang, "即時歷時音變", "Real-time Diachrony")}
          </div>
          <h1 className="mt-1.5 font-serif text-[21px] font-semibold leading-tight tracking-tight text-ink">
            {pickLang(lang, "百年語音演變軸線", "Diachronic Trajectories")}
          </h1>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
            {pickLang(
              lang,
              "三條文獻—現代對照軸線，追蹤 1860–2024 年 166 年間的客家語音位移與詞頻擴散。",
              "Three documented-to-modern axes tracing 166 years of Hakka sound change and lexical diffusion."
            )}
          </p>
        </div>

        {/* Axis selector: compact phone tabs + rich editorial cards on desktop */}
        <section aria-label={pickLang(lang, "選擇歷時軸線", "Select diachronic axis")}>
          <div
            role="tablist"
            aria-label={pickLang(lang, "歷時軸線", "Diachronic axes")}
            className="grid grid-cols-3 gap-1 rounded-xl border border-paper-border bg-paper-warm/60 p-1 lg:hidden"
          >
            {AXIS_ORDER.map((code) => {
              const meta = diachrony.axes.find((a) => a.axis === code);
              if (!meta) return null;
              const active = code === activeAxis;
              return (
                <button
                  key={code}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleAxisSelect(code)}
                  title={`${lang === "en" ? meta.title_en : meta.title_zh} · ${meta.span_years}`}
                  className={[
                    "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 leading-tight transition-all duration-150",
                    active
                      ? "bg-paper-elevated text-ink shadow-atlasSm"
                      : "text-ink-muted hover:text-ink-secondary",
                  ].join(" ")}
                >
                  <span className="flex max-w-full items-center gap-1">
                    <span
                      className={[
                        "inline-flex h-4 shrink-0 items-center rounded px-1 font-mono text-[8.5px] font-semibold",
                        active ? "bg-seal text-paper-elevated" : "bg-paper-warm text-ink-secondary",
                      ].join(" ")}
                    >
                      {code}
                    </span>
                    <span
                      className={[
                        "truncate text-[11px] font-semibold",
                        active ? "text-seal" : "text-ink-secondary",
                      ].join(" ")}
                    >
                      {lang === "en" ? AXIS_SHORT_LABELS[code].en : AXIS_SHORT_LABELS[code].zh}
                    </span>
                  </span>
                  <span className="font-ipa text-[8.5px] tabular-nums opacity-75">
                    {meta.span_years}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="hidden space-y-2 lg:block">
            {AXIS_ORDER.map((code) => {
              const meta = diachrony.axes.find((a) => a.axis === code);
              if (!meta) return null;
              const active = code === activeAxis;
              const title = lang === "en" ? meta.title_en : meta.title_zh;
              const anchorLabels = meta.points
                .slice()
                .sort((a, b) => a.year - b.year)
                .map((p) => (lang === "en" ? p.label_en : p.label_zh));
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleAxisSelect(code)}
                  aria-pressed={active}
                  title={`${title} · ${meta.span_years}`}
                  className={[
                    "group w-full rounded-xl border p-3 text-left transition-all duration-150",
                    active
                      ? "border-seal/45 bg-seal-soft/35 shadow-atlasSm"
                      : "border-paper-border bg-paper-elevated/85 hover:border-paper-borderStrong hover:bg-paper-elevated",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={[
                          "inline-flex h-5 shrink-0 items-center rounded-md px-1.5 font-mono text-[9.5px] font-semibold tracking-wide",
                          active
                            ? "bg-seal text-paper-elevated"
                            : "bg-paper-warm text-ink-secondary",
                        ].join(" ")}
                      >
                        {code}
                      </span>
                      <span className="truncate font-serif text-[13.5px] font-semibold text-ink">
                        {title}
                      </span>
                    </div>
                    <span
                      className={[
                        "shrink-0 rounded-full px-1.5 py-0.5 font-ipa text-[9.5px] tabular-nums",
                        active
                          ? "bg-paper-elevated/90 text-seal"
                          : "bg-paper-warm/80 text-ink-secondary",
                      ].join(" ")}
                    >
                      {meta.span_years}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9.5px] text-ink-muted">
                    {anchorLabels.map((label, i) => (
                      <span key={`${code}-anchor-${i}`} className="inline-flex items-center gap-1">
                        {i > 0 && <ChevronRight size={8} className="text-ink-muted/60" aria-hidden="true" />}
                        {label}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1.5 line-clamp-3 text-[10.5px] leading-relaxed text-ink-secondary">
                    {takeaway(meta, lang)}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Compact trajectory corridor map */}
        <section className="overflow-hidden rounded-xl border border-paper-border bg-paper-elevated shadow-atlasSm">
          <div className="flex items-center justify-between border-b border-paper-border/80 px-3 py-2">
            <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-ink-secondary">
              <MapPin size={11} className="text-seal" aria-hidden="true" />
              {pickLang(lang, "地理走廊 · 歷史→現代", "Spatial corridor · historical → modern")}
            </div>
            <span className="font-ipa text-[9.5px] tabular-nums text-ink-muted">
              {activeAxis} · {axisMeta.span_years}
            </span>
          </div>
          <div className="relative h-[180px] w-full overflow-hidden rounded-xl bg-[#DDE6EC] lg:h-[214px] lg:rounded-none">
            <AtlasMap
              points={miniMapPoints}
              arcs={miniMapArcs}
              polygons={[]}
              selectedSlug={null}
              hoveredSlug={null}
              pinnedSlugs={[]}
              basemap={basemap}
              showPlaceLabels={false}
              lang={lang}
              flyToTarget={flyToTarget}
              mapRefHandle={mapRefHandle}
              compact
            />
          </div>
        </section>

        {/* Axis KPIs */}
        <section className="space-y-2" aria-label={pickLang(lang, "軸線統計摘要", "Axis KPI summary")}>
          <div className="atlas-eyebrow">{pickLang(lang, "跨度摘要", "Span summary")}</div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3">
              <div className="text-[9.5px] font-medium text-ink-muted">
                {pickLang(lang, "追蹤字次", "Tracked tokens")}
              </div>
              <div className="mt-1 font-ipa text-[21px] font-semibold leading-none tabular-nums text-ink">
                {trackedTokens.toLocaleString("en-US")}
              </div>
              <div className="mt-1.5 text-[9px] text-ink-muted">
                {spanRows.length} {pickLang(lang, "變項", "variables")} · {currentSpan?.year1 ?? "—"}–{currentSpan?.year2 ?? "—"}
              </div>
            </div>
            <div className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3">
              <div className="text-[9.5px] font-medium text-ink-muted">
                {pickLang(lang, "Holm 顯著位移", "Holm-significant shifts")}
              </div>
              <div className="mt-1 flex items-baseline gap-1 font-ipa text-[21px] font-semibold leading-none tabular-nums text-seal">
                {sigCount}
                <span className="font-sans text-[10px] font-normal text-ink-muted">
                  / {spanRows.length}
                </span>
              </div>
              <div className="mt-1.5 text-[9px] text-ink-muted">
                {pickLang(lang, "校正後 q < 0.05", "adjusted q < 0.05")}
              </div>
            </div>
          </div>

          {diffusionKpi && (
            <div className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[9.5px] font-medium text-ink-muted">
                  <TrendingUp size={11} className="text-malachite" aria-hidden="true" />
                  {pickLang(lang, "詞頻擴散效應", "Lexical diffusion")}
                </div>
                <span className="font-mono text-[8.5px] text-ink-muted">
                  {diffusionKpi.usesSelectedSpan
                    ? pickLang(lang, "本跨度", "this span")
                    : pickLang(lang, "軸線彙總", "axis-level")}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
                <span className="font-serif text-[14px] font-semibold text-ink">
                  {directionLabel(diffusionKpi.main.direction, lang)}
                </span>
                <span
                  className={[
                    "rounded-full px-1.5 py-0.5 font-ipa text-[9.5px] font-semibold tabular-nums",
                    diffusionKpi.main.p_value !== null && diffusionKpi.main.p_value < 0.05
                      ? "bg-malachite-soft text-malachite"
                      : "bg-paper-warm text-ink-muted",
                  ].join(" ")}
                >
                  {formatP(diffusionKpi.main.p_value)}
                </span>
              </div>
              <div className="mt-1.5 font-ipa text-[10.5px] leading-relaxed text-ink-secondary">
                β = {diffusionKpi.main.beta_freq !== null ? `${diffusionKpi.main.beta_freq >= 0 ? "+" : ""}${diffusionKpi.main.beta_freq.toFixed(3)}` : "—"}
                <span className="mx-1.5 text-ink-muted/50">·</span>
                n = {diffusionKpi.main.n_chars}
                <span className="mx-1.5 text-ink-muted/50">·</span>
                {diffusionKpi.sig} / {diffusionKpi.nRows} {pickLang(lang, "項 p < 0.05", "tests p < 0.05")}
              </div>
            </div>
          )}
        </section>
      </aside>

      {/* ============================================================ */}
      {/* RIGHT MAIN STAGE — header, chart, specimens, lookup           */}
      {/* ============================================================ */}
      <main className="atlas-scroll bg-paper px-5 pb-6 pt-5 sm:px-7 sm:pt-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:py-6">
        <div className="mx-auto max-w-[1080px] space-y-5">
          {/* Editorial header */}
          <header>
            <div className="atlas-eyebrow flex items-center gap-2">
              <span>{pickLang(lang, "百年演變", "Diachrony")}</span>
              <span className="text-ink-muted/50">/</span>
              <span className="font-mono normal-case tracking-normal text-seal">
                {activeAxis} · {currentSpan?.year1 ?? "—"}–{currentSpan?.year2 ?? "—"}
              </span>
            </div>
            <h2 className="mt-1.5 font-serif text-[26px] font-semibold leading-tight tracking-tight text-ink sm:text-[29px]">
              {axisTitle}
            </h2>
            <p className="mt-1.5 max-w-[82ch] text-[12px] leading-relaxed text-ink-secondary">
              {lang === "en" ? axisMeta.summary_en : axisMeta.summary_zh}
            </p>
          </header>

          {/* Span switcher + family filter + sensitive toggle */}
          <section className="rounded-2xl border border-paper-border bg-paper-elevated/80 p-4 shadow-atlasSm">
            <div className="flex flex-col gap-3">
              {/* Span pills */}
              <div>
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="atlas-eyebrow">
                    {pickLang(lang, "時間跨度", "Time span")}
                  </span>
                  <span className="text-[9.5px] text-ink-muted">
                    {pickLang(lang, "點擊切換主跨度或子跨度", "Switch primary span or sub-span")}
                  </span>
                </div>
                {primarySpans.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-0.5 rounded bg-seal-soft/70 px-1.5 py-0.5 text-[9px] font-semibold text-seal">
                      {pickLang(lang, "主跨度", "Primary")}
                    </span>
                    {primarySpans.map((span) => {
                      const active = currentSpan?.span_id === span.span_id;
                      return (
                        <button
                          key={span.span_id}
                          type="button"
                          onClick={() => handleSpanSelect(span.span_id)}
                          aria-pressed={active}
                          title={`${span.span_label} · ${span.year1}–${span.year2} · ${span.n_rows} ${pickLang(lang, "變項", "variables")}`}
                          className={[
                            "rounded-full border px-2.5 py-1 text-[10.5px] font-medium leading-none transition-all duration-150",
                            active
                              ? "border-seal/50 bg-seal text-paper-elevated shadow-atlasSm"
                              : "border-paper-border bg-paper-elevated text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                          ].join(" ")}
                        >
                          {spanLabel(span, lang)}
                        </button>
                      );
                    })}
                  </div>
                )}
                {subSpans.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="mr-0.5 rounded bg-paper-warm px-1.5 py-0.5 text-[9px] font-semibold text-ink-muted">
                      {pickLang(lang, "子跨度", "Sub-spans")}
                    </span>
                    {subSpans.map((span) => {
                      const active = currentSpan?.span_id === span.span_id;
                      return (
                        <button
                          key={span.span_id}
                          type="button"
                          onClick={() => handleSpanSelect(span.span_id)}
                          aria-pressed={active}
                          title={`${span.span_label} · ${span.year1}–${span.year2}`}
                          className={[
                            "rounded-full border px-2 py-[3px] text-[10px] leading-none transition-all duration-150",
                            active
                              ? "border-seal/50 bg-seal-soft/80 font-semibold text-seal"
                              : "border-paper-border/80 bg-paper/60 text-ink-muted hover:border-paper-borderStrong hover:text-ink-secondary",
                          ].join(" ")}
                        >
                          {spanLabel(span, lang)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="atlas-divider" />

              {/* Family filter + hide sensitive */}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="atlas-eyebrow mr-1">
                    {pickLang(lang, "音韻範疇", "Family")}
                  </span>
                  {FAMILY_FILTERS.map((fam) => {
                    const active = familyFilter === fam;
                    const meta =
                      fam === "all"
                        ? null
                        : DIACHRONY_FAMILY_META[fam as DiachronyFamilyBucket];
                    const label =
                      fam === "all"
                        ? pickLang(lang, "全部", "All")
                        : lang === "en"
                          ? meta!.en
                          : meta!.zh;
                    return (
                      <button
                        key={fam}
                        type="button"
                        onClick={() => setFamilyFilter(fam)}
                        aria-pressed={active}
                        className={[
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium leading-none transition-all duration-150",
                          active
                            ? "border-ink/20 bg-ink text-paper-elevated shadow-atlasSm"
                            : "border-paper-border bg-paper-elevated text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                        ].join(" ")}
                      >
                        {meta && (
                          <span
                            className="inline-block h-1.5 w-1.5 rounded-full"
                            style={{
                              backgroundColor: active ? "#FBF9F4" : meta.color,
                            }}
                          />
                        )}
                        {label}
                        <span
                          className={[
                            "font-ipa text-[9px] tabular-nums",
                            active ? "text-paper-elevated/70" : "text-ink-muted",
                          ].join(" ")}
                        >
                          {familyCounts[fam]}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setHideSensitive((v) => !v)}
                  aria-pressed={hideSensitive}
                  title={pickLang(
                    lang,
                    "隱藏受記音轉寫差異影響的敏感變項",
                    "Hide variables sensitive to transcription notation"
                  )}
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium leading-none transition-all duration-150",
                    hideSensitive
                      ? "border-ochre/50 bg-ochre-soft/80 text-ochre"
                      : "border-paper-border bg-paper-elevated text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                  ].join(" ")}
                >
                  {hideSensitive ? (
                    <EyeOff size={12} strokeWidth={1.9} aria-hidden="true" />
                  ) : (
                    <Eye size={12} strokeWidth={1.9} aria-hidden="true" />
                  )}
                  {pickLang(lang, "隱藏記音敏感項", "Hide transcription-sensitive")}
                </button>
              </div>
            </div>
          </section>

          {/* Tufte slope / dumbbell chart card */}
          <section className="rounded-2xl border border-paper-border bg-paper-elevated p-5 shadow-atlasSm">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Layers size={14} className="text-seal" aria-hidden="true" />
                  <h3 className="font-serif text-[17px] font-semibold tracking-tight text-ink">
                    {pickLang(lang, "速率位移 · 啞鈴圖", "Rate-Shift Dumbbell")}
                  </h3>
                  <span className="rounded-full border border-paper-border bg-paper/70 px-2 py-0.5 font-ipa text-[9.5px] tabular-nums text-ink-secondary">
                    {currentSpan?.year1 ?? "—"} → {currentSpan?.year2 ?? "—"}
                  </span>
                </div>
                <p className="mt-1 text-[10.5px] text-ink-muted">
                  {currentSpan ? spanLabel(currentSpan, lang) : ""}
                  <span className="mx-1.5 text-ink-muted/50">·</span>
                  {pickLang(
                    lang,
                    "空心石色圓 = 早期比率，實心圓 = 後期比率；細線為 95% 信賴區間。點擊任一列可篩選下方字例。",
                    "Open stone circle = earlier rate, filled dot = later rate; thin whiskers = 95% CI. Click any row to filter specimens below."
                  )}
                </p>
              </div>
              {selectedVariable && activeVariableLabel && (
                <button
                  type="button"
                  onClick={() => setSelectedVariable(null)}
                  className="inline-flex max-w-[320px] items-center gap-1.5 rounded-full border border-seal/40 bg-seal-soft/70 px-2.5 py-1 text-[10.5px] font-medium text-seal transition hover:bg-seal-soft"
                  title={pickLang(lang, "清除變項篩選", "Clear variable filter")}
                >
                  <span className="truncate">{activeVariableLabel}</span>
                  <span className="font-sans text-[11px] leading-none">×</span>
                </button>
              )}
            </div>

            <div className="mb-2 flex items-center gap-1.5 text-[10px] text-ink-muted lg:hidden">
              <MoveHorizontal size={11} className="text-seal/70" aria-hidden="true" />
              {pickLang(
                lang,
                "左右滑動檢視完整變項圖表",
                "Swipe horizontally to inspect full chart"
              )}
            </div>

            <DiachronySlopeChart
              rows={filteredRows}
              selectedVariable={selectedVariable}
              onSelectVariable={handleVariableSelect}
              year1={currentSpan?.year1}
              year2={currentSpan?.year2}
              lang={lang}
              emptyMessage={
                hideSensitive && spanRows.length > 0 && filteredRows.length === 0
                  ? pickLang(
                      lang,
                      "此跨度全部變項均屬記音敏感項，已依設定隱藏；關閉「隱藏記音敏感項」即可顯示。",
                      "All variables in this span are transcription-sensitive and hidden; turn off the toggle to view them."
                    )
                  : pickLang(
                      lang,
                      "此音韻範疇在此跨度中沒有符合的變項。",
                      "No variables in this family for the selected span."
                    )
              }
            />
          </section>

          {/* Attested changed-character specimen gallery */}
          <section>
            <div className="mb-2.5 flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="atlas-eyebrow flex items-center gap-1.5">
                  <BookOpen size={12} className="text-seal" aria-hidden="true" />
                  {pickLang(lang, "已證實變讀字例", "Attested changed-character specimens")}
                </div>
                <h3 className="mt-1 font-serif text-[19px] font-semibold tracking-tight text-ink">
                  {selectedVariable && activeVariableLabel
                    ? activeVariableLabel
                    : pickLang(lang, "跨度字例標本", "Specimen gallery")}
                </h3>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-ink-muted">
                <span className="rounded-full border border-paper-border bg-paper-elevated px-2 py-0.5 font-ipa tabular-nums">
                  {axisExamples.length}
                  {selectedVariable ? ` / ${totalExamplesOnAxis}` : ""}{" "}
                  {pickLang(lang, "字例", "specimens")}
                </span>
                {selectedVariable && (
                  <button
                    type="button"
                    onClick={() => setSelectedVariable(null)}
                    className="rounded-full border border-paper-border bg-paper-elevated px-2 py-0.5 text-[10px] text-ink-secondary transition hover:border-seal/40 hover:text-seal"
                  >
                    {pickLang(lang, "顯示全部", "Show all")}
                  </button>
                )}
              </div>
            </div>

            {axisExamples.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-paper-border bg-paper-elevated/70 px-4 py-8 text-center">
                <p className="text-xs text-ink-muted">
                  {pickLang(
                    lang,
                    "此變項在目前軸線上尚無收錄的變讀字例。",
                    "No attested changed-character examples are recorded for this variable on this axis."
                  )}
                </p>
                {selectedVariable && (
                  <button
                    type="button"
                    onClick={() => setSelectedVariable(null)}
                    className="mt-2.5 rounded-full border border-seal/40 bg-seal-soft/60 px-3 py-1 text-[11px] font-medium text-seal transition hover:bg-seal-soft"
                  >
                    {pickLang(lang, "清除變項篩選", "Clear variable filter")}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {axisExamples.map((ex, i) => {
                  const activeLookupChar = lookupResult?.entry
                    ? lookupResult.resolvedChar
                    : "";
                  const isLookupTarget =
                    activeLookupChar === ex.char ||
                    (lookupResult?.queryChar ?? "") === ex.char;
                  const freq = ex.hakka_freq;
                  const freqPct =
                    freq !== null ? Math.max(0, Math.min(100, (freq / 6.5) * 100)) : 0;
                  return (
                    <button
                      key={`${ex.axis}-${ex.variable}-${ex.char}-${i}`}
                      type="button"
                      onClick={() => handleExamplePick(ex.char)}
                      title={pickLang(
                        lang,
                        `點擊查詢「${ex.char}」跨時代讀音`,
                        `Click to look up "${ex.char}" across eras`
                      )}
                      className={[
                        "group flex w-full flex-col rounded-xl border bg-paper-elevated p-3.5 text-left shadow-atlasSm transition-all duration-150 hover:-translate-y-0.5 hover:border-paper-borderStrong hover:shadow-atlas",
                        isLookupTarget
                          ? "border-seal/45 ring-1 ring-seal/15"
                          : "border-paper-border",
                      ].join(" ")}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-serif text-[34px] font-semibold leading-none text-ink">
                          {ex.char}
                        </span>
                        <span className="mt-0.5 shrink-0 rounded-full border border-paper-border bg-paper/75 px-1.5 py-0.5 font-ipa text-[9.5px] leading-none text-ink-secondary">
                          {ex.mc_pos}
                        </span>
                      </div>
                      <div
                        className="mt-1.5 truncate text-[9px] leading-tight text-ink-muted"
                        title={variableLabels.get(ex.variable) ?? ex.variable}
                      >
                        {variableLabels.get(ex.variable) ?? ex.variable}
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-ipa text-[12px] leading-none">
                        <span className="rounded-md bg-paper-warm/85 px-1.5 py-1 text-ink-secondary">
                          {formatBipa(ex.old_bipa)}
                        </span>
                        <ArrowRight
                          size={11}
                          className="shrink-0 text-seal/70"
                          aria-hidden="true"
                        />
                        <span className="rounded-md bg-seal-soft/45 px-1.5 py-1 font-semibold text-seal">
                          {formatBipa(ex.new_bipa)}
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-paper-border/70 pt-2 text-[9px] text-ink-muted">
                        <span>{pickLang(lang, "客家詞頻", "Hakka freq")}</span>
                        <span className="inline-flex items-center gap-1.5 font-ipa tabular-nums text-ink-secondary">
                          <span className="inline-block h-1 w-10 overflow-hidden rounded-full bg-paper-warm">
                            <span
                              className="block h-full rounded-full bg-ochre"
                              style={{ width: `${freqPct}%` }}
                            />
                          </span>
                          {freq !== null ? freq.toFixed(2) : "—"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Interactive cross-era character lookup */}
          <section
            ref={lookupSectionRef}
            className="rounded-2xl border border-paper-border bg-paper-elevated p-5 shadow-atlasSm"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="atlas-eyebrow flex items-center gap-1.5">
                  <Search size={12} className="text-seal" aria-hidden="true" />
                  {pickLang(lang, "互動跨時代字音檢索", "Interactive cross-era lookup")}
                </div>
                <h3 className="mt-1 font-serif text-[18px] font-semibold tracking-tight text-ink">
                  {pickLang(lang, "一字跨百年", "One character across a century")}
                </h3>
                <p className="mt-0.5 text-[10.5px] text-ink-muted">
                  {pickLang(
                    lang,
                    "輸入任一漢字，並排檢視本軸線所有歷史與現代方言點的實際記音。",
                    "Type any Hanzi to compare its attested readings across all historical and modern points on this axis."
                  )}
                </p>
              </div>
              <div className="flex max-w-full items-center gap-1 overflow-x-auto pb-0.5">
                {LOOKUP_EXAMPLES.map((ch) => {
                  const active =
                    lookupInput.trim() === ch ||
                    lookupResult?.resolvedChar === ch;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setLookupInput(ch)}
                      className={[
                        "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-serif text-[13px] font-semibold transition-all duration-150",
                        active
                          ? "border-seal/50 bg-seal-soft/70 text-seal shadow-atlasSm"
                          : "border-paper-border bg-paper/70 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                      ].join(" ")}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
            </div>

            <form
              className="mt-3 flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const ch = Array.from(lookupInput.trim())[0] ?? "";
                if (ch) setLookupInput(ch);
              }}
            >
              <div className="relative flex-1">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={lookupInput}
                  onChange={(event) => setLookupInput(event.target.value)}
                  placeholder={pickLang(
                    lang,
                    "輸入漢字，如「侯」「魚」「飛」「客」…",
                    "Type a Hanzi, e.g. 侯, 魚, 飛, 客…"
                  )}
                  aria-label={pickLang(lang, "跨時代字音檢索", "Cross-era character lookup")}
                  className="atlas-input pl-8 font-serif text-[15px] font-semibold tracking-wide"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-[11.5px] font-medium text-paper-elevated transition hover:bg-ink-secondary"
              >
                {pickLang(lang, "查詢", "Look up")}
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </form>

            {/* Lookup result */}
            <div className="mt-3">
              {lookupLoading && (
                <div
                  className="grid gap-2"
                  style={{
                    gridTemplateColumns: `repeat(${Math.max(orderedAxisPoints.length, 2)}, minmax(0, 1fr))`,
                  }}
                >
                  {orderedAxisPoints.map((p) => (
                    <div
                      key={`sk-${p.slug}`}
                      className="atlas-skeleton h-[86px] rounded-xl border border-paper-border/60"
                    />
                  ))}
                </div>
              )}

              {!lookupLoading && lookupError && (
                <div className="rounded-xl border border-seal/25 bg-seal-soft/30 px-3 py-3 text-xs text-seal">
                  {lookupError}
                </div>
              )}

              {!lookupLoading && !lookupError && lookupResult && !lookupResult.entry && lookupResult.queryChar !== "" && (
                <div className="rounded-xl border border-dashed border-paper-border bg-paper/60 px-4 py-5 text-center text-xs text-ink-muted">
                  {pickLang(
                    lang,
                    `字庫中查無「${lookupResult.queryChar}」的字音資料，請嘗試其他漢字。`,
                    `No reading data found for “${lookupResult.queryChar}”. Try another character.`
                  )}
                </div>
              )}

              {!lookupLoading && !lookupError && lookupResult?.entry && (
                <div>
                  {/* Character summary strip */}
                  <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <span className="font-serif text-[26px] font-semibold leading-none text-ink">
                      {lookupResult.resolvedChar}
                    </span>
                    {lookupResult.wasSimplified && (
                      <span className="rounded-full border border-ochre/35 bg-ochre-soft/60 px-2 py-0.5 text-[10px] font-medium text-ochre">
                        {pickLang(
                          lang,
                          `簡體「${lookupResult.queryChar}」→ 繁體「${lookupResult.resolvedChar}」`,
                          `Simplified “${lookupResult.queryChar}” → Traditional “${lookupResult.resolvedChar}”`
                        )}
                      </span>
                    )}
                    {lookupResult.entry.mc.slice(0, 2).map((mc, i) => (
                      <span
                        key={`${mc.mc_pos}-${i}`}
                        className="rounded-full border border-paper-border bg-paper/70 px-2 py-0.5 font-ipa text-[10px] text-ink-secondary"
                      >
                        {mc.mc_pos}
                      </span>
                    ))}
                    <span className="ml-auto font-ipa text-[10px] tabular-nums text-ink-muted">
                      {Object.keys(lookupResult.entry.r).length}{" "}
                      {pickLang(lang, "個方言點記音", "dialects attested")}
                    </span>
                  </div>

                  {/* Side-by-side era columns */}
                  <div className="pb-1">
                    <div
                      className="atlas-era-grid"
                      style={
                        {
                          "--era-cols": Math.max(lookupCells.length, 1),
                        } as CSSProperties
                      }
                    >
                      {lookupCells.map((cell, idx) => {
                        const label =
                          lang === "en" ? cell.point.label_en : cell.point.label_zh;
                        return (
                          <div
                            key={`${cell.point.slug}-${idx}`}
                            className={[
                              "relative flex flex-col rounded-xl border px-2.5 py-2 transition",
                              cell.isHist
                                ? "border-ochre/30 bg-ochre-soft/25"
                                : "border-paper-border bg-paper/75",
                            ].join(" ")}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-[9.5px] font-semibold text-ink-secondary">
                                {label}
                              </span>
                              {cell.changed && (
                                <span
                                  className="shrink-0 rounded-full bg-seal-soft px-1.5 py-[1px] text-[8px] font-semibold text-seal"
                                  title={pickLang(
                                    lang,
                                    "與上一可考時期讀音不同",
                                    "Differs from the previous attested period"
                                  )}
                                >
                                  {pickLang(lang, "變", "shift")}
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 min-h-[26px]">
                              {cell.primary ? (
                                <>
                                  <div className="font-ipa text-[17px] font-semibold leading-tight text-ink">
                                    {cell.primary[1] || "—"}
                                  </div>
                                  <div className="mt-0.5 font-ipa text-[10px] leading-tight text-ink-muted">
                                    {cell.primary[0] || "\u00A0"}
                                  </div>
                                  {cell.extras.length > 0 && (
                                    <div className="mt-1 flex flex-wrap gap-1 font-ipa text-[9px] text-ink-secondary">
                                      {cell.extras.slice(0, 2).map((r, j) => (
                                        <span
                                          key={`${idx}-extra-${j}`}
                                          className="rounded bg-paper-warm/80 px-1 py-[1px]"
                                        >
                                          {r[1]}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <div className="flex h-full flex-col justify-center">
                                  <span className="font-ipa text-[15px] text-ink-muted/70">—</span>
                                  <span className="mt-0.5 text-[8.5px] text-ink-muted/80">
                                    {pickLang(lang, "未收錄", "not recorded")}
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="mt-1.5 flex items-center justify-between border-t border-paper-border/60 pt-1 font-mono text-[8px] text-ink-muted">
                              <span>{cell.point.year}</span>
                              <span>
                                {cell.isHist
                                  ? pickLang(lang, "文獻", "doc.")
                                  : pickLang(lang, "調查", "survey")}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {!lookupLoading && !lookupError && !lookupResult && (
                <div className="rounded-xl border border-dashed border-paper-border bg-paper/60 px-4 py-4 text-center text-[11px] text-ink-muted">
                  {pickLang(
                    lang,
                    "在上述欄位輸入漢字，即可展開跨時代讀音對照。",
                    "Enter a Hanzi above to unfold the cross-era readings."
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default DiachronyView;
