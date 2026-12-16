import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, JSX } from "react";
import { ArrowRight, Languages, Palette, Search, Sparkles } from "lucide-react";
import type {
  CharEntry,
  CharIndexFile,
  CharScope,
  CharSlot,
  CompactReading,
  DialectRecord,
  DisplayScheme,
  Lang,
  ToneSpec,
} from "../../types/atlas";
import { fmt, pickLang, t } from "../../i18n/strings";
import {
  OTHER_BUCKET_KEY,
  assignCategoryColors,
  formatReadingByScheme,
  splitHppSlots,
  toSuperscript,
} from "../../utils/colors";
import type { CategoryLegendItem } from "../../utils/colors";
import { lookupCharData } from "../../data/loader";
import type { CharLookupMode, SoundLookupSeed } from "../../utils/charLookup";
import {
  DEFAULT_DISPLAY_SCHEME,
  DISPLAY_SCHEME_OPTIONS,
} from "../../utils/scheme";
import { MCLookupSection, SoundLookupSection } from "./CharLookupSections";

export interface CharMapPanelProps {
  lang: Lang;
  dialects: DialectRecord[];
  charIndex: CharIndexFile | null;
  /** Active traditional Hanzi (e.g. "魚"). */
  selectedChar: string;
  /** Select a character; optional default slot from featured chips. */
  onSelectChar: (char: string, defaultSlot?: CharSlot) => void;
  /** Optional pre-loaded char entry (falls back to on-demand shard fetch). */
  entry?: CharEntry | null;

  slot?: CharSlot;
  onSlotChange?: (slot: CharSlot) => void;
  scheme?: DisplayScheme;
  onSchemeChange?: (scheme: DisplayScheme) => void;
  scope?: CharScope;
  onScopeChange?: (scope: CharScope) => void;
  includeHistorical?: boolean;
  onIncludeHistoricalChange?: (value: boolean) => void;
  showPlaceLabels?: boolean;
  onShowPlaceLabelsChange?: (value: boolean) => void;
  activeReflex?: string | null;
  onActiveReflexChange?: (key: string | null) => void;
  hoveredReflex?: string | null;
  onHoverReflex?: (key: string | null) => void;
  /** Optional mobile callback invoked after a featured chip or search submit selects a character. */
  onMobileAutoClose?: () => void;
  /** Request from the Dialect Inspector to open the homophone lookup seeded with a reading. */
  soundLookupSeed?: SoundLookupSeed | null;
  /** Called after the one-shot sound lookup seed has been applied. */
  onSoundLookupSeedConsumed?: () => void;
}

const SLOT_OPTIONS: CharSlot[] = ["onset", "rhyme", "coda", "tone", "full"];
const SCOPE_OPTIONS: CharScope[] = ["all", "core_taiwan", "islands", "she"];
const MAX_BUCKETS = 9;

/**
 * Compute the reflex key for a reading under the active slot & display scheme.
 * Used both for the legend counts and exported for map-point colouring.
 */
export function reflexKeyFor(
  reading: CompactReading,
  slot: CharSlot,
  scheme: DisplayScheme,
  tones: Record<string, ToneSpec>,
): string {
  if (slot === "full") return formatReadingByScheme(reading, scheme, tones);
  if (scheme === "hpp" && reading[0]) {
    const hppSlots = splitHppSlots(reading[0]);
    if (slot === "onset") return hppSlots.onset;
    if (slot === "rhyme") return hppSlots.rhyme;
    if (slot === "coda") return hppSlots.coda;
    return hppSlots.tone;
  }
  if (slot === "onset") return reading[2];
  if (slot === "rhyme") return reading[3];
  if (slot === "coda") return reading[4];
  // slot === "tone"
  if (scheme === "ipa_value") {
    const chao = tones[reading[5]]?.value?.trim();
    if (chao && /^[0-5]+$/.test(chao)) return toSuperscript(chao);
  }
  return reading[5];
}

