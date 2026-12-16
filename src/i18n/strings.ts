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
    about: string;
    aboutHint: string;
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
    togglePlaceLabels: string;
    legendTitle: string;
    legendHint: string;
    legendOther: string;
    noEntry: string;
    emptyLegend: string;
    loading: string;
    isolateHint: string;
    lookup: {
      tabsLabel: string;
      char: string;
      mc: string;
      sound: string;
      hint: string;
      mcTitle: string;
      mcHint: string;
      mcAny: string;
      mcInitial: string;
      mcVoicing: string;
      mcShe: string;
      mcRhyme: string;
      mcDivision: string;
      mcKaihe: string;
      mcTone: string;
      mcKaiheBlank: string;
      mcNeedFilter: string;
      mcNoMatch: string;
      mcLoading: string;
      mcLoadError: string;
      mcCount: string;
      mcMore: string;
      soundTitle: string;
      soundHint: string;
      soundDialect: string;
      soundDialectSearchPlaceholder: string;
      soundDialectNoMatch: string;
      soundQueryLabel: string;
      soundQueryPlaceholder: string;
      soundNeedFilter: string;
      soundNoMatch: string;
      soundLoading: string;
      soundLoadError: string;
      soundMatchSummary: string;
      soundGroupCount: string;
      soundMore: string;
    };
  };
  isogloss: {
    title: string;
    searchPlaceholder: string;
    iconicTitle: string;
    catalogueTitle: string;
    stateDistribution: string;
    mcCondition: string;
    hullToggle: string;
    placeLabelsToggle: string;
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
    stratumMandarinUnattested: string;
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
  about: {
    dialogLabel: string;
    eyebrow: string;
    tagline: string;
    lead: string;
    openMode: string;
    navOverview: string;
    navModes: string;
    navMethod: string;
    navSources: string;
    navEcosystem: string;
    statsTitle: string;
    statDialectsLabel: string;
    statDialectsSub: string;
    statCharsLabel: string;
    statCharsSub: string;
    statFeaturesLabel: string;
    statFeaturesSub: string;
    statIslandsLabel: string;
    statIslandsSub: string;
    statDiachronyLabel: string;
    statDiachronySub: string;
    statSurprisalLabel: string;
    statSurprisalSub: string;
    modesTitle: string;
    modesIntro: string;
    modeDescChar: string;
    modeDescIsogloss: string;
    modeDescPhylogeny: string;
    modeDescDiachrony: string;
    modeDescSurprisal: string;
    tipsTitle: string;
    tipInspector: string;
    tipComparator: string;
    tipExport: string;
    methodTitle: string;
    notationTitle: string;
    notationIpa: string;
    notationHpp: string;
    notationChao: string;
    firewallTitle: string;
    firewallBody: string;
    sourcesTitle: string;
    sourcesColLayer: string;
    sourcesColScope: string;
    sourcesColUpstream: string;
    sourcesColLicense: string;
    cartographyTitle: string;
    cartographyBody: string;
    typographyTitle: string;
    typographyBody: string;
    ecosystemTitle: string;
    ecosystemIntro: string;
    linkAtlasRepo: string;
    linkAtlasRepoDesc: string;
    linkCldf: string;
    linkCldfDesc: string;
    linkHakka: string;
    linkHakkaDesc: string;
    linkImeWeb: string;
    linkImeWebDesc: string;
    linkReport: string;
    linkReportDesc: string;
    linkOrg: string;
    linkOrgDesc: string;
    citationTitle: string;
    copyBibtex: string;
    copied: string;
    footerNote: string;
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
    about: "關於",
    aboutHint: "關於 HakkaAtlas：資料來源、方法說明與開源生態",
  },
  modes: {
    char: { label: "字音地圖", short: "字音", subtitle: "字音對照與方音分佈" },
    isogloss: { label: "同言線", short: "同言線", subtitle: "105 項中古音類特徵分佈" },
    phylogeny: { label: "親緣與方言島", short: "親緣", subtitle: "分支距離、方言島溯源與 NNLS 祖源混合" },
    diachrony: { label: "百年演變", short: "演變", subtitle: "1860–2024 歷時音變與詞頻擴散" },
    surprisal: { label: "驚奇度質檢", short: "質檢", subtitle: "上游勘誤、泛客異讀（含普通話來源分層）與四象限審計" },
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
    togglePlaceLabels: "顯示字音",
    legendTitle: "音類圖例",
    legendHint: "點擊隔離音類，再次點擊取消；懸停可預覽",
    legendOther: "其他 / Other",
    noEntry: "字庫未收錄此字",
    emptyLegend: "目前範圍內尚無記音資料",
    loading: "正在整理字音資料…",
    isolateHint: "已隔離：{label}",
    lookup: {
      tabsLabel: "查字方式",
      char: "漢字",
      mc: "中古地位",
      sound: "同音字",
      hint: "點字即在地圖上定位；切回「漢字」可看字音詳情。",
      mcTitle: "按中古音地位查字",
      mcHint: "可組合多項條件；結果按方言覆蓋數排序。",
      mcAny: "不限",
      mcInitial: "聲母",
      mcVoicing: "清濁",
      mcShe: "韻攝",
      mcRhyme: "韻目",
      mcDivision: "等",
      mcKaihe: "開合",
      mcTone: "聲調",
      mcKaiheBlank: "未分",
      mcNeedFilter: "請至少選擇一項中古條件",
      mcNoMatch: "沒有符合條件的字",
      mcLoading: "正在載入中古地位索引…",
      mcLoadError: "中古地位索引載入失敗",
      mcCount: "共 {n} 字",
      mcMore: "顯示更多（餘 {n} 字）",
      soundTitle: "單方言同音字",
      soundHint: "選一個方言點，輸入 IPA 或 H++ 音節（精確優先，找不到再作包含比對），或按聲韻調篩選。",
      soundDialect: "方言點",
      soundDialectSearchPlaceholder: "輸入名稱、代碼或地點篩選…",
      soundDialectNoMatch: "找不到符合的方言點",
      soundQueryLabel: "音節（IPA 或 H++）",
      soundQueryPlaceholder: "輸入音節，如 ŋi2 或 ngi2…",
      soundNeedFilter: "輸入音節或選擇聲韻調條件",
      soundNoMatch: "此方言沒有符合的音節",
      soundLoading: "正在載入同音字索引…",
      soundLoadError: "同音字索引載入失敗",
      soundMatchSummary: "符合 {groups} 個音節 · {chars} 字",
      soundGroupCount: "{n} 字",
      soundMore: "顯示更多音節（餘 {n} 組）",
    },
  },
  isogloss: {
    title: "同言線與音類特徵",
    searchPlaceholder: "搜尋 105 項音類特徵…",
    iconicTitle: "標誌性特徵",
    catalogueTitle: "特徵目錄",
    stateDistribution: "現代方言狀態分佈",
    mcCondition: "中古條件",
    hullToggle: "疊加同言線區域輪廓",
    placeLabelsToggle: "顯示地名",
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
    deltaClad: "分支 δ（Holland）",
    deltaPhon: "語音 δ（Holland）",
    qClad: "分支 Q 殘差（Gray）",
    qPhon: "語音 Q 殘差（Gray）",
    kinTitle: "最近鄰方言 Top 5",
    kinClad: "分支距離",
    kinPhon: "語音距離",
    kinEmpty: "此方言未參與現代距離矩陣",
    islandTitle: "NNLS 祖源混合（7 成分）",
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
    homelandLegend: "NNLS 祖源成分",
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
    stratumMandarinUnattested: "歷史未見",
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
  about: {
    dialogLabel: "關於 HakkaAtlas 客家方言數字地圖集",
    eyebrow: "HakkaCL 開源方言計量基礎設施",
    tagline: "全離線、免後端的客家話與畬話互動數字地圖集",
    lead: "HakkaAtlas 基於開放授權的 Hakka-CLDF 比較數據集與 PyHakka 音韻引擎編譯而成，將橫跨閩粵贛原鄉、臺灣、川渝、廣西、海南與東南亞的 229 個客家與畬話方言點（含 1860–1926 歷史文獻斷面）濃縮為可即時檢索、對比與匯出的互動輿圖，面向客家母語者、學習者與歷史語言學研究者。",
    openMode: "前往探索",
    navOverview: "概覽",
    navModes: "五大模式",
    navMethod: "記音與方法",
    navSources: "資料與授權",
    navEcosystem: "生態與引用",
    statsTitle: "語料規模",
    statDialectsLabel: "方言點",
    statDialectsSub: "{modern} 現代點＋{hist} 歷史斷面（含 16 畬話、42 嚴格方言島）",
    statCharsLabel: "漢字音庫",
    statCharsSub: "{shards} 靜態分片按需載入，內置簡繁橋接",
    statFeaturesLabel: "中古音類特徵",
    statFeaturesSub: "《廣韻》聲母、韻母、韻尾、聲調與標誌性同言線",
    statIslandsLabel: "方言島溯源",
    statIslandsSub: "7 成分 NNLS 祖源混合（6 個 Top-1）、祖語保留與官／粵／閩接觸",
    statDiachronyLabel: "歷時音變檢驗",
    statDiachronySub: "新安、梅縣、汀州三條 1860–2024 跨世紀實時軸線",
    statSurprisalLabel: "質檢與異讀",
    statSurprisalSub: "{qa} 條上游勘誤候選＋{sub} 條泛客異讀（含普通話四層自動來源分層）",
    modesTitle: "五大探索模式",
    modesIntro: "點選任一模式卡片即可直接切換至對應地圖視圖，所有狀態均寫入網址雜湊，方便分享或引用特定視角。",
    modeDescChar: "輸入簡繁漢字即時查詢全區讀音，可按聲母、韻母、韻尾、聲調或完整音節著色，支援 H++、IPA 與五度調值切換、圖例點選隔離及疊加 1860–1926 四個歷史斷面。",
    modeDescIsogloss: "檢視 105 項中古音類演變分佈（含古全濁送氣、曉匣合口、泥來分合、入聲韻尾等 8 項標誌性預設），可疊加同言線凸包輪廓並查看各狀態支持比例。",
    modeDescPhylogeny: "任選 225 個現代點繪製 96 項分支特徵或 CLTS 語音距離漸層場、Top-K 親緣弧線與二維 MDS；另可切換 82 個方言島檢視 7 個 NNLS 祖源成分（6 個曾獲 Top-1）的比例與接觸生態。",
    modeDescDiachrony: "在嚴格非合併的新安—惠陽—香港（1860–2024）、梅縣（1900–2020）與汀州—長汀（1919–2023）三條軸線上，檢驗百年實時音變與雙向詞頻擴散。",
    modeDescSurprisal: "以「中古音 × 鄰點共識」二維驚奇度模型檢視 150 條經 o/ɔ 記音歸一並剔除簡繁衝突歧義字的泛客非常規異讀（自動來源假設分為 43 條固有底層、16 條現代推普與 91 條官話共向俗讀，另有 0 條歷史文獻未見隔離項）及 189 條經逐行核驗、涵蓋 66 個上游 TSV 檔的 MCPDict 候選勘誤。",
    tipsTitle: "互動小貼士",
    tipInspector: "點擊地圖上任意方言點，即可展開詳情面板檢視 SVG 五度聲調曲線、計量診斷、中古特徵與最近鄰 Top 5。",
    tipComparator: "在詳情面板或頂欄「對比」中釘選最多 4 個方言點，即可展開對比試紙，輸入任意漢字即時並排比對讀音與兩兩距離。",
    tipExport: "頂欄可隨時切換「紙紋輿圖」與「極簡圖版」兩種全離線矢量底圖，並一鍵合成高解析度出版級 PNG 圖版。",
    methodTitle: "記音方案與版權防火牆",
    notationTitle: "三套同步記音方案",
    notationIpa: "IPA（國際音標）：以 CLTS 4.0.2 BIPA 規範化並由自託管 SIL Charis 7.000 子集字型渲染，完整支援 ŋ̍、m̩、ã、ɿ、ʅ、ȵ 等漢語方言音標與附加符號定位。",
    notationHpp: "H++（擴展客家語拼音）：HakkaCL 跨腔統一音位拼寫，透過 PyHakka 為全部 212 個 MCPDict 方言點自動推導（覆蓋率 99.997%），方便日常查讀與輸入法銜接。",
    notationChao: "五度調值（Chao Value）：嚴格解耦歷史調類編號（1–8）與趙元任五度調值上標（如 ⁴⁴ / ¹¹ / ³¹ / ⁵³），避免不同田調體例混算。",
    firewallTitle: "純事實版權防火牆",
    firewallBody: "本站全部靜態數據均嚴格遵守「僅事實、零版權散文」原則：僅包含客觀字音讀法、中古音韻分類與計算所得之方言計量指標，不含任何受版權保護辭書的釋義、普通話對譯或例句，亦不載入受限書目詞表。",
    sourcesTitle: "資料來源、底圖與授權",
    sourcesColLayer: "資料分層",
    sourcesColScope: "涵蓋規模",
    sourcesColUpstream: "上游來源",
    sourcesColLicense: "授權",
    cartographyTitle: "全離線標準底圖",
    cartographyBody: "中國行政區劃（省界、港澳、臺灣含釣魚島與赤尾嶼、海南及南海諸島與十段線）由阿里雲 DataV.GeoAtlas（areas_v3）編譯；周邊純自然海岸線與水系源自 Natural Earth 1:50m（Public Domain）。全程零外部瓦片請求，海內外皆可高速瀏覽。",
    typographyTitle: "字型與程式碼授權",
    typographyBody: "程式碼採 MIT License 開源；音標字型 HakkaAtlas IPA 改製自 SIL Global Charis 7.000（SIL OFL 1.1），擴展 B 區「𠊎」（U+2028E）字形子集源自 HanaMinB（SIL OFL 1.1）。",
    ecosystemTitle: "HakkaCL 開源生態與參與",
    ecosystemIntro: "HakkaAtlas 是客家話計算語言學工作組（HakkaCL）開源工具鏈的一部分。歡迎指出字音錯漏、補充地方異讀，或一起參與客家話語料與語音建設。",
    linkAtlasRepo: "HakkaAtlas 原始碼",
    linkAtlasRepoDesc: "檢視前端架構、資料編譯腳本與完整 NOTICE 授權說明",
    linkCldf: "Hakka-CLDF (v0.1.0)",
    linkCldfDesc: "231 開放授權方言點 CLDF 1.2 比較數據集與 E1–E4 計量流水線",
    linkHakka: "PyHakka / hakka",
    linkHakkaDesc: "多腔 G2P、音標互轉、連讀變調與純標準庫計量工具庫（Python / JS / Rust）",
    linkImeWeb: "客家話網頁輸入法",
    linkImeWebDesc: "rime-hakka-web 免安裝十腔線上試打，直接體驗擴展客拼整句輸入",
    linkReport: "回報字音錯誤／補充異讀",
    linkReportDesc: "發現某方言點讀音有誤或缺漏？在 GitHub 開啟 Issue 協助校訂",
    linkOrg: "HakkaCL 組織主頁",
    linkOrgDesc: "瀏覽全部客家話字表、詞表、《切韻》推導與 Rime 輸入法專案",
    citationTitle: "學術引用（BibTeX）",
    copyBibtex: "複製 BibTeX",
    copied: "已複製",
    footerNote: "HakkaAtlas · 客家話計算語言學工作組（HakkaCL）· MIT License",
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
    about: "About",
    aboutHint: "About HakkaAtlas: data sources, methodology, and open ecosystem",
  },
  modes: {
    char: { label: "Sound Map", short: "Sounds", subtitle: "Character readings and dialect reflexes" },
    isogloss: { label: "Isoglosses", short: "Isoglosses", subtitle: "105 Middle Chinese phonological features" },
    phylogeny: {
      label: "Phylogeny",
      short: "Phylogeny",
      subtitle: "Cladistic affinity, migration islands and NNLS admixture",
    },
    diachrony: { label: "Diachrony", short: "Diachrony", subtitle: "1860–2024 sound change and lexical diffusion" },
    surprisal: {
      label: "Surprisal QA",
      short: "QA",
      subtitle: "Upstream anomalies, pan-Hakka irregulars (Mandarin source-stratified) & audit",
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
    togglePlaceLabels: "Show readings",
    legendTitle: "Reflex Legend",
    legendHint: "Click a reflex to isolate it; click again to clear. Hover to preview.",
    legendOther: "Other / 其他",
    noEntry: "Character not found in the index",
    emptyLegend: "No readings within this scope",
    loading: "Loading character readings…",
    isolateHint: "Isolated: {label}",
    lookup: {
      tabsLabel: "Lookup mode",
      char: "Hanzi",
      mc: "MC position",
      sound: "Homophones",
      hint: "Pick a character to locate it on the map; switch back to Hanzi for its full reading detail.",
      mcTitle: "Find characters by Middle Chinese position",
      mcHint: "Combine any of the conditions; results are sorted by dialect coverage.",
      mcAny: "Any",
      mcInitial: "Initial",
      mcVoicing: "Voicing",
      mcShe: "Rhyme group",
      mcRhyme: "Rhyme",
      mcDivision: "Division",
      mcKaihe: "Kaihe",
      mcTone: "Tone",
      mcKaiheBlank: "Unspecified",
      mcNeedFilter: "Pick at least one Middle Chinese condition",
      mcNoMatch: "No characters match these conditions",
      mcLoading: "Loading the Middle Chinese index…",
      mcLoadError: "Could not load the Middle Chinese index",
      mcCount: "{n} characters",
      mcMore: "Show more ({n} remaining)",
      soundTitle: "Homophones in one variety",
      soundHint: "Choose a variety, then type an IPA or H++ syllable (exact match first, substring fallback), or filter by onset/rhyme/tone.",
      soundDialect: "Variety",
      soundDialectSearchPlaceholder: "Filter by name, slug, or place…",
      soundDialectNoMatch: "No matching varieties",
      soundQueryLabel: "Syllable (IPA or H++)",
      soundQueryPlaceholder: "Type a syllable, e.g. ŋi2 or ngi2…",
      soundNeedFilter: "Type a syllable or choose an onset/rhyme/tone filter",
      soundNoMatch: "No matching syllables in this variety",
      soundLoading: "Loading the homophone index…",
      soundLoadError: "Could not load the homophone index",
      soundMatchSummary: "{groups} syllables · {chars} characters",
      soundGroupCount: "{n} characters",
      soundMore: "Show more syllables ({n} remaining)",
    },
  },
  isogloss: {
    title: "Isoglosses & MC Features",
    searchPlaceholder: "Search 105 phonological features…",
    iconicTitle: "Iconic Features",
    catalogueTitle: "Feature Catalogue",
    stateDistribution: "State distribution across modern varieties",
    mcCondition: "MC condition",
    hullToggle: "Overlay isogloss convex hull",
    placeLabelsToggle: "Show place names",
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
    deltaClad: "Cladistic δ (Holland)",
    deltaPhon: "Phonetic δ (Holland)",
    qClad: "Cladistic Q-residual (Gray)",
    qPhon: "Phonetic Q-residual (Gray)",
    kinTitle: "Top-5 closest varieties",
    kinClad: "Cladistic",
    kinPhon: "Phonetic",
    kinEmpty: "Not part of the modern distance matrix",
    islandTitle: "NNLS Ancestral Mixture (7 components)",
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
    homelandLegend: "NNLS admixture components",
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
    stratumMandarinUnattested: "Unattested",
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
  about: {
    dialogLabel: "About HakkaAtlas — Digital Linguistic Atlas of Hakka",
    eyebrow: "HakkaCL Open Dialectology Infrastructure",
    tagline: "Offline-First Interactive Digital Linguistic Atlas of Hakka & She",
    lead: "Compiled from the open-license Hakka-CLDF comparative dataset and the PyHakka phonology engine, HakkaAtlas maps 229 Hakka and She varieties across the Min–Yue–Gan heartland, Taiwan, Sichuan–Chongqing, Guangxi, Hainan, and Southeast Asia (including 1860–1926 historical records) for speakers, learners, and historical linguists.",
    openMode: "Explore",
    navOverview: "Overview",
    navModes: "5 Modes",
    navMethod: "Notation",
    navSources: "Sources",
    navEcosystem: "Ecosystem",
    statsTitle: "Atlas Coverage",
    statDialectsLabel: "Varieties",
    statDialectsSub: "{modern} modern + {hist} historical (16 She, 42 strict islands)",
    statCharsLabel: "Characters",
    statCharsSub: "{shards} static on-demand shards with built-in Simp/Trad bridge",
    statFeaturesLabel: "MC Features",
    statFeaturesSub: "Guangyun initials, finals, codas, tones & iconic isoglosses",
    statIslandsLabel: "Migration Islands",
    statIslandsSub: "7-component NNLS admixture (6 top-1 homelands), founder retention & contact indices",
    statDiachronyLabel: "Diachronic Tests",
    statDiachronySub: "3 non-pooled 1860–2024 real-time axes (Xin'an, Meixian, Tingzhou)",
    statSurprisalLabel: "QA & Irregulars",
    statSurprisalSub: "{qa} line-verified upstream fixes + {sub} four-way Mandarin-stratified Q2 forms",
    modesTitle: "Five Exploration Modes",
    modesIntro: "Click any card below to jump straight into that mode. Every view syncs to the URL hash so you can bookmark or share exact plates.",
    modeDescChar: "Look up 17,775 characters (Simplified or Traditional), color varieties by onset, rhyme, coda, tone, or full syllable, switch between H++, IPA, and Chao pitch values, isolate reflexes via the legend, and overlay 1860–1926 historical strata.",
    modeDescIsogloss: "Inspect 105 Middle Chinese phonological innovations (including 8 iconic presets such as voiced-obstruent aspiration, n/l merger, and stop-coda retention) with state proportion bars and optional convex-hull contours.",
    modeDescPhylogeny: "Pick any of 225 modern varieties to map 96-feature cladistic or CLTS phonetic distance fields, Top-K affinity arcs, and linked 2-D MDS; or switch to 82 migration islands to inspect 7-component NNLS ancestry weights (6 top-1 homelands) and contact ecology.",
    modeDescDiachrony: "Track 164 years of real-time sound change and bidirectional lexical diffusion across three strictly non-pooled longitudinal axes: Xin'an–Huiyang–HK (1860–2024), Meixian (1900–2020), and Tingzhou–Changting (1919–2023).",
    modeDescSurprisal: "Explore 150 pan-Hakka non-Guangyun readings after o/ɔ canonicalization and removal of ambiguous Simplified-to-Traditional collision glyphs (automated source hypotheses: 43 native/archaic, 16 modern Putonghua, 91 historical Guanhua-aligned, and 0 quarantined historically unattested items), alongside 189 line-verified MCPDict correction candidates across 66 upstream TSV files.",
    tipsTitle: "Interactive Tips",
    tipInspector: "Click any dot on the map to open the Dialect Inspector with an SVG five-level tone contour chart, dialectometric diagnostics, Middle Chinese profile, and Top-5 nearest kin.",
    tipComparator: "Pin up to 4 varieties from the Inspector or Top Bar to open the side-by-side Comparator for pairwise distance matrices, iconic divergences, and live multi-character reading probes.",
    tipExport: "Toggle between the warm Paper Atlas and Clean Plate offline basemaps anytime, and export publication-ready high-resolution PNG map sheets in one click.",
    methodTitle: "Transcription Schemes & Copyright Firewall",
    notationTitle: "Three Synchronized Schemes",
    notationIpa: "IPA: Standardized to CLTS 4.0.2 BIPA and rendered with a self-hosted SIL Charis 7.000 subset preserving full OpenType mark anchoring for Sinological symbols (ŋ̍, m̩, ã, ɿ, ʅ, ȵ).",
    notationHpp: "H++ (Hakka Pinyin Plus): Unified cross-dialect phonemic orthography automatically derived via PyHakka across all 212 MCPDict varieties (99.997% coverage) for everyday reading and IME interoperability.",
    notationChao: "Chao Five-Level Pitch: Strictly decouples historical tone categories (1–8) from superscript five-level pitch values (e.g., ⁴⁴ / ¹¹ / ³¹ / ⁵³) to avoid mixing incompatible fieldwork conventions.",
    firewallTitle: "Factual-Only Copyright Firewall",
    firewallBody: "All bundled static datasets enforce a strict factual-only policy: only objective character pronunciations, historical phonological classifications, and computed dialectometric metrics are included—zero copyrighted dictionary definitions, prose glosses, example sentences, or restricted lexical compilations.",
    sourcesTitle: "Data Sources, Cartography & Licenses",
    sourcesColLayer: "Layer",
    sourcesColScope: "Scope",
    sourcesColUpstream: "Upstream Source",
    sourcesColLicense: "License",
    cartographyTitle: "100% Offline Vector Basemap",
    cartographyBody: "Standard China administrative boundaries (provinces, Hong Kong & Macau SARs, Taiwan incl. Diaoyu & Chiwei Islands, Hainan & South China Sea islands, and ten-dash line) are compiled from DataV.GeoAtlas (areas_v3); surrounding physical coastlines and rivers derive from Natural Earth 1:50m (Public Domain). Zero external tile requests.",
    typographyTitle: "Code & Typography Licenses",
    typographyBody: "Application source code is MIT-licensed. The bundled HakkaAtlas IPA font is subsetted from SIL Global Charis 7.000 (SIL OFL 1.1), and the CJK Ext-B glyph 𠊎 (U+2028E) is subsetted from HanaMinB (SIL OFL 1.1).",
    ecosystemTitle: "HakkaCL Ecosystem & Contributions",
    ecosystemIntro: "HakkaAtlas is part of the Hakka Computational Linguistics (HakkaCL) open-source ecosystem. Contributions, pronunciation corrections, and fieldwork feedback are warmly welcome.",
    linkAtlasRepo: "HakkaAtlas Repository",
    linkAtlasRepoDesc: "Browse frontend code, static data compilers, and full NOTICE attributions",
    linkCldf: "Hakka-CLDF (v0.1.0)",
    linkCldfDesc: "Open 231-variety CLDF 1.2 comparative dataset and deterministic E1–E4 pipelines",
    linkHakka: "PyHakka / hakka",
    linkHakkaDesc: "Multi-dialect G2P, romanization conversion, tone sandhi & dialectometry (Python / JS / Rust)",
    linkImeWeb: "Hakka Web IME",
    linkImeWebDesc: "Try rime-hakka-web online across 10 Hakka dialects with zero installation",
    linkReport: "Report an Error / Submit Variant",
    linkReportDesc: "Spot a misrecorded pronunciation or missing variant? Open a GitHub issue to help refine the atlas",
    linkOrg: "HakkaCL Organization",
    linkOrgDesc: "Explore all open Hakka character/word tables, Qieyun derivers, and Rime schemas",
    citationTitle: "Academic Citation (BibTeX)",
    copyBibtex: "Copy BibTeX",
    copied: "Copied",
    footerNote: "HakkaAtlas · Hakka Computational Linguistics (HakkaCL) · MIT License",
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
