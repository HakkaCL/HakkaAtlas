/**
 * ToneContourChart — Museum-grade 5-level Chao pitch staff (pure SVG).
 *
 * Renders every tone class of a dialect as a mini-column on a five-line
 * pitch staff (5 → 1). Multi-digit Chao values ("44", "31", "213") become
 * smooth pitch trajectories with circular start/end anchor dots; single-digit
 * and 入聲 (checked) tones become short staccato bars marked with "ʔ".
 *
 * Colour coding follows the editorial mineral palette:
 *   平 #244C6E · 上 #2A7B68 · 去 #B83B28 · 入 #C48324 · 其他 #6C737E
 */
import { useId, useMemo, useState } from "react";
import type { JSX } from "react";
import type { ToneSpec } from "../../types/atlas";

export interface ToneContourChartProps {
  tones: Record<string, ToneSpec>;
  compact?: boolean;
  lang?: "zh" | "en";
}

const TONE_COLORS = {
  ping: "#244C6E",
  shang: "#2A7B68",
  qu: "#B83B28",
  ru: "#C48324",
  other: "#6C737E",
} as const;

type ToneCategory = keyof typeof TONE_COLORS;

const CATEGORY_LABELS: Record<"zh" | "en", Record<ToneCategory, string>> = {
  zh: {
    ping: "平",
    shang: "上",
    qu: "去",
    ru: "入",
    other: "其他",
  },
  en: {
    ping: "Level",
    shang: "Rising",
    qu: "Departing",
    ru: "Checked",
    other: "Other",
  },
};

interface ParsedToneKey {
  raw: string;
  base: number;
  leadingZero: boolean;
  suffix: string;
}

function parseToneKey(key: string): ParsedToneKey {
  const trimmed = key.trim();
  const match = /^0*(\d+)(.*)$/.exec(trimmed);
  if (!match) {
    return { raw: key, base: 999, leadingZero: false, suffix: trimmed.toLowerCase() };
  }
  return {
    raw: key,
    base: Number.parseInt(match[1], 10),
    leadingZero: /^0\d/.test(trimmed),
    suffix: match[2].toLowerCase(),
  };
}

function compareToneKeys(a: string, b: string): number {
  const ka = parseToneKey(a);
  const kb = parseToneKey(b);
  if (ka.base !== kb.base) return ka.base - kb.base;
  if (ka.leadingZero !== kb.leadingZero) return ka.leadingZero ? 1 : -1;
  const suffixOrder = ka.suffix.localeCompare(kb.suffix);
  if (suffixOrder !== 0) return suffixOrder;
  return ka.raw.localeCompare(kb.raw);
}

function toneCategory(key: string, name: string): ToneCategory {
  const base = Number.parseInt(key.trim(), 10);
  if (/入/.test(name) || base === 7 || base === 8 || base === 9) return "ru";
  if (/上/.test(name) || base === 3 || base === 4) return "shang";
  if (/去/.test(name) || base === 5 || base === 6) return "qu";
  if (/平/.test(name) || base === 1 || base === 2) return "ping";
  return "other";
}

interface ParsedChao {
  digits: number[];
  valid: boolean;
}

function parseChao(value: string | undefined): ParsedChao {
  const raw = (value ?? "").trim();
  const digits: number[] = [];
  for (const ch of raw) {
    if (ch >= "1" && ch <= "9") {
      digits.push(Math.min(5, Math.max(1, Number.parseInt(ch, 10))));
    }
  }
  return { digits, valid: digits.length > 0 };
}

interface ToneDatum {
  key: string;
  name: string;
  value: string;
  category: ToneCategory;
  color: string;
  parsed: ParsedChao;
  checked: boolean;
  isEntering: boolean;
}

/**
 * Convert a sequence of staff coordinates into a smooth cubic Bezier path
 * (Catmull-Rom spline for ≥ 3 points; gentle line-like cubic for 2 points).
 */
