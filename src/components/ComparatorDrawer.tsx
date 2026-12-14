import { useEffect, useMemo, useState } from "react";
import type { JSX } from "react";
import { Columns3, Plus, RotateCcw, Search, Type, X } from "lucide-react";
import type {
  CharEntry,
  CompactMCValue,
  DialectRecord,
  DistancesFile,
  Lang,
  MCFeatureSpec,
  MCValuesFile,
} from "../types/atlas";
import { pickLang, t } from "../i18n/strings";
import {
  formatReadingByScheme,
  interpolateDistanceColor,
  mixHex,
  subgroupColor,
  withAlpha,
} from "../utils/colors";
import {
  getPairwiseDistance,
  loadCharIndex,
  lookupCharData,
} from "../data/loader";

export interface ComparatorDrawerProps {
  open?: boolean;
  pinnedSlugs: string[];
  dialects: DialectRecord[];
  distances?: DistancesFile | null;
  mcFeatures?: MCFeatureSpec[];
  mcValues?: MCValuesFile | null;
  lang?: Lang;
  onTogglePin: (slug: string) => void;
  onClose: () => void;
  onSelectDialect?: (slug: string) => void;
}

const MAX_PINS = 4;
const MAX_PROBE_CHARS = 20;
export const DEFAULT_PROBE_CHARS = "魚客飛話食水日樹花鼻拖𠊎";

const SUGGESTED_SLUGS = [
  "meixian",
  "changting",
  "huiyang",
  "tw-sixian",
  "tw-hailu",
  "mcp:成都龍潭",
] as const;

const ICONIC_STATE_ZH: Record<string, string> = {
  ALL_ASP: "全送氣",
  MOSTLY_ASP: "多數送氣",
  MIXED: "混雜",
  MOSTLY_UNASP: "多數不送氣",
  TO_PING: "併入陰平",
  TO_SHANG: "併入上聲",
  TO_QU: "併入去聲",
  TO_RU: "併入入聲",
  INDEP: "獨立調類",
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
  HIGH: "高",
  MODERATE: "中",
  LOW: "低",
};

function iconicStateLabel(feature: MCFeatureSpec, code: string, lang: Lang): string {
  if (lang === "zh") {
    return (
      ICONIC_STATE_ZH[code] ??
      feature.codes.find((c) => c.code === code)?.name ??
      code
    );
  }
  return feature.codes.find((c) => c.code === code)?.name ?? code;
}

interface ProbeRow {
  queryChar: string;
  resolvedChar: string;
  wasSimplified: boolean;
  mcSummary: string;
  entry: CharEntry | null;
}

interface PinPair {
  a: DialectRecord;
  b: DialectRecord;
  clad: number | null;
  phon: number | null;
}

interface IconicRow {
  feature: MCFeatureSpec;
  cells: Array<{ dialect: DialectRecord; value: CompactMCValue | null }>;
  majorityCode: string | null;
}

