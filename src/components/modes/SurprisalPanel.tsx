/**
 * SurprisalPanel — Mode 5 left floating rail content (w-[390px]).
 *
 * Three synchronized tabs:
 *   1. Q2 泛客異讀 (150): Pan-Hakka irregulars stratified into native /
 *      modern Putonghua / historical Guanhua-Mandarin layers, plus a
 *      quarantined historically unattested Mandarin-aligned bucket.
 *   2. Q1 上游勘誤 (189): upstream transcription anomaly candidates with raw→fix diff.
 *   3. 四象限散點 (500): SurprisalScatter with quadrant filter pills.
 */
import { useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Crosshair,
  Filter,
  Layers,
  MapPin,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type {
  DialectRecord,
  Lang,
  QAAnomalyRow,
  Q2Stratum,
  SubstratumRow,
  SurprisalFile,
  Top500AuditRow,
} from "../../types/atlas";
import { pickLang, t } from "../../i18n/strings";
import { Q2_STRATUM_COLORS } from "../../utils/colors";
import SurprisalScatter from "../viz/SurprisalScatter";
import {
  QUADRANT_META,
  compactSyllable,
  resolveQuadrantKey,
} from "../viz/SurprisalScatter";
import type { QuadrantKey } from "../viz/SurprisalScatter";

export type SurprisalTab = "q2" | "q1" | "scatter";

export interface Q2StratumMeta {
  color: string;
  zhShort: string;
  enShort: string;
  zhLong: string;
  enLong: string;
  zhVerdict: string;
  enVerdict: string;
  pigmentZh: string;
  pigmentEn: string;
}

export const Q2_STRATUM_META: Record<Q2Stratum, Q2StratumMeta> = {
  native: {
    color: Q2_STRATUM_COLORS.native,
    zhShort: "固有底層",
    enShort: "Native",
    zhLong: "泛客固有異讀／古層底層（自動來源假設）",
    enLong: "Pan-Hakka native / archaic stratum (automated source hypothesis)",
    zhVerdict: "偏離中古且異於現代普通話，自動來源假設歸為泛客固有異讀／古層底層",
    enVerdict: "Departs from both MC and Putonghua — automated source hypothesis: pan-Hakka native / archaic stratum",
    pigmentZh: "孔雀石綠",
    pigmentEn: "malachite",
  },
  mandarin_modern: {
    color: Q2_STRATUM_COLORS.mandarin_modern,
    zhShort: "現代推普",
    enShort: "Putonghua",
    zhLong: "現代推普滲透候選",
    enLong: "Modern Putonghua source hypothesis",
    zhVerdict: "該字見於 1860–1926 文獻，但文獻僅錄非普通話／規律對應讀音；此異讀僅與現代普通話同向，屬自動來源假設之現代推普滲透候選",
    enVerdict: "Character is attested in 1860–1926 texts but only with non-Mandarin/regular reflexes; this Mandarin-aligned irregular is an automated modern-Putonghua source hypothesis",
    pigmentZh: "赭黃",
    pigmentEn: "ochre",
  },
  mandarin_historical: {
    color: Q2_STRATUM_COLORS.mandarin_historical,
    zhShort: "官話／普推",
    enShort: "Guanhua / Mand.",
    zhLong: "官話／普通話共向俗讀（自動來源假設）",
    enLong: "Guanhua / Mandarin-aligned reading (automated source hypothesis)",
    zhVerdict: "1860–1926 已見同向俗讀且與普通話一致，自動來源假設歸為官話共向俗讀（含現代推普強化）",
    enVerdict: "Attested with a Mandarin-aligned irregular reading in 1860–1926 texts and aligned with Mandarin — automated source hypothesis: Guanhua / Mandarin-aligned (reinforced by Putonghua)",
    pigmentZh: "靛藍",
    pigmentEn: "indigo",
  },
  mandarin_unattested_hist: {
    color: Q2_STRATUM_COLORS.mandarin_unattested_hist,
    zhShort: "歷史未見",
    enShort: "Unattested",
    zhLong: "普通話同向但字未見於 1860–1926 文獻（隔離待考）",
    enLong: "Mandarin-aligned but character absent from 1860–1926 texts (quarantined)",
    zhVerdict: "與普通話同向，但該字未見於 1860–1926 四種歷史文獻，暫列隔離待考，不歸入現代推普或官話層",
    enVerdict: "Aligned with Mandarin, but the character is absent from all four 1860–1926 texts; quarantined rather than assigned to the Putonghua or Guanhua strata",
    pigmentZh: "石板灰",
    pigmentEn: "slate",
  },
};

const Q2_STRATUM_ORDER: Q2Stratum[] = [
  "native",
  "mandarin_modern",
  "mandarin_historical",
  "mandarin_unattested_hist",
];

const Q2_STRATUM_CARD_CLASS: Record<Q2Stratum, string> = {
  native: "border-malachite/35 bg-malachite-soft/30",
  mandarin_modern: "border-ochre/40 bg-ochre-soft/45",
  mandarin_historical: "border-indigoAtlas/35 bg-indigoAtlas-soft/40",
  mandarin_unattested_hist: "border-ink-muted/35 bg-paper-warm/60",
};

const Q2_STRATUM_TEXT_CLASS: Record<Q2Stratum, string> = {
  native: "text-malachite",
  mandarin_modern: "text-ochre",
  mandarin_historical: "text-indigoAtlas",
  mandarin_unattested_hist: "text-ink-muted",
};

const Q2_STRATUM_TAG_CLASS: Record<Q2Stratum, string> = {
  native: "bg-malachite-soft text-malachite",
  mandarin_modern: "bg-ochre-soft text-ochre",
  mandarin_historical: "bg-indigoAtlas-soft text-indigoAtlas",
  mandarin_unattested_hist: "bg-paper-warm text-ink-muted",
};

const Q2_STRATUM_ROW_ACTIVE_CLASS: Record<Q2Stratum, string> = {
  native: "border-malachite/50 bg-malachite-soft/45 shadow-atlasSm",
  mandarin_modern: "border-ochre/50 bg-ochre-soft/50 shadow-atlasSm",
  mandarin_historical: "border-indigoAtlas/50 bg-indigoAtlas-soft/50 shadow-atlasSm",
  mandarin_unattested_hist: "border-ink-muted/50 bg-paper-warm/70 shadow-atlasSm",
};

const Q2_STRATUM_ROW_RELATED_CLASS: Record<Q2Stratum, string> = {
  native: "border-malachite/30 bg-paper-elevated/90 hover:border-malachite/45",
  mandarin_modern: "border-ochre/30 bg-paper-elevated/90 hover:border-ochre/45",
  mandarin_historical: "border-indigoAtlas/30 bg-paper-elevated/90 hover:border-indigoAtlas/45",
  mandarin_unattested_hist: "border-ink-muted/30 bg-paper-elevated/90 hover:border-ink-muted/45",
};

const Q2_STRATUM_BORDER_CLASS: Record<Q2Stratum, string> = {
  native: "border-malachite/30",
  mandarin_modern: "border-ochre/30",
  mandarin_historical: "border-indigoAtlas/30",
  mandarin_unattested_hist: "border-ink-muted/30",
};

const Q2_STRATUM_BUTTON_CLASS: Record<Q2Stratum, string> = {
  native: "border-malachite/35 text-malachite",
  mandarin_modern: "border-ochre/35 text-ochre",
  mandarin_historical: "border-indigoAtlas/35 text-indigoAtlas",
  mandarin_unattested_hist: "border-ink-muted/35 text-ink-muted",
};

export interface SurprisalPanelProps {
  surprisal: SurprisalFile;
  dialects: DialectRecord[];
  lang: Lang;
  tab: SurprisalTab;
  onTabChange: (tab: SurprisalTab) => void;
  activeSubstratumRank: number | null;
  onActiveSubstratumChange: (rank: number | null) => void;
  activeQuadrant: QuadrantKey | null;
  onActiveQuadrantChange: (q: QuadrantKey | null) => void;
  q2Stratum?: "all" | Q2Stratum;
  onQ2StratumChange?: (next: "all" | Q2Stratum) => void;
  selectedSlug: string | null;
  onSelectDialect: (slug: string) => void;
  onFlyTo: (lon: number, lat: number, zoom?: number) => void;
}

const BUG_CATEGORY_LABELS: Record<string, { zh: string; en: string }> = {
  "ipa_corruption/invisible_space": { zh: "不可見空格", en: "Invisible space" },
  "ipa_corruption/macron_for_nasal": { zh: "長音符誤作鼻化", en: "Macron for nasal" },
  "ipa_corruption/misplaced_combining_dot": { zh: "組合點錯位", en: "Misplaced combining dot" },
  "ipa_corruption/orphan_ring_above": { zh: "孤立上環", en: "Orphan ring above" },
  "ipa_corruption/stray_paren": { zh: "多餘括號", en: "Stray parenthesis" },
  "nonstandard_modifier/superscript_u": { zh: "非標準上標 u", en: "Superscript u" },
  "sound_correspondence/aspiration_flip": { zh: "送氣對立翻轉", en: "Aspiration flip" },
  "sound_correspondence/coda_mismatch": { zh: "韻尾不符", en: "Coda mismatch" },
  "sound_correspondence/place_or_manner_mismatch": {
    zh: "調音部位／方法不符",
    en: "Place/manner mismatch",
  },
  "sound_correspondence/row_shift_or_homograph_glitched": {
    zh: "行錯位／同形字故障",
    en: "Row shift / homograph glitch",
  },
  "sound_correspondence/tone_digit_error": { zh: "調類數字錯誤", en: "Tone digit error" },
  "variant_notation/tilde_variant": { zh: "波浪號變體記法", en: "Tilde variant notation" },
};

function bugCategoryLabel(category: string, lang: Lang): string {
  const meta = BUG_CATEGORY_LABELS[category];
  if (meta) return lang === "en" ? meta.en : meta.zh;
  return category.replace(/[_/]/g, " ");
}

function isInvisibleCodePoint(cp: number): boolean {
  return (
    cp === 0x00a0 ||
    cp === 0x202f ||
    cp === 0x205f ||
    cp === 0x3000 ||
    (cp >= 0x2000 && cp <= 0x200f) ||
    (cp >= 0x2028 && cp <= 0x2029)
  );
}

function invertVisibleWhitespace(text: string): string {
  let out = "";
  for (const ch of Array.from(text)) {
    const cp = ch.codePointAt(0) ?? 0;
    out += isInvisibleCodePoint(cp) ? "␣" : ch;
  }
  return out;
}

function invisibleCodePoints(text: string): string[] {
  const found = new Set<string>();
  for (const ch of Array.from(text)) {
    const cp = ch.codePointAt(0) ?? 0;
    if (isInvisibleCodePoint(cp)) {
      found.add(`U+${cp.toString(16).toUpperCase().padStart(4, "0")}`);
    }
  }
  return Array.from(found);
}

function centroidOfSlugs(
  slugs: string[],
  dialectBySlug: Map<string, DialectRecord>
): { lon: number; lat: number } | null {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (const s of slugs) {
    const d = dialectBySlug.get(s);
    if (d) {
      sx += d.lon;
      sy += d.lat;
      n += 1;
    }
  }
  return n > 0 ? { lon: sx / n, lat: sy / n } : null;
}

function confidenceLabel(conf: string, lang: Lang): string {
  if (conf === "high") return pickLang(lang, "高信心", "High");
  if (conf === "medium") return pickLang(lang, "中信心", "Medium");
  return conf;
}

function parseDims(raw: string): string[] {
  return raw
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean);
}

