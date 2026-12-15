/**
 * HakkaAtlas — Cartographic Geometry, Camera Presets, Watermarks & PNG Export
 */
import type { Lang, RegionPresetKey } from "../types/atlas";

/* ------------------------------------------------------------------ */
/*  Camera presets                                                     */
/* ------------------------------------------------------------------ */

export interface RegionPreset {
  key: RegionPresetKey;
  /** [lon, lat, zoom] camera tuple matching MapLibre conventions. */
  camera: [number, number, number];
  lon: number;
  lat: number;
  zoom: number;
  label_zh: string;
  label_en: string;
}

function makePreset(
  key: RegionPresetKey,
  camera: [number, number, number],
  label_zh: string,
  label_en: string,
): RegionPreset {
  return { key, camera, lon: camera[0], lat: camera[1], zoom: camera[2], label_zh, label_en };
}

/** 6 curated camera presets (contract camera tuples). */
export const REGION_PRESETS: RegionPreset[] = [
  makePreset("all", [113.5, 21.8, 4.3], "全圖", "Overview"),
  makePreset("homeland", [115.6, 24.7, 6.7], "閩粵贛原鄉", "Min-Yue-Gan Homeland"),
  makePreset("meihui", [115.6, 23.8, 7.8], "梅惠核心", "Meihui Core"),
  makePreset("taiwan", [120.9, 23.9, 7.6], "臺灣六腔", "Taiwan Six Accents"),
  makePreset("islands", [111.5, 25.0, 4.7], "方言島全景", "All Dialect Islands"),
  makePreset("nanyang", [110.5, 11.5, 3.8], "南洋華南", "Nanyang & South China"),
];

export const REGION_PRESET_BY_KEY: Record<RegionPresetKey, RegionPreset> = REGION_PRESETS.reduce(
  (acc, preset) => {
    acc[preset.key] = preset;
    return acc;
  },
  {} as Record<RegionPresetKey, RegionPreset>,
);

/* ------------------------------------------------------------------ */
/*  Curved migration / affinity arcs                                   */
/* ------------------------------------------------------------------ */

/**
 * Build a smooth quadratic Bezier arc between two [lon, lat] endpoints.
 * Curvature is perpendicular to the chord and proportional to the
 * great-circle distance (subtle editorial bow).
 *
 * Returns `steps + 1` coordinate pairs, inclusive of both exact endpoints.
 */
export function buildCurvedArc(
  from: [number, number],
  to: [number, number],
  steps = 48,
): Array<[number, number]> {
  const n = Math.max(2, Math.round(steps));
  const [x0, y0] = from;
  const [x1, y1] = to;

  const dx = x1 - x0;
  const dy = y1 - y0;
  const meanLatRad = (((y0 + y1) / 2) * Math.PI) / 180;
  const cosLat = Math.max(0.15, Math.cos(meanLatRad));
  const geoLen = Math.hypot(dx * cosLat, dy);

  if (geoLen < 1e-9) {
    return Array.from({ length: n + 1 }, () => [x0, y0] as [number, number]);
  }

  // Perpendicular unit vector in lon/lat space, bowed proportionally to
  // great-circle distance with a subtle 0.18 curvature factor.
  const rawLen = Math.hypot(dx, dy);
  const bend = geoLen * 0.18;
  const perpX = (-dy / rawLen) * (bend / cosLat);
  const perpY = (dx / rawLen) * bend;
  const cx = (x0 + x1) / 2 + perpX;
  const cy = (y0 + y1) / 2 + perpY;

  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) {
    if (i === 0) {
      pts.push([x0, y0]);
      continue;
    }
    if (i === n) {
      pts.push([x1, y1]);
      continue;
    }
    const t = i / n;
    const mt = 1 - t;
    pts.push([
      mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
      mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
    ]);
  }
  return pts;
}

