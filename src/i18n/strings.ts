/**
 * HakkaAtlas — Bilingual UI String Dictionary (Traditional Chinese / English)
 */
import type {
  AtlasMode,
  CharScope,
  CharSlot,
  DisplayScheme,
  Lang,
  MCDomain,
  RegionPresetKey,
} from "../types/atlas";

export interface UiStrings {
  localeName: string;
  brand: {
    name: string;
    subtitle: string;
    edition: string;
    credit: string;
  };
  topbar: {
    modesLabel: string;
    comparator: string;
    exportPng: string;
    exportHint: string;
    basemapLabel: string;
    basemapEditorial: string;
    basemapModern: string;
    langZh: string;
    langEn: string;
    langToggleLabel: string;
  };
  modes: Record<AtlasMode, { label: string; short: string; subtitle: string }>;
  regions: Record<RegionPresetKey, string>;
  domains: Record<"all" | MCDomain, string>;
  slots: Record<CharSlot, { label: string; short: string }>;
  schemes: Record<DisplayScheme, { label: string; hint: string }>;
  scopes: Record<CharScope, string>;
  tiers: Record<string, string>;
  subgroups: Record<string, string>;
  homelands: Record<string, string>;
  migrationRegions: Record<string, string>;
  quadrants: Record<string, string>;
  families: Record<string, string>;
  common: {
    close: string;
    reset: string;
    search: string;
    loading: string;
    noData: string;
    notRecorded: string;
    more: string;
    less: string;
    all: string;
    clear: string;
    back: string;
    pct: string;
    points: string;
    vs: string;
    and: string;
  };
  charMap: {
    title: string;
    searchLabel: string;
    searchPlaceholder: string;
    simplifiedHint: string;
    attestedCount: string;
    mcPosition: string;
    featuredTitle: string;
    slotTitle: string;
    schemeTitle: string;
    scopeTitle: string;
    toggleHistorical: string;
    toggleCoreLabels: string;
    legendTitle: string;
    legendHint: string;
    legendOther: string;
    noEntry: string;
    emptyLegend: string;
    loading: string;
    isolateHint: string;
  };
  isogloss: {
    title: string;
    searchPlaceholder: string;
    iconicTitle: string;
    catalogueTitle: string;
    stateDistribution: string;
    mcCondition: string;
    hullToggle: string;
    coreLabelsToggle: string;
    stateLegend: string;
    dominantReflex: string;
    dialectCount: string;
    noFeature: string;
    noMatch: string;
    loading: string;
    clearIsolation: string;
    iconicBadge: string;
  };
  inspector: {
    overviewTab: string;
    mcTab: string;
    biblioTab: string;
    toneTitle: string;
    focusPhylogeny: string;
    addCompare: string;
    removeCompare: string;
    compareFull: string;
    badgeStandard: string;
    badgeCore: string;
    badgeTaiwan: string;
    badgeStrictIsland: string;
    badgeDispersed: string;
    badgeShe: string;
    badgeHistorical: string;
    coordinates: string;
    diagnosticsTitle: string;
    deltaClad: string;
    deltaPhon: string;
    qClad: string;
    qPhon: string;
    kinTitle: string;
    kinClad: string;
    kinPhon: string;
    kinEmpty: string;
    islandTitle: string;
    islandSubtitle: string;
    founderRetention: string;
    contactMandarin: string;
    contactYue: string;
    contactMin: string;
    contactComposite: string;
    displacement: string;
    topHomeland: string;
    nearestHomeland: string;
    bootstrap: string;
    km: string;
    mcIconicTitle: string;
    mcNotableTitle: string;
    mcExpand: string;
    mcCollapse: string;
    support: string;
    noMc: string;
    statsTitle: string;
    charCount: string;
    wordCount: string;
    tier: string;
    license: string;
    reference: string;
    cldfId: string;
    year: string;
    location: string;
    slug: string;
    closeLabel: string;
  };
  comparator: {
    title: string;
    subtitle: string;
    maxHint: string;
    emptyTitle: string;
    emptyHint: string;
    addSuggestion: string;
    remove: string;
    matrixTitle: string;
    cladShort: string;
    phonShort: string;
    matrixEmpty: string;
    iconicTitle: string;
    noDivergence: string;
    probeTitle: string;
    probeHint: string;
    probePlaceholder: string;
    probeLoading: string;
    probeIpa: string;
    probeHpp: string;
    probeChao: string;
    missingReading: string;
    probeEmpty: string;
    pinHint: string;
    openInspector: string;
  };
  phylogeny: {
    title: string;
    subAffinity: string;
    subIslands: string;
    focalLabel: string;
    metricClad: string;
    metricPhon: string;
    topKLabel: string;
    rampClosest: string;
    rampFarthest: string;
    mdsTitle: string;
    kinTitle: string;
    strictOnly: string;
    allDispersed: string;
    migrationArcs: string;
    streamAll: string;
    homelandLegend: string;
    streamTitle: string;
    medianDisplacement: string;
    founderRetention: string;
    contactProfile: string;
    loading: string;
  };
  diachrony: {
    title: string;
    axesTitle: string;
    primarySpan: string;
    hideSensitive: string;
    familyAll: string;
    chartTitle: string;
    examplesTitle: string;
    lookupTitle: string;
    lookupPlaceholder: string;
    sigBadge: string;
    loading: string;
  };
  surprisal: {
    title: string;
    tabSubstratum: string;
    tabQa: string;
    tabScatter: string;
    searchSubstratum: string;
    searchQa: string;
    sharedReflex: string;
    mcExpected: string;
    rawCell: string;
    suggestedFix: string;
    evidence: string;
    confidenceHigh: string;
    confidenceMedium: string;
    quadrantFilterAll: string;
    loading: string;
    stratumAll: string;
    stratumNative: string;
    stratumMandarinModern: string;
    stratumMandarinHistorical: string;
    mandarinRef: string;
    histRef: string;
  };
  tooltips: {
    mapAttribution: string;
    naturalEarthCredit: string;
    mapDataCredit: string;
    coreLandmark: string;
    zoomIn: string;
    zoomOut: string;
    resetNorth: string;
    regionCamera: string;
    selected: string;
    pinned: string;
    hovered: string;
  };
  export: {
    pngTitle: string;
    pngSubtitleZh: string;
    pngSubtitleEn: string;
    exporting: string;
    exported: string;
    failed: string;
    mapSheet: string;
  };
  errors: {
    dataLoad: string;
    mapUnavailable: string;
    mapUnavailableHint: string;
  };
}