function dimLabel(dim: string, lang: Lang): string {
  if (lang === "en") return dim;
  if (dim === "onset") return "聲母";
  if (dim === "rhyme") return "韻母";
  if (dim === "tone") return "調類";
  return dim;
}

function formatDimSummary(row: SubstratumRow, lang: Lang): string {
  if (row.stratum === "native") {
    return pickLang(lang, "異於中古亦異於普", "diverges from MC & Mand.");
  }
  const matched = parseDims(row.mandarin_match_dims);
  if (matched.length === 0) {
    const diff = parseDims(row.diff_dims);
    if (diff.length > 0) {
      const labels = diff.map((dim) => dimLabel(dim, lang));
      if (lang === "en") {
        return `${labels.join(" · ")} differ${labels.length === 1 ? "s" : ""} from MC`;
      }
      return `${labels.join("・")}異於中古`;
    }
    return pickLang(lang, "異於中古亦異於普", "diverges from MC & Mand.");
  }
  const labels = matched.map((dim) => dimLabel(dim, lang));
  if (lang === "en") {
    return `${labels.join(" · ")} ${labels.length === 1 ? "matches" : "match"} Mand.`;
  }
  return `${labels.join("・")}同普`;
}

export function SurprisalPanel({
  surprisal,
  dialects,
  lang,
  tab,
  onTabChange,
  activeSubstratumRank,
  onActiveSubstratumChange,
  activeQuadrant,
  onActiveQuadrantChange,
  q2Stratum: controlledQ2Stratum,
  onQ2StratumChange,
  selectedSlug,
  onSelectDialect,
  onFlyTo,
}: SurprisalPanelProps): JSX.Element {
  const ui = t(lang);
  const [subQuery, setSubQuery] = useState("");
  const [internalQ2Stratum, setInternalQ2Stratum] = useState<"all" | Q2Stratum>("all");
  const q2Stratum = controlledQ2Stratum ?? internalQ2Stratum;
  const setQ2Stratum = onQ2StratumChange ?? setInternalQ2Stratum;
  const [qaQuery, setQaQuery] = useState("");
  const [qaCategory, setQaCategory] = useState<string>("all");
  const [qaConfidence, setQaConfidence] = useState<string>("all");
  const [activeQaId, setActiveQaId] = useState<string | null>(null);
  const [selectedAuditRank, setSelectedAuditRank] = useState<number | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);

  const dialectBySlug = useMemo(() => {
    const map = new Map<string, DialectRecord>();
    for (const d of dialects) map.set(d.slug, d);
    return map;
  }, [dialects]);

  /* -------------------------- Q2 substratum -------------------------- */

  const substratumRows = useMemo<SubstratumRow[]>(() => surprisal.substratum, [surprisal.substratum]);
  const qaRows = useMemo<QAAnomalyRow[]>(() => surprisal.qa_rows, [surprisal.qa_rows]);
  const auditRows = useMemo<Top500AuditRow[]>(() => surprisal.top500, [surprisal.top500]);

  const activeSubstratum = useMemo(
    () =>
      activeSubstratumRank === null
        ? null
        : substratumRows.find((r) => r.rank === activeSubstratumRank) ?? null,
    [substratumRows, activeSubstratumRank]
  );

  const stratumCounts = useMemo<Record<"all" | Q2Stratum, number>>(() => {
    const counts: Record<"all" | Q2Stratum, number> = {
      all: substratumRows.length,
      native: 0,
      mandarin_modern: 0,
      mandarin_historical: 0,
      mandarin_unattested_hist: 0,
    };
    for (const row of substratumRows) {
      if (row.stratum === "native") counts.native += 1;
      else if (row.stratum === "mandarin_modern") counts.mandarin_modern += 1;
      else if (row.stratum === "mandarin_historical") counts.mandarin_historical += 1;
      else if (row.stratum === "mandarin_unattested_hist") counts.mandarin_unattested_hist += 1;
    }
    return counts;
  }, [substratumRows]);

  const mandarinPct = (
    ((stratumCounts.mandarin_modern +
      stratumCounts.mandarin_historical +
      stratumCounts.mandarin_unattested_hist) /
      Math.max(1, stratumCounts.all)) *
    100
  ).toFixed(1);

  const visiblePillStrata = Q2_STRATUM_ORDER.filter(
    (key) =>
      key !== "mandarin_unattested_hist" ||
      stratumCounts.mandarin_unattested_hist > 0
  );

  const activeStratumMeta = activeSubstratum
    ? Q2_STRATUM_META[activeSubstratum.stratum]
    : null;

  const activeHistTokens = useMemo(
    () =>
      activeSubstratum
        ? activeSubstratum.hist_1860_1926_ipa.split(" | ").filter(Boolean)
        : [],
    [activeSubstratum]
  );

  const filteredSubstratum = useMemo(() => {
    const q = subQuery.trim().toLowerCase();
    return substratumRows
      .filter((r) => {
        if (q2Stratum !== "all" && r.stratum !== q2Stratum) return false;
        if (!q) return true;
        const meta = Q2_STRATUM_META[r.stratum];
        const hay = [
          r.char,
          r.mc_pos,
          r.shared_reflex,
          r.mc_expected,
          r.example_ipa,
          r.mandarin_pinyin,
          r.stratum,
          meta.zhShort,
          meta.enShort,
          meta.zhLong,
          meta.enLong,
          r.hist_1860_1926_ipa,
          r.mean_mc_surp.toFixed(1),
        ].join(" ");
        return hay.toLowerCase().includes(q);
      })
      .slice()
      .sort((a, b) => a.rank - b.rank);
  }, [substratumRows, subQuery, q2Stratum]);

  const handleQ2StratumChange = (next: "all" | Q2Stratum): void => {
    setQ2Stratum(next);
    if (next !== "all" && activeSubstratum && activeSubstratum.stratum !== next) {
      onActiveSubstratumChange(null);
    }
  };

  const handleSubstratumClick = (row: SubstratumRow): void => {
    if (activeSubstratumRank === row.rank) {
      onActiveSubstratumChange(null);
      return;
    }
    onActiveSubstratumChange(row.rank);
    const center = centroidOfSlugs(row.dialect_slugs, dialectBySlug);
    if (center) onFlyTo(center.lon, center.lat, 4.5);
    window.setTimeout(() => {
      bodyScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }, 30);
  };

  const flyToSubstratum = (row: SubstratumRow): void => {
    const center = centroidOfSlugs(row.dialect_slugs, dialectBySlug);
    if (center) onFlyTo(center.lon, center.lat, 4.5);
  };

  /* ----------------------------- Q1 QA ------------------------------ */

  const qaCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of qaRows) counts.set(r.bug_category, (counts.get(r.bug_category) ?? 0) + 1);
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [qaRows]);

  const confidenceCounts = useMemo(() => {
    const counts: Record<string, number> = { all: qaRows.length, high: 0, medium: 0 };
    for (const r of qaRows) counts[r.confidence] = (counts[r.confidence] ?? 0) + 1;
    return counts;
  }, [qaRows]);

  const filteredQa = useMemo(() => {
    const q = qaQuery.trim().toLowerCase();
    return qaRows
      .filter((r) => {
        if (qaCategory !== "all" && r.bug_category !== qaCategory) return false;
        if (qaConfidence !== "all" && r.confidence !== qaConfidence) return false;
        if (!q) return true;
        const d = dialectBySlug.get(r.dialect_slug);
        const hay = `${r.char} ${r.dialect_slug} ${d?.name_trad ?? ""} ${r.candidate_id} ${r.tsv_file} ${r.bug_category} ${r.raw_cell} ${r.suggested_fix} ${r.evidence_summary}`;
        return hay.toLowerCase().includes(q);
      })
      .slice()
      .sort((a, b) => {
        if (a.confidence !== b.confidence) return a.confidence === "high" ? -1 : 1;
        return a.candidate_id.localeCompare(b.candidate_id);
      });
  }, [qaRows, qaCategory, qaConfidence, qaQuery, dialectBySlug]);

  const handleQaClick = (row: QAAnomalyRow): void => {
    setActiveQaId((prev) => (prev === row.candidate_id ? null : row.candidate_id));
    const d = dialectBySlug.get(row.dialect_slug);
    if (d) {
      onSelectDialect(row.dialect_slug);
      onFlyTo(d.lon, d.lat, 7.2);
    } else {
      onSelectDialect(row.dialect_slug);
    }
  };

  /* --------------------------- Scatter tab -------------------------- */

  const quadrantCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: auditRows.length,
      Q1_BUG: 0,
      Q2_SUBSTRATUM: 0,
      Q3_CONVERGENT: 0,
    };
    for (const r of auditRows) {
      const key = resolveQuadrantKey(r.quadrant);
      if (key !== "NORMAL") counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [auditRows]);

  const filteredAuditRows = useMemo(() => {
    if (activeQuadrant === null) return auditRows;
    return auditRows.filter((r) => resolveQuadrantKey(r.quadrant) === activeQuadrant);
  }, [auditRows, activeQuadrant]);

  const selectedAuditRow = useMemo(
    () =>
      selectedAuditRank === null
        ? null
        : auditRows.find((r) => r.rank === selectedAuditRank) ?? null,
    [auditRows, selectedAuditRank]
  );

  const handleAuditRowSelect = (row: Top500AuditRow): void => {
    setSelectedAuditRank(row.rank);
    const d = dialectBySlug.get(row.dialect_slug);
    onSelectDialect(row.dialect_slug);
    if (d) onFlyTo(d.lon, d.lat, 7.2);
  };

  const tabMeta: Array<{
    key: SurprisalTab;
    color: string;
    label: string;
    icon: typeof Sparkles;
  }> = [
    {
      key: "q2",
      color: "#2A7B68",
      label: pickLang(lang, "Q2 泛客異讀", "Q2 Pan-Hakka"),
      icon: Sparkles,
    },
    {
      key: "q1",
      color: "#B83B28",
      label: pickLang(lang, "Q1 上游勘誤", "Q1 QA Errors"),
      icon: AlertTriangle,
    },
    {
      key: "scatter",
      color: "#244C6E",
      label: pickLang(lang, "四象限散點", "Quadrant Scatter"),
      icon: Layers,
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header + tab switcher */}
      <div className="shrink-0 border-b border-paper-border/80 px-3.5 pb-3 pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="atlas-eyebrow flex items-center gap-1.5 text-seal/90">
              <Activity size={12} strokeWidth={2} aria-hidden="true" />
              {pickLang(lang, "驚奇度質檢與普通話分層", "Surprisal QA & Mandarin Stratification")}
            </div>
            <h2 className="mt-1 font-serif text-[17px] font-semibold leading-tight tracking-tight text-ink">
              {pickLang(lang, "上游勘誤・泛客異讀・四象限", "Errors, Pan-Hakka & Quadrants")}
            </h2>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={pickLang(lang, "驚奇度審計分頁", "Surprisal audit tabs")}
          className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl border border-paper-border bg-paper-warm/60 p-1"
        >
          {tabMeta.map((item) => {
            const active = tab === item.key;
            const Icon = item.icon;
            const count =
              item.key === "q2"
                ? substratumRows.length
                : item.key === "q1"
                  ? qaRows.length
                  : auditRows.length;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  onTabChange(item.key);
                  bodyScrollRef.current?.scrollTo({ top: 0 });
                }}
                className={[
                  "flex flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 leading-tight transition-all duration-150",
                  active
                    ? "bg-paper-elevated text-ink shadow-atlasSm"
                    : "text-ink-muted hover:text-ink-secondary",
                ].join(" ")}
              >
                <span className="flex items-center gap-1 text-[10.5px] font-semibold">
                  <Icon
                    size={11}
                    strokeWidth={2}
                    style={{ color: active ? item.color : undefined }}
                    className={active ? "" : "text-ink-muted"}
                    aria-hidden="true"
                  />
                  {item.label}
                </span>
                <span
                  className="font-ipa text-[9px] tabular-nums leading-none"
                  style={{ color: active ? item.color : undefined }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable tab body */}
      <div
        ref={bodyScrollRef}
        className="atlas-scroll min-h-0 flex-1 overflow-y-auto px-3.5 pb-5 pt-3"
      >
        {/* ============================ TAB Q2 ============================ */}
        {tab === "q2" && (
          <div className="space-y-2.5">
            <div className="relative">
              <Search
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                value={subQuery}
                onChange={(event) => setSubQuery(event.target.value)}
                placeholder={ui.surprisal.searchSubstratum}
                aria-label={ui.surprisal.searchSubstratum}
                className="atlas-input py-1.5 pr-7 text-[12px]"
                style={{ paddingLeft: 28 }}
              />
              {subQuery && (
                <button
                  type="button"
                  onClick={() => setSubQuery("")}
                  aria-label={ui.common.clear}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[13px] leading-none text-ink-muted hover:text-ink"
                >
                  ×
                </button>
              )}
            </div>

            {/* Compact 4-stratum methodological strip */}
            <div className="rounded-xl border border-paper-border bg-paper-warm/50 px-2.5 py-2">
              <div
                className="flex h-1.5 w-full overflow-hidden rounded-full bg-paper-border/50"
                role="img"
                aria-label={pickLang(
                  lang,
                  "泛客異讀來源分層比例",
                  "Pan-Hakka irregular source-stratum proportions"
                )}
              >
                {Q2_STRATUM_ORDER.map((key) => (
                  <span
                    key={key}
                    className="h-full"
                    style={{
                      width: `${
                        stratumCounts.all > 0
                          ? (stratumCounts[key] / stratumCounts.all) * 100
                          : 0
                      }%`,
                      backgroundColor: Q2_STRATUM_META[key].color,
                    }}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-[9px] leading-relaxed text-ink-secondary">
                {pickLang(
                  lang,
                  stratumCounts.mandarin_unattested_hist > 0
                    ? `泛客偏離中古之 ${stratumCounts.all} 條讀音中，${mandarinPct}% 與普通話／官話同向（${stratumCounts.mandarin_modern} 現代推普 · ${stratumCounts.mandarin_historical} 官話共向 · ${stratumCounts.mandarin_unattested_hist} 歷史未見），${stratumCounts.native} 條為固有底層；分層屬自動來源假設。`
                    : `泛客偏離中古之 ${stratumCounts.all} 條讀音中，${mandarinPct}% 與普通話／官話同向（${stratumCounts.mandarin_modern} 現代推普 · ${stratumCounts.mandarin_historical} 官話共向），${stratumCounts.native} 條為固有底層；分層屬自動來源假設。`,
                  stratumCounts.mandarin_unattested_hist > 0
                    ? `${mandarinPct}% of the ${stratumCounts.all} pan-Hakka MC departures align with Mandarin (${stratumCounts.mandarin_modern} modern Putonghua · ${stratumCounts.mandarin_historical} Guanhua/Mandarin · ${stratumCounts.mandarin_unattested_hist} historically unattested); ${stratumCounts.native} are non-Mandarin native/archaic. Strata are automated source hypotheses.`
                    : `${mandarinPct}% of the ${stratumCounts.all} pan-Hakka MC departures align with Mandarin (${stratumCounts.mandarin_modern} modern Putonghua · ${stratumCounts.mandarin_historical} Guanhua/Mandarin); ${stratumCounts.native} are non-Mandarin native/archaic. Strata are automated source hypotheses.`
                )}
              </p>
            </div>

            {/* Stratum filter pills; the quarantine bucket appears only when populated */}
            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label={pickLang(lang, "分層篩選", "Stratum filter")}
            >
              <button
                type="button"
                onClick={() => handleQ2StratumChange("all")}
                aria-pressed={q2Stratum === "all"}
                className={[
                  "rounded-full border px-2 py-0.5 text-[10px] font-medium leading-tight transition-all duration-150",
                  q2Stratum === "all"
                    ? "border-ink bg-ink text-paper-elevated"
                    : "border-paper-border bg-paper-elevated/85 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                ].join(" ")}
              >
                {ui.surprisal.stratumAll}
                <span className="ml-1 font-ipa text-[9px] tabular-nums opacity-75">
                  ({stratumCounts.all})
                </span>
              </button>
              {visiblePillStrata.map((key) => {
                const meta = Q2_STRATUM_META[key];
                const active = q2Stratum === key;
                const label =
                  key === "native"
                    ? ui.surprisal.stratumNative
                    : key === "mandarin_modern"
                      ? ui.surprisal.stratumMandarinModern
                      : key === "mandarin_historical"
                        ? ui.surprisal.stratumMandarinHistorical
                        : ui.surprisal.stratumMandarinUnattested;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleQ2StratumChange(key)}
                    aria-pressed={active}
                    title={lang === "en" ? meta.enLong : meta.zhLong}
                    className={[
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium leading-tight transition-all duration-150",
                      active
                        ? "text-paper-elevated shadow-atlasSm"
                        : "border-paper-border bg-paper-elevated/85 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                    ].join(" ")}
                    style={
                      active
                        ? { backgroundColor: meta.color, borderColor: meta.color }
                        : undefined
                    }
                  >
                    {!active && (
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                    )}
                    {label}
                    <span className="font-ipa text-[9px] tabular-nums opacity-75">
                      ({stratumCounts[key]})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 text-[9.5px] text-ink-muted">
              <span>
                {pickLang(
                  lang,
                  `${filteredSubstratum.length} / ${substratumRows.length} 項泛客異讀`,
                  `${filteredSubstratum.length} / ${substratumRows.length} pan-Hakka irregulars`
                )}
              </span>
              {activeSubstratum && activeStratumMeta && (
                <button
                  type="button"
                  onClick={() => onActiveSubstratumChange(null)}
                  className={[
                    "inline-flex items-center gap-1 font-medium hover:underline",
                    Q2_STRATUM_TEXT_CLASS[activeSubstratum.stratum],
                  ].join(" ")}
                >
                  <X size={10} aria-hidden="true" />
                  {pickLang(lang, "取消標示", "Clear highlight")}
                </button>
              )}
            </div>

            {activeSubstratum && activeStratumMeta && (
              <div
                className={[
                  "rounded-xl border p-3",
                  Q2_STRATUM_CARD_CLASS[activeSubstratum.stratum],
                ].join(" ")}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span
                      className={[
                        "font-mono text-[9.5px] font-semibold tabular-nums",
                        Q2_STRATUM_TEXT_CLASS[activeSubstratum.stratum],
                      ].join(" ")}
                    >
                      #{String(activeSubstratum.rank).padStart(2, "0")}
                    </span>
                    <span className="font-serif text-[26px] font-semibold leading-none text-ink">
                      {activeSubstratum.char}
                    </span>
                    <span className="rounded-full border border-paper-border bg-paper-elevated/80 px-1.5 py-0.5 font-ipa text-[9.5px] text-ink-secondary">
                      {activeSubstratum.mc_pos}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[9px] font-semibold text-paper-elevated"
                      style={{ backgroundColor: activeStratumMeta.color }}
                    >
                      {lang === "en" ? activeStratumMeta.enShort : activeStratumMeta.zhShort}
                    </span>
                  </div>
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold text-paper-elevated"
                    style={{ backgroundColor: activeStratumMeta.color }}
                  >
                    {activeSubstratum.n_dialects} {pickLang(lang, "點共享", "dialects")}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <div
                    className={[
                      "flex-1 rounded-lg border bg-paper-elevated/85 px-2.5 py-2",
                      Q2_STRATUM_BORDER_CLASS[activeSubstratum.stratum],
                    ].join(" ")}
                  >
                    <div
                      className={[
                        "text-[8.5px] font-medium",
                        Q2_STRATUM_TEXT_CLASS[activeSubstratum.stratum],
                      ].join(" ")}
                    >
                      {pickLang(lang, "泛客實證讀音", "Pan-Hakka attested")}
                    </div>
                    <div className="mt-0.5 font-ipa text-[16px] font-semibold leading-tight text-ink">
                      {compactSyllable(activeSubstratum.shared_reflex) ||
                        activeSubstratum.example_ipa}
                    </div>
                    <div className="mt-0.5 font-ipa text-[9px] text-ink-muted">
                      {activeSubstratum.example_ipa}
                    </div>
                  </div>
                  <ArrowRight
                    size={13}
                    className={[
                      "shrink-0",
                      Q2_STRATUM_TEXT_CLASS[activeSubstratum.stratum],
                    ].join(" ")}
                    aria-hidden="true"
                  />
                  <div className="flex-1 rounded-lg border border-paper-border bg-paper/75 px-2.5 py-2">
                    <div className="text-[8.5px] font-medium text-ink-muted">
                      {pickLang(lang, "中古預期讀音", "MC expected")}
                    </div>
                    <div className="mt-0.5 font-ipa text-[16px] font-semibold leading-tight text-ink-secondary">
                      {compactSyllable(activeSubstratum.mc_expected)}
                    </div>
                    <div className="mt-0.5 font-ipa text-[9px] text-ink-muted">
                      {activeSubstratum.mc_expected}
                    </div>
                  </div>
                </div>

                {/* Putonghua comparison & 1860–1926 historical evidence */}
                <div className="mt-2 space-y-1.5 rounded-lg border border-paper-border bg-paper-elevated/90 px-2.5 py-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[8.5px] font-medium text-ink-muted">
                      {ui.surprisal.mandarinRef}
                    </span>
                    <span className="font-ipa text-[13px] font-semibold leading-none text-ink">
                      {activeSubstratum.mandarin_pinyin}
                    </span>
                    <span
                      className={[
                        "rounded-full border border-paper-border px-1.5 py-0.5 text-[8.5px] font-medium leading-none",
                        Q2_STRATUM_TEXT_CLASS[activeSubstratum.stratum],
                      ].join(" ")}
                    >
                      {formatDimSummary(activeSubstratum, lang)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[8.5px] font-medium text-ink-muted">
                      {ui.surprisal.histRef}
                    </div>
                    {activeHistTokens.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1">
                        {activeHistTokens.slice(0, 6).map((token, idx) => {
                          const [source, ...readingParts] = token.split(":");
                          const reading = readingParts.join(":");
                          return (
                            <span
                              key={`${idx}-${token}`}
                              className="rounded-md border border-paper-border bg-paper/75 px-1.5 py-0.5 font-ipa text-[9px] leading-none text-ink-secondary"
                            >
                              {source} <span className="font-semibold text-ink">{reading}</span>
                            </span>
                          );
                        })}
                        {activeHistTokens.length > 6 && (
                          <span className="rounded-md bg-paper-warm px-1 py-0.5 font-ipa text-[9px] leading-none text-ink-muted">
                            +{activeHistTokens.length - 6}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="text-[9.5px] leading-snug text-ink-muted">
                        {pickLang(
                          lang,
                          "1860–1926 四種歷史文獻未收錄",
                          "Not recorded in 1860–1926 historical texts"
                        )}
                      </div>
                    )}
                  </div>

                  <div
                    className={[
                      "text-[9.5px] leading-snug",
                      Q2_STRATUM_TEXT_CLASS[activeSubstratum.stratum],
                    ].join(" ")}
                  >
                    {lang === "en" ? activeStratumMeta.enVerdict : activeStratumMeta.zhVerdict}
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                  <div className="rounded-md bg-paper-elevated/70 px-1 py-1">
                    <div className="font-ipa text-[12px] font-semibold tabular-nums text-ink">
                      {activeSubstratum.mean_mc_surp.toFixed(2)}
                    </div>
                    <div className="text-[8px] text-ink-muted">MC surp.</div>
                  </div>
                  <div className="rounded-md bg-paper-elevated/70 px-1 py-1">
                    <div className="font-ipa text-[12px] font-semibold tabular-nums text-ink">
                      {activeSubstratum.mean_peer_surp.toFixed(2)}
                    </div>
                    <div className="text-[8px] text-ink-muted">Peer surp.</div>
                  </div>
                  <div className="rounded-md bg-paper-elevated/70 px-1 py-1">
                    <div className="font-ipa text-[12px] font-semibold tabular-nums text-ink">
                      {(activeSubstratum.global_share * 100).toFixed(1)}%
                    </div>
                    <div className="text-[8px] text-ink-muted">
                      {pickLang(lang, "泛客占比", "global share")}
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[9px] leading-tight text-ink-secondary">
                    <span
                      className="inline-block h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: activeStratumMeta.color }}
                    />
                    {pickLang(
                      lang,
                      `已於地圖以${activeStratumMeta.pigmentZh}標示全部 ${activeSubstratum.n_dialects} 個共享方言點`,
                      `All ${activeSubstratum.n_dialects} sharing dialects highlighted on map in ${activeStratumMeta.pigmentEn}`
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => flyToSubstratum(activeSubstratum)}
                    className={[
                      "inline-flex shrink-0 items-center gap-1 rounded-full border bg-paper-elevated/85 px-2 py-0.5 text-[9.5px] font-medium transition hover:bg-paper-elevated",
                      Q2_STRATUM_BUTTON_CLASS[activeSubstratum.stratum],
                    ].join(" ")}
                  >
                    <Crosshair size={10} aria-hidden="true" />
                    {pickLang(lang, "聚焦", "Frame")}
                  </button>
                </div>
              </div>
            )}

            {filteredSubstratum.length === 0 ? (
              <div className="rounded-xl border border-dashed border-paper-border bg-paper-elevated/70 px-3 py-6 text-center text-[11px] text-ink-muted">
                {pickLang(lang, "找不到符合的泛客異讀。", "No pan-Hakka irregulars match your search.")}
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredSubstratum.map((row) => {
                  const meta = Q2_STRATUM_META[row.stratum];
                  const rowTagClass = Q2_STRATUM_TAG_CLASS[row.stratum];
                  const isActive = activeSubstratumRank === row.rank;
                  const related =
                    selectedSlug !== null && row.dialect_slugs.includes(selectedSlug);
                  return (
                    <button
                      key={row.rank}
                      type="button"
                      onClick={() => handleSubstratumClick(row)}
                      aria-pressed={isActive}
                      className={[
                        "flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all duration-150",
                        isActive
                          ? Q2_STRATUM_ROW_ACTIVE_CLASS[row.stratum]
                          : related
                            ? Q2_STRATUM_ROW_RELATED_CLASS[row.stratum]
                            : "border-paper-border bg-paper-elevated/85 hover:border-paper-borderStrong hover:bg-paper-elevated",
                      ].join(" ")}
                    >
                      <span
                        className="w-1 h-7 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="w-6 shrink-0 text-right font-mono text-[9px] tabular-nums text-ink-muted">
                        #{String(row.rank).padStart(2, "0")}
                      </span>
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-paper-border bg-paper/75 font-serif text-[18px] font-semibold text-ink">
                        {row.char}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate font-ipa text-[13px] font-semibold text-ink">
                            {row.example_ipa || compactSyllable(row.shared_reflex)}
                          </span>
                          <span className="truncate font-ipa text-[9.5px] text-ink-muted">
                            {row.mc_pos}
                          </span>
                          <span
                            className={[
                              "shrink-0 rounded-full px-1.5 py-[1px] text-[8.5px] font-semibold leading-none",
                              rowTagClass,
                            ].join(" ")}
                          >
                            {lang === "en" ? meta.enShort : meta.zhShort}
                          </span>
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9px] text-ink-muted">
                          <span>
                            {pickLang(lang, "中古預期", "MC exp.")}{" "}
                            <span className="font-ipa text-ink-secondary">
                              {compactSyllable(row.mc_expected)}
                            </span>
                          </span>
                          <span className="text-ink-muted/50">·</span>
                          <span>
                            {pickLang(lang, "普", "Mand.")}{" "}
                            <span className="font-ipa text-ink-secondary">
                              {row.mandarin_pinyin}
                            </span>
                          </span>
                          <span className="text-ink-muted/50">·</span>
                          <span className="font-ipa tabular-nums">
                            {row.mean_mc_surp.toFixed(1)} bits
                          </span>
                        </span>
                      </span>
                      <span
                        className={[
                          "shrink-0 rounded-full px-1.5 py-0.5 font-ipa text-[9.5px] font-semibold tabular-nums",
                          isActive ? "text-paper-elevated" : rowTagClass,
                        ].join(" ")}
                        style={isActive ? { backgroundColor: meta.color } : undefined}
                      >
                        {row.n_dialects} {pickLang(lang, "點", "pts")}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ============================ TAB Q1 ============================ */}
        {tab === "q1" && (
          <div className="space-y-2.5">
            <div className="relative">
              <Search
                size={13}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                value={qaQuery}
                onChange={(event) => setQaQuery(event.target.value)}
                placeholder={pickLang(
                  lang,
                  "搜尋勘誤：字、方言、檔案、類別…",
                  "Search anomalies: char, dialect, file, category…"
                )}
                aria-label={ui.surprisal.searchQa}
                className="atlas-input py-1.5 pr-7 text-[12px]"
                style={{ paddingLeft: 28 }}
              />
              {qaQuery && (
                <button
                  type="button"
                  onClick={() => setQaQuery("")}
                  aria-label={ui.common.clear}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[13px] leading-none text-ink-muted hover:text-ink"
                >
                  ×
                </button>
              )}
            </div>

            {/* Confidence + category filters */}
            <div className="flex items-center gap-1.5">
              <Filter size={11} className="shrink-0 text-ink-muted" aria-hidden="true" />
              {(["all", "high", "medium"] as const).map((conf) => {
                const active = qaConfidence === conf;
                const label =
                  conf === "all"
                    ? pickLang(lang, "全部", "All")
                    : confidenceLabel(conf, lang);
                return (
                  <button
                    key={conf}
                    type="button"
                    onClick={() => setQaConfidence(conf)}
                    aria-pressed={active}
                    className={[
                      "rounded-full border px-2 py-0.5 text-[10px] font-medium leading-tight transition-all duration-150",
                      active
                        ? "border-seal/50 bg-seal text-paper-elevated"
                        : "border-paper-border bg-paper-elevated/85 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                    ].join(" ")}
                  >
                    {label}
                    <span className="ml-1 font-ipa text-[9px] tabular-nums opacity-75">
                      {confidenceCounts[conf] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>

            <select
              value={qaCategory}
              onChange={(event) => setQaCategory(event.target.value)}
              aria-label={pickLang(lang, "勘誤類別篩選", "Filter by bug category")}
              className="atlas-input py-1.5 text-[11.5px]"
            >
              <option value="all">
                {pickLang(lang, `全部類別 (${qaRows.length})`, `All categories (${qaRows.length})`)}
              </option>
              {qaCategories.map(([cat, count]) => (
                <option key={cat} value={cat}>
                  {bugCategoryLabel(cat, lang)} ({count})
                </option>
              ))}
            </select>

            <div className="flex items-center justify-between text-[9.5px] text-ink-muted">
              <span>
                {pickLang(
                  lang,
                  `${filteredQa.length} / ${qaRows.length} 筆上游勘誤候選`,
                  `${filteredQa.length} / ${qaRows.length} upstream anomalies`
                )}
              </span>
              <span>{pickLang(lang, "點擊飛往並檢視差異", "Click to fly & inspect diff")}</span>
            </div>

            {filteredQa.length === 0 ? (
              <div className="rounded-xl border border-dashed border-paper-border bg-paper-elevated/70 px-3 py-6 text-center text-[11px] text-ink-muted">
                {pickLang(lang, "找不到符合的勘誤候選。", "No anomalies match the current filters.")}
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredQa.map((row) => {
                  const active = activeQaId === row.candidate_id;
                  const isSelectedDialect = selectedSlug === row.dialect_slug;
                  const d = dialectBySlug.get(row.dialect_slug);
                  const dialectName = d?.name_trad ?? row.dialect_slug;
                  const isHigh = row.confidence === "high";
                  const invisible = invisibleCodePoints(row.raw_cell);
                  return (
                    <div key={row.candidate_id}>
                      <button
                        type="button"
                        onClick={() => handleQaClick(row)}
                        aria-pressed={active}
                        className={[
                          "flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all duration-150",
                          active
                            ? "border-seal/50 bg-seal-soft/30 shadow-atlasSm"
                            : isSelectedDialect
                              ? "border-seal/30 bg-paper-elevated"
                            : "border-paper-border bg-paper-elevated/85 hover:border-paper-borderStrong hover:bg-paper-elevated",
                        ].join(" ")}
                      >
                        <span
                          className="h-7 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: isHigh ? "#B83B28" : "#C48324" }}
                        />
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-paper-border bg-paper/75 font-serif text-[17px] font-semibold text-ink">
                          {row.char}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate font-serif text-[12px] font-semibold text-ink">
                              {dialectName}
                            </span>
                            <span
                              className={[
                                "shrink-0 rounded-full px-1.5 py-[1px] text-[8.5px] font-semibold",
                                isHigh
                                  ? "bg-seal-soft text-seal"
                                  : "bg-ochre-soft text-ochre",
                              ].join(" ")}
                            >
                              {confidenceLabel(row.confidence, lang)}
                            </span>
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[9px] text-ink-muted">
                            <span className="truncate rounded bg-paper-warm/80 px-1 py-[1px]">
                              {bugCategoryLabel(row.bug_category, lang)}
                            </span>
                            <span className="truncate font-mono">
                              {row.tsv_file}:{row.line_no}
                            </span>
                          </span>
                        </span>
                      </button>

                      {active && (
                        <div className="mt-1.5 rounded-xl border border-seal/30 bg-seal-soft/20 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-mono text-[9px] text-ink-muted">
                              {row.candidate_id} · {row.tsv_file}:{row.line_no}
                            </div>
                            <span className="rounded-full bg-paper-elevated/85 px-1.5 py-0.5 text-[9px] font-medium text-ink-secondary">
                              {bugCategoryLabel(row.bug_category, lang)}
                            </span>
                          </div>

                          {/* raw -> fix diff pill */}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-paper-border bg-paper-elevated/90 px-2.5 py-2">
                            <span className="font-mono text-[9px] text-ink-muted">
                              {pickLang(lang, "原始記音", "raw")}
                            </span>
                            <code className="rounded-md bg-seal-soft/70 px-1.5 py-0.5 font-ipa text-[13px] text-seal">
                              {invisible.length > 0 ? invertVisibleWhitespace(row.raw_cell) : row.raw_cell}
                            </code>
                            <ArrowRight size={12} className="shrink-0 text-seal" aria-hidden="true" />
                            <span className="font-mono text-[9px] text-ink-muted">
                              {pickLang(lang, "建議修正", "fix")}
                            </span>
                            <code className="rounded-md bg-malachite-soft px-1.5 py-0.5 font-ipa text-[13px] font-semibold text-malachite">
                              {row.suggested_fix}
                            </code>
                          </div>
                          {invisible.length > 0 && (
                            <div className="mt-1 flex flex-wrap items-center gap-1 text-[8.5px] text-ink-muted">
                              <span>
                                {pickLang(lang, "␣ 代表不可見字元：", "␣ = invisible code point:")}
                              </span>
                              {invisible.map((cp) => (
                                <span
                                  key={cp}
                                  className="rounded bg-paper-warm px-1 py-[1px] font-mono text-ink-secondary"
                                >
                                  {cp}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="mt-2 rounded-lg bg-paper-elevated/70 px-2.5 py-2">
                            <div className="text-[8.5px] font-semibold uppercase tracking-wide text-ink-muted">
                              {ui.surprisal.evidence}
                            </div>
                            <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-secondary">
                              {row.evidence_summary}
                            </p>
                          </div>

                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-[9px] text-ink-secondary">
                              <MapPin size={10} className="text-seal" aria-hidden="true" />
                              {d
                                ? `${d.subgroup_short} · ${d.lat.toFixed(2)}°N, ${d.lon.toFixed(2)}°E`
                                : row.dialect_slug}
                            </span>
                            {d && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectDialect(row.dialect_slug);
                                  onFlyTo(d.lon, d.lat, 7.2);
                                }}
                                className="inline-flex items-center gap-1 rounded-full border border-seal/35 bg-paper-elevated/85 px-2 py-0.5 text-[9.5px] font-medium text-seal transition hover:bg-paper-elevated"
                              >
                                <Crosshair size={10} aria-hidden="true" />
                                {pickLang(lang, "再次飛往", "Fly again")}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ========================== TAB SCATTER ========================== */}
        {tab === "scatter" && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => onActiveQuadrantChange(null)}
                aria-pressed={activeQuadrant === null}
                className={[
                  "rounded-full border px-2 py-0.5 text-[10px] font-medium leading-tight transition-all duration-150",
                  activeQuadrant === null
                    ? "border-ink/25 bg-ink text-paper-elevated"
                    : "border-paper-border bg-paper-elevated/85 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                ].join(" ")}
              >
                {pickLang(lang, "全部", "All")}
                <span className="ml-1 font-ipa text-[9px] tabular-nums opacity-75">
                  {quadrantCounts.ALL}
                </span>
              </button>
              {(["Q1_BUG", "Q3_CONVERGENT"] as const).map((key) => {
                const meta = QUADRANT_META[key];
                const active = activeQuadrant === key;
                const count = quadrantCounts[key] ?? 0;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onActiveQuadrantChange(active ? null : key)}
                    aria-pressed={active}
                    title={lang === "en" ? meta.en : meta.zh}
                    className={[
                      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium leading-tight transition-all duration-150",
                      active
                        ? "text-paper-elevated shadow-atlasSm"
                        : "border-paper-border bg-paper-elevated/85 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                    ].join(" ")}
                    style={
                      active
                        ? { backgroundColor: meta.color, borderColor: meta.color }
                        : undefined
                    }
                  >
                    <span
                      className="inline-block h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: active ? "#FBF9F4" : meta.color }}
                    />
                    {lang === "en" ? meta.shortEn : meta.shortZh}
                    <span className="font-ipa text-[9px] tabular-nums opacity-75">{count}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => onTabChange("q2")}
                className="inline-flex items-center gap-1 rounded-full border border-malachite/35 bg-malachite-soft/65 px-2 py-0.5 text-[10px] font-medium leading-tight text-malachite transition hover:bg-malachite-soft"
                title={pickLang(
                  lang,
                  `低同儕驚奇度（0.6–1.6 bits）之 ${substratumRows.length} 條泛客異讀（含普通話分層）見 Q2 分頁`,
                  `View all ${substratumRows.length} pan-Hakka irregulars (Mandarin-stratified, 0.6–1.6 bits) in the Q2 tab`
                )}
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-malachite" />
                {pickLang(lang, "Q2 泛客", "Q2 Pan-Hakka")}
                <span className="font-ipa text-[9px] tabular-nums">{substratumRows.length}</span>
                <ArrowRight size={9} aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl border border-paper-border bg-paper-elevated/90 p-2 shadow-atlasSm">
              <SurprisalScatter
                rows={filteredAuditRows}
                activeQuadrant={activeQuadrant}
                selectedRank={selectedAuditRank}
                selectedChar={selectedAuditRow?.char ?? null}
                onSelectRow={handleAuditRowSelect}
                lang={lang}
                height={292}
              />
            </div>

            <p className="flex items-start gap-1.5 rounded-lg bg-paper-warm/50 px-2 py-1.5 text-[9.5px] leading-relaxed text-ink-muted">
              <MapPin size={11} className="mt-0.5 shrink-0 text-seal" aria-hidden="true" />
              {pickLang(
                lang,
                "象限篩選同步高亮地圖上涉及該象限的方言點；點擊散點即檢視讀音對照並飛往該方言。",
                "Quadrant filter highlights the dialects involved on the map; click any dot to inspect readings and fly there."
              )}
            </p>

            {selectedAuditRow ? (
              <div className="rounded-xl border border-paper-border bg-paper-elevated p-3 shadow-atlasSm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-serif text-[28px] font-semibold leading-none text-ink">
                      {selectedAuditRow.char}
                    </span>
                    <div>
                      <div className="font-serif text-[13px] font-semibold leading-tight text-ink">
                        {selectedAuditRow.dialect_name}
                      </div>
                      <div className="font-mono text-[8.5px] text-ink-muted">
                        #{selectedAuditRow.rank} · {selectedAuditRow.mc_pos} ·{" "}
                        {selectedAuditRow.tier_label}
                      </div>
                    </div>
                  </div>
                  {(() => {
                    const qKey = resolveQuadrantKey(selectedAuditRow.quadrant);
                    const meta = qKey === "NORMAL" ? null : QUADRANT_META[qKey];
                    return (
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-semibold"
                        style={{
                          backgroundColor: `${meta?.color ?? "#8E97A4"}18`,
                          color: meta?.color ?? "#8E97A4",
                        }}
                      >
                        {meta
                          ? lang === "en"
                            ? meta.shortEn
                            : meta.shortZh
                          : pickLang(lang, "常規", "Normal")}
                      </span>
                    );
                  })()}
                </div>

                <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                  <div className="rounded-lg border border-paper-border bg-paper/70 px-2 py-1.5">
                    <div className="text-[8px] text-ink-muted">
                      {pickLang(lang, "觀測記音", "Observed")}
                    </div>
                    <div className="mt-0.5 font-ipa text-[15px] font-semibold leading-tight text-ink">
                      {selectedAuditRow.raw_ipa}
                    </div>
                  </div>
                  <div className="rounded-lg border border-paper-border bg-paper/70 px-2 py-1.5">
                    <div className="text-[8px] text-ink-muted">
                      {pickLang(lang, "同儕共識", "Consensus")}
                    </div>
                    <div className="mt-0.5 font-ipa text-[15px] leading-tight text-ink-secondary">
                      {selectedAuditRow.consensus_ipa}
                    </div>
                    <div className="font-ipa text-[8px] text-ink-muted">
                      {Math.round(selectedAuditRow.peer_agreement * 100)}% agree
                    </div>
                  </div>
                  <div className="rounded-lg border border-paper-border bg-paper/70 px-2 py-1.5">
                    <div className="text-[8px] text-ink-muted">
                      {pickLang(lang, "中古預期", "MC expected")}
                    </div>
                    <div className="mt-0.5 font-ipa text-[15px] leading-tight text-ink-secondary">
                      {compactSyllable(selectedAuditRow.mc_expected_syllable)}
                    </div>
                    <div className="truncate font-ipa text-[8px] text-ink-muted">
                      {compactSyllable(selectedAuditRow.observed_syllable)}
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-paper-border/70 pt-2 font-ipa text-[9.5px] tabular-nums text-ink-muted">
                  <span>MC {selectedAuditRow.surp_mc.toFixed(2)} bits</span>
                  <span>Peer {selectedAuditRow.surp_peer.toFixed(2)} bits</span>
                  <span>Σ {selectedAuditRow.surp_comb.toFixed(2)} bits</span>
                </div>
                <p className="mt-1.5 text-[10px] leading-relaxed text-ink-secondary">
                  {selectedAuditRow.evidence}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-paper-border bg-paper-elevated/70 px-3 py-4 text-center text-[11px] leading-relaxed text-ink-muted">
                {pickLang(
                  lang,
                  "點擊上方散點圖任一點，即可檢視觀測記音、同儕共識與中古預期，並飛往該方言。",
                  "Click any dot in the scatter above to inspect observed vs consensus vs MC readings and fly to the dialect."
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tiny footer status */}
      <div className="flex shrink-0 items-center justify-between border-t border-paper-border/70 px-3.5 py-1.5 font-mono text-[8.5px] text-ink-muted">
        <span>
          {pickLang(lang, "審計總覽", "Audit corpus")} · {substratumRows.length} Q2 ·{" "}
          {qaRows.length} Q1 · {auditRows.length} top500
        </span>
        <span className="tabular-nums">
          {tab === "q2"
            ? `${filteredSubstratum.length}/${substratumRows.length}`
            : tab === "q1"
              ? `${filteredQa.length}/${qaRows.length}`
              : `${filteredAuditRows.length}/${auditRows.length}`}
        </span>
      </div>
    </div>
  );
}

export default SurprisalPanel;