/** Great-circle distance in kilometres between two [lon, lat] points. */
export function haversineKm(from: [number, number], to: [number, number]): number {
  const R = 6371.0088;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const [lon1, lat1] = from;
  const [lon2, lat2] = to;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/* ------------------------------------------------------------------ */
/*  Convex hull (Monotone Chain) for isogloss zones                    */
/* ------------------------------------------------------------------ */

type Pt = [number, number];

function cross(o: Pt, a: Pt, b: Pt): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function ringArea(ring: Pt[]): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return area / 2;
}

/**
 * Andrew's monotone chain 2-D convex hull.
 *
 * Returns a closed GeoJSON exterior ring (first === last, counter-clockwise
 * winding per RFC 7946) when at least 3 non-collinear points are supplied;
 * otherwise returns `[]`.
 */
export function computeConvexHull(points: Array<[number, number]>): Array<[number, number]> {
  // Deduplicate & sort lexicographically by lon then lat.
  const seen = new Set<string>();
  const unique: Pt[] = [];
  for (const p of points) {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    const key = `${p[0]},${p[1]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push([p[0], p[1]]);
  }
  if (unique.length < 3) return [];

  unique.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));

  const lower: Pt[] = [];
  for (const p of unique) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }

  const upper: Pt[] = [];
  for (let i = unique.length - 1; i >= 0; i--) {
    const p = unique[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }

  lower.pop();
  upper.pop();
  const hull = lower.concat(upper);
  if (hull.length < 3) return [];

  // Guarantee counter-clockwise winding.
  hull.push([hull[0][0], hull[0][1]]);
  if (ringArea(hull) < 0) {
    hull.reverse();
    // After reversal the closing vertex must still equal the first vertex.
    hull[hull.length - 1] = [hull[0][0], hull[0][1]];
  }
  return hull;
}

/* ------------------------------------------------------------------ */
/*  Non-interactive cartographic watermarks                            */
/* ------------------------------------------------------------------ */

export interface GeographicWatermark {
  id: string;
  lon: number;
  lat: number;
  label_zh: string;
  label_en: string;
  kind: "region" | "sea";
}

/** 12 refined East / Southeast Asia regional & maritime labels. */
export const GEOGRAPHIC_WATERMARKS: GeographicWatermark[] = [
  { id: "guangdong", lon: 112.6, lat: 23.95, label_zh: "廣東", label_en: "Guangdong", kind: "region" },
  { id: "fujian", lon: 118.15, lat: 26.25, label_zh: "福建", label_en: "Fujian", kind: "region" },
  { id: "jiangxi", lon: 115.2, lat: 27.75, label_zh: "江西", label_en: "Jiangxi", kind: "region" },
  { id: "guangxi", lon: 108.4, lat: 23.9, label_zh: "廣西", label_en: "Guangxi", kind: "region" },
  { id: "taiwan", lon: 121.05, lat: 23.55, label_zh: "臺灣", label_en: "Taiwan", kind: "region" },
  { id: "hunan", lon: 111.4, lat: 27.5, label_zh: "湖南", label_en: "Hunan", kind: "region" },
  { id: "sichuan", lon: 105.05, lat: 30.3, label_zh: "四川", label_en: "Sichuan", kind: "region" },
  { id: "hainan", lon: 109.7, lat: 19.05, label_zh: "海南", label_en: "Hainan", kind: "region" },
  { id: "hongkong", lon: 114.62, lat: 21.85, label_zh: "香港", label_en: "Hong Kong", kind: "region" },
  { id: "south-china-sea", lon: 112.4, lat: 16.4, label_zh: "南 海", label_en: "South China Sea", kind: "sea" },
  { id: "taiwan-strait", lon: 119.25, lat: 24.55, label_zh: "臺灣海峽", label_en: "Taiwan Strait", kind: "sea" },
  { id: "borneo", lon: 113.9, lat: 1.7, label_zh: "馬來西亞·婆羅洲", label_en: "Borneo", kind: "region" },
];

/* ------------------------------------------------------------------ */
/*  PNG export compositor                                              */
/* ------------------------------------------------------------------ */

export interface AtlasPngOptions {
  mapCanvas: HTMLCanvasElement;
  title: string;
  subtitle?: string;
  lang?: Lang;
}

const SERIF_STACK = '"Noto Serif TC", "Source Han Serif TC", "Songti TC", Georgia, serif';
const SANS_STACK = '"Inter", "Noto Sans TC", "PingFang TC", -apple-system, sans-serif';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/**
 * Composite the live WebGL map canvas with a warm-paper editorial title
 * cartouche (vermilion `客` seal + serif title) and a HakkaCL credit stamp.
 */
export async function composeAtlasPng(options: AtlasPngOptions): Promise<Blob | null> {
  const { mapCanvas, title, lang = "zh" } = options;
  const w = mapCanvas.width;
  const h = mapCanvas.height;
  if (w <= 0 || h <= 0) return null;

  try {
    if (typeof document !== "undefined" && document.fonts?.ready) {
      await document.fonts.ready;
    }
  } catch {
    /* font loading is best-effort */
  }

  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(mapCanvas, 0, 0, w, h);

  const u = Math.max(0.6, Math.min(1.7, w / 1440));
  const pad = 14 * u;
  const gap = 13 * u;
  const sealSize = 44 * u;
  const titleSize = 26 * u;
  const kickerSize = 10.5 * u;
  const subSize = 12.5 * u;
  const maxTextW = Math.max(160 * u, Math.min(w * 0.56, 640 * u));

  // Measure text block
  ctx.font = `600 ${titleSize}px ${SERIF_STACK}`;
  const shownTitle = fitText(ctx, title || "HakkaAtlas", maxTextW);
  const titleW = ctx.measureText(shownTitle).width;

  const kicker = "HAKKAATLAS · 客家方言數字地圖集";
  ctx.font = `600 ${kickerSize}px ${SANS_STACK}`;
  const kickerW = ctx.measureText(kicker).width;

  const subtitle =
    options.subtitle ??
    (lang === "en"
      ? "Digital Linguistic Atlas of Hakka · HakkaCL Corpus"
      : "數字方言地圖集 · HakkaCL 語料庫");
  ctx.font = `400 ${subSize}px ${SANS_STACK}`;
  const subW = ctx.measureText(subtitle).width;

  const textW = Math.max(titleW, kickerW, subW);
  // Kicker + title + subtitle block height
  const blockH = kickerSize + 8 * u + titleSize + 7 * u + subSize;
  const cartH = Math.max(sealSize, blockH) + pad * 2;
  const cartW = pad + sealSize + gap + textW + pad + 6 * u;
  const cx = 22 * u;
  const cy = 22 * u;

  // Cartouche shadow + paper body
  ctx.save();
  ctx.shadowColor = "rgba(27, 32, 40, 0.16)";
  ctx.shadowBlur = 18 * u;
  ctx.shadowOffsetY = 4 * u;
  roundRectPath(ctx, cx, cy, cartW, cartH, 12 * u);
  ctx.fillStyle = "rgba(251, 249, 244, 0.95)";
  ctx.fill();
  ctx.restore();

  roundRectPath(ctx, cx, cy, cartW, cartH, 12 * u);
  ctx.lineWidth = Math.max(1, 1.25 * u);
  ctx.strokeStyle = "#DFD8CA";
  ctx.stroke();

  // Official HakkaCL "Phonetic Bracket [~]" brand mark (256x256 master coordinates)
  const sx = cx + pad;
  const sy = cy + (cartH - sealSize) / 2;
  const sc = sealSize / 256;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(sc, sc);
  // Left & right brackets (#1C365B)
  ctx.fillStyle = "#1C365B";
  ctx.beginPath();
  ctx.moveTo(24, 24);
  ctx.lineTo(92, 24);
  ctx.lineTo(92, 52);
  ctx.lineTo(56, 52);
  ctx.lineTo(56, 204);
  ctx.lineTo(92, 204);
  ctx.lineTo(92, 232);
  ctx.lineTo(24, 232);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(164, 24);
  ctx.lineTo(232, 24);
  ctx.lineTo(232, 232);
  ctx.lineTo(164, 232);
  ctx.lineTo(164, 204);
  ctx.lineTo(200, 204);
  ctx.lineTo(200, 52);
  ctx.lineTo(164, 52);
  ctx.closePath();
  ctx.fill();
  // 45° Hakka Terracotta tone bridge (#C8523F)
  ctx.fillStyle = "#C8523F";
  ctx.beginPath();
  ctx.moveTo(72, 130);
  ctx.lineTo(106.2, 130);
  ctx.lineTo(138.2, 98);
  ctx.lineTo(184, 98);
  ctx.lineTo(184, 126);
  ctx.lineTo(149.8, 126);
  ctx.lineTo(117.8, 158);
  ctx.lineTo(72, 158);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Text block
  const tx = sx + sealSize + gap;
  const textTop = cy + (cartH - blockH) / 2;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  ctx.font = `600 ${kickerSize}px ${SANS_STACK}`;
  ctx.fillStyle = "#7C8491";
  ctx.fillText(kicker, tx, textTop, maxTextW);

  ctx.font = `600 ${titleSize}px ${SERIF_STACK}`;
  ctx.fillStyle = "#1B2028";
  ctx.fillText(shownTitle, tx, textTop + kickerSize + 8 * u, maxTextW);

  ctx.font = `400 ${subSize}px ${SANS_STACK}`;
  ctx.fillStyle = "#4F5866";
  ctx.fillText(subtitle, tx, textTop + kickerSize + 8 * u + titleSize + 7 * u, maxTextW);

  // Credit stamp (bottom-right)
  const credit =
    lang === "en"
      ? "HakkaCL · DataV.GeoAtlas (Standard) · HakkaAtlas"
      : "邊界參考：DataV.GeoAtlas（標準行政區劃）· HakkaCL";
  const creditSize = 11.5 * u;
  ctx.font = `500 ${creditSize}px ${SANS_STACK}`;
  const creditW = ctx.measureText(credit).width;
  const stampPadX = 11 * u;
  const stampH = 25 * u;
  const stampW = creditW + stampPadX * 2;
  const stX = w - 22 * u - stampW;
  const stY = h - 22 * u - stampH;

  ctx.save();
  ctx.shadowColor = "rgba(27, 32, 40, 0.10)";
  ctx.shadowBlur = 10 * u;
  ctx.shadowOffsetY = 2 * u;
  roundRectPath(ctx, stX, stY, stampW, stampH, stampH / 2);
  ctx.fillStyle = "rgba(251, 249, 244, 0.90)";
  ctx.fill();
  ctx.restore();

  roundRectPath(ctx, stX, stY, stampW, stampH, stampH / 2);
  ctx.lineWidth = Math.max(1, 1 * u);
  ctx.strokeStyle = "#DFD8CA";
  ctx.stroke();

  ctx.font = `500 ${creditSize}px ${SANS_STACK}`;
  ctx.fillStyle = "#4F5866";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(credit, stX + stampW / 2, stY + stampH / 2 + 0.5 * u);

  return new Promise<Blob | null>((resolve) => {
    out.toBlob((blob) => resolve(blob), "image/png");
  });
}

/** Sanitize a title into a safe download filename. */
export function atlasPngFilename(title: string): string {
  let clean = (title || "")
    .trim()
    .replace(/^HakkaAtlas[\s·:_-]*/i, "")
    .replace(/[\\/:*?"<>|·•\s]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  if (!clean) clean = "map";
  return `HakkaAtlas_${clean}.png`;
}

/** Trigger a browser download for a composed PNG blob. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
