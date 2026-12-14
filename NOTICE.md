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

- **Offline Editorial Paper Basemap (`public/geo/*.geojson`)**: Derived from [Natural Earth 1:50m Cultural & Physical Vectors](https://www.naturalearthdata.com/) (`ne_50m_land`, `ne_50m_admin_0_boundary_lines_land`, `ne_50m_admin_1_states_provinces_lines`, `ne_50m_rivers_lake_centerlines`) — **Public Domain**.
- **Optional Modern Basemap**: CARTO Voyager / Esri Light Gray Canvas & OpenStreetMap contributors (loaded only when the user toggles the Modern basemap).
