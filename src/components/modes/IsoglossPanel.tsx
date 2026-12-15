import { useEffect, useMemo, useState } from "react";
import type { JSX } from "react";
import {
  GitBranch,
  Hexagon,
  Landmark,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type {
  CompactMCValue,
  DialectRecord,
  Lang,
  MCFeatureSpec,
  MCValuesFile,
  StackedSegment,
} from "../../types/atlas";
import { fmt, pickLang, t } from "../../i18n/strings";
import { CATEGORICAL_PALETTE } from "../../utils/colors";
import { StackedBar } from "../viz/StackedBar";

export interface IsoglossPanelProps {
  lang: Lang;
  mcFeatures: MCFeatureSpec[];
  mcValues: MCValuesFile | null;
  dialects: DialectRecord[];
  selectedFeatureId?: string;
  onSelectFeature?: (id: string) => void;
  activeState?: string | null;
  onActiveStateChange?: (state: string | null) => void;
  hoveredState?: string | null;
  onHoverState?: (state: string | null) => void;
  showHull?: boolean;
  onShowHullChange?: (show: boolean) => void;
  showPlaceLabels?: boolean;
  onShowPlaceLabelsChange?: (show: boolean) => void;
}

export const ICONIC_PRESETS = [
  "ISO_05",
  "TONE_07",
  "INIT_31",
  "CODA_07",
  "CODA_01",
  "TONE_19",
  "INIT_26",
  "ISO_03",
] as const;

type DomainFilter = "all" | MCFeatureSpec["domain"];

const DOMAIN_ORDER: DomainFilter[] = [
  "all",
  "initial",
  "final",
  "coda",
  "tone",
  "isogloss",
];

const STATE_ZH: Record<string, string> = {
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

function stateLabel(code: string, codeName: string | undefined, lang: Lang): string {
  if (lang === "zh") return STATE_ZH[code] ?? codeName ?? code;
  return codeName ?? code;
}

function ToggleRow({
  label,
  badge,
  icon,
  checked,
  onChange,
}: {
  label: string;
  badge?: string;
  icon: JSX.Element;
  checked: boolean;
  onChange: (next: boolean) => void;
}): JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={[
        "flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[11.5px] font-medium leading-tight transition-colors",
        checked
          ? "border-seal/35 bg-seal-soft/45 text-ink"
          : "border-paper-border/80 bg-paper/55 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
      ].join(" ")}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span className={checked ? "text-seal" : "text-ink-muted"} aria-hidden="true">
          {icon}
        </span>
        <span className="min-w-0 truncate">{label}</span>
        {badge && (
          <span className="shrink-0 rounded-md border border-paper-border/80 bg-paper-elevated/80 px-1 py-px font-mono text-[9px] font-normal text-ink-muted">
            {badge}
          </span>
        )}
      </span>
      <span
        className={[
          "relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors",
          checked
            ? "border-seal/50 bg-seal"
            : "border-paper-borderStrong/55 bg-paper-warm",
        ].join(" ")}
        aria-hidden="true"
      >
        <span
          className={[
            "inline-block h-3 w-3 rounded-full bg-paper-elevated shadow-sm transition-transform duration-150",
            checked ? "translate-x-[13px]" : "translate-x-[2px]",
          ].join(" ")}
        />
      </span>
    </button>
  );
}

interface StateStat {
  code: string;
  name: string;
  description: string;
  color: string;
  count: number;
  reflex: string;
}