/** Filter the dialect table by modern scope (+ optional historical overlay). */
export function scopeDialectsFor(
  dialects: DialectRecord[],
  scope: CharScope,
  includeHistorical: boolean,
): DialectRecord[] {
  return dialects.filter((d) => {
    if (d.is_historical) return includeHistorical;
    if (scope === "all") return true;
    if (scope === "core_taiwan") {
      return d.tier === "standard" || d.tier === "core" || d.tier === "taiwan";
    }
    if (scope === "islands") return d.is_island;
    if (scope === "she") return d.is_she;
    return true;
  });
}

export interface CharLegendModel {
  legend: CategoryLegendItem[];
  total: number;
}

/**
 * Build the reflex count legend (top 9 + Other) for a character entry over an
 * already-scoped dialect list. Shared by the desktop panel, the mobile overlay
 * and the App-level inspector context so colours & percentages match the map.
 */
export function computeCharLegendModel(
  entry: CharEntry | null | undefined,
  scopedDialects: DialectRecord[],
  slot: CharSlot,
  scheme: DisplayScheme,
): CharLegendModel {
  const empty: CharLegendModel = { legend: [], total: 0 };
  if (!entry) return empty;

  const counts = new Map<string, number>();
  let total = 0;
  for (const d of scopedDialects) {
    const reading = entry.r[d.slug]?.[0];
    if (!reading) continue;
    const key = reflexKeyFor(reading, slot, scheme, d.tones);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    total += 1;
  }
  if (total === 0) return empty;

  const countsArr = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const { legend } = assignCategoryColors(countsArr, MAX_BUCKETS);
  return { legend, total };
}

function ToggleChip({
  label,
  checked,
  onChange,
}: {
  label: string;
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
        "flex min-w-0 flex-1 basis-[132px] items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium leading-tight transition-colors",
        checked
          ? "border-seal/35 bg-seal-soft/45 text-ink"
          : "border-paper-border/80 bg-paper/55 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
      ].join(" ")}
    >
      <span className="min-w-0 flex-1 leading-tight">{label}</span>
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

