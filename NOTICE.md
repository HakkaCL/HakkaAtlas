# Data Sources & Attribution Notice (NOTICE)

All source code in `HakkaAtlas` is released under the [MIT License](LICENSE). Static JSON datasets under `public/data/` and cartographic geometry under `public/geo/` contain strictly objective linguistic readings, historical phonological classifications, quantitative dialectometric metrics, and public-domain map boundaries — **no copyrighted dictionary definitions, glosses, or example sentences** are included, and restricted book corpora (`tongyong`) are explicitly excluded.

## Linguistic Data Sources

| Layer | Scope | Upstream Source | License |
|---|---|---|---|
| **Standard Huiyang** | 1 variety (`huiyang`) | [`HakkaCL/to-hakka`](https://github.com/HakkaCL/to-hakka) / [`PyHakka`](https://github.com/HakkaCL/hakka) | CC BY 4.0 (HK wordlist MIT) |
| **Core Curated Varieties** | 10 varieties (Meixian, Changting, Xingning, Wuhua, Dabu, Huiyang, Huidong, Shenzhen, Hong Kong) | [`Hakka-Char-Tables`](https://github.com/HakkaCL/Hakka-Char-Tables) via `PyHakka v0.3.0` | CC BY 4.0 (HKILANG MIT) |
| **Taiwan Six Accents** | 6 varieties (`tw-sixian`, `tw-nansixian`, `tw-hailu`, `tw-dabu`, `tw-raoping`, `tw-zhaoan`) | [MOE Taiwan Hakka Dictionary](https://hakkadict.moe.edu.tw/resource_download/) (character-pronunciation pairs only) | CC BY-ND 3.0 TW |
| **Extended & Historical Varieties** | 212 varieties (incl. 42 strict islands, 16 She varieties, 4 historical strata 1860–1926) | [MCPDict](https://github.com/osfans/MCPDict) | MIT License |
| **Middle Chinese Positions & 105 Features** | 3,467 Qieyun positions, 105 features × 229 varieties, E1–E4 dialectometry, diachrony & surprisal audits | [`HakkaCL/Hakka-CLDF`](https://github.com/HakkaCL/Hakka-CLDF) (Qieyun data via [nk2028/qieyun-data](https://github.com/nk2028/qieyun-data), CLTS v4.0.2) | CC BY 4.0 / CC0 1.0 |

## Cartographic Data Sources

- **Standard China Administrative Boundaries (`public/geo/china_provinces.geojson`, `china_outline.geojson`, `china_ten_dash.geojson`)**: Compiled from Aliyun **DataV.GeoAtlas (`areas_v3`)** standard China administrative boundaries (34 provincial-level units including Hong Kong & Macau SARs, Taiwan Province with Diaoyu & Chiwei Islands, Hainan with South China Sea islands, standard national boundary, and ten-dash line).
- **Surrounding East/Southeast Asia Coastlines & Rivers (`public/geo/land.geojson`, `rivers.geojson`, `graticule.geojson`)**: Pure physical land coastlines (without international political borders) and rivers derived from [Natural Earth 1:50m Physical Vectors](https://www.naturalearthdata.com/) — **Public Domain**.
- **100% Offline Vector Architecture**: Both basemap themes (`Paper Atlas` and `Clean Plate`) render purely from bundled local GeoJSON without third-party overseas map tiles.

## Typography Attribution

- **IPA & Sinological Phonetic Typeface (`src/assets/fonts/HakkaAtlasIPA-*.woff2`)**: Subset of SIL Global's Charis 7.000 (Copyright © 1997–2025 SIL Global), licensed under the [SIL Open Font License 1.1](src/assets/fonts/OFL-Charis.txt) and renamed per OFL Reserved Font Name terms.
- **Rare CJK Extension B Glyph (`U+2028E` 𠊎 in `src/index.css`)**: Single-glyph subset of HanaMinB (© 2013 GlyphWiki Project), dual-licensed under the Hanazono Font License and SIL OFL 1.1, renamed per OFL RFN terms.
