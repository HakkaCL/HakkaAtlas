import { useEffect, useMemo, useRef, useState } from "react";
import type {
  ChangeEvent,
  CompositionEvent,
  FormEvent,
  JSX,
} from "react";
import {
  ArrowRight,
  ChevronUp,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import type {
  CharIndexFile,
  CharScope,
  CharSlot,
  DisplayScheme,
  Lang,
} from "../../types/atlas";
import { fmt, pickLang, t } from "../../i18n/strings";
import { OTHER_BUCKET_KEY } from "../../utils/colors";
import type { CharLegendModel } from "./CharMapPanel";

export interface MobileCharOverlayProps {
  lang: Lang;
  charIndex: CharIndexFile;
  selectedChar: string;
  /** True while the selected character's shard is still being fetched. */
  entryLoading: boolean;
  slot: CharSlot;
  onSlotChange: (slot: CharSlot) => void;
  scheme: DisplayScheme;
  onSchemeChange: (scheme: DisplayScheme) => void;
  scope: CharScope;
  includeHistorical: boolean;
  showCoreLabels: boolean;
  activeReflex: string | null;
  onActiveReflexChange: (key: string | null) => void;
  /** Shared legend/count model computed with the exact map-layer reflex logic. */
  legendModel: CharLegendModel;
  onSelectChar: (char: string, defaultSlot?: CharSlot) => void;
  onOpenSheet: () => void;
}

const SLOT_OPTIONS: CharSlot[] = ["onset", "rhyme", "coda", "tone", "full"];

function nextSchemeFor(scheme: DisplayScheme): DisplayScheme {
  if (scheme === "ipa") return "hpp";
  if (scheme === "hpp") return "ipa_value";
  return "ipa";
}

function schemeShortLabel(scheme: DisplayScheme, lang: Lang): string {
  if (scheme === "ipa") return "IPA";
  if (scheme === "hpp") return "H++";
  return pickLang(lang, "調值", "Chao");
}

interface ResolvedCharQuery {
  queryChar: string;
  resolvedChar: string;
  wasSimplified: boolean;
  attested: boolean;
}

/** Resolve a raw search value to a traditional, attested character (if any). */
export function resolveMobileCharQuery(
  raw: string,
  charIndex: CharIndexFile | null,
): ResolvedCharQuery {
  const compact = Array.from(raw.replace(/\s+/g, ""));
  const candidate = compact[compact.length - 1] ?? "";
  if (!candidate) {
    return { queryChar: "", resolvedChar: "", wasSimplified: false, attested: false };
  }
  let target = candidate;
  let wasSimplified = false;
  if (charIndex) {
    const hasCandidate = Object.prototype.hasOwnProperty.call(charIndex.chars, candidate);
    const mapped = charIndex.simp_to_trad[candidate];
    const hasMapped = mapped
      ? Object.prototype.hasOwnProperty.call(charIndex.chars, mapped)
      : false;
    if (mapped && mapped !== candidate && (hasMapped || !hasCandidate)) {
      target = mapped;
      wasSimplified = true;
    }
  }
  const attested = Boolean(
    charIndex && Object.prototype.hasOwnProperty.call(charIndex.chars, target),
  );
  return { queryChar: candidate, resolvedChar: target, wasSimplified, attested };
}

/**
 * Mobile-only Mode 1 ("字音地圖") floating chrome:
 *  - Top direct search capsule + 1-tap scheme switcher + slot strip
 *  - Bottom live interactive legend dock with proportional bar and tappable
 *    reading-colour pills that isolate reflexes directly on the visible map.
 */
export function MobileCharOverlay({
  lang,
  charIndex,
  selectedChar,
  entryLoading,
  slot,
  onSlotChange,
  scheme,
  onSchemeChange,
  scope,
  includeHistorical,
  showCoreLabels,
  activeReflex,
  onActiveReflexChange,
  legendModel,
  onSelectChar,
  onOpenSheet,
}: MobileCharOverlayProps): JSX.Element {
  const ui = t(lang);

  const [query, setQuery] = useState(selectedChar);
  const [inputFocused, setInputFocused] = useState(false);
  const [composing, setComposing] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);

  const resolvedInput = useMemo(
    () => resolveMobileCharQuery(query, charIndex),
    [query, charIndex],
  );
  const resolvedRef = useRef(resolvedInput);
  resolvedRef.current = resolvedInput;

  // Keep the input in sync with external selections (tray, URL, sheet) while
  // preserving the raw typed value when it already resolves to selectedChar
  // (so the 簡→繁 hint remains visible).
  useEffect(() => {
    if (selectedChar && resolvedRef.current.resolvedChar !== selectedChar) {
      setQuery(selectedChar);
    }
  }, [selectedChar]);

  const commitLookup = (value: string): void => {
    const resolved = resolveMobileCharQuery(value, charIndex);
    if (resolved.attested && resolved.resolvedChar) {
      onSelectChar(resolved.resolvedChar);
    }
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const value = event.target.value;
    setQuery(value);
    if (isComposingRef.current) return;
    commitLookup(value);
  };

  const handleCompositionStart = (): void => {
    isComposingRef.current = true;
    setComposing(true);
  };

  const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>): void => {
    isComposingRef.current = false;
    setComposing(false);
    const value = event.currentTarget.value;
    setQuery(value);
    commitLookup(value);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const resolved = resolveMobileCharQuery(query, charIndex);
    if (resolved.attested && resolved.resolvedChar) {
      onSelectChar(resolved.resolvedChar);
    }
    setTrayOpen(false);
    inputRef.current?.blur();
    setInputFocused(false);
  };

  const handleClear = (): void => {
    setQuery("");
    inputRef.current?.focus();
  };

  const handleFeaturedPick = (char: string, defaultSlot: CharSlot): void => {
    setQuery(char);
    setTrayOpen(false);
    inputRef.current?.blur();
    setInputFocused(false);
    onSelectChar(char, defaultSlot);
  };

  const hasActiveFilter =
    scope !== "all" || includeHistorical || showCoreLabels;
  const nextScheme = nextSchemeFor(scheme);
  const schemeLabel = schemeShortLabel(scheme, lang);
  const mcBadgeShort = charIndex.chars[selectedChar]?.[2]?.trim() ?? "";
  const { legend, total: legendTotal } = legendModel;

  const showSimplifiedHint = resolvedInput.wasSimplified && resolvedInput.attested;
  const showMissingPill =
    !resolvedInput.attested && resolvedInput.queryChar !== "";

  return (
    <>
      <div className="pointer-events-none absolute inset-x-2.5 top-2 z-20 flex flex-col gap-1.5">
        {/* Row 1 — Direct character search capsule */}
        <form
          onSubmit={handleSubmit}
          role="search"
          className="atlas-panel pointer-events-auto flex h-[42px] items-center gap-1.5 rounded-2xl px-2 shadow-atlas"
        >
          <button
            type="button"
            onClick={() => setTrayOpen((prev) => !prev)}
            aria-expanded={trayOpen}
            aria-label={pickLang(lang, "精選字例", "Featured characters")}
            title={pickLang(lang, "切換精選字例", "Toggle featured characters")}
            className="h-8 w-8 shrink-0 rounded-xl border border-seal/25 bg-seal-soft/55 font-serif text-[20px] font-semibold leading-none text-seal"
          >
            {selectedChar || "—"}
          </button>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            onCompositionStart={handleCompositionStart}
            onCompositionEnd={handleCompositionEnd}
            onFocus={(event) => {
              setInputFocused(true);
              event.currentTarget.select?.();
            }}
            onBlur={() => setInputFocused(false)}
            placeholder={pickLang(lang, "輸入漢字…", "Type Hanzi…")}
            aria-label={ui.charMap.searchLabel}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent font-serif text-[16px] text-ink outline-none placeholder:text-ink-muted/70"
          />

          {inputFocused && query.length > 0 && (
            <button
              type="button"
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleClear}
              aria-label={pickLang(lang, "清除輸入", "Clear input")}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-ink-muted transition-colors hover:bg-paper-warm hover:text-ink"
            >
              <X size={13} strokeWidth={2} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onSchemeChange(nextScheme)}
            title={`${ui.schemes[scheme].hint} → ${ui.schemes[nextScheme].hint}`}
            aria-label={fmt(
              pickLang(lang, "切換記音方案：目前 {current}", "Switch display scheme: {current}"),
              { current: ui.schemes[scheme].label },
            )}
            className="h-7 shrink-0 rounded-full border border-paper-border bg-paper-warm/75 px-2.5 text-[11px] font-semibold text-ink-secondary transition-colors hover:border-paper-borderStrong hover:text-ink"
          >
            {schemeLabel}
          </button>

          <button
            type="button"
            onClick={onOpenSheet}
            aria-label={pickLang(lang, "開啟篩選與詳情面板", "Open filters and details")}
            title={pickLang(lang, "篩選／詳情", "Filters / Details")}
            className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-paper-border bg-paper-warm/75 text-ink-secondary transition-colors hover:border-paper-borderStrong hover:text-ink"
          >
            <SlidersHorizontal size={13} strokeWidth={1.9} aria-hidden="true" />
            {hasActiveFilter && (
              <span
                aria-hidden="true"
                className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-seal ring-2 ring-paper-elevated"
              />
            )}
          </button>
        </form>

        {/* Featured 12-character quick-pick tray */}
        {trayOpen && (
          <div
            role="group"
            aria-label={ui.charMap.featuredTitle}
            className="atlas-panel animate-atlas-fade pointer-events-auto rounded-2xl p-2 shadow-atlas"
          >
            <div className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              <Sparkles size={11} strokeWidth={1.9} aria-hidden="true" />
              {ui.charMap.featuredTitle}
            </div>
            <div className="grid grid-cols-6 gap-1">
              {charIndex.featured.slice(0, 12).map((fc) => {
                const active = fc.char === selectedChar;
                const fullTag = lang === "en" ? fc.tag_en : fc.tag_zh;
                const shortTag = fullTag.split(/[·,，]/)[0]?.trim() || fullTag;
                return (
                  <button
                    key={fc.char}
                    type="button"
                    onClick={() => handleFeaturedPick(fc.char, fc.default_slot)}
                    aria-pressed={active}
                    title={fullTag}
                    className={[
                      "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 py-1 transition-all duration-150",
                      active
                        ? "border-seal/50 bg-seal-soft/80 text-seal shadow-atlasSm"
                        : "border-paper-border/80 bg-paper/65 text-ink-secondary hover:border-seal/30 hover:bg-paper-warm/70 hover:text-ink",
                    ].join(" ")}
                  >
                    <span className="font-serif text-[17px] font-semibold leading-none">
                      {fc.char}
                    </span>
                    <span className="w-full truncate text-center text-[8px] leading-tight text-ink-muted">
                      {shortTag}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Brief 簡→繁 hint or 未收錄 pill directly under the capsule */}
        {!composing && (showSimplifiedHint || showMissingPill) && (
          <div className="pointer-events-none flex px-0.5">
            {showSimplifiedHint ? (
              <span className="animate-atlas-fade inline-flex items-center gap-1 rounded-full border border-ochre/30 bg-ochre-soft/90 px-2 py-0.5 text-[10.5px] font-medium text-ochre shadow-atlasSm">
                <ArrowRight size={10} strokeWidth={2} aria-hidden="true" />
                {fmt(ui.charMap.simplifiedHint, {
                  simp: resolvedInput.queryChar,
                  trad: resolvedInput.resolvedChar,
                })}
              </span>
            ) : (
              <span className="animate-atlas-fade inline-flex items-center rounded-full border border-paper-border bg-paper-elevated/90 px-2 py-0.5 text-[10.5px] text-ink-muted shadow-atlasSm">
                {ui.charMap.noEntry}
              </span>
            )}
          </div>
        )}

        {/* Row 2 — Horizontal scrollable slot strip (+ clear isolation chip) */}
        <div className="pointer-events-auto no-scrollbar flex items-center gap-1 overflow-x-auto whitespace-nowrap">
          <div
            role="group"
            aria-label={ui.charMap.slotTitle}
            className="atlas-panel flex shrink-0 items-center gap-0.5 rounded-full px-1 py-0.5"
          >
            {SLOT_OPTIONS.map((s) => {
              const active = slot === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSlotChange(s)}
                  aria-pressed={active}
                  className={[
                    "h-[26px] shrink-0 rounded-full border px-2.5 text-[11px] transition-colors duration-150",
                    active
                      ? "border-seal/35 bg-seal-soft/80 font-semibold text-seal"
                      : "border-transparent font-medium text-ink-secondary hover:bg-paper-warm/70 hover:text-ink",
                  ].join(" ")}
                >
                  {ui.slots[s].short}
                </button>
              );
            })}
          </div>

          {activeReflex !== null && (
            <button
              type="button"
              onClick={() => onActiveReflexChange(null)}
              aria-label={pickLang(lang, "清除隔離", "Clear isolation")}
              className="animate-atlas-fade inline-flex h-[26px] shrink-0 items-center gap-1 rounded-full border border-seal/45 bg-seal px-2.5 text-[11px] font-semibold text-paper-elevated shadow-atlasSm"
            >
              {pickLang(lang, "清除隔離", "Clear isolation")} ×
            </button>
          )}
        </div>
      </div>

      {/* Bottom live interactive legend dock */}
      <div className="atlas-panel animate-atlas-fade absolute inset-x-2.5 bottom-2 z-20 rounded-2xl bg-paper-elevated px-3 pb-2.5 pt-2 shadow-atlas">
        {/* Header row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-md border border-seal/25 bg-seal-soft/55 px-1 font-serif text-[14px] font-semibold leading-none text-seal">
              {selectedChar || "—"}
            </span>
            <span className="shrink-0 text-[11px] font-semibold text-ink">
              {ui.slots[slot].short} · {schemeLabel}
            </span>
            {mcBadgeShort && (
              <span className="min-w-0 truncate font-ipa text-[10px] text-ink-muted tabular-nums">
                {mcBadgeShort}
              </span>
            )}
            <span className="ml-auto shrink-0 font-ipa text-[10.5px] font-semibold text-ink-secondary tabular-nums">
              {`${legendTotal} ${ui.common.points}`}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {activeReflex !== null && (
              <button
                type="button"
                onClick={() => onActiveReflexChange(null)}
                className="h-6 rounded-full border border-paper-border bg-paper/70 px-2 text-[10px] font-medium text-ink-secondary transition-colors hover:border-seal/35 hover:text-seal"
              >
                {pickLang(lang, "顯示全部", "Show all")}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSheet}
              aria-label={pickLang(lang, "開啟篩選與詳情面板", "Open filters and details")}
              className="inline-flex h-6 items-center gap-0.5 rounded-full border border-seal/30 bg-seal-soft/60 px-2 text-[10px] font-semibold text-seal transition-colors hover:bg-seal-soft"
            >
              {pickLang(lang, "篩選／詳情", "Details")}
              <ChevronUp size={10} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Stacked proportional color bar */}
        <div
          role="img"
          aria-label={pickLang(lang, "音類比例分佈", "Reflex proportion distribution")}
          className="mt-1.5 flex h-[6px] w-full overflow-hidden rounded-full bg-paper-warm"
        >
          {legendTotal > 0 &&
            legend.map((row) => {
              const width = (row.count / legendTotal) * 100;
              const dimmed = activeReflex !== null && activeReflex !== row.key;
              return (
                <div
                  key={row.key}
                  className={[
                    "h-full transition-opacity duration-200",
                    dimmed ? "opacity-25" : "",
                  ].join(" ")}
                  style={{ width: `${width}%`, backgroundColor: row.color }}
                  aria-hidden="true"
                />
              );
            })}
        </div>

        {/* Horizontal scrollable interactive reading-color pills */}
        <div className="no-scrollbar mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {entryLoading ? (
            <div className="flex items-center gap-1.5">
              <span className="atlas-skeleton h-9 w-20 rounded-xl" />
              <span className="atlas-skeleton h-9 w-24 rounded-xl" />
              <span className="shrink-0 text-[10.5px] text-ink-muted">
                {pickLang(lang, "載入記音…", "Loading readings…")}
              </span>
            </div>
          ) : legend.length === 0 ? (
            <div className="flex h-9 w-full items-center justify-center rounded-xl border border-dashed border-paper-border bg-paper/50 text-[11px] text-ink-muted">
              {pickLang(lang, "暫無記音資料", "No readings recorded")}
            </div>
          ) : (
            legend.map((row) => {
              const isOther = row.key === OTHER_BUCKET_KEY;
              const label = isOther ? ui.charMap.legendOther : row.label;
              const active = activeReflex === row.key;
              const dimmed = activeReflex !== null && !active;
              const pct = legendTotal > 0 ? (row.count / legendTotal) * 100 : 0;
              return (
                <button
                  key={row.key}
                  type="button"
                  onClick={() =>
                    onActiveReflexChange(activeReflex === row.key ? null : row.key)
                  }
                  aria-pressed={active}
                  title={`${label} · ${pct.toFixed(1)}% (${row.count})`}
                  className={[
                    "flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left transition-all duration-150",
                    active
                      ? "border-seal/55 bg-seal-soft/65 shadow-atlasSm"
                      : "border-paper-border/80 bg-paper/65 hover:border-paper-borderStrong hover:bg-paper-warm/60",
                    dimmed ? "opacity-55" : "",
                  ].join(" ")}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: row.color }}
                    aria-hidden="true"
                  />
                  <span className="flex min-w-0 flex-col items-start leading-none">
                    <span className="max-w-[120px] truncate font-ipa text-[13px] font-semibold leading-none text-ink">
                      {label}
                    </span>
                    <span className="mt-1 font-ipa text-[10.5px] leading-none text-ink-secondary tabular-nums">
                      <span className="font-semibold">{`${pct.toFixed(1)}%`}</span>{" "}
                      <span className="text-ink-muted">{`(${row.count})`}</span>
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}

export default MobileCharOverlay;