export function CharMapPanel({
  lang,
  dialects,
  charIndex,
  selectedChar,
  onSelectChar,
  entry: entryProp,
  slot: slotProp,
  onSlotChange,
  scheme: schemeProp,
  onSchemeChange,
  scope: scopeProp,
  onScopeChange,
  includeHistorical: includeHistoricalProp,
  onIncludeHistoricalChange,
  showPlaceLabels: showPlaceLabelsProp,
  onShowPlaceLabelsChange,
  activeReflex: activeReflexProp,
  onActiveReflexChange,
  hoveredReflex: hoveredReflexProp,
  onHoverReflex,
  onMobileAutoClose,
  soundLookupSeed,
  onSoundLookupSeedConsumed,
}: CharMapPanelProps): JSX.Element {
  const ui = t(lang);

  /* Controlled-with-fallback state so the panel also works standalone. */
  const [localSlot, setLocalSlot] = useState<CharSlot>("onset");
  const [localScheme, setLocalScheme] = useState<DisplayScheme>(
    DEFAULT_DISPLAY_SCHEME,
  );
  const [localScope, setLocalScope] = useState<CharScope>("all");
  const [localHistorical, setLocalHistorical] = useState<boolean>(false);
  const [localPlaceLabels, setLocalPlaceLabels] = useState<boolean>(true);
  const [localActiveReflex, setLocalActiveReflex] = useState<string | null>(null);
  const [localHoverReflex, setLocalHoverReflex] = useState<string | null>(null);

  const slot = slotProp ?? localSlot;
  const scheme = schemeProp ?? localScheme;
  const scope = scopeProp ?? localScope;
  const includeHistorical = includeHistoricalProp ?? localHistorical;
  const showPlaceLabels = showPlaceLabelsProp ?? localPlaceLabels;
  const activeReflex = activeReflexProp ?? localActiveReflex;
  const hoveredReflex = hoveredReflexProp ?? localHoverReflex;

  const setSlot = (next: CharSlot) => {
    if (slotProp === undefined) setLocalSlot(next);
    onSlotChange?.(next);
  };
  const setScheme = (next: DisplayScheme) => {
    if (schemeProp === undefined) setLocalScheme(next);
    onSchemeChange?.(next);
  };
  const setScope = (next: CharScope) => {
    if (scopeProp === undefined) setLocalScope(next);
    onScopeChange?.(next);
  };
  const setHistorical = (next: boolean) => {
    if (includeHistoricalProp === undefined) setLocalHistorical(next);
    onIncludeHistoricalChange?.(next);
  };
  const setPlaceLabels = (next: boolean) => {
    if (showPlaceLabelsProp === undefined) setLocalPlaceLabels(next);
    onShowPlaceLabelsChange?.(next);
  };
  const setActiveReflex = (next: string | null) => {
    if (activeReflexProp === undefined) setLocalActiveReflex(next);
    onActiveReflexChange?.(next);
  };
  const setHoveredReflex = (next: string | null) => {
    if (hoveredReflexProp === undefined) setLocalHoverReflex(next);
    onHoverReflex?.(next);
  };

  /* ---------------------------------------------------------------- */
  /*  Search & simplified → traditional resolution                    */
  /* ---------------------------------------------------------------- */

  const [query, setQuery] = useState<string>(selectedChar);
  const [lookupMode, setLookupMode] = useState<CharLookupMode>("char");
  const [appliedSoundSeed, setAppliedSoundSeed] = useState<SoundLookupSeed | null>(
    soundLookupSeed ?? null,
  );
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const resolvedInput = useMemo(() => {
    const first = Array.from(query.trim())[0] ?? "";
    if (!first) {
      return { queryChar: "", resolvedChar: "", wasSimplified: false, attested: false };
    }
    let target = first;
    let wasSimplified = false;
    if (charIndex) {
      const hasFirst = Object.prototype.hasOwnProperty.call(charIndex.chars, first);
      const mapped = charIndex.simp_to_trad[first];
      const hasMapped = mapped
        ? Object.prototype.hasOwnProperty.call(charIndex.chars, mapped)
        : false;
      if (mapped && mapped !== first && (hasMapped || !hasFirst)) {
        target = mapped;
        wasSimplified = true;
      }
    }
    const attested = Boolean(
      charIndex && Object.prototype.hasOwnProperty.call(charIndex.chars, target),
    );
    return { queryChar: first, resolvedChar: target, wasSimplified, attested };
  }, [query, charIndex]);

  const resolvedRef = useRef(resolvedInput);
  resolvedRef.current = resolvedInput;

  // Instant search as the user types an attested character.
  useEffect(() => {
    const r = resolvedRef.current;
    if (r.attested && r.resolvedChar && r.resolvedChar !== selectedChar) {
      onSelectChar(r.resolvedChar);
    }
    // Only react to query changes; selectedChar is read as the current value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedInput.resolvedChar, resolvedInput.attested]);

  // External selection (featured chip click, App state) syncs the input,
  // unless it already resolves to the same character (preserves 简→繁 hint).
  useEffect(() => {
    if (selectedChar && resolvedRef.current.resolvedChar !== selectedChar) {
      setQuery(selectedChar);
    }
  }, [selectedChar]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const r = resolvedInput;
    if (r.attested && r.resolvedChar) {
      onSelectChar(r.resolvedChar);
      onMobileAutoClose?.();
    }
  };

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [lookupMode]);

  useEffect(() => {
    if (!soundLookupSeed) return;
    setAppliedSoundSeed(soundLookupSeed);
    setLookupMode("sound");
    onSoundLookupSeedConsumed?.();
  }, [soundLookupSeed, onSoundLookupSeedConsumed]);

  /* ---------------------------------------------------------------- */
  /*  Char entry (prop or on-demand shard lookup)                     */
  /* ---------------------------------------------------------------- */

  const [fetchedEntry, setFetchedEntry] = useState<CharEntry | null>(null);
  const [loadingEntry, setLoadingEntry] = useState(false);

  useEffect(() => {
    if (entryProp !== undefined) return;
    let cancelled = false;
    if (!selectedChar) {
      setFetchedEntry(null);
      setLoadingEntry(false);
      return;
    }
    setFetchedEntry(null);
    setLoadingEntry(true);
    lookupCharData(selectedChar)
      .then((res) => {
        if (!cancelled) {
          setFetchedEntry(res.entry);
          setLoadingEntry(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFetchedEntry(null);
          setLoadingEntry(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedChar, entryProp]);

  const entry = entryProp !== undefined ? entryProp : fetchedEntry;
  const isLoadingEntry = entryProp === undefined && loadingEntry;

  /* ---------------------------------------------------------------- */
  /*  Specimen metadata                                               */
  /* ---------------------------------------------------------------- */

  const charMeta = charIndex?.chars[selectedChar] ?? null;
  const attestedTotal = charMeta ? charMeta[1] : null;
  const mcShort = charMeta ? charMeta[2] : "";
  const featured = charIndex?.featured.find((f) => f.char === selectedChar) ?? null;
  const mcPrimary = entry?.mc?.[0] ?? null;
  const mcSheDiv =
    mcPrimary && mcPrimary.she && mcPrimary.division
      ? `${mcPrimary.she}攝${mcPrimary.division}等`
      : "";
  const mcBadgeText = [mcShort, mcSheDiv].filter(Boolean).join(" · ");
  const specimenTag = featured
    ? lang === "en"
      ? featured.tag_en
      : featured.tag_zh
    : mcBadgeText;

  /* ---------------------------------------------------------------- */
  /*  Scope counts                                                    */
  /* ---------------------------------------------------------------- */

  const scopeCounts = useMemo(() => {
    let modern = 0;
    let coreTaiwan = 0;
    let islands = 0;
    let she = 0;
    let historical = 0;
    for (const d of dialects) {
      if (d.is_historical) {
        historical += 1;
        continue;
      }
      modern += 1;
      if (d.tier === "standard" || d.tier === "core" || d.tier === "taiwan") {
        coreTaiwan += 1;
      }
      if (d.is_island) islands += 1;
      if (d.is_she) she += 1;
    }
    return { modern, coreTaiwan, islands, she, historical };
  }, [dialects]);

  const scopeLabels: Record<CharScope, string> = {
    all: `${ui.scopes.all} (${scopeCounts.modern})`,
    core_taiwan: ui.scopes.core_taiwan,
    islands: `${ui.scopes.islands} (${scopeCounts.islands})`,
    she: `${ui.scopes.she} (${scopeCounts.she})`,
  };

  /* ---------------------------------------------------------------- */
  /*  Legend: count reflexes over scoped dialects                     */
  /* ---------------------------------------------------------------- */

  const scopedDialects = useMemo(
    () => scopeDialectsFor(dialects, scope, includeHistorical),
    [dialects, scope, includeHistorical],
  );

  const legendModel = useMemo(() => {
    return computeCharLegendModel(entry, scopedDialects, slot, scheme);
  }, [entry, scopedDialects, slot, scheme]);

  const legendTotal = legendModel.total;
  const activeLegendLabel =
    activeReflex === null
      ? null
      : activeReflex === OTHER_BUCKET_KEY
        ? ui.charMap.legendOther
        : activeReflex;

  const handleLegendClick = (key: string) => {
    setActiveReflex(activeReflex === key ? null : key);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header: title + search */}
      <div className="shrink-0 border-b border-paper-border/80 px-3.5 pb-3 pt-3.5">
        <div className="atlas-eyebrow flex items-center gap-1.5 text-seal/90">
          <Languages size={12} strokeWidth={2} aria-hidden="true" />
          {pickLang(lang, "字音對照與方音分佈", "Sound Correspondence")}
        </div>
        <h2 className="mt-1 font-serif text-[17px] font-semibold leading-tight tracking-tight text-ink">
          {ui.charMap.title}
        </h2>

        <div
          role="tablist"
          aria-label={ui.charMap.lookup.tabsLabel}
          className="mt-2 grid grid-cols-3 gap-0.5 rounded-xl border border-paper-border bg-paper-warm/55 p-0.5"
        >
          {(["char", "mc", "sound"] as const).map((mode) => {
            const active = lookupMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setLookupMode(mode)}
                className={[
                  "h-7 rounded-lg px-1 text-[11px] font-medium transition-all duration-150",
                  active
                    ? "bg-paper-elevated text-seal shadow-atlasSm"
                    : "text-ink-secondary hover:bg-paper-elevated/60 hover:text-ink",
                ].join(" ")}
              >
                {ui.charMap.lookup[mode]}
              </button>
            );
          })}
        </div>

        {lookupMode === "char" && (
          <>
            <form onSubmit={handleSubmit} className="relative mt-2.5">
              <Search
                size={14}
                strokeWidth={1.9}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={ui.charMap.searchPlaceholder}
                aria-label={ui.charMap.searchLabel}
                spellCheck={false}
                autoComplete="off"
                className="atlas-input h-9 pl-8 pr-16 font-serif text-[15px]"
              />
              <button
                type="submit"
                className="absolute right-1 top-1/2 h-7 -translate-y-1/2 rounded-md border border-paper-border bg-paper-warm/70 px-2.5 text-[11px] font-medium text-ink-secondary transition-colors hover:border-seal/35 hover:text-seal"
              >
                {ui.common.search}
              </button>
            </form>

            <div className="mt-1.5 min-h-[18px]">
              {resolvedInput.wasSimplified && resolvedInput.attested && (
                <div className="animate-atlas-fade inline-flex items-center gap-1.5 rounded-full border border-ochre/30 bg-ochre-soft/70 px-2 py-0.5 text-[10.5px] font-medium text-[#8A5A14]">
                  <ArrowRight size={11} strokeWidth={2} aria-hidden="true" />
                  {fmt(ui.charMap.simplifiedHint, {
                    simp: resolvedInput.queryChar,
                    trad: resolvedInput.resolvedChar,
                  })}
                </div>
              )}
              {!resolvedInput.attested && resolvedInput.queryChar !== "" && charIndex && (
                <div className="animate-atlas-fade inline-flex items-center gap-1.5 rounded-full border border-paper-border bg-paper/70 px-2 py-0.5 text-[10.5px] text-ink-muted">
                  {ui.charMap.noEntry}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Scrollable body */}
      <div
        ref={bodyRef}
        className="atlas-scroll min-h-0 flex-1 space-y-3.5 overflow-y-auto px-3.5 pb-5 pt-3"
      >
        <MCLookupSection
          active={lookupMode === "mc"}
          lang={lang}
          charIndex={charIndex}
          selectedChar={selectedChar}
          onPickChar={(char) => onSelectChar(char)}
        />
        <SoundLookupSection
          active={lookupMode === "sound"}
          lang={lang}
          dialects={dialects}
          charIndex={charIndex}
          selectedChar={selectedChar}
          scheme={scheme}
          onPickChar={(char) => onSelectChar(char)}
          seed={appliedSoundSeed}
        />
        {lookupMode === "char" && (
          <>
        {/* Selected character specimen */}
        <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3 shadow-atlasSm">
          <div className="flex items-start gap-3">
            <div className="flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-xl border border-paper-border bg-paper font-serif text-[42px] font-semibold leading-none text-ink shadow-atlasSm">
              {selectedChar || "—"}
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-ipa text-[11.5px] font-semibold text-ink-secondary tabular-nums">
                  {attestedTotal !== null
                    ? fmt(ui.charMap.attestedCount, { n: attestedTotal })
                    : ui.common.noData}
                </span>
                {isLoadingEntry && (
                  <span className="text-[10px] text-ink-muted">{ui.common.loading}</span>
                )}
              </div>
              {specimenTag && (
                <div className="mt-1 text-[10.5px] leading-snug text-ink-muted">
                  {specimenTag}
                </div>
              )}
              {mcBadgeText && (
                <div className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-md border border-paper-border/80 bg-paper/70 px-1.5 py-0.5">
                  <span className="shrink-0 text-[9px] font-medium text-ink-muted">
                    {ui.charMap.mcPosition}
                  </span>
                  <span className="truncate font-ipa text-[11px] font-semibold text-ink tabular-nums">
                    {mcBadgeText}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Featured 12 specimen chips (6 × 2) */}
        {charIndex && charIndex.featured.length > 0 && (
          <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-2.5 shadow-atlasSm">
            <div className="atlas-eyebrow mb-1.5 flex items-center gap-1.5 px-0.5">
              <Sparkles size={11} strokeWidth={1.9} aria-hidden="true" />
              {ui.charMap.featuredTitle}
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {charIndex.featured.slice(0, 12).map((fc) => {
                const active = fc.char === selectedChar;
                return (
                  <button
                    key={fc.char}
                    type="button"
                    onClick={() => {
                      setQuery(fc.char);
                      onSelectChar(fc.char, fc.default_slot);
                      onMobileAutoClose?.();
                    }}
                    aria-pressed={active}
                    title={lang === "en" ? fc.tag_en : fc.tag_zh}
                    className={[
                      "grid h-10 place-items-center rounded-lg border font-serif text-[19px] font-semibold leading-none transition-all duration-150",
                      active
                        ? "border-seal/50 bg-seal-soft/80 text-seal shadow-atlasSm"
                        : "border-paper-border/80 bg-paper/65 text-ink-secondary hover:border-seal/30 hover:bg-paper-warm/70 hover:text-ink",
                    ].join(" ")}
                  >
                    {fc.char}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Phonological slot segmented control */}
        <section>
          <div className="atlas-eyebrow mb-1.5">{ui.charMap.slotTitle}</div>
          <div
            role="group"
            aria-label={ui.charMap.slotTitle}
            className="grid grid-cols-5 gap-0.5 rounded-xl border border-paper-border bg-paper-warm/55 p-0.5"
          >
            {SLOT_OPTIONS.map((s) => {
              const active = slot === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSlot(s)}
                  aria-pressed={active}
                  className={[
                    "h-8 rounded-lg px-1 text-[11.5px] font-medium transition-all duration-150",
                    active
                      ? "bg-paper-elevated text-seal shadow-atlasSm"
                      : "text-ink-secondary hover:bg-paper-elevated/60 hover:text-ink",
                  ].join(" ")}
                >
                  {ui.slots[s].short}
                </button>
              );
            })}
          </div>
        </section>

        {/* Display scheme */}
        <section>
          <div className="atlas-eyebrow mb-1.5">{ui.charMap.schemeTitle}</div>
          <div
            role="group"
            aria-label={ui.charMap.schemeTitle}
            className="grid grid-cols-3 gap-0.5 rounded-xl border border-paper-border bg-paper-warm/55 p-0.5"
          >
            {DISPLAY_SCHEME_OPTIONS.map((sc) => {
              const active = scheme === sc;
              return (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScheme(sc)}
                  aria-pressed={active}
                  title={ui.schemes[sc].hint}
                  className={[
                    "flex h-8 flex-col items-center justify-center rounded-lg px-1 leading-none transition-all duration-150",
                    active
                      ? "bg-paper-elevated text-seal shadow-atlasSm"
                      : "text-ink-secondary hover:bg-paper-elevated/60 hover:text-ink",
                  ].join(" ")}
                >
                  <span
                    className={
                      sc === "ipa" || sc === "hpp"
                        ? "font-ipa text-[12.5px] font-semibold"
                        : "text-[11.5px] font-medium"
                    }
                  >
                    {ui.schemes[sc].label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Scope + toggles */}
        <section>
          <div className="atlas-eyebrow mb-1.5">{ui.charMap.scopeTitle}</div>
          <div
            role="group"
            aria-label={ui.charMap.scopeTitle}
            className="grid grid-cols-2 gap-1"
          >
            {SCOPE_OPTIONS.map((sc) => {
              const active = scope === sc;
              return (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScope(sc)}
                  aria-pressed={active}
                  className={[
                    "rounded-lg border px-2 py-1.5 text-[11px] font-medium leading-tight transition-all duration-150",
                    active
                      ? "border-seal/45 bg-seal-soft/70 text-seal shadow-atlasSm"
                      : "border-paper-border bg-paper/60 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                  ].join(" ")}
                >
                  {scopeLabels[sc]}
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <ToggleChip
              label={ui.charMap.toggleHistorical}
              checked={includeHistorical}
              onChange={setHistorical}
            />
            <ToggleChip
              label={ui.charMap.togglePlaceLabels}
              checked={showPlaceLabels}
              onChange={setPlaceLabels}
            />
          </div>
        </section>

        {/* Interactive reflex legend */}
        <section className="rounded-xl border border-paper-border bg-paper-elevated/90 p-2.5 shadow-atlasSm">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="atlas-eyebrow flex items-center gap-1.5">
              <Palette size={11} strokeWidth={1.9} aria-hidden="true" />
              {ui.charMap.legendTitle}
            </div>
            <span className="font-ipa text-[10.5px] text-ink-muted tabular-nums">
              {legendTotal > 0 ? `${legendTotal} ${ui.common.points}` : ""}
            </span>
          </div>
          <div className="mb-1.5 px-0.5 text-[10px] leading-snug text-ink-muted">
            {ui.charMap.legendHint}
          </div>

          {activeLegendLabel && (
            <div className="animate-atlas-fade mb-1.5 flex items-center justify-between gap-2 rounded-lg border border-seal/30 bg-seal-soft/50 px-2 py-1 text-[10.5px] text-seal">
              <span className="min-w-0 truncate">
                {fmt(ui.charMap.isolateHint, { label: activeLegendLabel })}
              </span>
              <button
                type="button"
                onClick={() => setActiveReflex(null)}
                className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium underline decoration-seal/40 underline-offset-2 hover:bg-seal-soft"
              >
                {ui.common.clear}
              </button>
            </div>
          )}

          {isLoadingEntry ? (
            <div className="space-y-1.5 py-1">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="atlas-skeleton h-9 rounded-lg" />
              ))}
              <div className="pt-1 text-center text-[10.5px] text-ink-muted">
                {ui.charMap.loading}
              </div>
            </div>
          ) : legendModel.legend.length === 0 ? (
            <div className="rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-3 text-center text-[11px] text-ink-muted">
              {entry ? ui.charMap.emptyLegend : ui.charMap.noEntry}
            </div>
          ) : (
            <div className="space-y-0.5">
              {legendModel.legend.map((row) => {
                const isOther = row.key === OTHER_BUCKET_KEY;
                const label = isOther ? ui.charMap.legendOther : row.label;
                const active = activeReflex === row.key;
                const hovered = hoveredReflex === row.key;
                const dimmed = activeReflex !== null && !active;
                const pct = legendTotal > 0 ? (row.count / legendTotal) * 100 : 0;
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => handleLegendClick(row.key)}
                    onMouseEnter={() => setHoveredReflex(row.key)}
                    onMouseLeave={() => setHoveredReflex(null)}
                    onFocus={() => setHoveredReflex(row.key)}
                    onBlur={() => setHoveredReflex(null)}
                    aria-pressed={active}
                    title={ui.charMap.legendHint}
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
                        style={{ backgroundColor: row.color }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1 truncate font-ipa text-[13.5px] font-semibold leading-tight text-ink tabular-nums">
                        {label}
                      </span>
                      <span className="shrink-0 font-ipa text-[11px] font-semibold text-ink-secondary tabular-nums">
                        {row.count}
                      </span>
                      <span className="w-11 shrink-0 text-right font-ipa text-[10.5px] text-ink-muted tabular-nums">
                        {pct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-paper-warm">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(pct, row.count > 0 ? 1.5 : 0)}%`,
                          backgroundColor: row.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
          </>
        )}
      </div>
    </div>
  );
}

export default CharMapPanel;
