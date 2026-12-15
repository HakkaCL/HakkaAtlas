import { useRef, useState } from "react";
import type { JSX } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  Database,
  ExternalLink,
  GitBranch,
  History,
  Keyboard,
  Languages,
  Map as MapIcon,
  MessageSquarePlus,
  Package,
  ShieldCheck,
  Sparkles,
  Type,
  Users,
  X,
} from "lucide-react";
import type { AtlasManifest, AtlasMode, Lang } from "../types/atlas";
import { fmt, pickLang, t } from "../i18n/strings";

export interface AboutModalProps {
  open: boolean;
  lang: Lang;
  manifest: AtlasManifest;
  onClose: () => void;
  onSelectMode: (mode: AtlasMode) => void;
}

type SectionId = "overview" | "modes" | "method" | "sources" | "ecosystem";

const MODE_CARDS: Array<{
  mode: AtlasMode;
  icon: typeof Languages;
  accentClass: string;
  badgeClass: string;
  descKey:
    | "modeDescChar"
    | "modeDescIsogloss"
    | "modeDescPhylogeny"
    | "modeDescDiachrony"
    | "modeDescSurprisal";
}> = [
  {
    mode: "char",
    icon: Languages,
    accentClass: "text-seal",
    badgeClass: "border-seal/25 bg-seal-soft/75 text-seal",
    descKey: "modeDescChar",
  },
  {
    mode: "isogloss",
    icon: GitBranch,
    accentClass: "text-indigoAtlas",
    badgeClass: "border-indigoAtlas/25 bg-indigoAtlas-soft/75 text-indigoAtlas",
    descKey: "modeDescIsogloss",
  },
  {
    mode: "phylogeny",
    icon: Compass,
    accentClass: "text-malachite",
    badgeClass: "border-malachite/25 bg-malachite-soft/75 text-malachite",
    descKey: "modeDescPhylogeny",
  },
  {
    mode: "diachrony",
    icon: History,
    accentClass: "text-ochre",
    badgeClass: "border-ochre/30 bg-ochre-soft/80 text-ochre",
    descKey: "modeDescDiachrony",
  },
  {
    mode: "surprisal",
    icon: Sparkles,
    accentClass: "text-seal",
    badgeClass: "border-seal/25 bg-seal-soft/75 text-seal",
    descKey: "modeDescSurprisal",
  },
];

interface DataSourceRow {
  layerZh: string;
  layerEn: string;
  scopeZh: string;
  scopeEn: string;
  upstreamLabel: string;
  upstreamUrl: string;
  license: string;
}

const DATA_SOURCE_ROWS: DataSourceRow[] = [
  {
    layerZh: "標準惠陽腔",
    layerEn: "Standard Huiyang",
    scopeZh: "1 點（huiyang）",
    scopeEn: "1 variety (huiyang)",
    upstreamLabel: "HakkaCL/to-hakka · PyHakka",
    upstreamUrl: "https://github.com/HakkaCL/to-hakka",
    license: "CC BY 4.0 / MIT",
  },
  {
    layerZh: "核心精校十點",
    layerEn: "Core Curated (10)",
    scopeZh: "10 點（梅縣、長汀、興寧、五華、大埔、惠陽、惠東、寶安、香港等）",
    scopeEn: "10 varieties (Meixian, Changting, Xingning, Wuhua, Dabu, Huiyang, HK…)",
    upstreamLabel: "HakkaCL/Hakka-Char-Tables",
    upstreamUrl: "https://github.com/HakkaCL/Hakka-Char-Tables",
    license: "CC BY 4.0 / MIT",
  },
  {
    layerZh: "臺灣六腔",
    layerEn: "Taiwan Six Accents",
    scopeZh: "6 點（四縣、南四縣、海陸、大埔、饒平、詔安）",
    scopeEn: "6 varieties (Sixian, S. Sixian, Hailu, Dabu, Raoping, Zhao'an)",
    upstreamLabel: "MOE Taiwan Hakka Dictionary",
    upstreamUrl: "https://hakkadict.moe.edu.tw/resource_download/",
    license: "CC BY-ND 3.0 TW",
  },
  {
    layerZh: "廣泛與歷史方言點",
    layerEn: "Extended & Historical",
    scopeZh: "212 點（含 42 嚴格方言島、16 畬話、1860–1926 四歷史斷面）",
    scopeEn: "212 varieties (42 strict islands, 16 She, 4 historical 1860–1926)",
    upstreamLabel: "osfans/MCPDict",
    upstreamUrl: "https://github.com/osfans/MCPDict",
    license: "MIT",
  },
  {
    layerZh: "中古音對齊與計量結果",
    layerEn: "Middle Chinese & E1–E4",
    scopeZh: "105 項中古特徵 × 229 點、系統發生、方言島溯源、百年演變與驚奇度",
    scopeEn: "105 MC features × 229 lects, phylogeny, islands, diachrony & surprisal",
    upstreamLabel: "HakkaCL/Hakka-CLDF (CLTS 4.0.2 · qieyun-data)",
    upstreamUrl: "https://github.com/HakkaCL/Hakka-CLDF",
    license: "CC BY 4.0 / CC0 1.0",
  },
];

