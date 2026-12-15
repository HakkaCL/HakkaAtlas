import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import type {
  CharIndexFile,
  CompactReading,
  DialectRecord,
  DisplayScheme,
  Lang,
  MCLookupFile,
  SoundGroup,
  SoundLookupFile,
} from "../../types/atlas";
import { fmt, t } from "../../i18n/strings";
import { formatReadingByScheme } from "../../utils/colors";
import { loadMCLookup, loadSoundLookup } from "../../data/loader";
import {
  MC_KAIHE_BLANK,
  countActiveMCFilters,
  countActiveSoundFilters,
  getMCFacets,
  getSoundFacets,
  parseSoundGroup,
  queryMCLookup,
  querySoundGroups,
} from "../../utils/charLookup";
import type {
  MCFilterField,
  MCFilters,
  SoundFilters,
  SoundLookupSeed,
} from "../../utils/charLookup";

const MC_RESULT_PAGE = 48;
const SOUND_GROUP_PAGE = 12;
const EMPTY_SOUND_GROUPS: SoundGroup[] = [];

function LookupSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}): JSX.Element {
  return (
    <label className="block min-w-0">
      <span className="mb-0.5 block truncate text-[9.5px] font-medium text-ink-muted">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="atlas-input h-7 w-full px-1.5 text-[11px]"
      >
        {children}
      </select>
    </label>
  );
}