export function IsoglossPanel({
  lang,
  mcFeatures,
  mcValues,
  dialects,
  selectedFeatureId: featureIdProp,
  onSelectFeature,
  activeState: activeStateProp,
  onActiveStateChange,
  hoveredState: hoveredStateProp,
  onHoverState,
  showHull: showHullProp,
  onShowHullChange,
  showPlaceLabels: showPlaceLabelsProp,
  onShowPlaceLabelsChange,
}: IsoglossPanelProps): JSX.Element {
  const ui = t(lang);

  /* Controlled-with-fallback state */
  const [localFeatureId, setLocalFeatureId] = useState<string>(ICONIC_PRESETS[0]);
  const [localActiveState, setLocalActiveState] = useState<string | null>(null);
  const [localHoveredState, setLocalHoveredState] = useState<string | null>(null);
  const [localShowHull, setLocalShowHull] = useState<boolean>(true);
  const [localShowPlaceLabels, setLocalShowPlaceLabels] = useState<boolean>(true);

  const [domain, setDomain] = useState<DomainFilter>("all");
  const [search, setSearch] = useState<string>("");

  const selectedFeatureId = featureIdProp ?? localFeatureId;
  const activeState = activeStateProp ?? localActiveState;
  const hoveredState = hoveredStateProp ?? localHoveredState;
  const showHull = showHullProp ?? localShowHull;
  const showPlaceLabels = showPlaceLabelsProp ?? localShowPlaceLabels;

  const selectFeature = (id: string) => {
    if (featureIdProp === undefined) setLocalFeatureId(id);
    onSelectFeature?.(id);
    // Reset any isolated state when switching features.
    if (activeStateProp === undefined) setLocalActiveState(null);
    onActiveStateChange?.(null);
    if (hoveredStateProp === undefined) setLocalHoveredState(null);
    onHoverState?.(null);
  };

  const setActiveState = (next: string | null) => {
    if (activeStateProp === undefined) setLocalActiveState(next);
    onActiveStateChange?.(next);
  };
  const setHoveredState = (next: string | null) => {
    if (hoveredStateProp === undefined) setLocalHoveredState(next);
    onHoverState?.(next);
  };
  const setShowHull = (next: boolean) => {
    if (showHullProp === undefined) setLocalShowHull(next);
    onShowHullChange?.(next);
  };
  const setShowPlaceLabels = (next: boolean) => {
    if (showPlaceLabelsProp === undefined) setLocalShowPlaceLabels(next);
    onShowPlaceLabelsChange?.(next);
  };

  const featureById = useMemo(() => {
    const m = new Map<string, MCFeatureSpec>();
    for (const f of mcFeatures) m.set(f.id, f);
    return m;
  }, [mcFeatures]);

  const iconicFeatures = useMemo(
    () =>
      ICONIC_PRESETS.map((id) => featureById.get(id)).filter(
        (f): f is MCFeatureSpec => f !== undefined,
      ),
    [featureById],
  );

  const domainCounts = useMemo(() => {
    const counts: Record<DomainFilter, number> = {
      all: mcFeatures.length,
      initial: 0,
      final: 0,
      coda: 0,
      tone: 0,
      isogloss: 0,
    };
    for (const f of mcFeatures) counts[f.domain] += 1;
    return counts;
  }, [mcFeatures]);

  const filteredFeatures = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mcFeatures.filter((f) => {
      if (domain !== "all" && f.domain !== domain) return false;
      if (!q) return true;
      const hay = [
        f.id,
        f.name,
        f.description,
        f.mc_condition,
        f.domain,
        ui.domains[f.domain],
        ...f.codes.map((c) => `${c.code} ${c.name}`),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [mcFeatures, domain, search, ui]);

  const activeFeature = useMemo<MCFeatureSpec | null>(() => {
    return featureById.get(selectedFeatureId) ?? iconicFeatures[0] ?? mcFeatures[0] ?? null;
  }, [featureById, selectedFeatureId, iconicFeatures, mcFeatures]);

  // If the externally selected feature id is stale/missing, fall back cleanly.
  useEffect(() => {
    if (!featureIdProp || !mcFeatures.length) return;
    if (!featureById.has(featureIdProp)) {
      const fallback = iconicFeatures[0]?.id ?? mcFeatures[0]?.id;
      if (fallback) onSelectFeature?.(fallback);
    }
  }, [featureIdProp, featureById, iconicFeatures, mcFeatures, onSelectFeature]);

  const modernSlugSet = useMemo(() => {
    const s = new Set<string>();
    for (const d of dialects) {
      if (!d.is_historical) s.add(d.slug);
    }
    return s;
  }, [dialects]);

  const stateStats = useMemo<StateStat[]>(() => {
    if (!activeFeature || !mcValues) return [];
    const featureValues: Record<string, CompactMCValue> | undefined =
      mcValues[activeFeature.id];
    if (!featureValues) return [];

    const stats: StateStat[] = activeFeature.codes.map((code, idx) => {
      let count = 0;
      const reflexCounts = new Map<string, number>();
      for (const [slug, value] of Object.entries(featureValues)) {
        if (modernSlugSet.size > 0 && !modernSlugSet.has(slug)) continue;
        if (value[0] !== code.code) continue;
        count += 1;
        const reflex = value[1] ?? "";
        if (reflex) reflexCounts.set(reflex, (reflexCounts.get(reflex) ?? 0) + 1);
      }
      let dominant = "";
      let dominantCount = 0;
      for (const [reflex, c] of reflexCounts) {
        if (c > dominantCount) {
          dominant = reflex;
          dominantCount = c;
        }
      }
      return {
        code: code.code,
        name: code.name,
        description: code.description,
        color: CATEGORICAL_PALETTE[idx % CATEGORICAL_PALETTE.length],
        count,
        reflex: dominant,
      };
    });
    return stats;
  }, [activeFeature, mcValues, modernSlugSet]);

  const totalModern = useMemo(
    () => stateStats.reduce((sum, s) => sum + s.count, 0),
    [stateStats],
  );

  const segments = useMemo<StackedSegment[]>(
    () =>
      stateStats
        .filter((s) => s.count > 0)
        .map((s) => ({
          key: s.code,
          label: stateLabel(s.code, s.name, lang),
          value: s.count,
          color: s.color,
          sublabel:
            totalModern > 0 ? `${((s.count / totalModern) * 100).toFixed(1)}%` : undefined,
        })),
    [stateStats, totalModern, lang],
  );

  const legendStats = useMemo(
    () => stateStats.filter((s) => s.count > 0).sort((a, b) => b.count - a.count),
    [stateStats],
  );

  const activeStateInfo = activeState
    ? stateStats.find((s) => s.code === activeState) ?? null
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header: title + search */}
      <div className="shrink-0 border-b border-paper-border/80 px-3.5 pb-3 pt-3.5">
        <div className="atlas-eyebrow flex items-center gap-1.5 text-seal/90">
          <GitBranch size={12} strokeWidth={2} aria-hidden="true" />
          {pickLang(lang, "中古音類 · 105 項特徵", "Middle Chinese Features")}
        </div>
        <h2 className="mt-1 font-serif text-[17px] font-semibold leading-tight tracking-tight text-ink">
          {ui.isogloss.title}
        </h2>

        <div className="relative mt-2.5">
          <Search
            size={14}
            strokeWidth={1.9}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ui.isogloss.searchPlaceholder}
            aria-label={ui.isogloss.searchPlaceholder}
            spellCheck={false}
            autoComplete="off"
            className="atlas-input h-9 pl-8 pr-8 text-[12.5px]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label={ui.common.clear}
              className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-ink-muted transition-colors hover:bg-paper-warm hover:text-ink"
            >
              <X size={12} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable body */}
      <div className="atlas-scroll min-h-0 flex-1 space-y-3.5 overflow-y-auto px-3.5 pb-5 pt-3">
        {/* Iconic presets 2×4 */}
        {iconicFeatures.length > 0 && (
          <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-2.5 shadow-atlasSm">
            <div className="atlas-eyebrow mb-1.5 flex items-center gap-1.5 px-0.5">
              <Sparkles size={11} strokeWidth={1.9} aria-hidden="true" />
              {ui.isogloss.iconicTitle}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {iconicFeatures.map((f) => {
                const active = activeFeature?.id === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => selectFeature(f.id)}
                    aria-pressed={active}
                    title={`${f.id} · ${f.mc_condition}`}
                    className={[
                      "rounded-lg border px-2 py-1.5 text-left transition-all duration-150",
                      active
                        ? "border-seal/45 bg-seal-soft/65 shadow-atlasSm"
                        : "border-paper-border/80 bg-paper/60 hover:border-paper-borderStrong hover:bg-paper-warm/60",
                    ].join(" ")}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[9px] font-medium text-ink-muted">
                        {f.id}
                      </span>
                      <span
                        className={[
                          "h-1.5 w-1.5 rounded-full",
                          active ? "bg-seal" : "bg-paper-borderStrong",
                        ].join(" ")}
                        aria-hidden="true"
                      />
                    </div>
                    <div
                      className={[
                        "mt-0.5 truncate text-[11.5px] font-medium leading-snug",
                        active ? "text-seal" : "text-ink",
                      ].join(" ")}
                    >
                      {f.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Domain filter pills */}
        <section>
          <div className="atlas-eyebrow mb-1.5">{pickLang(lang, "音類範疇", "Domain")}</div>
          <div
            role="group"
            aria-label={pickLang(lang, "音類範疇", "Domain")}
            className="grid grid-cols-3 gap-1"
          >
            {DOMAIN_ORDER.map((d) => {
              const active = domain === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDomain(d)}
                  aria-pressed={active}
                  className={[
                    "flex h-8 items-center justify-center gap-1 rounded-lg border px-1.5 text-[11px] font-medium leading-none transition-all duration-150",
                    active
                      ? "border-seal/45 bg-seal-soft/70 text-seal shadow-atlasSm"
                      : "border-paper-border bg-paper/60 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                  ].join(" ")}
                >
                  <span>{ui.domains[d]}</span>
                  <span
                    className={[
                      "font-ipa text-[10px] tabular-nums",
                      active ? "text-seal/75" : "text-ink-muted",
                    ].join(" ")}
                  >
                    {domainCounts[d]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Feature selector list */}
        <section className="overflow-hidden rounded-xl border border-paper-border bg-paper-elevated/90 shadow-atlasSm">
          <div className="flex items-center justify-between border-b border-paper-border/70 px-2.5 py-1.5">
            <span className="atlas-eyebrow">{ui.isogloss.catalogueTitle}</span>
            <span className="font-ipa text-[10px] text-ink-muted tabular-nums">
              {filteredFeatures.length} / {mcFeatures.length}
            </span>
          </div>
          <div className="atlas-scroll max-h-[118px] overflow-y-auto p-1">
            {filteredFeatures.length === 0 ? (
              <div className="px-2 py-3 text-center text-[11px] text-ink-muted">
                {ui.isogloss.noMatch}
              </div>
            ) : (
              filteredFeatures.map((f) => {
                const active = activeFeature?.id === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => selectFeature(f.id)}
                    aria-pressed={active}
                    className={[
                      "flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-colors",
                      active
                        ? "border-seal/35 bg-seal-soft/55"
                        : "border-transparent hover:border-paper-border/70 hover:bg-paper-warm/55",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "w-[46px] shrink-0 font-mono text-[9px] font-medium",
                        active ? "text-seal" : "text-ink-muted",
                      ].join(" ")}
                    >
                      {f.id}
                    </span>
                    <span
                      className={[
                        "min-w-0 flex-1 truncate text-[11.5px] font-medium",
                        active ? "text-seal" : "text-ink",
                      ].join(" ")}
                    >
                      {f.name}
                    </span>
                    {f.is_iconic && (
                      <span className="shrink-0 rounded-sm bg-seal-soft px-1 py-px text-[8.5px] font-semibold leading-none text-seal">
                        {ui.isogloss.iconicBadge}
                      </span>
                    )}
                    <span className="shrink-0 text-[9.5px] text-ink-muted">
                      {ui.domains[f.domain]}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Active feature editorial card */}
        {activeFeature ? (
          <>
            <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3 shadow-atlasSm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-paper-border bg-paper/70 px-1.5 py-0.5 text-[9.5px] font-medium text-ink-secondary">
                      {ui.domains[activeFeature.domain]}
                    </span>
                    {activeFeature.is_iconic && (
                      <span className="rounded-full border border-seal/25 bg-seal-soft/70 px-1.5 py-0.5 text-[9.5px] font-semibold text-seal">
                        {ui.isogloss.iconicBadge}
                      </span>
                    )}
                    <span className="font-mono text-[9.5px] text-ink-muted">
                      {activeFeature.id}
                    </span>
                  </div>
                  <h3 className="mt-1 font-serif text-[17px] font-semibold leading-snug text-ink">
                    {activeFeature.name}
                  </h3>
                </div>
              </div>

              <div className="mt-2 flex items-start gap-1.5">
                <span className="shrink-0 rounded-md border border-paper-border/80 bg-paper/70 px-1.5 py-0.5 text-[9.5px] font-medium text-ink-muted">
                  {ui.isogloss.mcCondition}
                </span>
                <span className="min-w-0 rounded-md border border-paper-border/80 bg-paper/70 px-1.5 py-0.5 font-ipa text-[11px] leading-snug text-ink tabular-nums">
                  {activeFeature.mc_condition}
                </span>
              </div>

              <p className="mt-2 text-[11.5px] leading-relaxed text-ink-secondary">
                {activeFeature.description}
              </p>
            </section>

            {/* State distribution + toggles + interactive legend */}
            <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3 shadow-atlasSm">
              <div className="flex items-center justify-between gap-2">
                <div className="atlas-eyebrow">{ui.isogloss.stateDistribution}</div>
                <span className="font-ipa text-[10.5px] text-ink-muted tabular-nums">
                  {fmt(ui.isogloss.dialectCount, { n: totalModern })}
                </span>
              </div>

              <div className="mt-2.5">
                <StackedBar
                  segments={segments}
                  activeKey={activeState}
                  onSelect={(key) => setActiveState(key)}
                  height={14}
                />
              </div>

              <div className="mt-3 space-y-1.5">
                <ToggleRow
                  label={ui.isogloss.hullToggle}
                  badge="Convex Hull"
                  icon={<Hexagon size={12} strokeWidth={1.9} />}
                  checked={showHull}
                  onChange={setShowHull}
                />
                <ToggleRow
                  label={ui.isogloss.placeLabelsToggle}
                  icon={<Landmark size={12} strokeWidth={1.9} />}
                  checked={showPlaceLabels}
                  onChange={setShowPlaceLabels}
                />
              </div>

              <div className="mt-3 border-t border-paper-border/70 pt-2.5">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="atlas-eyebrow">{ui.isogloss.stateLegend}</div>
                  {activeStateInfo && (
                    <button
                      type="button"
                      onClick={() => setActiveState(null)}
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-medium text-seal underline decoration-seal/40 underline-offset-2 hover:bg-seal-soft/60"
                    >
                      {ui.isogloss.clearIsolation}
                    </button>
                  )}
                </div>

                {legendStats.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-3 text-center text-[11px] text-ink-muted">
                    {ui.common.noData}
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {legendStats.map((stat) => {
                      const active = activeState === stat.code;
                      const hovered = hoveredState === stat.code;
                      const dimmed = activeState !== null && !active;
                      const pct = totalModern > 0 ? (stat.count / totalModern) * 100 : 0;
                      return (
                        <button
                          key={stat.code}
                          type="button"
                          onClick={() => setActiveState(active ? null : stat.code)}
                          onMouseEnter={() => setHoveredState(stat.code)}
                          onMouseLeave={() => setHoveredState(null)}
                          onFocus={() => setHoveredState(stat.code)}
                          onBlur={() => setHoveredState(null)}
                          aria-pressed={active}
                          title={stat.description}
                          className={[
                            "block w-full rounded-lg border px-2.5 py-1.5 text-left transition-all duration-150",
                            active
                              ? "border-seal/45 bg-seal-soft/60 shadow-atlasSm"
                              : hovered
                                ? "border-paper-border bg-paper-warm/60"
                                : "border-transparent hover:border-paper-border hover:bg-paper-warm/40",
                            dimmed ? "opacity-45" : "",
                          ].join(" ")}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-paper-elevated"
                              style={{ backgroundColor: stat.color }}
                              aria-hidden="true"
                            />
                            <span className="min-w-0 flex-1 truncate text-[12px] font-medium leading-tight text-ink">
                              {stateLabel(stat.code, stat.name, lang)}
                            </span>
                            {stat.reflex && (
                              <span
                                className="shrink-0 rounded-md border border-paper-border/80 bg-paper-elevated/85 px-1.5 py-px font-ipa text-[11px] font-semibold text-ink tabular-nums"
                                title={ui.isogloss.dominantReflex}
                              >
                                {stat.reflex}
                              </span>
                            )}
                            <span className="w-8 shrink-0 text-right font-ipa text-[11px] font-semibold text-ink-secondary tabular-nums">
                              {stat.count}
                            </span>
                            <span className="w-10 shrink-0 text-right font-ipa text-[10px] text-ink-muted tabular-nums">
                              {pct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-paper-warm">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.max(pct, stat.count > 0 ? 1.5 : 0)}%`,
                                backgroundColor: stat.color,
                              }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-paper-border bg-paper/50 px-3 py-5 text-center text-[11.5px] text-ink-muted">
            {mcFeatures.length === 0 ? ui.isogloss.loading : ui.isogloss.noFeature}
          </div>
        )}
      </div>
    </div>
  );
}

export default IsoglossPanel;