const BIBTEX_ENTRY = `@misc{huang2026hakkacldf,
  author       = {Huang, Junxin},
  title        = {{Hakka-CLDF} and {HakkaAtlas}: Quantitative Phylogenetics, Real-Time Sound Change, and Automated Error Auditing Across 229 Hakka and She Varieties (1860--2024)},
  year         = {2026},
  howpublished = {HakkaCL Open-Source Release v0.1.0},
  url          = {https://github.com/HakkaCL/Hakka-CLDF}
}`;

export function AboutModal({
  open,
  lang,
  manifest,
  onClose,
  onSelectMode,
}: AboutModalProps): JSX.Element | null {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const [copiedBib, setCopiedBib] = useState(false);

  if (!open) return null;

  const ui = t(lang);
  const a = ui.about;

  const navItems: Array<{ id: SectionId; label: string }> = [
    { id: "overview", label: a.navOverview },
    { id: "modes", label: a.navModes },
    { id: "method", label: a.navMethod },
    { id: "sources", label: a.navSources },
    { id: "ecosystem", label: a.navEcosystem },
  ];

  const jumpTo = (id: SectionId): void => {
    setActiveSection(id);
    const container = scrollRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-about-section="${id}"]`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleCopyBibtex = (): void => {
    const finish = (): void => {
      setCopiedBib(true);
      window.setTimeout(() => setCopiedBib(false), 2000);
    };
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(BIBTEX_ENTRY).then(finish).catch(() => {
        finish();
      });
      return;
    }
    finish();
  };

  const statCards = [
    {
      value: manifest.dialects_total.toLocaleString(),
      label: a.statDialectsLabel,
      sub: fmt(a.statDialectsSub, {
        modern: manifest.dialects_modern,
        hist: manifest.dialects_historical,
      }),
      tone: "text-seal",
    },
    {
      value: manifest.char_count_total.toLocaleString(),
      label: a.statCharsLabel,
      sub: fmt(a.statCharsSub, { shards: manifest.char_shards }),
      tone: "text-indigoAtlas",
    },
    {
      value: manifest.mc_features_total.toLocaleString(),
      label: a.statFeaturesLabel,
      sub: a.statFeaturesSub,
      tone: "text-malachite",
    },
    {
      value: manifest.island_attributions.toLocaleString(),
      label: a.statIslandsLabel,
      sub: a.statIslandsSub,
      tone: "text-ochre",
    },
    {
      value: manifest.diachronic_tests.toLocaleString(),
      label: a.statDiachronyLabel,
      sub: a.statDiachronySub,
      tone: "text-indigoAtlas",
    },
    {
      value: `${manifest.qa_anomalies} + ${manifest.substratum_candidates}`,
      label: a.statSurprisalLabel,
      sub: fmt(a.statSurprisalSub, {
        qa: manifest.qa_anomalies,
        sub: manifest.substratum_candidates,
      }),
      tone: "text-seal",
    },
  ];

  const ecosystemLinks = [
    {
      title: a.linkCldf,
      desc: a.linkCldfDesc,
      href: "https://github.com/HakkaCL/Hakka-CLDF",
      icon: Database,
    },
    {
      title: a.linkHakka,
      desc: a.linkHakkaDesc,
      href: "https://github.com/HakkaCL/hakka",
      icon: Package,
    },
    {
      title: a.linkImeWeb,
      desc: a.linkImeWebDesc,
      href: "https://hakkacl.github.io/rime-hakka-web/",
      icon: Keyboard,
    },
    {
      title: a.linkReport,
      desc: a.linkReportDesc,
      href: "https://github.com/HakkaCL/HakkaAtlas/issues/new",
      icon: MessageSquarePlus,
    },
    {
      title: a.linkAtlasRepo,
      desc: a.linkAtlasRepoDesc,
      href: "https://github.com/HakkaCL/HakkaAtlas",
      icon: BookOpen,
    },
    {
      title: a.linkOrg,
      desc: a.linkOrgDesc,
      href: "https://github.com/HakkaCL",
      icon: Users,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-5">
      {/* Warm translucent backdrop */}
      <button
        type="button"
        aria-label={ui.common.close}
        onClick={onClose}
        className="animate-atlas-fade absolute inset-0 cursor-default bg-ink/30 backdrop-blur-[2px]"
      />

      {/* Archival parchment dialog (sheet on mobile, monograph modal on desktop) */}
      <section
        role="dialog"
        aria-modal="true"
        aria-label={a.dialogLabel}
        className="animate-atlas-slide-up-sheet relative z-10 flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-paper-border bg-paper-elevated shadow-atlas md:h-auto md:max-h-[min(88vh,860px)] md:max-w-[840px] md:rounded-2xl"
      >
        {/* Sticky header */}
        <header className="shrink-0 border-b border-paper-border bg-paper-elevated/95 px-4 pb-3 pt-2.5 backdrop-blur-md md:px-6 md:pt-4">
          <div
            aria-hidden="true"
            className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-paper-borderStrong/65 md:hidden"
          />
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div
                aria-hidden="true"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-seal font-serif text-[21px] font-semibold leading-none text-paper-elevated shadow-atlasSm ring-1 ring-inset ring-white/15"
              >
                客
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-[18px] font-semibold leading-tight tracking-[0.015em] text-ink md:text-[21px]">
                    {ui.brand.name}
                    <span className="ml-2 font-normal text-ink-secondary">
                      · {ui.brand.subtitle}
                    </span>
                  </h2>
                  <span className="inline-flex items-center rounded-full border border-seal/30 bg-seal-soft/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-seal">
                    v{manifest.version}
                  </span>
                </div>
                <p className="mt-1 text-[11.5px] tracking-[0.02em] text-ink-muted">
                  {a.eyebrow} · {ui.brand.edition}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={ui.common.close}
              title={ui.common.close}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-paper-border bg-paper/80 text-ink-secondary transition-colors hover:border-paper-borderStrong hover:bg-paper-warm hover:text-ink"
            >
              <X size={15} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          {/* Section jump pills */}
          <nav
            aria-label={a.dialogLabel}
            className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpTo(item.id)}
                  className={[
                    "shrink-0 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors duration-150",
                    active
                      ? "border-seal/40 bg-seal-soft/75 text-seal"
                      : "border-paper-border bg-paper/70 text-ink-secondary hover:border-paper-borderStrong hover:text-ink",
                  ].join(" ")}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Scrollable editorial body */}
        <div
          ref={scrollRef}
          className="atlas-scroll pb-safe min-h-0 flex-1 space-y-7 overflow-y-auto px-4 py-5 md:px-6 md:py-6"
        >
          {/* Section 1: Overview & Live Coverage Stats */}
          <section data-about-section="overview" className="scroll-mt-3">
            <div className="rounded-2xl border border-paper-border bg-paper/85 p-4 md:p-5">
              <div className="atlas-eyebrow text-seal">{a.tagline}</div>
              <p className="mt-2 text-[13.5px] leading-[1.75] text-ink md:text-[14px]">
                {a.lead}
              </p>
            </div>

            <div className="mt-4">
              <h3 className="atlas-eyebrow mb-2.5">{a.statsTitle}</h3>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {statCards.map((card) => (
                  <div
                    key={card.label}
                    className="rounded-xl border border-paper-border bg-paper-elevated px-3 py-2.5 shadow-atlasSm"
                  >
                    <div
                      className={`font-serif text-[20px] font-semibold leading-tight tabular-nums md:text-[22px] ${card.tone}`}
                    >
                      {card.value}
                    </div>
                    <div className="mt-0.5 text-[12px] font-semibold text-ink">{card.label}</div>
                    <p className="mt-1 text-[11px] leading-snug text-ink-muted">{card.sub}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <div className="atlas-divider" />

          {/* Section 2: Five Interactive Modes */}
          <section data-about-section="modes" className="scroll-mt-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-serif text-[16px] font-semibold text-ink md:text-[17px]">
                {a.modesTitle}
              </h3>
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-secondary">{a.modesIntro}</p>

            <div className="mt-3.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {MODE_CARDS.map((card) => {
                const Icon = card.icon;
                const modeMeta = ui.modes[card.mode];
                return (
                  <button
                    key={card.mode}
                    type="button"
                    onClick={() => {
                      onSelectMode(card.mode);
                      onClose();
                    }}
                    className="group flex flex-col justify-between rounded-xl border border-paper-border bg-paper/75 p-3.5 text-left transition-all duration-150 hover:border-seal/40 hover:bg-paper-elevated hover:shadow-atlasSm"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${card.badgeClass}`}
                          >
                            <Icon size={14} strokeWidth={2} aria-hidden="true" />
                          </span>
                          <span className="font-serif text-[14.5px] font-semibold text-ink">
                            {modeMeta.label}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-seal opacity-80 transition group-hover:translate-x-0.5 group-hover:opacity-100">
                          {a.openMode}
                          <ArrowUpRight size={12} strokeWidth={2.2} aria-hidden="true" />
                        </span>
                      </div>
                      <p className="mt-2 text-[12px] leading-relaxed text-ink-secondary">
                        {a[card.descKey]}
                      </p>
                    </div>
                  </button>
                );
              })}

              {/* Interactive tips card filling the 6th grid cell nicely */}
              <div className="flex flex-col justify-between rounded-xl border border-dashed border-paper-borderStrong bg-paper-warm/45 p-3.5">
                <div>
                  <div className="atlas-eyebrow text-indigoAtlas">{a.tipsTitle}</div>
                  <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-ink-secondary">
                    <li className="flex gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-seal" />
                      <span>{a.tipInspector}</span>
                    </li>
                    <li className="flex gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigoAtlas" />
                      <span>{a.tipComparator}</span>
                    </li>
                    <li className="flex gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-malachite" />
                      <span>{a.tipExport}</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          <div className="atlas-divider" />

          {/* Section 3: Notation & Copyright Firewall */}
          <section data-about-section="method" className="scroll-mt-3">
            <h3 className="font-serif text-[16px] font-semibold text-ink md:text-[17px]">
              {a.methodTitle}
            </h3>

            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-paper-border bg-paper/75 p-4">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                  <Type size={14} className="text-indigoAtlas" aria-hidden="true" />
                  <span>{a.notationTitle}</span>
                </div>
                <ul className="mt-2.5 space-y-2 text-[12px] leading-relaxed text-ink-secondary">
                  <li className="font-ipa">{a.notationIpa}</li>
                  <li>{a.notationHpp}</li>
                  <li className="font-ipa">{a.notationChao}</li>
                </ul>
              </div>

              <div className="rounded-xl border border-malachite/30 bg-malachite-soft/35 p-4">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-malachite">
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>{a.firewallTitle}</span>
                </div>
                <p className="mt-2.5 text-[12px] leading-relaxed text-ink-secondary">
                  {a.firewallBody}
                </p>
              </div>
            </div>
          </section>

          <div className="atlas-divider" />

          {/* Section 4: Data Sources, Cartography & Licenses */}
          <section data-about-section="sources" className="scroll-mt-3">
            <h3 className="font-serif text-[16px] font-semibold text-ink md:text-[17px]">
              {a.sourcesTitle}
            </h3>

            <div className="mt-3 overflow-x-auto rounded-xl border border-paper-border bg-paper/65">
              <table className="w-full min-w-[540px] border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-paper-border bg-paper-warm/70 text-[11px] font-semibold text-ink-secondary">
                    <th className="px-3 py-2">{a.sourcesColLayer}</th>
                    <th className="px-3 py-2">{a.sourcesColScope}</th>
                    <th className="px-3 py-2">{a.sourcesColUpstream}</th>
                    <th className="px-3 py-2">{a.sourcesColLicense}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-paper-border/70">
                  {DATA_SOURCE_ROWS.map((row) => (
                    <tr key={row.layerEn} className="align-top">
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-ink">
                        {pickLang(lang, row.layerZh, row.layerEn)}
                      </td>
                      <td className="px-3 py-2 text-ink-secondary">
                        {pickLang(lang, row.scopeZh, row.scopeEn)}
                      </td>
                      <td className="px-3 py-2">
                        <a
                          href={row.upstreamUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-indigoAtlas underline decoration-indigoAtlas/35 underline-offset-2 transition hover:text-seal hover:decoration-seal"
                        >
                          <span>{row.upstreamLabel}</span>
                          <ExternalLink size={11} aria-hidden="true" />
                        </a>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[11px] text-ink-muted">
                        {row.license}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-paper-border bg-paper/75 p-3.5">
                <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                  <MapIcon size={13} className="text-indigoAtlas" aria-hidden="true" />
                  <span>{a.cartographyTitle}</span>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-secondary">
                  {a.cartographyBody}
                </p>
              </div>
              <div className="rounded-xl border border-paper-border bg-paper/75 p-3.5">
                <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                  <BookOpen size={13} className="text-seal" aria-hidden="true" />
                  <span>{a.typographyTitle}</span>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-secondary">
                  {a.typographyBody}
                </p>
              </div>
            </div>
          </section>

          <div className="atlas-divider" />

          {/* Section 5: Ecosystem Links & BibTeX Citation */}
          <section data-about-section="ecosystem" className="scroll-mt-3">
            <h3 className="font-serif text-[16px] font-semibold text-ink md:text-[17px]">
              {a.ecosystemTitle}
            </h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-secondary">
              {a.ecosystemIntro}
            </p>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ecosystemLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start gap-2.5 rounded-xl border border-paper-border bg-paper/75 p-3 transition-all duration-150 hover:border-indigoAtlas/40 hover:bg-paper-elevated hover:shadow-atlasSm"
                  >
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-paper-border bg-paper-elevated text-indigoAtlas transition group-hover:border-seal/30 group-hover:text-seal">
                      <Icon size={14} strokeWidth={1.9} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1 text-[12.5px] font-semibold text-ink group-hover:text-seal">
                        <span className="truncate">{item.title}</span>
                        <ExternalLink
                          size={11}
                          className="shrink-0 text-ink-muted group-hover:text-seal"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-ink-muted">
                        {item.desc}
                      </span>
                    </span>
                  </a>
                );
              })}
            </div>

            {/* BibTeX Citation Block */}
            <div className="mt-4 rounded-xl border border-paper-border bg-paper/85 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-ink">{a.citationTitle}</span>
                <button
                  type="button"
                  onClick={handleCopyBibtex}
                  className="inline-flex items-center gap-1 rounded-full border border-paper-border bg-paper-elevated px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition hover:border-seal/40 hover:text-seal"
                >
                  {copiedBib ? (
                    <>
                      <Check size={12} className="text-malachite" aria-hidden="true" />
                      <span className="text-malachite">{a.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} aria-hidden="true" />
                      <span>{a.copyBibtex}</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-paper-border/70 bg-paper-elevated px-3 py-2 font-mono text-[10.5px] leading-relaxed text-ink-secondary">
                {BIBTEX_ENTRY}
              </pre>
            </div>

            {/* Archival colophon */}
            <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-paper-border/70 pt-3 text-[11px] text-ink-muted">
              <span>{a.footerNote}</span>
              <span className="font-mono text-[10.5px]">v{manifest.version}</span>
            </footer>
          </section>
        </div>
      </section>
    </div>
  );
}

export default AboutModal;
