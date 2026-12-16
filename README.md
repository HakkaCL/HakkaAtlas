# 客家方言數字地圖集｜HakkaAtlas

[![Deploy Pages](https://github.com/HakkaCL/HakkaAtlas/actions/workflows/deploy.yml/badge.svg)](https://github.com/HakkaCL/HakkaAtlas/actions/workflows/deploy.yml)

An offline-first, zero-backend interactive digital linguistic atlas of Hakka
Chinese across **229 varieties**, **17,775 characters**, **105 Middle Chinese
features**, **82 migration islands**, and **166 years of real-time diachrony
(1860–2024)**.

以純前端靜態方式運行的客家方言互動數字地圖集，基於
[`HakkaCL/Hakka-CLDF`](https://github.com/HakkaCL/Hakka-CLDF) 與
[`HakkaCL/hakka`](https://github.com/HakkaCL/hakka)（`PyHakka v0.3+`）編譯構建。
內置全離線標準中國行政區劃矢量底圖與自託管 SIL Charis 7.000 國際音標字型，免後端、免第三方瓦片即可在桌面與手機瀏覽器流暢探索 229 個客家與畬話方言點。

**線上地圖：** https://hakkacl.github.io/HakkaAtlas/

---

## 功能

- **字音地圖（Character Sound Map）**：即時檢索 17,775 個漢字（內置 3,178 組簡繁橋接），按聲母／韻母／韻尾／聲調／完整音節著色分群；記音方案以 `H++` 為預設並置於首選（透過 `PyHakka` 為全部 212 個 MCPDict 方言點自動推導，覆蓋率 99.997%），另可切換 `IPA` 與五度調值，並支援圖例點選隔離與 4 個歷史文獻斷面（1860–1926）疊加。
- **反向查字（Reverse Lookup）**：在字音地圖面板切換「中古地位」或「同音字」查字——前者可按聲母／清濁／韻攝／韻目／等／開合／聲調組合篩選，後者先選定單一方言點再以 IPA／H++ 音節或聲韻調條件查同音字；結果按方言覆蓋數排序、可直接點字定位；方言點選擇支援輸入名稱、代碼或地點即時篩選，方言詳情面板的讀音旁亦可一鍵跳轉同音字。
- **同言線（Middle Chinese Isoglosses）**：瀏覽 105 項中古音類演變特徵（聲母／韻母／韻尾／聲調／同言線 5 大範疇、8 項標誌性預設特徵），提供狀態比例條與同言線凸包輪廓疊加。
- **親緣與方言島（Phylogeny & Migration Islands）**：任選 225 個現代方言點繪製 96 特徵分支距離或 CLTS 音韻距離漸層場、Top-K 親緣弧線與聯動 2-D MDS 散點圖；另可切換 82 個方言島與遷徙擴散點，檢視 7 個 NNLS 祖源成分（6 個曾獲 Top-1）的混合比例、祖語保留率與官／粵／閩接觸指標。
- **百年演變（1860–2024 Diachrony）**：對照新安—惠陽—香港（1860–2024）、梅縣—嘉應（1900–2020）、汀州—長汀（1919–2023）三條跨世紀軸線共 459 項音變檢驗（95% 置信區間與 Holm 顯著性標記）、詞頻擴散回歸與跨時代單字實例比較。
- **驚奇度質檢（Surprisal QA & Mandarin Stratification）**：檢視 150 條泛客偏離中古之共享異讀，經 `o/ɔ` 記音歸一並剔除 75 個簡繁衝突歧義字形後，以四向自動來源假設分層——43 條泛客固有異讀／古層底層（如 `爸 pa1`、`蚊 mun1`、`母 mu1`、`梯 tʰoi1`）、16 條現代推普滲透候選（該字見於 1860–1926 文獻但僅錄非普通話／規律對應讀音，此異讀僅與現代普通話同向，如 `謎 mi2`、`礦 kʰoŋ5`、`闖 tsʰoŋ3`、`拼 pʰin1`）、91 條官話／通語共向俗讀（1860–1926 已見並受推普強化，如 `拖 tʰo1`、`打 ta3`、`缸 koŋ1`、`摸 mo1`）與 0 條歷史文獻未見之普通話同向隔離項；另提供 189 條經逐行核驗、遍及 66 個上游 TSV 檔的 MCPDict 上游錯錄修正對照與 Top-500「中古音 × 鄰點」二維驚奇度散點圖。
- **方言詳情面板與多點對比**：點選任一方言點展開 SVG 五度調值曲線圖、計量診斷與最近鄰 Top 5；可釘選 1–4 個方言點並排對照任意漢字讀音、兩兩距離與標誌性中古特徵分歧。
- **重疊方言點分層優先**：同一座標上的方言點按資料分層排序（標準音 > 核心精校 > 臺灣六腔 > MCPDict 語料庫點），大埔百侯等精校點會優先繪製、優先回應懸停與點選，避免被同座的 MCPDict 點遮蓋或誤點。
- **預設點位標註**：字音地圖在每個方言點顯示當地字音（跟隨當前記音方案，預設 `H++`；缺 `H++` 時回退 `IPA`），同言線、親緣與驚奇度模式則顯示方言點地名。標註以 MapLibre symbol 圖層隨縮放自動避讓並優先保留精校點；可用地圖右下角按鈕或面板的「顯示字音」／「顯示地名」切換，並同步保留在 PNG 匯出中。
- **離線標準矢量底圖與出版級匯出**：底圖由 DataV.GeoAtlas（`areas_v3` 標準中國省界、港澳、臺灣含釣魚島與赤尾嶼、海南及南海諸島與十段線）疊加 Natural Earth 50m 純自然海岸線與水系離線繪製，支援「紙紋輿圖」與「極簡圖版」雙主題切換與高解析度 PNG 匯出。
- **專業 IPA 排版與手機端適配**：自託管 SIL Charis 7.000 子集（完整保留 `GPOS kern/mark/mkmk` 定位，精準對齊 `ŋ̍`、`m̩`、`ã`、`t͡s` 與漢語方言音標 `ɿ ʅ ʮ ʯ ȵ ȶ`）；手機端提供底部五分頁導覽、雙高度展開面板與吸頂頁籤。

---

## 專案結構

```text
HakkaAtlas/
  src/
    App.tsx                # 主狀態與五模式地圖協調
    components/
      AtlasMap.tsx         # MapLibre 離線標準矢量地圖、弧線、凸包與浮窗
      DialectInspector.tsx # 方言詳情面板（含手機雙高度與吸頂頁籤）
      ComparatorDrawer.tsx # 多方言並排試紙與距離對比抽屜
      AboutModal.tsx       # 關於與方法／來源／生態介紹視窗（支援 #about=1）
      modes/               # 字音／同言線／親緣與方言島／百年演變／驚奇度五模式面板
      viz/                 # 五度聲調圖、MDS、百年啞鈴圖、驚奇度散點圖等 SVG 組件
    assets/fonts/          # 自託管 SIL Charis 7.000 IPA WOFF2 子集與 OFL 授權
    data/loader.ts         # 128 分片字音按需載入器
    __tests__/             # Vitest 單元測試（59 項）
  public/
    data/                  # 靜態編譯 JSON 與 128 個字音分片
    geo/                   # 離線標準中國行政區劃與自然地貌 GeoJSON
  scripts/
    build_atlas_data.py    # 由 Hakka-CLDF + PyHakka 編譯靜態數據與 H++ 推導
    build_lookup_indexes.py # 由字音分片生成中古地位與同音字反查索引
    build_basemap_geo.py   # 編譯離線標準底圖 GeoJSON
    verify_atlas_data.py   # 148 萬項數據一致性與隱私校驗器
```

---

## 本機開發

需要 Node.js 20+（若需重建靜態數據則另需 Python 3.10+ 與相鄰倉庫 `../hakka-cldf`、`../hakka`）：

```bash
npm install
npm run dev       # 本機開發伺服器（http://localhost:5173）
npm run typecheck # TypeScript 嚴格類型檢查
npm test          # Vitest 測試套件（59 項）
npm run build     # 生產靜態打包 -> dist/
```

重建靜態數據與完整性校驗：

```bash
python3 scripts/build_atlas_data.py
python3 scripts/verify_atlas_data.py
```

若 WP4 實驗資料位於獨立論文倉庫，可另指定 `--wp4-dir`（省略時預設為 `<cldf-dir>/data/wp4`）：

```bash
python3 scripts/build_atlas_data.py \
  --cldf-dir ../hakka-cldf \
  --wp4-dir ../hakka-cldf-paper/data/wp4 \
  --sqlite-path ../hakka/python/src/pyhakka/data/hakka.sqlite3
```

---

## 授權與資料來源

- **程式碼**：[MIT License](LICENSE)。
- **語言數據、底圖與字型授權**：詳見 [NOTICE.md](NOTICE.md)（涵蓋 `MIT`、`CC BY 4.0`、`CC BY-ND 3.0 TW`、`CC0`、Public Domain 與 SIL OFL 1.1）。本倉庫僅包含客觀語音與音韻演變事實，不含任何版權詞典釋義或例句。
