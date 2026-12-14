import type { JSX } from "react";
import { Compass, GitBranch, History, Languages, Sparkles } from "lucide-react";
import type { AtlasMode, Lang } from "../types/atlas";
import { t } from "../i18n/strings";

export interface MobileBottomNavProps {
  mode: AtlasMode;
  onModeChange: (mode: AtlasMode) => void;
  lang?: Lang;
}

const TAB_ORDER: AtlasMode[] = ["char", "isogloss", "phylogeny", "diachrony", "surprisal"];

const TAB_ICONS: Record<AtlasMode, typeof Languages> = {
  char: Languages,
  isogloss: GitBranch,
  phylogeny: Compass,
  diachrony: History,
  surprisal: Sparkles,
};

const TAB_LABELS: Record<Lang, Record<AtlasMode, string>> = {
  zh: {
    char: "字音",
    isogloss: "同言線",
    phylogeny: "親緣島",
    diachrony: "百年",
    surprisal: "驚奇度",
  },
  en: {
    char: "Sounds",
    isogloss: "Isogloss",
    phylogeny: "Phylo",
    diachrony: "History",
    surprisal: "Audit",
  },
};

/**
 * Apple-Maps-style fixed bottom tab bar for phones (< 768px).
 *
 * The desktop/tablet mode switcher lives in TopBar, so this bar is hidden from
 * `md` upwards and never competes with the centred 5-mode nav on wide screens.
 */
export function MobileBottomNav({
  mode,
  onModeChange,
  lang = "zh",
}: MobileBottomNavProps): JSX.Element {
  const ui = t(lang);
  const labels = TAB_LABELS[lang];

  return (
    <nav
      aria-label={ui.topbar.modesLabel}
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-paper-border bg-paper-elevated/[0.96] backdrop-blur-md md:hidden"
    >
      <div className="grid h-[56px] grid-cols-5">
        {TAB_ORDER.map((tab) => {
          const Icon = TAB_ICONS[tab];
          const active = mode === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onModeChange(tab)}
              aria-current={active ? "page" : undefined}
              aria-pressed={active}
              title={`${ui.modes[tab].label} — ${ui.modes[tab].subtitle}`}
              className={[
                "relative flex h-full min-w-0 flex-col items-center justify-center gap-[3px] px-1 transition-colors duration-150",
                active ? "text-seal" : "text-ink-muted hover:text-ink-secondary",
              ].join(" ")}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 top-0 h-[2px] w-7 -translate-x-1/2 rounded-full bg-seal"
                />
              )}
              <Icon
                size={17}
                strokeWidth={active ? 2.2 : 1.8}
                className={active ? "text-seal" : "text-ink-muted"}
                aria-hidden="true"
              />
              <span className="max-w-full truncate text-[10px] font-medium leading-none">
                {labels[tab]}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default MobileBottomNav;