export function ComparatorDrawer({
  open = true,
  pinnedSlugs,
  dialects,
  distances = null,
  mcFeatures = [],
  mcValues = null,
  lang = "zh",
  onTogglePin,
  onClose,
  onSelectDialect,
}: ComparatorDrawerProps): JSX.Element | null {
  const ui = t(lang);
  const [probe, setProbe] = useState<string>(DEFAULT_PROBE_CHARS);
  const [probeRows, setProbeRows] = useState<ProbeRow[]>([]);
  const [probeLoading, setProbeLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"probe" | "features">("probe");

  const dialectBySlug = useMemo(() => {
    const m = new Map<string, DialectRecord>();
    for (const d of dialects) m.set(d.slug, d);
    return m;
  }, [dialects]);

  const pinnedRecords = useMemo(
    () =>
      pinnedSlugs
        .map((slug) => dialectBySlug.get(slug))
        .filter((d): d is DialectRecord => Boolean(d)),
    [pinnedSlugs, dialectBySlug],
  );

  const suggestions = useMemo(
    () =>
      SUGGESTED_SLUGS.map((slug) => dialectBySlug.get(slug)).filter(
        (d): d is DialectRecord =>
          d !== undefined && !pinnedSlugs.includes(d.slug),
      ),
    [dialectBySlug, pinnedSlugs],
  );

  const pairs = useMemo<PinPair[]>(() => {
    if (!distances) return [];
    const out: PinPair[] = [];
    for (let i = 0; i < pinnedRecords.length; i++) {
      for (let j = i + 1; j < pinnedRecords.length; j++) {
        const a = pinnedRecords[i];
        const b = pinnedRecords[j];
        out.push({
          a,
          b,
          clad: getPairwiseDistance(distances, a.slug, b.slug, "clad"),
          phon: getPairwiseDistance(distances, a.slug, b.slug, "phon"),
        });
      }
    }
    return out;
  }, [distances, pinnedRecords]);

  const iconicRows = useMemo<IconicRow[]>(() => {
    if (!mcValues || pinnedRecords.length < 2) return [];
    const rows: IconicRow[] = [];
    for (const feature of mcFeatures) {
      if (!feature.is_iconic) continue;
      const cells = pinnedRecords.map((dialect) => ({
        dialect,
        value: mcValues[feature.id]?.[dialect.slug] ?? null,
      }));
      const codeCounts = new Map<string, number>();
      for (const cell of cells) {
        const code = cell.value?.[0];
        if (code) codeCounts.set(code, (codeCounts.get(code) ?? 0) + 1);
      }
      if (codeCounts.size < 2) continue;
      let majorityCode: string | null = null;
      let majorityCount = 0;
      for (const [code, count] of codeCounts) {
        if (count > majorityCount) {
          majorityCode = code;
          majorityCount = count;
        }
      }
      rows.push({ feature, cells, majorityCode });
    }
    return rows;
  }, [mcFeatures, mcValues, pinnedRecords]);

  /* ---------------------------------------------------------------- */
  /*  Live multi-character probe: fetch char shards on the fly       */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!open || pinnedSlugs.length === 0) {
      setProbeRows([]);
      setProbeLoading(false);
      return;
    }
    let cancelled = false;
    const chars = Array.from(probe.replace(/\s+/g, "")).slice(0, MAX_PROBE_CHARS);
    if (chars.length === 0) {
      setProbeRows([]);
      setProbeLoading(false);
      return;
    }
    setProbeLoading(true);
    (async () => {
      try {
        const index = await loadCharIndex();
        const rows = await Promise.all(
          chars.map(async (ch): Promise<ProbeRow> => {
            const res = await lookupCharData(ch);
            const mcSummary =
              (res.resolvedChar ? index.chars[res.resolvedChar]?.[2] : "") ?? "";
            return {
              queryChar: res.queryChar,
              resolvedChar: res.resolvedChar,
              wasSimplified: res.wasSimplified,
              mcSummary,
              entry: res.entry,
            };
          }),
        );
        if (!cancelled) {
          setProbeRows(rows);
          setProbeLoading(false);
        }
      } catch {
        if (!cancelled) {
          setProbeRows([]);
          setProbeLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [probe, open, pinnedSlugs.length]);

  if (!open) return null;

  const probeCharCount = Array.from(probe.replace(/\s+/g, "")).length;
  const hasPins = pinnedRecords.length > 0;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom,0px))] z-40 flex justify-center px-0 md:bottom-4 md:px-4">
      <section
        role="dialog"
        aria-label={ui.comparator.title}
        className="atlas-panel animate-atlas-slide-up pointer-events-auto flex max-h-[72dvh] w-full max-w-[1200px] flex-col overflow-hidden rounded-t-2xl bg-paper-elevated md:max-h-[46vh] md:rounded-2xl"
      >
        {/* Drawer header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-paper-border/80 px-3 py-2 md:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-seal-soft text-seal"
              aria-hidden="true"
            >
              <Columns3 size={14} strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <h2 className="font-serif text-[15px] font-semibold leading-tight text-ink">
                  {ui.comparator.title}
                </h2>
                <span className="font-ipa text-[11px] text-ink-muted tabular-nums">
                  {pinnedRecords.length}/{MAX_PINS}
                </span>
              </div>
              <div className="hidden text-[10.5px] text-ink-muted md:block">
                {ui.comparator.subtitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {hasPins && (
              <div
                role="tablist"
                aria-label={ui.comparator.title}
                className="flex items-center rounded-full border border-paper-border bg-paper-warm/65 p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "probe"}
                  onClick={() => setActiveTab("probe")}
                  className={[
                    "rounded-full px-2.5 py-1 text-[11px] font-medium transition-all",
                    activeTab === "probe"
                      ? "bg-paper-elevated text-seal shadow-atlasSm"
                      : "text-ink-secondary hover:text-ink",
                  ].join(" ")}
                >
                  {ui.comparator.probeTitle}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "features"}
                  onClick={() => setActiveTab("features")}
                  className={[
                    "rounded-full px-2.5 py-1 text-[11px] font-medium transition-all",
                    activeTab === "features"
                      ? "bg-paper-elevated text-seal shadow-atlasSm"
                      : "text-ink-secondary hover:text-ink",
                  ].join(" ")}
                >
                  {ui.comparator.iconicTitle}
                  <span className="ml-1 font-ipa text-[10px] opacity-75 tabular-nums">
                    ({iconicRows.length})
                  </span>
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={ui.common.close}
              title={ui.common.close}
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-paper-border bg-paper/70 text-ink-secondary transition-colors hover:border-paper-borderStrong hover:bg-paper-warm hover:text-ink"
            >
              <X size={14} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Drawer body */}
        <div className="atlas-scroll flex-1 overflow-y-auto px-3 py-3 md:px-4">
          {!hasPins ? (
            <div className="flex flex-col items-center gap-2.5 py-4 text-center">
              <div className="font-serif text-[14px] font-semibold text-ink">
                {ui.comparator.emptyTitle}
              </div>
              <p className="max-w-md text-[11.5px] leading-relaxed text-ink-secondary">
                {ui.comparator.emptyHint}
              </p>
              {suggestions.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                  <span className="text-[10.5px] text-ink-muted">
                    {ui.comparator.addSuggestion}:
                  </span>
                  {suggestions.map((d) => (
                    <button
                      key={d.slug}
                      type="button"
                      onClick={() => onTogglePin(d.slug)}
                      className="inline-flex h-6 items-center gap-1 rounded-full border border-dashed border-paper-borderStrong/70 bg-paper-elevated/70 px-2 text-[11px] text-ink-secondary transition-colors hover:border-seal/45 hover:text-seal"
                    >
                      <Plus size={10} strokeWidth={2} aria-hidden="true" />
                      {d.name_trad}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Pinned chips + quick suggestions */}
              <div className="flex flex-wrap items-center gap-1.5">
                {pinnedRecords.map((d) => {
                  const sc = subgroupColor(d);
                  return (
                    <span
                      key={d.slug}
                      className="inline-flex items-center gap-1.5 rounded-full border border-paper-border bg-paper/75 py-1 pl-2 pr-1"
                      style={{ borderColor: withAlpha(sc, 0.32) }}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: sc }}
                        aria-hidden="true"
                      />
                      <button
                        type="button"
                        onClick={() => onSelectDialect?.(d.slug)}
                        title={ui.comparator.openInspector}
                        className="font-serif text-[12.5px] font-semibold leading-none text-ink transition-colors hover:text-seal"
                      >
                        {d.name_trad}
                      </button>
                      <button
                        type="button"
                        onClick={() => onTogglePin(d.slug)}
                        aria-label={`${ui.comparator.remove}: ${d.name_trad}`}
                        title={ui.comparator.remove}
                        className="grid h-4 w-4 place-items-center rounded-full text-ink-muted transition-colors hover:bg-seal-soft hover:text-seal"
                      >
                        <X size={11} strokeWidth={2} aria-hidden="true" />
                      </button>
                    </span>
                  );
                })}

                {pinnedRecords.length < MAX_PINS && suggestions.length > 0 && (
                  <div className="inline-flex flex-wrap items-center gap-1">
                    <span className="ml-1 text-[10.5px] text-ink-muted">
                      {ui.comparator.addSuggestion}:
                    </span>
                    {suggestions.map((d) => (
                      <button
                        key={d.slug}
                        type="button"
                        onClick={() => onTogglePin(d.slug)}
                        className="inline-flex h-6 items-center gap-1 rounded-full border border-dashed border-paper-borderStrong/70 bg-paper-elevated/60 px-2 text-[11px] text-ink-secondary transition-colors hover:border-seal/45 hover:text-seal"
                      >
                        <Plus size={10} strokeWidth={2} aria-hidden="true" />
                        {d.name_trad}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Compact horizontal pairwise distance strip (always visible) */}
              {pairs.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="atlas-eyebrow mr-1">{ui.comparator.matrixTitle}</span>
                  {pairs.map((pair) => (
                    <div
                      key={`${pair.a.slug}__${pair.b.slug}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-paper-border/75 bg-paper/65 px-2.5 py-1"
                    >
                      <span className="font-serif text-[11.5px] font-medium text-ink">
                        {pair.a.name_trad}
                        <span className="mx-1 font-sans text-[10px] text-ink-muted">×</span>
                        {pair.b.name_trad}
                      </span>
                      <span className="inline-flex items-center gap-1 font-ipa text-[10.5px] tabular-nums">
                        <span className="text-ink-muted">{ui.comparator.cladShort}</span>
                        <span
                          className="font-semibold"
                          style={{
                            color:
                              pair.clad !== null
                                ? mixHex(
                                    interpolateDistanceColor(pair.clad, 0, 0.85),
                                    "#1B2028",
                                    0.15,
                                  )
                                : "#7C8491",
                          }}
                        >
                          {pair.clad !== null ? pair.clad.toFixed(3) : "—"}
                        </span>
                        <span className="text-paper-borderStrong">·</span>
                        <span className="text-ink-muted">{ui.comparator.phonShort}</span>
                        <span
                          className="font-semibold"
                          style={{
                            color:
                              pair.phon !== null
                                ? mixHex(
                                    interpolateDistanceColor(pair.phon, 0, 0.85),
                                    "#1B2028",
                                    0.15,
                                  )
                                : "#7C8491",
                          }}
                        >
                          {pair.phon !== null ? pair.phon.toFixed(3) : "—"}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Tab 2: Divergent iconic MC features */}
              {activeTab === "features" && (
                <section className="min-w-0">
                  <div className="atlas-eyebrow mb-1.5">{ui.comparator.iconicTitle}</div>
                  {iconicRows.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-2.5 text-[11px] leading-relaxed text-ink-muted">
                      {ui.comparator.noDivergence}
                    </div>
                  ) : (
                    <div className="atlas-scroll overflow-x-auto rounded-lg border border-paper-border/75">
                      <table className="w-full min-w-[440px] border-collapse text-left">
                        <thead>
                          <tr className="border-b border-paper-border/75 bg-paper-warm/45">
                            <th className="px-2.5 py-1.5 text-[10px] font-semibold text-ink-muted">
                              {pickLang(lang, "特徵", "Feature")}
                            </th>
                            {pinnedRecords.map((d) => (
                              <th
                                key={d.slug}
                                className="px-2.5 py-1.5 text-[11px] font-semibold text-ink"
                              >
                                <span className="inline-flex items-center gap-1.5">
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: subgroupColor(d) }}
                                    aria-hidden="true"
                                  />
                                  {d.name_trad}
                                </span>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {iconicRows.map(({ feature, cells, majorityCode }) => (
                            <tr
                              key={feature.id}
                              className="border-b border-paper-border/50 last:border-b-0"
                            >
                              <th scope="row" className="align-top px-2.5 py-1.5">
                                <div className="text-[11.5px] font-medium leading-snug text-ink">
                                  {feature.name}
                                </div>
                                <div className="mt-0.5 font-mono text-[9.5px] text-ink-muted">
                                  {feature.id}
                                </div>
                              </th>
                              {cells.map(({ dialect, value }) => {
                                const stateCode = value?.[0] ?? "";
                                const minority =
                                  value !== null && stateCode !== majorityCode;
                                const ratio =
                                  value && Number.isFinite(value[4])
                                    ? Math.max(0, Math.min(1, value[4]))
                                    : 0;
                                return (
                                  <td
                                    key={dialect.slug}
                                    className="align-top px-2.5 py-1.5"
                                    style={
                                      minority
                                        ? { backgroundColor: "rgba(184, 59, 40, 0.045)" }
                                        : undefined
                                    }
                                  >
                                    <div className="flex items-baseline gap-1.5">
                                      <span className="font-ipa text-[13px] font-semibold leading-tight text-ink tabular-nums">
                                        {value?.[1] || "—"}
                                      </span>
                                      <span
                                        className={[
                                          "min-w-0 truncate text-[10px]",
                                          minority ? "font-medium text-seal" : "text-ink-secondary",
                                        ].join(" ")}
                                      >
                                        {value
                                          ? iconicStateLabel(feature, stateCode, lang)
                                          : "—"}
                                      </span>
                                    </div>
                                    {value && (
                                      <div className="mt-1 flex items-center gap-1.5">
                                        <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-paper-warm">
                                          <div
                                            className="h-full rounded-full"
                                            style={{
                                              width: `${ratio * 100}%`,
                                              backgroundColor: minority
                                                ? "#B83B28"
                                                : "#244C6E",
                                            }}
                                          />
                                        </div>
                                        <span className="font-ipa text-[9.5px] text-ink-muted tabular-nums">
                                          {value[2]}/{value[3]}
                                        </span>
                                      </div>
                                    )}
                                    {!value && (
                                      <div className="mt-0.5 text-[10px] text-ink-muted">
                                        {ui.comparator.missingReading}
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {/* Tab 1 (Default): Live multi-character probe immediately above the fold */}
              {activeTab === "probe" && (
              <section className="rounded-xl border border-paper-border/80 bg-paper/55 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="atlas-eyebrow flex items-center gap-1.5">
                      <Type size={11} strokeWidth={1.9} aria-hidden="true" />
                      {ui.comparator.probeTitle}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-ink-muted">
                      {ui.comparator.probeHint}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-ipa text-[10px] text-ink-muted tabular-nums">
                      {Math.min(probeCharCount, MAX_PROBE_CHARS)}/{MAX_PROBE_CHARS}
                    </span>
                    {probe !== DEFAULT_PROBE_CHARS && (
                      <button
                        type="button"
                        onClick={() => setProbe(DEFAULT_PROBE_CHARS)}
                        className="inline-flex h-6 items-center gap-1 rounded-full border border-paper-border bg-paper-elevated/70 px-2 text-[10.5px] text-ink-secondary transition-colors hover:border-paper-borderStrong hover:text-ink"
                      >
                        <RotateCcw size={10} strokeWidth={2} aria-hidden="true" />
                        {ui.common.reset}
                      </button>
                    )}
                  </div>
                </div>

                <div className="relative mt-2">
                  <Search
                    size={13}
                    strokeWidth={1.9}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={probe}
                    onChange={(e) => setProbe(e.target.value)}
                    placeholder={ui.comparator.probePlaceholder}
                    aria-label={ui.comparator.probeTitle}
                    spellCheck={false}
                    autoComplete="off"
                    className="atlas-input pl-7 font-serif text-[13.5px] tracking-wide"
                  />
                </div>

                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] text-ink-muted">
                  <span>
                    {pickLang(
                      lang,
                      "主行：IPA ＋ 五度調值 ｜ 次行：H++ · IPA 原式",
                      "Primary: IPA with Chao pitch | Secondary: H++ · plain IPA",
                    )}
                  </span>
                  {pinnedRecords.length >= 3 && (
                    <span className="font-medium text-seal md:hidden">
                      {pickLang(lang, "← 左右滑動查看全部方言 →", "← Swipe table for all dialects →")}
                    </span>
                  )}
                </div>

                <div className="mt-2">
                  {probeLoading ? (
                    <div className="rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-3 text-center text-[11px] text-ink-muted">
                      {ui.comparator.probeLoading}
                    </div>
                  ) : probeRows.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-3 text-center text-[11px] text-ink-muted">
                      {ui.comparator.probeEmpty}
                    </div>
                  ) : (
                    <div className="atlas-scroll overflow-x-auto rounded-lg border border-paper-border/75 bg-paper-elevated/70">
                      <table className="w-full min-w-[420px] border-collapse text-left">
                        <thead>
                          <tr className="border-b border-paper-border/75 bg-paper-warm/45">
                            <th className="sticky left-0 z-10 w-[70px] min-w-[70px] bg-paper-elevated/95 px-2 py-1.5 text-[10px] font-semibold text-ink-muted backdrop-blur-sm sm:w-[92px] sm:min-w-[92px] sm:px-2.5">
                              {pickLang(lang, "字例", "Character")}
                            </th>
                            {pinnedRecords.map((d) => (
                              <th
                                key={d.slug}
                                className="px-2.5 py-1.5 text-[11px] font-semibold text-ink"
                              >
                                <button
                                  type="button"
                                  onClick={() => onSelectDialect?.(d.slug)}
                                  title={ui.comparator.openInspector}
                                  className="inline-flex items-center gap-1.5 text-left transition-colors hover:text-seal"
                                >
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: subgroupColor(d) }}
                                    aria-hidden="true"
                                  />
                                  {d.name_trad}
                                </button>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {probeRows.map((row, idx) => (
                            <tr
                              key={`${row.resolvedChar || row.queryChar}-${idx}`}
                              className="border-b border-paper-border/50 last:border-b-0 hover:bg-paper-warm/25"
                            >
                              <th
                                scope="row"
                                className="sticky left-0 z-10 w-[70px] min-w-[70px] bg-paper-elevated/95 px-2 py-1.5 align-top backdrop-blur-sm sm:w-[92px] sm:min-w-[92px] sm:px-2.5"
                              >
                                <div className="flex items-baseline gap-1.5">
                                  <span className="font-serif text-[17px] font-semibold leading-none text-ink">
                                    {row.resolvedChar || row.queryChar}
                                  </span>
                                  {row.wasSimplified && (
                                    <span className="text-[9px] text-ink-muted">
                                      {row.queryChar}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 text-[9.5px] leading-tight text-ink-muted">
                                  {row.mcSummary || (row.entry ? "" : ui.common.notRecorded)}
                                </div>
                              </th>
                              {pinnedRecords.map((d) => {
                                const reading = row.entry?.r?.[d.slug]?.[0] ?? null;
                                return (
                                  <td key={d.slug} className="px-2.5 py-1.5 align-top">
                                    {reading ? (
                                      <>
                                        <div className="font-ipa text-[14px] font-semibold leading-tight text-ink tabular-nums">
                                          {formatReadingByScheme(reading, "ipa_value", d.tones)}
                                        </div>
                                        <div className="mt-0.5 flex items-center gap-1.5 font-ipa text-[10.5px] text-ink-muted tabular-nums">
                                          {reading[0] && (
                                            <>
                                              <span>{reading[0]}</span>
                                              <span className="text-paper-borderStrong" aria-hidden="true">
                                                ·
                                              </span>
                                            </>
                                          )}
                                          <span>{reading[1]}</span>
                                        </div>
                                      </>
                                    ) : (
                                      <span className="font-ipa text-[12px] text-ink-muted">
                                        {ui.comparator.missingReading}
                                      </span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default ComparatorDrawer;
