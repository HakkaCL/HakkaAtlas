import type { JSX } from "react";
import {
  Camera,
  Columns3,
  Compass,
  GitBranch,
  History,
  Languages,
  Map as MapIcon,
  ScrollText,
  Sparkles,
} from "lucide-react";
import type { AtlasMode, BasemapStyle, Lang } from "../types/atlas";
import { t } from "../i18n/strings";

export interface TopBarProps {
  mode: AtlasMode;
  onModeChange: (mode: AtlasMode) => void;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  basemap: BasemapStyle;
  onBasemapChange: (basemap: BasemapStyle) => void;
  /** Pinned dialect slugs for the comparator (count derived automatically). */
  pinnedSlugs?: string[];
  /** Optional explicit pinned count (overrides pinnedSlugs.length). */
  pinnedCount?: number;
  comparatorOpen?: boolean;
  onToggleComparator: () => void;
  onExportPng: () => void;
  exporting?: boolean;
}

const MODE_ORDER: AtlasMode[] = ["char", "isogloss", "phylogeny", "diachrony", "surprisal"];

const MODE_ICONS: Record<AtlasMode, typeof Languages> = {
  char: Languages,
  isogloss: GitBranch,
  phylogeny: Compass,
  diachrony: History,
  surprisal: Sparkles,
};

export function TopBar({
  mode,
  onModeChange,
  lang,
  onLangChange,
  basemap,
  onBasemapChange,
  pinnedSlugs,
  pinnedCount,
  comparatorOpen = false,
  onToggleComparator,
  onExportPng,
  exporting = false,
}: TopBarProps): JSX.Element {
  const ui = t(lang);
  const count = pinnedCount ?? pinnedSlugs?.length ?? 0;

  return (
    <header className="relative z-30 flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-paper-border bg-paper-elevated/95 px-3 backdrop-blur-md sm:px-3.5">
      {/* Brand: vermilion seal + serif title */}
      <div className="flex min-w-0 shrink-0 items-center gap-2.5">
        <div
          aria-hidden="true"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[7px] bg-seal font-serif text-[17px] font-semibold leading-none text-paper-elevated shadow-atlasSm ring-1 ring-inset ring-white/15"
        >
          客
        </div>
        <div className="flex min-w-0 flex-col justify-center leading-none">
          <h1 className="font-serif text-[17px] font-semibold tracking-[0.015em] text-ink">
            {ui.brand.name}
          </h1>
          <span
            className={[
              "mt-1 hidden truncate text-[10.5px] tracking-[0.04em] text-ink-muted",
              lang === "en" ? "2xl:block" : "lg:block",
            ].join(" ")}
          >
            {ui.brand.subtitle}
          </span>
        </div>
      </div>

      {/* Center: 5-mode pill switcher */}
      <nav
        aria-label={ui.topbar.modesLabel}
        className="flex shrink-0 items-center gap-0.5 rounded-full border border-paper-border bg-paper-warm/65 p-0.5"
      >
        {MODE_ORDER.map((m) => {
          const Icon = MODE_ICONS[m];
          const active = mode === m;
          const label = ui.modes[m].label;
          return (
            <button
              key={m}
              type="button"
              onClick={() => onModeChange(m)}
              aria-current={active ? "page" : undefined}
              aria-pressed={active}
              title={`${label} — ${ui.modes[m].subtitle}`}
              className={[
                "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[12px] font-medium transition-all duration-150",
                active
                  ? "border-paper-border/80 bg-paper-elevated text-seal shadow-atlasSm"
                  : "border-transparent text-ink-secondary hover:bg-paper-elevated/70 hover:text-ink",
              ].join(" ")}
            >
              <Icon
                size={14}
                strokeWidth={active ? 2.1 : 1.8}
                className={active ? "text-seal" : "text-ink-muted"}
                aria-hidden="true"
              />
              <span className="hidden lg:inline">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right: comparator, language, basemap, export */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleComparator}
          aria-pressed={comparatorOpen}
          title={`${ui.topbar.comparator} (${ui.comparator.maxHint})`}
          className={[
            "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition-all duration-150",
            comparatorOpen
              ? "border-seal/40 bg-seal-soft/70 text-seal shadow-atlasSm"
              : "border-paper-border bg-paper-elevated/70 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
          ].join(" ")}
        >
          <Columns3 size={14} strokeWidth={1.9} aria-hidden="true" />
          <span className="hidden sm:inline">{ui.topbar.comparator}</span>
          {count > 0 && (
            <span
              className="inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-seal px-1 text-[10px] font-semibold leading-none text-paper-elevated tabular-nums"
              aria-label={`${ui.topbar.comparator}: ${count}`}
            >
              {count}
            </span>
          )}
        </button>

        {/* Language pill */}
        <div
          role="group"
          aria-label={ui.topbar.langToggleLabel}
          className="flex items-center rounded-full border border-paper-border bg-paper-warm/65 p-0.5"
        >
          {(["zh", "en"] as const).map((code) => {
            const active = lang === code;
            const label = code === "zh" ? ui.topbar.langZh : ui.topbar.langEn;
            return (
              <button
                key={code}
                type="button"
                onClick={() => onLangChange(code)}
                aria-pressed={active}
                title={code === "zh" ? "繁體中文" : "English"}
                className={[
                  "inline-flex h-7 min-w-[28px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tracking-wide transition-all duration-150",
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

        {/* Basemap pill */}
        <div
          role="group"
          aria-label={ui.topbar.basemapLabel}
          className="hidden items-center rounded-full border border-paper-border bg-paper-warm/65 p-0.5 md:flex"
        >
          <button
            type="button"
            onClick={() => onBasemapChange("editorial")}
            aria-pressed={basemap === "editorial"}
            title={`${ui.topbar.basemapLabel}: ${ui.topbar.basemapEditorial}`}
            className={[
              "inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-medium transition-all duration-150",
              basemap === "editorial"
                ? "bg-paper-elevated text-ink shadow-atlasSm"
                : "text-ink-muted hover:text-ink",
            ].join(" ")}
          >
            <ScrollText size={12} strokeWidth={1.9} aria-hidden="true" />
            <span className="hidden xl:inline">{ui.topbar.basemapEditorial}</span>
          </button>
          <button
            type="button"
            onClick={() => onBasemapChange("modern")}
            aria-pressed={basemap === "modern"}
            title={`${ui.topbar.basemapLabel}: ${ui.topbar.basemapModern}`}
            className={[
              "inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-medium transition-all duration-150",
              basemap === "modern"
                ? "bg-paper-elevated text-ink shadow-atlasSm"
                : "text-ink-muted hover:text-ink",
            ].join(" ")}
          >
            <MapIcon size={12} strokeWidth={1.9} aria-hidden="true" />
            <span className="hidden xl:inline">{ui.topbar.basemapModern}</span>
          </button>
        </div>

        {/* Export PNG */}
        <button
          type="button"
          onClick={onExportPng}
          disabled={exporting}
          title={ui.topbar.exportHint}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-paper-border bg-paper-elevated/70 px-2.5 text-[12px] font-medium text-ink-secondary transition-all duration-150 hover:border-seal/40 hover:text-seal disabled:cursor-wait disabled:opacity-50"
        >
          <Camera size={14} strokeWidth={1.9} aria-hidden="true" />
          <span className="hidden xl:inline">{lang === "en" ? "PNG" : ui.topbar.exportPng}</span>
        </button>
      </div>
    </header>
  );
}

export default TopBar;
