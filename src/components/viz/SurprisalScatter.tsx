/**
 * SurprisalScatter — Pure SVG 2-D quadrant scatter of the Top-500 audited
 * readings (MC Surprisal on X vs Peer Surprisal on Y).
 *
 * Editorial tinted quadrant washes:
 *   top-right    Q1_BUG        soft vermilion wash
 *   bottom-right Q2_SUBSTRATUM soft malachite wash
 *   top-left     Q3_CONVERGENT soft ochre wash
 *
 * Hovering a dot reveals a parchment tooltip with the character, dialect,
 * observed IPA vs sister consensus vs MC expected and quadrant badge; clicking
 * a dot delegates to `onSelectRow`, which flies the map to that dialect.
 */
import { useMemo, useState } from "react";
import type { CSSProperties, JSX } from "react";
import type { Lang, Top500AuditRow } from "../../types/atlas";
import { QUADRANT_COLORS } from "../../utils/colors";

export type QuadrantKey = "Q1_BUG" | "Q2_SUBSTRATUM" | "Q3_CONVERGENT";

export const QUADRANT_META: Record<
  QuadrantKey,
  { key: QuadrantKey; zh: string; en: string; shortZh: string; shortEn: string; color: string }
> = {
  Q1_BUG: {
    key: "Q1_BUG",
    zh: "上游勘誤候選",
    en: "Upstream bug candidate",
    shortZh: "Q1 勘誤",
    shortEn: "Q1 BUG",
    color: QUADRANT_COLORS.Q1_BUG,
  },
  Q2_SUBSTRATUM: {
    key: "Q2_SUBSTRATUM",
    zh: "泛客異讀",
    en: "Pan-Hakka irregular",
    shortZh: "Q2 泛客",
    shortEn: "Q2 PAN-HAKKA",
    color: QUADRANT_COLORS.Q2_SUBSTRATUM,
  },
  Q3_CONVERGENT: {
    key: "Q3_CONVERGENT",
    zh: "地方文白／接觸",
    en: "Local wenbai / contact",
    shortZh: "Q3 接觸",
    shortEn: "Q3 CONTACT",
    color: QUADRANT_COLORS.Q3_CONVERGENT,
  },
};

export const SURPRISAL_X_THRESHOLD = 31;
export const SURPRISAL_Y_THRESHOLD = 24;

export function resolveQuadrantKey(quadrant: string): QuadrantKey | "NORMAL" {
  if (quadrant.startsWith("Q1")) return "Q1_BUG";
  if (quadrant.startsWith("Q2")) return "Q2_SUBSTRATUM";
  if (quadrant.startsWith("Q3")) return "Q3_CONVERGENT";
  return "NORMAL";
}

/** Join a pipe-delimited syllable tuple ("tʰ|∅|ɐ|i|2") into compact IPA. */
export function compactSyllable(syllable: string): string {
  if (!syllable) return "—";
  return syllable
    .split("|")
    .filter((part) => part.length > 0 && part !== "∅")
    .join("");
}

function fmtBits(v: number): string {
  return Number.isFinite(v) ? v.toFixed(1) : "—";
}

export interface SurprisalScatterProps {
  rows: Top500AuditRow[];
  activeQuadrant?: QuadrantKey | null;
  selectedRank?: number | null;
  selectedChar?: string | null;
  onSelectRow?: (row: Top500AuditRow) => void;
  lang?: Lang;
  height?: number;
}

const VB_W = 360;
const PAD_L = 34;
const PAD_R = 12;
const PAD_T = 12;
const PAD_B = 34;

const X_MIN = 16;
const X_MAX = 60;
const Y_MIN = 20;
const Y_MAX = 30;