const ZH: UiStrings = {
  localeName: "繁體中文",
  brand: {
    name: "HakkaAtlas",
    subtitle: "客家方言數字地圖集",
    edition: "229 腔 · 105 中古音類 · 17,775 字",
    credit: "HakkaCL 語料庫 · DataV.GeoAtlas",
  },
  topbar: {
    modesLabel: "地圖模式",
    comparator: "對比",
    exportPng: "匯出 PNG",
    exportHint: "將目前地圖與標題圖記合成 PNG 下載",
    basemapLabel: "底圖切換",
    basemapEditorial: "紙紋輿圖",
    basemapModern: "極簡圖版",
    langZh: "繁",
    langEn: "EN",
    langToggleLabel: "切換介面語言",
  },
  modes: {
    char: { label: "字音地圖", short: "字音", subtitle: "字音對照與方音分佈" },
    isogloss: { label: "同言線", short: "同言線", subtitle: "105 項中古音類特徵分佈" },
    phylogeny: { label: "親緣與方言島", short: "親緣", subtitle: "分支距離、方言島溯源與七原鄉祖源" },
    diachrony: { label: "百年演變", short: "演變", subtitle: "1860–2024 歷時音變與詞頻擴散" },
    surprisal: { label: "驚奇度質檢", short: "質檢", subtitle: "上游勘誤、泛客異讀（含推普分層）與四象限審計" },
  },
  regions: {
    all: "全圖",
    homeland: "閩粵贛原鄉",
    meihui: "梅惠核心",
    taiwan: "臺灣六腔",
    islands: "方言島全景",
    nanyang: "南洋華南",
  },
  domains: {
    all: "全部",
    initial: "聲母",
    final: "韻母",
    coda: "韻尾",
    tone: "聲調",
    isogloss: "同言線",
  },
  slots: {
    onset: { label: "聲母", short: "聲母" },
    rhyme: { label: "韻母", short: "韻母" },
    coda: { label: "韻尾", short: "韻尾" },
    tone: { label: "聲調", short: "聲調" },
    full: { label: "完整音節", short: "全音節" },
  },
  schemes: {
    ipa: { label: "IPA", hint: "國際音標" },
    hpp: { label: "H++", hint: "客家話拼音方案" },
    ipa_value: { label: "五度調值", hint: "IPA 加註五度調值" },
  },
  scopes: {
    all: "全部現代點",
    core_taiwan: "核心+臺灣",
    islands: "僅方言島",
    she: "僅畬話",
  },
  tiers: {
    standard: "標準音",
    core: "核心精校",
    taiwan: "臺灣六腔",
    mcpdict: "語料庫方言點",
  },
  subgroups: {
    梅惠小片: "梅惠小片",
    汀州片: "汀州片",
    龍華小片: "龍華小片",
    雩信片: "雩信片",
    寧龍片: "寧龍片",
    銅桂片: "銅桂片",
    粵北片: "粵北片",
    粵西片: "粵西片",
    海陸片: "海陸片",
    方言島: "方言島",
    畲話: "畲話",
    "客家話－粵臺片－梅惠小片": "梅惠小片",
    "客家話－汀州片": "汀州片",
    "客家話－粵臺片－龍華小片": "龍華小片",
    "客家話－雩信片": "雩信片",
    "客家話－寧龍片": "寧龍片",
    "客家話－銅桂片": "銅桂片",
    "客家話－粵北片": "粵北片",
    "客家話－粵西片": "粵西片",
    "客家話－海陸片": "海陸片",
    "客家話－方言島": "方言島",
    "客家話－畲話": "畲話",
    Meihui: "梅惠小片",
    Tingzhou: "汀州片",
    Longhua: "龍華小片",
    Yuxin: "雩信片",
    Ninglong: "寧龍片",
    Tonggui: "銅桂片",
    Yuebei: "粵北片",
    Yuexi: "粵西片",
    Hailu: "海陸片",
    Island: "方言島",
    She: "畲話",
  },
  homelands: {
    meihui: "梅惠",
    longhua: "龍華",
    tingzhou: "汀州",
    yuxin: "雩信",
    ninglong: "寧龍",
    yuebei: "粵北",
    tonggui: "銅桂",
  },
  migrationRegions: {
    Sichuan_Chongqing: "川渝",
    Guangxi: "廣西",
    Taiwan: "臺灣",
    Southeast_Asia: "南洋·東南亞",
    Hainan: "海南",
    Guangdong_West_Pearl: "粵西·珠西",
    Hunan_Jiangxi_Zhejiang_Shaanxi: "湘贛浙陝",
    Guangdong_East_Enclave: "粵東飛地",
    Heartland: "閩粵贛原鄉",
    She: "畬話",
    All_targets: "全部遷徙點",
  },
  quadrants: {
    Q1_BUG: "Q1 上游勘誤",
    Q2_SUBSTRATUM: "Q2 泛客異讀",
    Q3_CONVERGENT: "Q3 趨同創新",
    Q3_LOCAL_WENBAI_OR_CONTACT: "Q3 本地文白／接觸",
    NORMAL: "常規",
  },
  families: {
    all: "全部",
    initial: "聲母",
    final: "韻母",
    coda: "韻尾",
    tone: "聲調",
    isogloss: "同言線",
  },
  common: {
    close: "關閉",
    reset: "重設",
    search: "搜尋",
    loading: "載入中…",
    noData: "暫無資料",
    notRecorded: "未收錄",
    more: "展開",
    less: "收起",
    all: "全部",
    clear: "清除",
    back: "返回",
    pct: "{pct}%",
    points: "點",
    vs: "對",
    and: "與",
  },
  charMap: {
    title: "字音檢索",
    searchLabel: "檢索漢字",
    searchPlaceholder: "輸入漢字，如「魚」或「鱼」…",
    simplifiedHint: "簡體「{simp}」→ 繁體「{trad}」",
    attestedCount: "{n} 個方言點記音",
    mcPosition: "中古音韻",
    featuredTitle: "精選字例",
    slotTitle: "音節成分",
    schemeTitle: "記音方案",
    scopeTitle: "方言範圍",
    toggleHistorical: "疊加歷史斷面 (4)",
    toggleCoreLabels: "顯示核心地標",
    legendTitle: "音類圖例",
    legendHint: "點擊隔離音類，再次點擊取消；懸停可預覽",
    legendOther: "其他 / Other",
    noEntry: "字庫未收錄此字",
    emptyLegend: "目前範圍內尚無記音資料",
    loading: "正在整理字音資料…",
    isolateHint: "已隔離：{label}",
  },
  isogloss: {
    title: "同言線與音類特徵",
    searchPlaceholder: "搜尋 105 項音類特徵…",
    iconicTitle: "標誌性特徵",
    catalogueTitle: "特徵目錄",
    stateDistribution: "現代方言狀態分佈",
    mcCondition: "中古條件",
    hullToggle: "疊加同言線區域輪廓",
    coreLabelsToggle: "顯示核心地標",
    stateLegend: "狀態圖例 · 點擊隔離",
    dominantReflex: "主流反射",
    dialectCount: "{n} 個方言點",
    noFeature: "請選擇一項音類特徵",
    noMatch: "找不到符合的特徵",
    loading: "載入音類特徵中…",
    clearIsolation: "清除隔離",
    iconicBadge: "標誌性",
  },
  inspector: {
    overviewTab: "概覽與近鄰",
    mcTab: "中古特徵",
    biblioTab: "文獻與統計",
    toneTitle: "聲調系統與五度調值",
    focusPhylogeny: "設為親緣焦點",
    addCompare: "加入對比",
    removeCompare: "移出對比",
    compareFull: "對比已滿（最多 4 個方言）",
    badgeStandard: "標準音",
    badgeCore: "核心精校",
    badgeTaiwan: "臺灣六腔",
    badgeStrictIsland: "嚴格方言島",
    badgeDispersed: "遷徙擴散點",
    badgeShe: "畬話",
    badgeHistorical: "歷史斷面",
    coordinates: "座標",
    diagnosticsTitle: "方言計量診斷",
    deltaClad: "分支 δ",
    deltaPhon: "語音 δ",
    qClad: "分支 Q 殘差",
    qPhon: "語音 Q 殘差",
    kinTitle: "最近鄰方言 Top 5",
    kinClad: "分支距離",
    kinPhon: "語音距離",
    kinEmpty: "此方言未參與現代距離矩陣",
    islandTitle: "七原鄉祖源混合",
    islandSubtitle: "以方言島溯源模型估計原鄉血統比例",
    founderRetention: "祖語保留率",
    contactMandarin: "官話接觸",
    contactYue: "粵語接觸",
    contactMin: "閩語接觸",
    contactComposite: "綜合接觸",
    displacement: "遷徙位移",
    topHomeland: "第一祖源",
    nearestHomeland: "最近原鄉",
    bootstrap: "拔靴支持度",
    km: "公里",
    mcIconicTitle: "標誌性中古音類特徵",
    mcNotableTitle: "其他中古音類特徵",
    mcExpand: "展開其餘 {n} 項",
    mcCollapse: "收起其餘特徵",
    support: "支持度",
    noMc: "尚無此方言的中古特徵資料",
    statsTitle: "語料規模與著錄",
    charCount: "字音數",
    wordCount: "詞條數",
    tier: "資料分層",
    license: "授權條款",
    reference: "文獻出處",
    cldfId: "CLDF 編號",
    year: "年份",
    location: "位置",
    slug: "方言代碼",
    closeLabel: "關閉方言資訊卡",
  },
  comparator: {
    title: "多方言對比試紙",
    subtitle: "並排比較 1–4 個客家方言點",
    maxHint: "最多 4 個方言",
    emptyTitle: "尚未釘選方言",
    emptyHint: "從地圖或方言卡加入對比，或點選下方推薦點開始。",
    addSuggestion: "添加推薦點",
    remove: "移出對比",
    matrixTitle: "兩兩方言距離",
    cladShort: "分支",
    phonShort: "語音",
    matrixEmpty: "加入第 2 個方言後即顯示兩兩距離矩陣。",
    iconicTitle: "標誌性中古特徵分歧",
    noDivergence: "所選方言在標誌性特徵上完全一致。",
    probeTitle: "多字即時對照試紙",
    probeHint: "輸入任意漢字（最多 20 字），即時對照各腔讀音",
    probePlaceholder: "輸入漢字，如：魚客飛話…",
    probeLoading: "正在讀取字音資料…",
    probeIpa: "IPA",
    probeHpp: "H++",
    probeChao: "五度調值",
    missingReading: "—",
    probeEmpty: "輸入漢字以展開對照",
    pinHint: "從地圖或檢查器加入方言以解鎖對比",
    openInspector: "點選方言名稱可檢視資訊卡",
  },
  phylogeny: {
    title: "親緣與方言島",
    subAffinity: "親緣距離場",
    subIslands: "方言島溯源 (82)",
    focalLabel: "焦點方言",
    metricClad: "96 特徵分支距離",
    metricPhon: "CLTS 語音距離",
    topKLabel: "親緣弧線數 K",
    rampClosest: "最近",
    rampFarthest: "最遠",
    mdsTitle: "二維古典 MDS 親緣空間",
    kinTitle: "最近親緣排行",
    strictOnly: "僅 42 嚴格方言島",
    allDispersed: "全部 82 遷徙擴散點",
    migrationArcs: "顯示溯源遷徙弧線",
    streamAll: "全部 11 支流",
    homelandLegend: "七原鄉",
    streamTitle: "遷徙支流摘要",
    medianDisplacement: "位移中位數",
    founderRetention: "平均祖語保留率",
    contactProfile: "接觸概況",
    loading: "載入親緣與方言島資料…",
  },
  diachrony: {
    title: "百年演變",
    axesTitle: "歷時軸線",
    primarySpan: "主要跨度",
    hideSensitive: "隱藏記音敏感項",
    familyAll: "全部音類",
    chartTitle: "音變幅度與不確定性",
    examplesTitle: "實證音變字例",
    lookupTitle: "跨時代字音檢索",
    lookupPlaceholder: "輸入漢字，如「飛」或「鱼」…",
    sigBadge: "Holm 顯著 q < 0.05",
    loading: "載入歷時演變資料…",
  },
  surprisal: {
    title: "驚奇度質檢",
    tabSubstratum: "Q2 泛客異讀 (150)",
    tabQa: "Q1 上游勘誤 (189)",
    tabScatter: "四象限散點 (500)",
    searchSubstratum: "搜尋泛客異讀（字、拼音、中古、分層）…",
    searchQa: "搜尋勘誤候選…",
    sharedReflex: "泛客共享反射",
    mcExpected: "中古預期",
    rawCell: "原始記音",
    suggestedFix: "建議修正",
    evidence: "證據摘要",
    confidenceHigh: "高信心",
    confidenceMedium: "中信心",
    quadrantFilterAll: "全部象限",
    loading: "載入驚奇度審計資料…",
    stratumAll: "全部",
    stratumNative: "固有底層",
    stratumMandarinModern: "現代推普",
    stratumMandarinHistorical: "官話／普推",
    mandarinRef: "普通話對照",
    histRef: "1860–1926 歷史文獻",
  },
  tooltips: {
    mapAttribution: "地圖資料",
    naturalEarthCredit: "邊界參考：DataV.GeoAtlas（標準行政區劃）· HakkaCL",
    mapDataCredit: "邊界參考：DataV.GeoAtlas（標準行政區劃）· HakkaCL",
    coreLandmark: "核心方言地標",
    zoomIn: "放大",
    zoomOut: "縮小",
    resetNorth: "重設正北",
    regionCamera: "區域鏡頭",
    selected: "已選取",
    pinned: "已加入對比",
    hovered: "懸停",
  },
  export: {
    pngTitle: "HakkaAtlas 地圖圖版",
    pngSubtitleZh: "客家方言數字地圖集 · HakkaCL 語料庫",
    pngSubtitleEn: "Digital Linguistic Atlas of Hakka · HakkaCL Corpus",
    exporting: "正在合成地圖圖版…",
    exported: "已匯出 PNG 圖版",
    failed: "匯出失敗，請稍後再試",
    mapSheet: "圖版",
  },
  errors: {
    dataLoad: "資料載入失敗",
    mapUnavailable: "無法啟動地圖繪製引擎",
    mapUnavailableHint: "請確認瀏覽器支援 WebGL 後重新整理頁面。",
  },
};

