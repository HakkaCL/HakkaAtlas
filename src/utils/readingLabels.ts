/**
 * Character-reading map labels contain IPA combining marks (e.g. `ŋ̍2`, `m̩2`).
 * MapLibre's canvas glyph fallback draws codepoints one at a time, which drops
 * those marks. Render each reading through the browser's text stack instead
 * and hand MapLibre a ready-made image, so the symbol layer can still do its
 * own collision decluttering and PNG export.
 */

export const READING_LABEL_IMAGE_PREFIX = "dialect-reading-label:";
export const READING_LABEL_IMAGE_PIXEL_RATIO = 2;
export const READING_LABEL_CANVAS_FONT =
  '500 24px "HakkaAtlas IPA", "Charis SIL", "Gentium Plus", "Noto Serif TC", "PingFang TC", serif';

const CANVAS_PADDING = 5;
const HALO_WIDTH = 4.5;
const LABEL_COLOR = "#26323D";
const HALO_COLOR = "rgba(251, 249, 244, 0.96)";

export function readingLabelImageId(label: string): string {
  return `${READING_LABEL_IMAGE_PREFIX}${label}`;
}

export function renderReadingLabelImage(label: string): ImageData | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.font = READING_LABEL_CANVAS_FONT;
  const metrics = ctx.measureText(label);
  const ascent = Math.ceil(metrics.actualBoundingBoxAscent || 22);
  const descent = Math.ceil(metrics.actualBoundingBoxDescent || 6);
  const width = Math.ceil(metrics.width) + CANVAS_PADDING * 2;
  const height = ascent + descent + CANVAS_PADDING * 2;

  canvas.width = width;
  canvas.height = height;
  // Resizing resets the 2D context, so set the font again after sizing.
  ctx.font = READING_LABEL_CANVAS_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.lineJoin = "round";
  ctx.lineWidth = HALO_WIDTH;
  ctx.strokeStyle = HALO_COLOR;
  ctx.fillStyle = LABEL_COLOR;

  const x = width / 2;
  const y = CANVAS_PADDING + ascent;
  ctx.strokeText(label, x, y);
  ctx.fillText(label, x, y);

  return ctx.getImageData(0, 0, width, height);
}