export function SurprisalScatter({
  rows,
  activeQuadrant = null,
  selectedRank = null,
  selectedChar = null,
  onSelectRow,
  lang = "zh",
  height = 300,
}: SurprisalScatterProps): JSX.Element {
  const [hoverRank, setHoverRank] = useState<number | null>(null);
  const H = height;

  const plot = useMemo(
    () => ({
      x: PAD_L,
      y: PAD_T,
      w: VB_W - PAD_L - PAD_R,
      h: H - PAD_T - PAD_B,
    }),
    [H]
  );

  const mapX = (v: number): number =>
    plot.x + ((Math.max(X_MIN, Math.min(X_MAX, v)) - X_MIN) / (X_MAX - X_MIN)) * plot.w;
  const mapY = (v: number): number =>
    plot.y +
    (1 - (Math.max(Y_MIN, Math.min(Y_MAX, v)) - Y_MIN) / (Y_MAX - Y_MIN)) * plot.h;

  const tx = mapX(SURPRISAL_X_THRESHOLD);
  const ty = mapY(SURPRISAL_Y_THRESHOLD);

  const hovered = hoverRank !== null ? rows.find((r) => r.rank === hoverRank) ?? null : null;

  // Tooltip coordinates (CSS percentages within the responsive container)
  let tooltipStyle: CSSProperties | null = null;
  if (hovered) {
    const px = mapX(hovered.surp_mc);
    const py = mapY(hovered.surp_peer);
    const xPct = (px / VB_W) * 100;
    const yPct = (py / H) * 100;
    const style: CSSProperties = {
      position: "absolute",
      zIndex: 30,
      width: 216,
    };
    if (xPct > 54) {
      style.left = `calc(${xPct}% - 10px)`;
      style.transform = "translateX(-100%)";
    } else {
      style.left = `calc(${xPct}% + 10px)`;
    }
    if (yPct > 56) {
      style.bottom = `calc(${100 - yPct}% + 8px)`;
    } else {
      style.top = `calc(${yPct}% + 8px)`;
    }
    tooltipStyle = style;
  }

  const hoverKey = hovered ? resolveQuadrantKey(hovered.quadrant) : null;
  const hoverMeta =
    hoverKey && hoverKey !== "NORMAL"
      ? QUADRANT_META[hoverKey]
      : {
          key: "NORMAL" as const,
          zh: "一般讀音",
          en: "Normal reading",
          shortZh: "常規",
          shortEn: "NORMAL",
          color: QUADRANT_COLORS.NORMAL,
        };

  return (
    <div className="relative w-full">
      <svg
        role="img"
        aria-label={
          lang === "en"
            ? "MC surprisal versus peer surprisal quadrant scatter for the top 500 audited readings"
            : "前 500 筆驚奇度審計讀音之 MC 驚奇度與同儕驚奇度四象限散點圖"
        }
        viewBox={`0 0 ${VB_W} ${H}`}
        className="block h-auto w-full"
        preserveAspectRatio="xMidYMid meet"
        onMouseLeave={() => setHoverRank(null)}
      >
        {/* High-peer audit backdrop (Top-500 zoom window: Peer >= 20.5 bits) */}
        <rect
          x={plot.x}
          y={plot.y}
          width={plot.w}
          height={plot.h}
          fill="#C48324"
          opacity={activeQuadrant === "Q3_CONVERGENT" ? 0.11 : 0.055}
        />
        <rect
          x={tx}
          y={plot.y}
          width={plot.x + plot.w - tx}
          height={ty - plot.y}
          fill="#B83B28"
          opacity={activeQuadrant === "Q1_BUG" ? 0.14 : 0.08}
        />

        {/* Plot frame */}
        <rect
          x={plot.x}
          y={plot.y}
          width={plot.w}
          height={plot.h}
          fill="none"
          stroke="#DFD8CA"
          strokeWidth={1}
          rx={4}
        />

        {/* Grid lines */}
        {[20, 30, 40, 50].map((v) => {
          const x = mapX(v);
          return (
            <g key={`vx-${v}`}>
              <line
                x1={x}
                y1={plot.y}
                x2={x}
                y2={plot.y + plot.h}
                stroke="#E7E1D5"
                strokeWidth={0.7}
              />
              <text
                x={x}
                y={plot.y + plot.h + 12}
                textAnchor="middle"
                fontSize={7.5}
                fontFamily='"JetBrains Mono", ui-monospace, monospace'
                fill="#7C8491"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {v}
              </text>
            </g>
          );
        })}
        {[21, 23, 27, 29].map((v) => {
          const y = mapY(v);
          return (
            <line
              key={`hy-${v}`}
              x1={plot.x}
              y1={y}
              x2={plot.x + plot.w}
              y2={y}
              stroke="#E7E1D5"
              strokeWidth={0.7}
            />
          );
        })}
        {[20, 25, 30].map((v) => {
          const y = mapY(v);
          return (
            <g key={`vy-${v}`}>
              <line
                x1={plot.x - 3.5}
                y1={y}
                x2={plot.x}
                y2={y}
                stroke="#B8B0A2"
                strokeWidth={1}
              />
              <text
                x={plot.x - 6}
                y={y + 2.5}
                textAnchor="end"
                fontSize={7.5}
                fontFamily='"JetBrains Mono", ui-monospace, monospace'
                fill={v === 25 ? "#9E5138" : "#7C8491"}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {v}
              </text>
            </g>
          );
        })}

        {/* Dashed median reference crosshairs */}
        <g>
          <line
            x1={tx}
            y1={plot.y}
            x2={tx}
            y2={plot.y + plot.h}
            stroke="#9E5138"
            strokeWidth={0.95}
            strokeDasharray="3.5 3.5"
            opacity={0.55}
          />
          <line
            x1={plot.x}
            y1={ty}
            x2={plot.x + plot.w}
            y2={ty}
            stroke="#9E5138"
            strokeWidth={0.95}
            strokeDasharray="3.5 3.5"
            opacity={0.55}
          />
        </g>

        {/* Crisp high-contrast corner classification badges */}
        <g pointerEvents="none">
          <rect
            x={plot.x + plot.w - 108}
            y={plot.y + 5}
            width={103}
            height={22}
            rx={5}
            fill="#FBF9F4"
            fillOpacity={0.88}
            stroke="#B83B28"
            strokeOpacity={0.28}
            strokeWidth={0.75}
          />
          <text
            x={plot.x + plot.w - 9}
            y={plot.y + 15}
            textAnchor="end"
            fontSize={8}
            fontWeight={600}
            fontFamily='"Inter", "Noto Sans TC", sans-serif'
            fill="#B83B28"
          >
            {lang === "en" ? "Q1 · Upstream Bug" : "Q1 上游勘誤候選"}
          </text>
          <text
            x={plot.x + plot.w - 9}
            y={plot.y + 23.5}
            textAnchor="end"
            fontSize={6.5}
            fontFamily='"JetBrains Mono", ui-monospace, monospace'
            fill="#8C3427"
          >
            sister agr ≥ 80%
          </text>

          <rect
            x={plot.x + 5}
            y={plot.y + 5}
            width={105}
            height={22}
            rx={5}
            fill="#FBF9F4"
            fillOpacity={0.88}
            stroke="#C48324"
            strokeOpacity={0.32}
            strokeWidth={0.75}
          />
          <text
            x={plot.x + 10}
            y={plot.y + 15}
            textAnchor="start"
            fontSize={8}
            fontWeight={600}
            fontFamily='"Inter", "Noto Sans TC", sans-serif'
            fill="#8F5D14"
          >
            {lang === "en" ? "Q3 · Local Contact" : "Q3 地方文白／接觸"}
          </text>
          <text
            x={plot.x + 10}
            y={plot.y + 23.5}
            textAnchor="start"
            fontSize={6.5}
            fontFamily='"JetBrains Mono", ui-monospace, monospace'
            fill="#8F5D14"
          >
            high MC & peer
          </text>
        </g>

        {/* Axis titles */}
        <text
          x={plot.x + plot.w / 2}
          y={H - 3}
          textAnchor="middle"
          fontSize={8.3}
          fontWeight={500}
          fontFamily='"Inter", "Noto Sans TC", sans-serif'
          fill="#4F5866"
        >
          {lang === "en" ? "MC Surprisal (bits)" : "MC 驚奇度（bits）"}
        </text>
        <text
          x={10}
          y={plot.y + plot.h / 2}
          textAnchor="middle"
          fontSize={8.3}
          fontWeight={500}
          fontFamily='"Inter", "Noto Sans TC", sans-serif'
          fill="#4F5866"
          transform={`rotate(-90 10 ${plot.y + plot.h / 2})`}
        >
          {lang === "en" ? "Peer Surprisal (bits)" : "同儕驚奇度（bits）"}
        </text>

        {/* Scatter dots — stable order to avoid hover flicker */}
        {rows.map((row) => {
          const qKey = resolveQuadrantKey(row.quadrant);
          const color = qKey === "NORMAL" ? QUADRANT_COLORS.NORMAL : QUADRANT_COLORS[qKey];
          const cx = mapX(row.surp_mc);
          const cy = mapY(row.surp_peer);
          const isSelected = selectedRank === row.rank;
          const sameChar = !isSelected && selectedChar != null && row.char === selectedChar;
          if (isSelected) return null;
          return (
            <g
              key={row.rank}
              className="cursor-pointer outline-none"
              role="button"
              tabIndex={0}
              aria-label={`${row.char} · ${row.dialect_name} · ${qKey} · MC ${fmtBits(row.surp_mc)} / Peer ${fmtBits(row.surp_peer)}`}
              onMouseEnter={() => setHoverRank(row.rank)}
              onMouseLeave={() =>
                setHoverRank((prev) => (prev === row.rank ? null : prev))
              }
              onFocus={() => setHoverRank(row.rank)}
              onBlur={() =>
                setHoverRank((prev) => (prev === row.rank ? null : prev))
              }
              onClick={() => onSelectRow?.(row)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectRow?.(row);
                }
              }}
            >
              <circle cx={cx} cy={cy} r={5.5} fill="transparent" pointerEvents="all" />
              <circle
                cx={cx}
                cy={cy}
                r={sameChar ? 3.4 : 2.15}
                fill={color}
                fillOpacity={sameChar ? 0.95 : 0.44}
                stroke={sameChar ? "#FBF9F4" : color}
                strokeWidth={sameChar ? 1.1 : 0.35}
              />
            </g>
          );
        })}

        {/* Selected row dot overlay */}
        {selectedRank !== null && (() => {
          const sel = rows.find((r) => r.rank === selectedRank);
          if (!sel) return null;
          const qKey = resolveQuadrantKey(sel.quadrant);
          const color = qKey === "NORMAL" ? QUADRANT_COLORS.NORMAL : QUADRANT_COLORS[qKey];
          return (
            <g pointerEvents="none">
              <circle
                cx={mapX(sel.surp_mc)}
                cy={mapY(sel.surp_peer)}
                r={5.2}
                fill={color}
                stroke="#1B2028"
                strokeWidth={1.4}
              />
              <circle
                cx={mapX(sel.surp_mc)}
                cy={mapY(sel.surp_peer)}
                r={8}
                fill="none"
                stroke="#1B2028"
                strokeWidth={0.8}
                opacity={0.4}
              />
            </g>
          );
        })()}

        {/* Hovered dot overlay */}
        {hovered && hovered.rank !== selectedRank && (() => {
          const qKey = resolveQuadrantKey(hovered.quadrant);
          const color = qKey === "NORMAL" ? QUADRANT_COLORS.NORMAL : QUADRANT_COLORS[qKey];
          return (
            <g pointerEvents="none">
              <circle
                cx={mapX(hovered.surp_mc)}
                cy={mapY(hovered.surp_peer)}
                r={5}
                fill={color}
                stroke="#1B2028"
                strokeWidth={1.3}
              />
              <circle
                cx={mapX(hovered.surp_mc)}
                cy={mapY(hovered.surp_peer)}
                r={7.8}
                fill="none"
                stroke="#1B2028"
                strokeWidth={0.75}
                opacity={0.38}
              />
            </g>
          );
        })()}
      </svg>

      {/* Floating parchment tooltip */}
      {hovered && tooltipStyle && hoverMeta && (
        <div
          className="pointer-events-none rounded-xl border border-paper-border bg-paper-elevated/95 p-2.5 shadow-atlas backdrop-blur-sm"
          style={tooltipStyle}
          role="status"
        >
          <div className="mb-1.5 flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-baseline gap-1.5">
              <span className="font-serif text-xl font-semibold leading-none text-ink">
                {hovered.char}
              </span>
              <div className="min-w-0">
                <div className="truncate font-serif text-[12px] font-semibold leading-tight text-ink">
                  {hovered.dialect_name}
                </div>
                <div className="font-mono text-[8.5px] leading-tight text-ink-muted">
                  {hovered.mc_pos} · #{hovered.rank}
                </div>
              </div>
            </div>
            <span
              className="shrink-0 rounded-full px-1.5 py-0.5 text-[8px] font-semibold leading-none"
              style={{
                backgroundColor: `${hoverMeta.color}18`,
                color: hoverMeta.color,
              }}
            >
              {lang === "en" ? hoverMeta.shortEn : hoverMeta.shortZh}
            </span>
          </div>

          <div className="space-y-1 border-t border-paper-border/70 pt-1.5 text-[10px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-ink-muted">
                {lang === "en" ? "Observed" : "觀測記音"}
              </span>
              <span className="font-ipa text-[12px] font-semibold text-ink">
                {hovered.raw_ipa}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-ink-muted">
                {lang === "en" ? "Sister consensus" : "同儕共識"}
              </span>
              <span className="font-ipa text-[12px] text-ink-secondary">
                {hovered.consensus_ipa}
                <span className="ml-1 font-sans text-[8.5px] text-ink-muted">
                  {Math.round(hovered.peer_agreement * 100)}%
                </span>
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-ink-muted">
                {lang === "en" ? "MC expected" : "中古預期"}
              </span>
              <span className="font-ipa text-[12px] text-ink-secondary">
                {compactSyllable(hovered.mc_expected_syllable)}
              </span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between border-t border-paper-border/70 pt-1.5 font-mono text-[8.5px] text-ink-muted">
            <span>MC {fmtBits(hovered.surp_mc)} bits</span>
            <span>Peer {fmtBits(hovered.surp_peer)} bits</span>
          </div>
        </div>
      )}

      {/* Micro caption */}
      <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5 text-[9.5px] text-ink-muted">
        <span>
          {lang === "en"
            ? "Top-500 high-peer audit (Peer ≥ 20.5 bits); low-peer Q2 in Q2 tab"
            : "聚焦高同儕驚奇度 Top-500（Peer ≥ 20.5）；低同儕 Q2 見左頁"}
        </span>
        <span className="shrink-0 font-ipa tabular-nums">{rows.length} rows</span>
      </div>
    </div>
  );
}

export default SurprisalScatter;
