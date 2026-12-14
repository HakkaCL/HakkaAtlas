# HakkaAtlas · 客家方言數字地圖集

**Live Atlas**: https://hakkacl.github.io/HakkaAtlas/

**Digital Linguistic Atlas of Hakka Chinese** — an offline-first, zero-backend interactive cartographic web application for Hakka dialectology and computational historical linguistics.

Built on the open factual strata of [`Hakka-CLDF`](https://github.com/HakkaCL/Hakka-CLDF) and [`PyHakka v0.3.0`](https://github.com/HakkaCL/hakka): **229 Hakka & She varieties**, **17,775 characters** (128 hash-sharded chunks), **105 Middle Chinese phonological features**, **82 migration-island ancestral attributions**, **166-year real-time diachronic trajectories (1860–2024)**, and **2-D surprisal QA & substratum audits**.

## Five Interactive Atlas Modes

1. **字音地圖 · Character Sound Map**: Instant lookup across 17,775 characters (with automatic Simplified → Traditional resolution for 3,178 keys), color-coded by phonological slot (`Onset` / `Rhyme` / `Coda` / `Tone` / `Full syllable`), display scheme (`IPA` / `H++` / `Chao five-level pitch`), interactive mineral-pigment legend isolation, and historical stratum overlay.
2. **同言線 · Middle Chinese Features & Isoglosses**: Full catalog of 105 Middle Chinese phonological features across 5 domains (`initial`, `final`, `coda`, `tone`, `isogloss`), 8 curated iconic isogloss presets (`ISO_05`, `TONE_07`, `INIT_31`, `CODA_07`, `CODA_01`, `TONE_19`, `INIT_26`, `ISO_03`), proportional state distribution bars, and optional spatial convex-hull contour overlays.
3. **親緣與方言島 · Phylogeny & Migration Islands**:
   - *Focal Dialect Affinity Field*: Select any of the 225 modern varieties to render continuous cladistic (96-feature Gower) or CLTS phonetic distance gradients, curved geodesic Top-K affinity arcs, NeighborNet `δ` / `Q`-residual diagnostics, and a map-synced 2-D classical MDS scatter plot.
   - *82 Migration Islands & Founder Attribution*: Curved homeland migration arcs color-coded by 7 ancestral Hakka clusters, filterable across 11 migration streams (`Sichuan/Chongqing`, `Guangxi`, `Taiwan`, `Hainan`, `Southeast Asia`, etc.), with 7-homeland mixture weights, founder retention, and Mandarin/Yue/Min contact metrics.
4. **百年演變 · 1860–2024 Real-Time Diachrony**: Dedicated archival split-stage exploring 3 century-scale trajectories (`A2` Xin'an–Huiyang–Hong Kong 1860–2024, `A1` Meixian–Jiaying 1900–2020, `A3` Tingzhou–Changting 1919–2023) with a Tufte dumbbell rate-shift chart (95% CIs & Holm significance badges), attested changed-character specimens, and interactive cross-era character comparison.
5. **驚奇度質檢 · Surprisal QA & Substratum Explorer**: Synchronized map and explorer for 150 pan-Hakka `Q2` irregular/substratum candidates (e.g., `拖 tʰo1` shared across 92 varieties), 189 verified `Q1` upstream MCPDict transcription anomalies (`raw → fix` diff & line citations), and a Top-500 high-peer `MC × Peer` surprisal scatter plot.

### Cross-Cutting Scholarly Tools
- **Dialect Specimen Inspector**: Slide-over card with a custom SVG **5-level Chao pitch contour staff**, Top-5 cladistic & phonetic relatives, 7-homeland island admixture bar, key MC innovations, and bibliographic citation.
- **Multi-Dialect Comparator Drawer**: Pin 1–4 varieties for live multi-character IPA/Chao/H++ side-by-side comparison, pairwise cladistic & phonetic distances, and divergent iconic MC feature diffs.
- **Offline Standard Vector Cartography + Publication PNG Export**: Bundles standard China administrative boundaries (DataV.GeoAtlas `areas_v3`: all 34 provincial units incl. Hong Kong/Macau SARs, Taiwan with Diaoyu & Chiwei Islands, Hainan with South China Sea islands, and the ten-dash line) layered seamlessly over Natural Earth 50m physical coastlines & rivers, with two 100%-offline vector styles (`紙紋輿圖 / Paper Atlas` and `極簡圖版 / Clean Plate`) and hi-res PNG cartouche export.
- **Responsive Mobile & Tablet Experience**: Dedicated mobile shell (`< 768px`) with 5-tab bottom navigation, full-bleed landing map, Apple-Maps-style peekable control & inspector bottom sheets, horizontally scrollable regional camera strip, and iOS safe-area (`100dvh`) support.

## Quick Start

```bash
npm install
npm run dev       # Local dev server (http://localhost:5173)
npm run typecheck # Strict TypeScript check
npm test          # Vitest suite (22 tests)
npm run build     # Production static build -> dist/
```

### Rebuilding Static Data

Requires sibling repositories `../hakka-cldf` and `../hakka` (with `PyHakka v0.3.0` SQLite):

```bash
python3 scripts/build_atlas_data.py
python3 scripts/verify_atlas_data.py
```

## License & Attribution

- **Source code**: [MIT License](LICENSE)
- **Bundled linguistic & cartographic data**: See [NOTICE.md](NOTICE.md) for full upstream licensing (`MIT`, `CC BY 4.0`, `CC BY-ND 3.0 TW`, `CC0` / Public Domain). Contains only objective phonological & historical-linguistic facts — no dictionary definitions, glosses, or example sentences.