function buildSmoothPath(points: Array<[number, number]>): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
  }
  if (points.length === 2) {
    const [p0, p1] = points;
    const c1x = p0[0] + (p1[0] - p0[0]) / 3;
    const c2x = p0[0] + (2 * (p1[0] - p0[0])) / 3;
    return `M ${p0[0].toFixed(2)} ${p0[1].toFixed(2)} C ${c1x.toFixed(2)} ${p0[1].toFixed(2)}, ${c2x.toFixed(2)} ${p1[1].toFixed(2)}, ${p1[0].toFixed(2)} ${p1[1].toFixed(2)}`;
  }
  let d = `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = i > 0 ? points[i - 1] : points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = i + 2 < points.length ? points[i + 2] : points[i + 1];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
  }
  return d;
}

export function ToneContourChart({ tones, compact = false, lang = "zh" }: ToneContourChartProps): JSX.Element {
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const gradientId = `tone-staff-bg-${useId().replace(/:/g, "")}`;

  const data = useMemo<ToneDatum[]>(() => {
    const keys = Object.keys(tones ?? {}).sort(compareToneKeys);
    return keys.map((key) => {
      const spec: ToneSpec | undefined = tones[key];
      const name = (spec?.name ?? "").trim();
      const value = (spec?.value ?? "").trim();
      const category = toneCategory(key, name);
      const parsed = parseChao(value);
      const isEntering = category === "ru";
      return {
        key,
        name: name || key,
        value,
        category,
        color: TONE_COLORS[category],
        parsed,
        checked: isEntering || parsed.digits.length === 1,
        isEntering,
      };
    });
  }, [tones]);

  if (data.length === 0) {
    return (
      <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-paper-border bg-paper/60 text-xs text-ink-muted">
        {lang === "en" ? "No tone data recorded" : "暫無聲調記音資料"}
      </div>
    );
  }

  const count = data.length;
  const gutter = 18;
  const colW = compact ? 44 : 52;
  const svgW = gutter + count * colW + 4;

  const headerBand = compact ? 21 : 26;
  const staffTop = headerBand + 5;
  const staffH = compact ? 42 : 62;
  const staffBottom = staffTop + staffH;
  const svgH = staffBottom + (compact ? 10 : 12);

  const nameY = compact ? 9 : 11;
  const valueY = compact ? 18.5 : 21.5;
  const nameSize = compact ? 8.2 : 9.5;
  const valueSize = compact ? 8 : 8.8;
  const lineW = compact ? 2 : 2.4;
  const segPad = compact ? 9 : 11;

  const yForPitch = (pitch: number): number => {
    const clamped = Math.min(5, Math.max(1, pitch));
    return staffBottom - ((clamped - 1) / 4) * staffH;
  };
  const midY = (staffTop + staffBottom) / 2;
  const scalable = count <= 7;

  return (
    <div className={scalable ? "w-full" : "w-full overflow-x-auto pb-1"}>
      <svg
        role="img"
        aria-label={
          lang === "en"
            ? "Five-level Chao tone contour staff"
            : "五度調值聲調輪廓圖"
        }
        viewBox={`0 0 ${svgW} ${svgH}`}
        width={scalable ? undefined : svgW}
        height={scalable ? undefined : svgH}
        preserveAspectRatio="xMidYMid meet"
        className={scalable ? "mx-auto block h-auto w-full" : "block"}
        style={scalable ? { maxWidth: svgW } : { width: svgW, maxWidth: "none" }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBF9F4" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#F5F1E8" stopOpacity="0.35" />
          </linearGradient>
        </defs>

        {/* Soft paper wash behind the staff */}
        <rect
          x={gutter - 2}
          y={staffTop - 3}
          width={count * colW + 4}
          height={staffH + 6}
          rx={5}
          fill={`url(#${gradientId})`}
        />

        {/* Five horizontal staff lines, 5 (high) down to 1 (low) */}
        {[5, 4, 3, 2, 1].map((level) => {
          const y = yForPitch(level);
          const isBaseline = level === 1;
          return (
            <g key={`staff-${level}`}>
              <line
                x1={gutter - 2}
                y1={y}
                x2={svgW - 2}
                y2={y}
                stroke={isBaseline ? "#D8D1C4" : "#E7E1D5"}
                strokeWidth={isBaseline ? 1.1 : 1}
              />
              <text
                x={gutter - 8}
                y={y + 2.6}
                textAnchor="middle"
                fontSize={compact ? 7 : 7.5}
                fontFamily='"JetBrains Mono", ui-monospace, monospace'
                fill={isBaseline ? "#6B7280" : "#7C8491"}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {level}
              </text>
            </g>
          );
        })}

        {/* Per-tone mini-columns */}
        {data.map((tone, index) => {
          const colX = gutter + index * colW;
          const centerX = colX + colW / 2;
          const isHovered = hoverKey === tone.key;
          const catLabel = CATEGORY_LABELS[lang][tone.category];

          return (
            <g
              key={tone.key}
              onMouseEnter={() => setHoverKey(tone.key)}
              onMouseLeave={() => setHoverKey((prev) => (prev === tone.key ? null : prev))}
            >
              <title>
                {`${tone.name}（${catLabel}）· ${tone.value || "?"}${tone.checked ? (lang === "en" ? " · checked / short" : " · 促聲／短調") : ""}`}
              </title>

              {/* Column hover wash */}
              <rect
                x={colX + 1.5}
                y={3}
                width={colW - 3}
                height={svgH - 6}
                rx={4}
                fill={isHovered ? "#EFECE4" : "transparent"}
                opacity={isHovered ? 0.85 : 1}
              />

              {/* Hairline column dividers */}
              {index > 0 && (
                <line
                  x1={colX}
                  y1={5}
                  x2={colX}
                  y2={svgH - 5}
                  stroke="#E7E1D5"
                  strokeWidth={0.8}
                  strokeDasharray="1.5 3"
                  opacity={0.9}
                />
              )}

              {/* Tone class name */}
              <text
                x={centerX}
                y={nameY}
                textAnchor="middle"
                fontSize={nameSize}
                fontWeight={600}
                fontFamily='"Noto Serif TC", "Source Han Serif TC", Georgia, serif'
                fill={isHovered ? tone.color : "#4F5866"}
              >
                {tone.name}
              </text>

              {/* Chao digits / missing placeholder */}
              <text
                x={centerX}
                y={valueY}
                textAnchor="middle"
                fontSize={valueSize}
                fontWeight={500}
                fontFamily='"HakkaAtlas IPA", "Charis SIL", "Gentium Plus", serif'
                fill={tone.parsed.valid ? tone.color : "#7C8491"}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {tone.parsed.valid ? tone.value : "?"}
              </text>

              {/* Missing value: muted dashed placeholder */}
              {!tone.parsed.valid && (
                <g>
                  <line
                    x1={colX + segPad + 1}
                    y1={midY}
                    x2={colX + colW - segPad - 1}
                    y2={midY}
                    stroke="#C8BFB0"
                    strokeWidth={1.2}
                    strokeDasharray="2 3"
                    strokeLinecap="round"
                  />
                  <text
                    x={centerX}
                    y={midY + 4}
                    textAnchor="middle"
                    fontSize={compact ? 11 : 13}
                    fontFamily='"HakkaAtlas IPA", "Charis SIL", "Gentium Plus", serif'
                    fill="#7C8491"
                  >
                    ?
                  </text>
                </g>
              )}

              {/* Checked tone: short staccato bar with glottal tick */}
              {tone.parsed.valid && tone.checked && (() => {
                const barX0 = colX + colW * 0.27;
                const barX1 = colX + colW * 0.71;
                const pts: Array<[number, number]> = tone.parsed.digits.map((d, i) => {
                  const frac = tone.parsed.digits.length === 1 ? 0.5 : i / (tone.parsed.digits.length - 1);
                  return [barX0 + frac * (barX1 - barX0), yForPitch(d)];
                });
                const d = buildSmoothPath(pts);
                const endY = pts[pts.length - 1][1];
                const tickX = barX1 + 2;
                const glottalY = Math.min(
                  staffBottom - 2.5,
                  Math.max(staffTop + 7, endY - 4)
                );
                return (
                  <g>
                    {/* Paper casing for crispness */}
                    <path
                      d={d}
                      fill="none"
                      stroke="#FBF9F4"
                      strokeWidth={lineW + 2.4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={0.9}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={tone.color}
                      strokeWidth={lineW}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Staccato glottal tick */}
                    <line
                      x1={tickX}
                      y1={Math.min(staffBottom + 1, endY - 1.6)}
                      x2={tickX}
                      y2={Math.min(staffBottom + 2.5, endY + 2.2)}
                      stroke={tone.color}
                      strokeWidth={compact ? 1.3 : 1.5}
                      strokeLinecap="round"
                      opacity={0.85}
                    />
                    {/* Subtle glottal marker beside the staccato bar */}
                    <text
                      x={barX1 + 4.5}
                      y={glottalY}
                      fontSize={compact ? 7.5 : 8.5}
                      fontFamily='"HakkaAtlas IPA", "Charis SIL", "Gentium Plus", serif'
                      fill={tone.color}
                      opacity={0.85}
                    >
                      ʔ
                    </text>
                  </g>
                );
              })()}

              {/* Regular multi-digit pitch trajectory */}
              {tone.parsed.valid && !tone.checked && (() => {
                const x0 = colX + segPad;
                const x1 = colX + colW - segPad;
                const len = tone.parsed.digits.length;
                const pts: Array<[number, number]> = tone.parsed.digits.map((d, i) => [
                  x0 + (len === 1 ? 0.5 : i / (len - 1)) * (x1 - x0),
                  yForPitch(d),
                ]);
                const d = buildSmoothPath(pts);
                const start = pts[0];
                const end = pts[pts.length - 1];
                return (
                  <g>
                    {/* Paper casing keeps the contour sharp over staff lines */}
                    <path
                      d={d}
                      fill="none"
                      stroke="#FBF9F4"
                      strokeWidth={lineW + 2.6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={0.9}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={tone.color}
                      strokeWidth={lineW}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Start anchor dot */}
                    <circle
                      cx={start[0]}
                      cy={start[1]}
                      r={compact ? 1.8 : 2}
                      fill={tone.color}
                      opacity={0.72}
                    />
                    {/* End anchor dot with crisp paper halo */}
                    <circle
                      cx={end[0]}
                      cy={end[1]}
                      r={compact ? 2.5 : 2.8}
                      fill={tone.color}
                      stroke="#FBF9F4"
                      strokeWidth={0.9}
                    />
                    {/* Intermediate pivot ticks for complex contours (e.g. 213) */}
                    {pts.slice(1, -1).map((pt, i) => (
                      <circle
                        key={`pivot-${i}`}
                        cx={pt[0]}
                        cy={pt[1]}
                        r={compact ? 1.2 : 1.4}
                        fill={tone.color}
                        opacity={0.85}
                      />
                    ))}
                  </g>
                );
              })()}

              {/* Hover/focus pitch level guide */}
              {isHovered && tone.parsed.valid && !tone.checked && (
                <g pointerEvents="none" opacity={0.5}>
                  {tone.parsed.digits.map((d, i) => (
                    <line
                      key={`guide-${i}`}
                      x1={colX + 4}
                      y1={yForPitch(d)}
                      x2={colX + colW - 4}
                      y2={yForPitch(d)}
                      stroke={tone.color}
                      strokeWidth={0.6}
                      strokeDasharray="1.5 2.5"
                    />
                  ))}
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* Discrete legend: tone categories */}
      <div
        className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 ${compact ? "mt-1 text-[9.5px]" : "mt-2 text-[10.5px]"}`}
        aria-hidden="true"
      >
        {(["ping", "shang", "qu", "ru"] as const).map((cat) => (
          <span key={cat} className="inline-flex items-center gap-1 text-ink-muted">
            <span
              className="inline-block h-[3px] w-3 rounded-full"
              style={{ backgroundColor: TONE_COLORS[cat] }}
            />
            {CATEGORY_LABELS[lang][cat]}
          </span>
        ))}
        <span className="inline-flex items-center gap-1 text-ink-muted">
          <span className="font-ipa text-[11px] leading-none" style={{ color: TONE_COLORS.ru }}>
            ʔ
          </span>
          {lang === "en" ? "checked / short" : "促聲短調"}
        </span>
      </div>
    </div>
  );
}

export default ToneContourChart;