const EN: UiStrings = {
  localeName: "English",
  brand: {
    name: "HakkaAtlas",
    subtitle: "Digital Linguistic Atlas of Hakka",
    edition: "229 varieties · 105 MC features · 17,775 characters",
    credit: "HakkaCL Corpus · DataV.GeoAtlas",
  },
  topbar: {
    modesLabel: "Atlas modes",
    comparator: "Compare",
    exportPng: "Export PNG",
    exportHint: "Composite the current map with its title cartouche as PNG",
    basemapLabel: "Basemap",
    basemapEditorial: "Paper",
    basemapModern: "Clean",
    langZh: "繁",
    langEn: "EN",
    langToggleLabel: "Switch interface language",
  },
  modes: {
    char: { label: "Sound Map", short: "Sounds", subtitle: "Character readings and dialect reflexes" },
    isogloss: { label: "Isoglosses", short: "Isoglosses", subtitle: "105 Middle Chinese phonological features" },
    phylogeny: {
      label: "Phylogeny",
      short: "Phylogeny",
      subtitle: "Cladistic affinity, migration islands and homeland mixture",
    },
    diachrony: { label: "Diachrony", short: "Diachrony", subtitle: "1860–2024 sound change and lexical diffusion" },
    surprisal: {
      label: "Surprisal QA",
      short: "QA",
      subtitle: "Upstream anomalies, pan-Hakka irregulars (Mandarin-stratified) & audit",
    },
  },
  regions: {
    all: "Overview",
    homeland: "Min-Yue-Gan Homeland",
    meihui: "Meihui Core",
    taiwan: "Taiwan Six Accents",
    islands: "All Dialect Islands",
    nanyang: "Nanyang & South China",
  },
  domains: {
    all: "All",
    initial: "Initials",
    final: "Finals",
    coda: "Codas",
    tone: "Tones",
    isogloss: "Isogloss",
  },
  slots: {
    onset: { label: "Onset", short: "Onset" },
    rhyme: { label: "Rhyme", short: "Rhyme" },
    coda: { label: "Coda", short: "Coda" },
    tone: { label: "Tone", short: "Tone" },
    full: { label: "Full syllable", short: "Full" },
  },
  schemes: {
    ipa: { label: "IPA", hint: "International Phonetic Alphabet" },
    hpp: { label: "H++", hint: "Hakka Phonetic Plus orthography" },
    ipa_value: { label: "Chao Value", hint: "IPA with superscript five-level Chao pitch" },
  },
  scopes: {
    all: "All modern",
    core_taiwan: "Core + Taiwan",
    islands: "Strict islands",
    she: "She varieties",
  },
  tiers: {
    standard: "Standard",
    core: "Core-curated",
    taiwan: "Taiwan Six",
    mcpdict: "Corpus variety",
  },
  subgroups: {
    梅惠小片: "Meihui",
    汀州片: "Tingzhou",
    龍華小片: "Longhua",
    雩信片: "Yuxin",
    寧龍片: "Ninglong",
    銅桂片: "Tonggui",
    粵北片: "Yuebei",
    粵西片: "Yuexi",
    海陸片: "Hailu",
    方言島: "Dialect Island",
    畲話: "She",
    "客家話－粵臺片－梅惠小片": "Meihui",
    "客家話－汀州片": "Tingzhou",
    "客家話－粵臺片－龍華小片": "Longhua",
    "客家話－雩信片": "Yuxin",
    "客家話－寧龍片": "Ninglong",
    "客家話－銅桂片": "Tonggui",
    "客家話－粵北片": "Yuebei",
    "客家話－粵西片": "Yuexi",
    "客家話－海陸片": "Hailu",
    "客家話－方言島": "Dialect Island",
    "客家話－畲話": "She",
    Meihui: "Meihui",
    Tingzhou: "Tingzhou",
    Longhua: "Longhua",
    Yuxin: "Yuxin",
    Ninglong: "Ninglong",
    Tonggui: "Tonggui",
    Yuebei: "Yuebei",
    Yuexi: "Yuexi",
    Hailu: "Hailu",
    Island: "Dialect Island",
    She: "She",
  },
  homelands: {
    meihui: "Meihui",
    longhua: "Longhua",
    tingzhou: "Tingzhou",
    yuxin: "Yuxin",
    ninglong: "Ninglong",
    yuebei: "Yuebei",
    tonggui: "Tonggui",
  },
  migrationRegions: {
    Sichuan_Chongqing: "Sichuan–Chongqing",
    Guangxi: "Guangxi",
    Taiwan: "Taiwan",
    Southeast_Asia: "Southeast Asia",
    Hainan: "Hainan",
    Guangdong_West_Pearl: "West Pearl & Yuexi",
    Hunan_Jiangxi_Zhejiang_Shaanxi: "Hunan–Jiangxi–Zhejiang–Shaanxi",
    Guangdong_East_Enclave: "East Guangdong Enclave",
    Heartland: "Min-Yue-Gan Heartland",
    She: "She",
    All_targets: "All target varieties",
  },
  quadrants: {
    Q1_BUG: "Q1 Upstream Bug",
    Q2_SUBSTRATUM: "Q2 Pan-Hakka",
    Q3_CONVERGENT: "Q3 Convergent",
    Q3_LOCAL_WENBAI_OR_CONTACT: "Q3 Local Wenbai / Contact",
    NORMAL: "Normal",
  },
  families: {
    all: "All",
    initial: "Initial",
    final: "Final",
    coda: "Coda",
    tone: "Tone",
    isogloss: "Isogloss",
  },
  common: {
    close: "Close",
    reset: "Reset",
    search: "Search",
    loading: "Loading…",
    noData: "No data",
    notRecorded: "not attested",
    more: "More",
    less: "Less",
    all: "All",
    clear: "Clear",
    back: "Back",
    pct: "{pct}%",
    points: "varieties",
    vs: "vs.",
    and: "and",
  },
  charMap: {
    title: "Character Lookup",
    searchLabel: "Search Hanzi",
    searchPlaceholder: "Type a Hanzi, e.g. 魚 or 鱼…",
    simplifiedHint: "Simplified “{simp}” → Traditional “{trad}”",
    attestedCount: "{n} varieties attested",
    mcPosition: "Middle Chinese",
    featuredTitle: "Featured Specimens",
    slotTitle: "Phonological Slot",
    schemeTitle: "Display Scheme",
    scopeTitle: "Scope",
    toggleHistorical: "Overlay historical strata (4)",
    toggleCoreLabels: "Show core landmarks",
    legendTitle: "Reflex Legend",
    legendHint: "Click a reflex to isolate it; click again to clear. Hover to preview.",
    legendOther: "Other / 其他",
    noEntry: "Character not found in the index",
    emptyLegend: "No readings within this scope",
    loading: "Loading character readings…",
    isolateHint: "Isolated: {label}",
  },
  isogloss: {
    title: "Isoglosses & MC Features",
    searchPlaceholder: "Search 105 phonological features…",
    iconicTitle: "Iconic Features",
    catalogueTitle: "Feature Catalogue",
    stateDistribution: "State distribution across modern varieties",
    mcCondition: "MC condition",
    hullToggle: "Overlay isogloss convex hull",
    coreLabelsToggle: "Show core landmarks",
    stateLegend: "State legend · click to isolate",
    dominantReflex: "Dominant reflex",
    dialectCount: "{n} varieties",
    noFeature: "Select a feature to explore its distribution",
    noMatch: "No matching features",
    loading: "Loading phonological features…",
    clearIsolation: "Clear isolation",
    iconicBadge: "Iconic",
  },
  inspector: {
    overviewTab: "Overview & Kin",
    mcTab: "MC Features",
    biblioTab: "Sources & Stats",
    toneTitle: "Tone Inventory & Pitch Contours",
    focusPhylogeny: "Focus in Phylogeny",
    addCompare: "Add to compare",
    removeCompare: "Remove from compare",
    compareFull: "Comparison full (max 4 varieties)",
    badgeStandard: "Standard",
    badgeCore: "Core-curated",
    badgeTaiwan: "Taiwan Six",
    badgeStrictIsland: "Strict Island",
    badgeDispersed: "Dispersed variety",
    badgeShe: "She",
    badgeHistorical: "Historical Stratum",
    coordinates: "Coordinates",
    diagnosticsTitle: "Dialectometry diagnostics",
    deltaClad: "Cladistic δ",
    deltaPhon: "Phonetic δ",
    qClad: "Cladistic Q",
    qPhon: "Phonetic Q",
    kinTitle: "Top-5 closest varieties",
    kinClad: "Cladistic",
    kinPhon: "Phonetic",
    kinEmpty: "Not part of the modern distance matrix",
    islandTitle: "7-Homeland Ancestral Mixture",
    islandSubtitle: "Estimated homeland ancestry from the island-attribution model",
    founderRetention: "Founder retention",
    contactMandarin: "Mandarin contact",
    contactYue: "Yue contact",
    contactMin: "Min contact",
    contactComposite: "Composite contact",
    displacement: "Displacement",
    topHomeland: "Top homeland",
    nearestHomeland: "Nearest homeland",
    bootstrap: "Bootstrap support",
    km: "km",
    mcIconicTitle: "Iconic Middle Chinese features",
    mcNotableTitle: "Other Middle Chinese features",
    mcExpand: "Show remaining {n}",
    mcCollapse: "Collapse features",
    support: "Support",
    noMc: "No Middle Chinese feature data for this variety",
    statsTitle: "Corpus Profile & Attribution",
    charCount: "Characters",
    wordCount: "Words",
    tier: "Tier",
    license: "License",
    reference: "Reference",
    cldfId: "CLDF ID",
    year: "Year",
    location: "Location",
    slug: "Slug",
    closeLabel: "Close dialect inspector",
  },
  comparator: {
    title: "Dialect Comparator",
    subtitle: "Side-by-side comparison of 1–4 Hakka varieties",
    maxHint: "Up to 4 varieties",
    emptyTitle: "No varieties pinned yet",
    emptyHint: "Pin varieties from the map or inspector, or start with a suggested variety below.",
    addSuggestion: "Add a suggestion",
    remove: "Remove from compare",
    matrixTitle: "Pairwise distances",
    cladShort: "Clad.",
    phonShort: "Phon.",
    matrixEmpty: "Add a second variety to see the pairwise distance matrix.",
    iconicTitle: "Divergent iconic MC features",
    noDivergence: "Pinned varieties agree on all iconic features.",
    probeTitle: "Live Multi-Character Probe",
    probeHint: "Type any characters (up to 20) to align readings across pinned varieties",
    probePlaceholder: "Type Hanzi, e.g. 魚客飛話…",
    probeLoading: "Loading readings…",
    probeIpa: "IPA",
    probeHpp: "H++",
    probeChao: "Chao",
    missingReading: "—",
    probeEmpty: "Enter characters to build the comparison table",
    pinHint: "Pin dialects from the map or inspector to unlock comparison",
    openInspector: "Click a dialect name to open its inspector",
  },
  phylogeny: {
    title: "Phylogeny & Islands",
    subAffinity: "Focal Affinity",
    subIslands: "Island Attribution (82)",
    focalLabel: "Focal variety",
    metricClad: "96-feature cladistic",
    metricPhon: "CLTS phonetic",
    topKLabel: "Affinity arcs K",
    rampClosest: "Closest",
    rampFarthest: "Most distant",
    mdsTitle: "2-D Classical MDS Space",
    kinTitle: "Closest kin ranking",
    strictOnly: "42 strict islands only",
    allDispersed: "All 82 dispersed varieties",
    migrationArcs: "Show migration arcs",
    streamAll: "All 11 streams",
    homelandLegend: "Seven homelands",
    streamTitle: "Migration stream summary",
    medianDisplacement: "Median displacement",
    founderRetention: "Mean founder retention",
    contactProfile: "Contact profile",
    loading: "Loading phylogeny & island data…",
  },
  diachrony: {
    title: "Diachrony",
    axesTitle: "Diachronic Axes",
    primarySpan: "Primary span",
    hideSensitive: "Hide transcription-sensitive",
    familyAll: "All families",
    chartTitle: "Shift magnitude & uncertainty",
    examplesTitle: "Attested changed characters",
    lookupTitle: "Cross-era character lookup",
    lookupPlaceholder: "Type a Hanzi, e.g. 飛 or 鱼…",
    sigBadge: "Holm significant q < 0.05",
    loading: "Loading diachrony data…",
  },
  surprisal: {
    title: "Surprisal QA",
    tabSubstratum: "Q2 Pan-Hakka (150)",
    tabQa: "Q1 Upstream QA (189)",
    tabScatter: "Quadrant Scatter (500)",
    searchSubstratum: "Search pan-Hakka irregulars (char, pinyin, MC, stratum)…",
    searchQa: "Search anomaly candidates…",
    sharedReflex: "Pan-Hakka shared reflex",
    mcExpected: "MC expectation",
    rawCell: "Raw cell",
    suggestedFix: "Suggested fix",
    evidence: "Evidence",
    confidenceHigh: "High confidence",
    confidenceMedium: "Medium confidence",
    quadrantFilterAll: "All quadrants",
    loading: "Loading surprisal audit data…",
    stratumAll: "All",
    stratumNative: "Native",
    stratumMandarinModern: "Putonghua",
    stratumMandarinHistorical: "Guanhua / Mand.",
    mandarinRef: "Mandarin",
    histRef: "1860–1926 historical",
  },
  tooltips: {
    mapAttribution: "Map data",
    naturalEarthCredit: "Boundaries: DataV.GeoAtlas (Standard) · HakkaCL",
    mapDataCredit: "Boundaries: DataV.GeoAtlas (Standard) · HakkaCL",
    coreLandmark: "Core dialect landmark",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    resetNorth: "Reset north",
    regionCamera: "Regional views",
    selected: "Selected",
    pinned: "Pinned for comparison",
    hovered: "Hovered",
  },
  export: {
    pngTitle: "HakkaAtlas Map Sheet",
    pngSubtitleZh: "客家方言數字地圖集 · HakkaCL 語料庫",
    pngSubtitleEn: "Digital Linguistic Atlas of Hakka · HakkaCL Corpus",
    exporting: "Compositing map sheet…",
    exported: "PNG sheet exported",
    failed: "Export failed. Please try again.",
    mapSheet: "Map Sheet",
  },
  errors: {
    dataLoad: "Failed to load atlas data",
    mapUnavailable: "Unable to initialise the map renderer",
    mapUnavailableHint: "Please check that WebGL is enabled in your browser, then reload.",
  },
};

export const STRINGS: Record<Lang, UiStrings> = { zh: ZH, en: EN };

/** Resolve the active-language UI string dictionary. */
export function t(lang: Lang): UiStrings {
  return STRINGS[lang] ?? STRINGS.zh;
}

/** Pick a localized inline string pair. */
export function pickLang(lang: Lang, zh: string, en: string): string {
  return lang === "en" ? en : zh;
}

/** Interpolate `{key}` placeholders in a string template. */
export function fmt(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  );
}

/** Localized subgroup label (falls back gracefully to the raw label). */
export function subgroupLabel(lang: Lang, subgroup: string, subgroupEn?: string): string {
  if (lang === "en") {
    return STRINGS.en.subgroups[subgroup] ?? subgroupEn ?? subgroup;
  }
  return STRINGS.zh.subgroups[subgroup] ?? subgroup;
}