function DialectCombobox({
  lang,
  dialects,
  value,
  onChange,
  label,
  placeholder,
  noMatch,
}: {
  lang: Lang;
  dialects: DialectRecord[];
  value: string;
  onChange: (slug: string) => void;
  label: string;
  placeholder: string;
  noMatch: string;
}): JSX.Element {
  const ui = t(lang);
  const listId = useId();
  const listRef = useRef<HTMLUListElement | null>(null);
  const selected = dialects.find((dialect) => dialect.slug === value) ?? null;
  const selectedLabel = selected?.name_trad ?? "";
  const [query, setQuery] = useState(selectedLabel);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setQuery(selected?.name_trad ?? "");
  }, [selected?.slug]);

  const normalizedQuery = query.trim().toLowerCase();
  const isCurrentLabel =
    normalizedQuery !== "" && normalizedQuery === selectedLabel.toLowerCase();
  const filtered = useMemo(() => {
    if (!normalizedQuery || isCurrentLabel) return dialects;
    return dialects.filter((dialect) => {
      const haystack = [
        dialect.name_trad,
        dialect.name_simp,
        dialect.slug,
        dialect.location,
        dialect.subgroup_short,
        dialect.subgroup_en,
        ui.tiers[dialect.tier] ?? dialect.tier,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [dialects, normalizedQuery, isCurrentLabel, ui.tiers]);

  useEffect(() => {
    setActiveIndex(0);
  }, [normalizedQuery]);

  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${Math.min(activeIndex, filtered.length - 1)}"]`,
    );
    node?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex, filtered.length, open]);

  const choose = (dialect: DialectRecord): void => {
    onChange(dialect.slug);
    setQuery(dialect.name_trad);
    setOpen(false);
    setActiveIndex(0);
  };

  const activeOption = open ? filtered[activeIndex] : undefined;

  return (
    <div className="relative">
      <label className="block">
        <span className="mb-0.5 block text-[9.5px] font-medium text-ink-muted">{label}</span>
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            activeOption ? `${listId}-${Math.min(activeIndex, filtered.length - 1)}` : undefined
          }
          aria-label={label}
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder={placeholder}
          onFocus={(event) => {
            setOpen(true);
            if (event.currentTarget.value === selectedLabel) event.currentTarget.select();
          }}
          onClick={(event) => {
            setOpen(true);
            if (event.currentTarget.value === selectedLabel) event.currentTarget.select();
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onBlur={() => {
            setOpen(false);
            setQuery(selectedLabel);
            setActiveIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              if (!open) {
                setOpen(true);
                setActiveIndex(0);
              } else {
                setActiveIndex((index) => Math.min(filtered.length - 1, index + 1));
              }
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((index) => Math.max(0, index - 1));
            } else if (event.key === "Enter" && open) {
              event.preventDefault();
              if (activeOption) choose(activeOption);
            } else if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
              setQuery(selectedLabel);
              setActiveIndex(0);
            }
          }}
          className="atlas-input h-8 w-full px-2 font-serif text-[12px]"
        />
      </label>

      {open && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-lg border border-paper-border bg-paper-elevated shadow-atlas">
          {filtered.length === 0 ? (
            <div className="px-2.5 py-2 text-[10.5px] text-ink-muted">{noMatch}</div>
          ) : (
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={label}
              className="atlas-scroll max-h-[188px] overflow-y-auto p-0.5"
            >
              {filtered.map((dialect, index) => {
                const active = index === activeIndex;
                const current = dialect.slug === value;
                return (
                  <li key={dialect.slug} role="presentation">
                    <button
                      type="button"
                      role="option"
                      id={`${listId}-${index}`}
                      data-option-index={index}
                      aria-selected={current}
                      tabIndex={-1}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => choose(dialect)}
                      className={[
                        "flex w-full items-baseline justify-between gap-2 rounded-md px-2 py-1 text-left transition-colors",
                        active ? "bg-seal-soft/70 text-ink" : "text-ink-secondary hover:bg-paper-warm/70",
                        current ? "font-semibold" : "",
                      ].join(" ")}
                    >
                      <span className="min-w-0 shrink-0 truncate font-serif text-[12px]">
                        {dialect.name_trad}
                      </span>
                      <span className="min-w-0 truncate text-[9.5px] text-ink-muted">
                        {ui.tiers[dialect.tier] ?? dialect.tier} · {dialect.location}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export interface MCLookupSectionProps {
  active: boolean;
  lang: Lang;
  charIndex: CharIndexFile | null;
  selectedChar: string;
  onPickChar: (char: string) => void;
}

/**
 * 中古地位查字 — combine any Middle Chinese category to find characters.
 * The index is loaded lazily on first opening; doing it here rather than
 * scanning the 128 char shards keeps this lookup instant.
 */
export function MCLookupSection({
  active,
  lang,
  charIndex,
  selectedChar,
  onPickChar,
}: MCLookupSectionProps): JSX.Element {
  const ui = t(lang);
  const L = ui.charMap.lookup;
  const [lookup, setLookup] = useState<MCLookupFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [filters, setFilters] = useState<MCFilters>({});
  const [limit, setLimit] = useState(MC_RESULT_PAGE);

  useEffect(() => {
    if (!active || lookup) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    loadMCLookup()
      .then((next) => {
        if (!cancelled) setLookup(next);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active, lookup]);

  const facets = useMemo(() => (lookup ? getMCFacets(lookup) : null), [lookup]);
  const matches = useMemo(
    () => queryMCLookup(lookup, charIndex, filters),
    [lookup, charIndex, filters],
  );
  const activeCount = countActiveMCFilters(filters);

  const setFilter = (field: MCFilterField, value: string): void => {
    setFilters((prev) => {
      const next = { ...prev };
      if (value) next[field] = value;
      else delete next[field];
      return next;
    });
    setLimit(MC_RESULT_PAGE);
  };

  const reset = (): void => {
    setFilters({});
    setLimit(MC_RESULT_PAGE);
  };

  return (
    <section
      hidden={!active}
      aria-label={L.mcTitle}
      className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3 shadow-atlasSm"
    >
      <div className="atlas-eyebrow text-seal/90">{L.mcTitle}</div>
      <p className="mt-0.5 text-[10.5px] leading-snug text-ink-muted">{L.mcHint}</p>

      {loading && !lookup ? (
        <div className="mt-3 rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-4 text-center text-[11px] text-ink-muted">
          {L.mcLoading}
        </div>
      ) : loadError && !lookup ? (
        <div className="mt-3 rounded-lg border border-dashed border-seal/30 bg-paper/50 px-3 py-4 text-center text-[11px] text-seal">
          {L.mcLoadError}
        </div>
      ) : (
        <>
          <div className="mt-2.5 grid grid-cols-2 gap-x-1.5 gap-y-1.5">
            <LookupSelect
              label={L.mcInitial}
              value={filters.initial ?? ""}
              onChange={(v) => setFilter("initial", v)}
            >
              <option value="">{L.mcAny}</option>
              {facets?.initial.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </LookupSelect>
            <LookupSelect
              label={L.mcVoicing}
              value={filters.voicing ?? ""}
              onChange={(v) => setFilter("voicing", v)}
            >
              <option value="">{L.mcAny}</option>
              {facets?.voicing.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </LookupSelect>
            <LookupSelect
              label={L.mcShe}
              value={filters.she ?? ""}
              onChange={(v) => setFilter("she", v)}
            >
              <option value="">{L.mcAny}</option>
              {facets?.she.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </LookupSelect>
            <LookupSelect
              label={L.mcRhyme}
              value={filters.rhyme ?? ""}
              onChange={(v) => setFilter("rhyme", v)}
            >
              <option value="">{L.mcAny}</option>
              {facets?.rhyme.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </LookupSelect>
            <LookupSelect
              label={L.mcDivision}
              value={filters.division ?? ""}
              onChange={(v) => setFilter("division", v)}
            >
              <option value="">{L.mcAny}</option>
              {facets?.division.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </LookupSelect>
            <LookupSelect
              label={L.mcKaihe}
              value={filters.kaihe ?? ""}
              onChange={(v) => setFilter("kaihe", v)}
            >
              <option value="">{L.mcAny}</option>
              {facets?.kaihe.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
              <option value={MC_KAIHE_BLANK}>{L.mcKaiheBlank}</option>
            </LookupSelect>
            <LookupSelect
              label={L.mcTone}
              value={filters.tone ?? ""}
              onChange={(v) => setFilter("tone", v)}
            >
              <option value="">{L.mcAny}</option>
              {facets?.tone.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </LookupSelect>
          </div>

          {activeCount === 0 ? (
            <div className="mt-2.5 rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-3 text-center text-[11px] text-ink-muted">
              {L.mcNeedFilter}
            </div>
          ) : matches.length === 0 ? (
            <div className="mt-2.5 rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-3 text-center text-[11px] text-ink-muted">
              <div>{L.mcNoMatch}</div>
              <button
                type="button"
                onClick={reset}
                className="mt-1 text-[10px] font-medium text-seal underline decoration-seal/40 underline-offset-2 hover:text-ink"
              >
                {ui.common.clear}
              </button>
            </div>
          ) : (
            <>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span
                  aria-live="polite"
                  className="text-[10.5px] font-medium text-ink-secondary"
                >
                  {fmt(L.mcCount, { n: matches.length })}
                </span>
                <button
                  type="button"
                  onClick={reset}
                  className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-seal underline decoration-seal/40 underline-offset-2 hover:bg-seal-soft/60"
                >
                  {ui.common.clear}
                </button>
              </div>
              <ul className="mt-1.5 grid grid-cols-2 gap-1">
                {matches.slice(0, limit).map((match) => {
                  const selected = match.char === selectedChar;
                  const positions = match.entries.map((entry) => entry.mc_pos).join(" / ");
                  return (
                    <li key={match.char}>
                      <button
                        type="button"
                        onClick={() => onPickChar(match.char)}
                        aria-pressed={selected}
                        title={`${match.char} · ${positions} · ${fmt(ui.charMap.attestedCount, {
                          n: match.attested,
                        })}`}
                        className={[
                          "flex w-full items-center gap-1.5 rounded-lg border px-1.5 py-1 text-left transition-colors",
                          selected
                            ? "border-seal/45 bg-seal-soft/65 text-seal"
                            : "border-paper-border/80 bg-paper/60 text-ink hover:border-seal/30 hover:bg-paper-warm/70",
                        ].join(" ")}
                      >
                        <span className="shrink-0 font-serif text-[16px] font-semibold leading-none">
                          {match.char}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-ipa text-[9.5px] leading-tight text-ink-secondary tabular-nums">
                            {positions}
                          </span>
                          <span className="block text-[9px] leading-tight text-ink-muted">
                            {fmt(ui.charMap.attestedCount, { n: match.attested })}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {matches.length > limit && (
                <button
                  type="button"
                  onClick={() => setLimit((value) => value + MC_RESULT_PAGE)}
                  className="mt-2 w-full rounded-lg border border-paper-border bg-paper/60 px-2 py-1.5 text-[10.5px] font-medium text-ink-secondary transition-colors hover:border-seal/30 hover:text-seal"
                >
                  {fmt(L.mcMore, { n: matches.length - limit })}
                </button>
              )}
              <p className="mt-2 text-[9.5px] leading-snug text-ink-muted">{L.hint}</p>
            </>
          )}
        </>
      )}
    </section>
  );
}

export interface SoundLookupSectionProps {
  active: boolean;
  lang: Lang;
  dialects: DialectRecord[];
  charIndex: CharIndexFile | null;
  selectedChar: string;
  scheme: DisplayScheme;
  onPickChar: (char: string) => void;
  seed?: SoundLookupSeed | null;
}

/**
 * 單方言同音字 — pick one variety, then type an IPA/H++ syllable or narrow
 * with onset / rhyme / coda / tone facets. Only this dialect is queried.
 */
export function SoundLookupSection({
  active,
  lang,
  dialects,
  charIndex,
  selectedChar,
  scheme,
  onPickChar,
  seed = null,
}: SoundLookupSectionProps): JSX.Element {
  const ui = t(lang);
  const L = ui.charMap.lookup;
  const modernDialects = useMemo(() => dialects.filter((d) => !d.is_historical), [dialects]);
  const [lookup, setLookup] = useState<SoundLookupFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [dialectSlug, setDialectSlug] = useState<string>(seed?.slug ?? "meixian");
  const [query, setQuery] = useState(seed?.query ?? "");
  const [onset, setOnset] = useState("");
  const [rhyme, setRhyme] = useState("");
  const [coda, setCoda] = useState("");
  const [tone, setTone] = useState("");
  const [limit, setLimit] = useState(SOUND_GROUP_PAGE);

  useEffect(() => {
    if (!seed) return;
    setDialectSlug(seed.slug);
    setQuery(seed.query);
    setOnset("");
    setRhyme("");
    setCoda("");
    setTone("");
    setLimit(SOUND_GROUP_PAGE);
  }, [seed]);

  useEffect(() => {
    if (!active || lookup) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    loadSoundLookup()
      .then((next) => {
        if (!cancelled) setLookup(next);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active, lookup]);

  const dialect =
    modernDialects.find((d) => d.slug === dialectSlug) ?? modernDialects[0] ?? null;
  const groups = lookup?.dialects[dialect?.slug ?? ""] ?? EMPTY_SOUND_GROUPS;
  const facets = useMemo(() => getSoundFacets(groups), [groups]);
  const filters = useMemo<SoundFilters>(
    () => ({ query, onset, rhyme, coda, tone }),
    [query, onset, rhyme, coda, tone],
  );
  const matches = useMemo(() => querySoundGroups(groups, filters), [groups, filters]);
  const activeFilters = countActiveSoundFilters(filters);
  const totalChars = useMemo(
    () => matches.reduce((sum, group) => sum + group[6].split("|").length, 0),
    [matches],
  );

  const resetFilters = (): void => {
    setQuery("");
    setOnset("");
    setRhyme("");
    setCoda("");
    setTone("");
    setLimit(SOUND_GROUP_PAGE);
  };

  const changeDialect = (next: string): void => {
    setDialectSlug(next);
    setOnset("");
    setRhyme("");
    setCoda("");
    setTone("");
    setLimit(SOUND_GROUP_PAGE);
  };

  const changeFilter = (setter: (value: string) => void) => (value: string): void => {
    setter(value);
    setLimit(SOUND_GROUP_PAGE);
  };

  const toneLabel = (value: string): string => {
    const spec = dialect?.tones[value];
    if (!spec) return value;
    return [value, spec.name, spec.value].filter(Boolean).join(" · ");
  };

  return (
    <section
      hidden={!active}
      aria-label={L.soundTitle}
      className="rounded-xl border border-paper-border bg-paper-elevated/90 p-3 shadow-atlasSm"
    >
      <div className="atlas-eyebrow text-seal/90">{L.soundTitle}</div>
      <p className="mt-0.5 text-[10.5px] leading-snug text-ink-muted">{L.soundHint}</p>

      {loading && !lookup ? (
        <div className="mt-3 rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-4 text-center text-[11px] text-ink-muted">
          {L.soundLoading}
        </div>
      ) : loadError && !lookup ? (
        <div className="mt-3 rounded-lg border border-dashed border-seal/30 bg-paper/50 px-3 py-4 text-center text-[11px] text-seal">
          {L.soundLoadError}
        </div>
      ) : (
        <>
          <div className="mt-2.5">
            <DialectCombobox
              lang={lang}
              dialects={modernDialects}
              value={dialect?.slug ?? ""}
              onChange={changeDialect}
              label={L.soundDialect}
              placeholder={L.soundDialectSearchPlaceholder}
              noMatch={L.soundDialectNoMatch}
            />
          </div>

          <label className="mt-2 block">
            <span className="mb-0.5 block text-[9.5px] font-medium text-ink-muted">
              {L.soundQueryLabel}
            </span>
            <input
              type="text"
              value={query}
              onChange={(event) => changeFilter(setQuery)(event.target.value)}
              placeholder={L.soundQueryPlaceholder}
              aria-label={L.soundQueryLabel}
              spellCheck={false}
              autoComplete="off"
              className="atlas-input h-8 w-full font-ipa text-[13px]"
            />
          </label>

          <div className="mt-1.5 grid grid-cols-2 gap-x-1.5 gap-y-1.5">
            <LookupSelect
              label={ui.slots.onset.label}
              value={onset}
              onChange={changeFilter(setOnset)}
            >
              <option value="">{ui.common.all}</option>
              {facets.onset.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </LookupSelect>
            <LookupSelect
              label={ui.slots.rhyme.label}
              value={rhyme}
              onChange={changeFilter(setRhyme)}
            >
              <option value="">{ui.common.all}</option>
              {facets.rhyme.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </LookupSelect>
            <LookupSelect
              label={ui.slots.coda.label}
              value={coda}
              onChange={changeFilter(setCoda)}
            >
              <option value="">{ui.common.all}</option>
              {facets.coda.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </LookupSelect>
            <LookupSelect
              label={ui.slots.tone.label}
              value={tone}
              onChange={changeFilter(setTone)}
            >
              <option value="">{ui.common.all}</option>
              {facets.tone.map((value) => (
                <option key={value} value={value}>
                  {toneLabel(value)}
                </option>
              ))}
            </LookupSelect>
          </div>

          {activeFilters === 0 ? (
            <div className="mt-2.5 rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-3 text-center text-[11px] text-ink-muted">
              {L.soundNeedFilter}
            </div>
          ) : matches.length === 0 ? (
            <div className="mt-2.5 rounded-lg border border-dashed border-paper-border bg-paper/50 px-3 py-3 text-center text-[11px] text-ink-muted">
              <div>{L.soundNoMatch}</div>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-1 text-[10px] font-medium text-seal underline decoration-seal/40 underline-offset-2 hover:text-ink"
              >
                {ui.common.clear}
              </button>
            </div>
          ) : (
            <>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span aria-live="polite" className="text-[10.5px] font-medium text-ink-secondary">
                  {fmt(L.soundMatchSummary, { groups: matches.length, chars: totalChars })}
                </span>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-seal underline decoration-seal/40 underline-offset-2 hover:bg-seal-soft/60"
                >
                  {ui.common.clear}
                </button>
              </div>
              <div className="mt-1.5 space-y-1.5">
                {matches.slice(0, limit).map((group) => {
                  const parsed = parseSoundGroup(group);
                  const reading: CompactReading = [
                    parsed.hpp,
                    parsed.ipa,
                    parsed.onset,
                    parsed.rhyme,
                    parsed.coda,
                    parsed.tone,
                    "",
                  ];
                  const shown =
                    formatReadingByScheme(reading, scheme, dialect?.tones ?? {}) ||
                    parsed.ipa ||
                    parsed.hpp;
                  const alt =
                    scheme === "hpp" ? parsed.ipa : scheme === "ipa" ? parsed.hpp : "";
                  return (
                    <div
                      key={`${parsed.hpp}\u0000${parsed.ipa}`}
                      className="rounded-lg border border-paper-border/80 bg-paper/60 p-2"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate font-ipa text-[15px] font-semibold leading-tight text-ink tabular-nums">
                          {shown}
                          {alt && alt !== shown && (
                            <span className="ml-1.5 font-ipa text-[10px] font-normal text-ink-muted">
                              {alt}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-[9.5px] text-ink-muted">
                          {fmt(L.soundGroupCount, { n: parsed.chars.length })}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {parsed.chars.map((ch) => {
                          const coverage = charIndex?.chars[ch]?.[1] ?? 0;
                          const selected = ch === selectedChar;
                          return (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => onPickChar(ch)}
                              aria-pressed={selected}
                              title={fmt(ui.charMap.attestedCount, { n: coverage })}
                              className={[
                                "inline-flex items-baseline gap-0.5 rounded-md border px-1.5 py-0.5 transition-colors",
                                selected
                                  ? "border-seal/45 bg-seal-soft/70 text-seal"
                                  : "border-paper-border/80 bg-paper-elevated/70 text-ink hover:border-seal/30 hover:bg-paper-warm/70",
                              ].join(" ")}
                            >
                              <span className="font-serif text-[16px] font-semibold leading-none">
                                {ch}
                              </span>
                              <span className="font-ipa text-[8.5px] leading-none text-ink-muted tabular-nums">
                                {coverage}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              {matches.length > limit && (
                <button
                  type="button"
                  onClick={() => setLimit((value) => value + SOUND_GROUP_PAGE)}
                  className="mt-2 w-full rounded-lg border border-paper-border bg-paper/60 px-2 py-1.5 text-[10.5px] font-medium text-ink-secondary transition-colors hover:border-seal/30 hover:text-seal"
                >
                  {fmt(L.soundMore, { n: matches.length - limit })}
                </button>
              )}
              <p className="mt-2 text-[9.5px] leading-snug text-ink-muted">{L.hint}</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
