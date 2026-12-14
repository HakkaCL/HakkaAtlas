/**
 * DiachronySlopeChart — Tufte-inspired horizontal dumbbell / rate-shift SVG
 * chart for Mode 4 (1860–2024 Diachrony).
 *
 * Each row is one phonological variable on a 0–100% scale: an open stone
 * circle for the earlier rate (T1), a filled malachite/vermilion dot for the
 * later rate (T2), a directional connecting shaft, thin 95% CI whiskers, the
 * exact Δpp readout and a Holm-significance pill. Clicking a row selects that
 * variable to filter the attested changed-character specimens below.
 */
import { useMemo, useState } from "react";
import type { JSX } from "react";
import type { DiachronicShiftRow, Lang } from "../../types/atlas";

export type DiachronyFamilyBucket = "initial" | "coda" | "final" | "tone";

export const DIACHRONY_FAMILY_META: Record<
  DiachronyFamilyBucket,
  { zh: string; en: string; color: string; soft: string }
> = {
  initial: { zh: "聲母", en: "Initial", color: "#244C6E", soft: "#E4EDF4" },
  coda: { zh: "韻尾", en: "Coda", color: "#C48324", soft: "#F8EEDB" },
  final: { zh: "韻母", en: "Final", color: "#2A7B68", soft: "#E2F1ED" },
  tone: { zh: "聲調", en: "Tone", color: "#B83B28", soft: "#F7E5E1" },
};

/**
 * Fold the backend `family` ("initial" | "final" | "tone") into the four
 * editorial filter buckets by separating coda features out of final features.
 */
export function diachronyFamilyBucket(
  row: Pick<DiachronicShiftRow, "variable" | "family">
): DiachronyFamilyBucket {
  if (row.family === "initial") return "initial";
  if (row.family === "tone") return "tone";
  if (row.family === "coda") return "coda";
  return /^(nasal_(m|n)_|nasal_ng_|ru_(glottalization|stop_loss)|stop_coda)/.test(
    row.variable
  )
    ? "coda"
    : "final";
}

export interface DiachronySlopeChartProps {
  rows: DiachronicShiftRow[];
  selectedVariable?: string | null;
  onSelectVariable?: (variable: string | null) => void;
  year1?: number;
  year2?: number;
  lang?: Lang;
  emptyMessage?: string;
}

const VB_W = 960;
const HEADER_H = 34;
const ROW_H = 38;
const FOOTER_H = 8;
const PLOT_X0 = 374;
const PLOT_X1 = 832;
const READOUT_RIGHT = 956;

const ZH_VARIABLE_LABELS: Record<string, string> = {
  "MC 三/四等 開口 -i- medial reduction": "三／四等開口介音 -i- 弱化",
  "MC 並/定/從/羣 devoicing with aspiration": "並／定／從／羣全濁清化送氣",
  "MC 入聲 entering-to-open tone redistribution (Tingzhou)": "入聲調類向舒聲重組（汀州）",
  "MC 入聲 glottalization (p/t/k -> ʔ)": "入聲韻尾喉塞化（p/t/k → ʔ）",
  "MC 入聲 stop-coda loss (p/t/k -> ʔ/∅/N)": "入聲塞音韻尾弱化／脫落",
  "MC 入聲 tone-class stability (7/8 retained)": "入聲調類穩定度（保留 7/8 調）",
  "MC 全濁上 -> 陰平 (tone 1)": "全濁上聲 → 歸陰平（1 調）",
  "MC 全濁上 merger/loss of 上 tone (tone != 3)": "全濁上聲脫離上聲調類",
  "MC 全濁去 -> tone 3": "全濁去聲 → 歸上聲（3 調）",
  "MC 全濁去 -> tone 6": "全濁去聲 → 歸陽去（6 調）",
  "MC 全濁去 merger/loss of tone 5": "全濁去聲脫離陰去（5 調）",
  "MC 微母 (明三 微/文/元/虞/凡) m -> v": "微母（明三 C 類）m → v 唇齒化",
  "MC 日母 三等 denasalization (n/ŋ -> l/s/∅)": "日母三等去鼻音化（n/ŋ → l/s/∅）",
  "MC 曉/匣 合口 labiodentalization (h -> f/v)": "曉／匣母合口唇齒化（h → f/v）",
  "MC 梗/曾 -ŋ -> -n fronting": "梗／曾攝 -ŋ → -n 韻尾前移",
  "MC 次濁上 -> 陰平 (tone 1)": "次濁上聲 → 歸陰平（1 調）",
  "MC 止攝三等精/知莊章 apical vowel ɿ/ʅ vs i": "止攝三等精／知莊章舌尖元音化（ɿ/ʅ）",
  "MC 泥/孃 n -> l merger (lateralisation)": "泥／孃母 n → l 邊音化合流",
  "MC 流攝一等 eu/əɯ -> u raising/monophthongization": "流攝一等 eu/əɯ → u 高化／單元音化",
  "MC 深/咸 -m -> -n alveolar merger": "深／咸攝 -m → -n 併入齒齦尾",
  "MC 深/咸 -m -> -ŋ velar merger": "深／咸攝 -m → -ŋ 併入舌根尾",
  "MC 深/咸 -m loss/merger": "深／咸攝雙唇尾 -m 脫落／合併",
  "MC 知莊章 fronting/merger (tʃ -> ts)": "知莊章組前化合流（tʃ → ts）",
  "MC 精組 backing/merger (ts -> tʃ/ʈʂ)": "精組聲母後移合流（ts → tʃ/ʈʂ）",
  "MC 臻/山 -n -> -ŋ velar merger": "臻／山攝 -n → -ŋ 韻尾後移",
  "MC 臻/山 -n loss/merger": "臻／山攝齒齦尾 -n 脫落／合併",
  "MC 見/溪/羣 細音 palatalization (k -> tɕ)": "見／溪／羣細音顎化（k → tɕ）",
  "MC 遇攝三等知章組 u -> i/iu/y/ɿ fronting": "遇攝三等知章組 u → i/iu/y/ɿ 前化",
};

function formatVariableLabel(raw: string, lang: Lang): string {
  if (lang === "zh" && ZH_VARIABLE_LABELS[raw]) {
    return ZH_VARIABLE_LABELS[raw];
  }
  return raw.replace(/\s*->\s*/g, " → ").replace(/\s*!=\s*/g, " ≠ ");
}

function truncateUnits(text: string, maxUnits: number): string {
  let units = 0;
  let out = "";
  for (const ch of Array.from(text)) {
    const w = /[\u2e80-\u9fff\uf900-\ufaff]/.test(ch) ? 2 : 1;
    if (units + w > maxUnits) return `${out.trimEnd()}…`;
    units += w;
    out += ch;
  }
  return out;
}

function formatQ(q: number | null): string {
  if (q === null || !Number.isFinite(q)) return "—";
  if (q < 0.001) return q < 1e-6 ? "<1e-6" : q.toExponential(1);
  return q.toFixed(3);
}

export function DiachronySlopeChart({
  rows,
  selectedVariable = null,
  onSelectVariable,
  year1,
  year2,
  lang = "zh",
  emptyMessage,
}: DiachronySlopeChartProps): JSX.Element {
  const [hoverVariable, setHoverVariable] = useState<string | null>(null);

  const sorted = useMemo(() => {
    return rows
      .slice()
      .sort((a, b) => {
        const diff = Math.abs(b.delta_pp) - Math.abs(a.delta_pp);
        if (Math.abs(diff) > 1e-9) return diff;
        if (a.sig_holm !== b.sig_holm) return a.sig_holm ? -1 : 1;
        return a.variable_label.localeCompare(b.variable_label);
      });
  }, [rows]);

  if (sorted.length === 0) {
    return (
      <div className="flex h-44 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-paper-border bg-paper/60 px-4 text-center text-xs text-ink-muted">
        <span>
          {emptyMessage ??
            (lang === "en"
              ? "No phonological variables match the current filters."
              : "目前篩選條件下沒有符合的語音變項。")}
        </span>
      </div>
    );
  }

  const t1 = year1 ?? sorted[0].year1;
  const t2 = year2 ?? sorted[0].year2;
  const rowCount = sorted.length;
  const contentBottom = HEADER_H + rowCount * ROW_H;
  const vbH = contentBottom + FOOTER_H;
  const scaleX = (rate: number): number => {
    const clamped = Number.isFinite(rate) ? Math.max(0, Math.min(1, rate)) : 0;
    return PLOT_X0 + clamped * (PLOT_X1 - PLOT_X0);
  };
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  const legendOld = lang === "en" ? `${t1} T1 · old rate` : `${t1} T1 舊讀`;
  const legendNew = lang === "en" ? `${t2} T2 · new rate` : `${t2} T2 新讀`;

  return (
    <div className="no-scrollbar w-full overflow-x-auto">
      <svg
        role="img"
        aria-label={
          lang === "en"
            ? `Rate-shift dumbbell chart for ${t1}–${t2}`
            : `${t1}–${t2} 語音變項速率位移圖`
        }
        viewBox={`0 0 ${VB_W} ${vbH}`}
        className="block h-auto w-full"
        style={{ minWidth: 640 }}
        preserveAspectRatio="xMinYMin meet"
      >
        {/* Legend */}
        <g>
          <circle
            cx={10}
            cy={13}
            r={3.6}
            fill="#FBF9F4"
            stroke="#4F5866"
            strokeWidth={1.4}
          />
          <text
            x={18}
            y={16.2}
            fontSize={9.5}
            fill="#4F5866"
            fontFamily='"Inter", "Noto Sans TC", sans-serif'
          >
            {legendOld}
          </text>

          <line
            x1={136}
            y1={13}
            x2={158}
            y2={13}
            stroke="#C8BFB0"
            strokeWidth={1}
            strokeDasharray="2 2"
          />
          <path d="M 158 9.5 L 163 13 L 158 16.5 Z" fill="#C8BFB0" />

          <circle cx={174} cy={13} r={4.1} fill="#2A7B68" stroke="#FBF9F4" strokeWidth={1} />
          <text
            x={183}
            y={16.2}
            fontSize={9.5}
            fill="#4F5866"
            fontFamily='"Inter", "Noto Sans TC", sans-serif'
          >
            {legendNew}
          </text>

          {/* Direction mini-legend on the right side of legend line */}
          <g>
            <circle cx={748} cy={13} r={3.2} fill="#2A7B68" />
            <text
              x={756}
              y={16.2}
              fontSize={8.8}
              fill="#7C8491"
              fontFamily='"Inter", "Noto Sans TC", sans-serif'
            >
              {lang === "en" ? "higher in T2" : "T2 升高"}
            </text>
            <circle cx={858} cy={13} r={3.2} fill="#B83B28" />
            <text
              x={866}
              y={16.2}
              fontSize={8.8}
              fill="#7C8491"
              fontFamily='"Inter", "Noto Sans TC", sans-serif'
            >
              {lang === "en" ? "lower in T2" : "T2 降低"}
            </text>
          </g>
        </g>

        {/* Axis tick labels */}
        {ticks.map((t) => {
          const x = PLOT_X0 + t * (PLOT_X1 - PLOT_X0);
          return (
            <text
              key={`tick-${t}`}
              x={x}
              y={27.5}
              textAnchor="middle"
              fontSize={8.4}
              fontFamily='"JetBrains Mono", ui-monospace, monospace'
              fill="#7C8491"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {`${Math.round(t * 100)}%`}
            </text>
          );
        })}

        {/* Vertical guide lines */}
        {ticks.map((t) => {
          const x = PLOT_X0 + t * (PLOT_X1 - PLOT_X0);
          const strong = t === 0 || t === 1;
          return (
            <line
              key={`guide-${t}`}
              x1={x}
              y1={HEADER_H - 2}
              x2={x}
              y2={contentBottom + 1}
              stroke={strong ? "#DDD5C6" : "#E7E1D5"}
              strokeWidth={strong ? 1 : 0.85}
              opacity={strong ? 1 : 0.9}
            />
          );
        })}

        {/* Rows */}
        {sorted.map((row, index) => {
          const rowY = HEADER_H + index * ROW_H;
          const cy = rowY + ROW_H / 2;
          const bucket = diachronyFamilyBucket(row);
          const meta = DIACHRONY_FAMILY_META[bucket];
          const isSelected = selectedVariable === row.variable;
          const isHovered = hoverVariable === row.variable;
          const interactive = typeof onSelectVariable === "function";

          const xOld = scaleX(row.old_rate);
          const xNew = scaleX(row.new_rate);
          const delta = row.delta_pp;
          const deltaColor =
            delta > 0.0001 ? "#2A7B68" : delta < -0.0001 ? "#B83B28" : "#7C8491";
          const deltaText =
            delta > 0.0001
              ? `+${delta.toFixed(1)} pp`
              : delta < -0.0001
                ? `-${Math.abs(delta).toFixed(1)} pp`
                : "0.0 pp";

          const oldCi0 = scaleX(row.old_ci[0]);
          const oldCi1 = scaleX(row.old_ci[1]);
          const newCi0 = scaleX(row.new_ci[0]);
          const newCi1 = scaleX(row.new_ci[1]);

          const displayLabel = formatVariableLabel(row.variable_label, lang);
          const label = truncateUnits(displayLabel, 54);
          const subline =
            lang === "en"
              ? `n = ${row.n_chars} chars · +${row.n_innovated} innovated / −${row.n_reverted} reverted`
              : `${row.n_chars} 字 · 創新 +${row.n_innovated} / 回歸 −${row.n_reverted}`;

          const overlap = Math.abs(xNew - xOld) < 7;
          const oldR = overlap ? 5.4 : 4.1;
          const newR = overlap ? 3.2 : 4.5;
          const dir = xNew >= xOld ? 1 : -1;
          const shaftLen = Math.abs(xNew - xOld);

          return (
            <g
              key={row.variable}
              role={interactive ? "button" : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-pressed={interactive ? isSelected : undefined}
              aria-label={`${row.variable_label} · ${deltaText}${row.sig_holm ? " · q < 0.05" : ""}`}
              className={interactive ? "cursor-pointer outline-none" : undefined}
              onMouseEnter={() => setHoverVariable(row.variable)}
              onMouseLeave={() =>
                setHoverVariable((prev) => (prev === row.variable ? null : prev))
              }
              onFocus={() => setHoverVariable(row.variable)}
              onBlur={() =>
                setHoverVariable((prev) => (prev === row.variable ? null : prev))
              }
              onClick={() => {
                if (!onSelectVariable) return;
                onSelectVariable(
                  selectedVariable === row.variable ? null : row.variable
                );
              }}
              onKeyDown={(event) => {
                if (!interactive) return;
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectVariable?.(
                    selectedVariable === row.variable ? null : row.variable
                  );
                }
              }}
            >
              <title>
                {`${row.variable_label} · n=${row.n_chars} · ${t1}: ${(
                  row.old_rate * 100
                ).toFixed(1)}% [${(row.old_ci[0] * 100).toFixed(1)}–${(
                  row.old_ci[1] * 100
                ).toFixed(1)}%] → ${t2}: ${(row.new_rate * 100).toFixed(1)}% [${(
                  row.new_ci[0] * 100
                ).toFixed(1)}–${(row.new_ci[1] * 100).toFixed(1)}%] · Δ ${deltaText} · q = ${formatQ(row.holm_q)}`}
              </title>

              {/* Full-row transparent hit target (whole row is clickable) */}
              <rect
                x={0}
                y={rowY}
                width={VB_W}
                height={ROW_H}
                fill="transparent"
                pointerEvents="all"
              />

              {/* Row hover / selection wash */}
              {(isSelected || isHovered) && (
                <rect
                  x={0}
                  y={rowY + 1}
                  width={VB_W}
                  height={ROW_H - 2}
                  rx={6}
                  fill={isSelected ? "#EFECE4" : "#F5F1E9"}
                  opacity={isSelected ? 0.95 : 0.8}
                />
              )}
              {isSelected && (
                <rect
                  x={0}
                  y={rowY + 6}
                  width={3}
                  height={ROW_H - 12}
                  rx={1.5}
                  fill="#B83B28"
                />
              )}

              {/* Family tag */}
              <rect
                x={2}
                y={rowY + 5.5}
                width={32}
                height={14}
                rx={7}
                fill={meta.soft}
                stroke={meta.color}
                strokeOpacity={0.22}
                strokeWidth={0.6}
              />
              <text
                x={18}
                y={rowY + 15.3}
                textAnchor="middle"
                fontSize={8.1}
                fontWeight={600}
                fontFamily='"Inter", "Noto Sans TC", sans-serif'
                fill={meta.color}
              >
                {lang === "en" ? meta.en : meta.zh}
              </text>

              {/* Variable label */}
              <text
                x={40}
                y={rowY + 15.2}
                fontSize={10.2}
                fontWeight={isSelected ? 600 : 500}
                fontFamily='"Inter", "Noto Sans TC", sans-serif'
                fill={isSelected ? "#1B2028" : "#2F3742"}
              >
                {label}
              </text>
              <text
                x={40}
                y={rowY + 27}
                fontSize={8.3}
                fontFamily='"JetBrains Mono", ui-monospace, monospace'
                fill="#7C8491"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {subline}
              </text>

              {/* 95% CI whiskers — old (stone) and new (directional) */}
              <g pointerEvents="none">
                <line
                  x1={oldCi0}
                  y1={cy}
                  x2={oldCi1}
                  y2={cy}
                  stroke="#7C8491"
                  strokeWidth={0.9}
                  opacity={0.55}
                />
                <line
                  x1={oldCi0}
                  y1={cy - 3.2}
                  x2={oldCi0}
                  y2={cy + 3.2}
                  stroke="#7C8491"
                  strokeWidth={0.9}
                  opacity={0.6}
                />
                <line
                  x1={oldCi1}
                  y1={cy - 3.2}
                  x2={oldCi1}
                  y2={cy + 3.2}
                  stroke="#7C8491"
                  strokeWidth={0.9}
                  opacity={0.6}
                />
                <line
                  x1={newCi0}
                  y1={cy}
                  x2={newCi1}
                  y2={cy}
                  stroke={deltaColor}
                  strokeWidth={1.15}
                  opacity={0.34}
                />
                <line
                  x1={newCi0}
                  y1={cy - 3.6}
                  x2={newCi0}
                  y2={cy + 3.6}
                  stroke={deltaColor}
                  strokeWidth={1.15}
                  opacity={0.5}
                />
                <line
                  x1={newCi1}
                  y1={cy - 3.6}
                  x2={newCi1}
                  y2={cy + 3.6}
                  stroke={deltaColor}
                  strokeWidth={1.15}
                  opacity={0.5}
                />
              </g>

              {/* Directional connecting shaft */}
              {shaftLen >= 1 && (
                <line
                  x1={xOld}
                  y1={cy}
                  x2={xNew}
                  y2={cy}
                  stroke={deltaColor}
                  strokeWidth={2.3}
                  strokeLinecap="round"
                  opacity={0.78}
                />
              )}
              {shaftLen >= 12 && (
                <path
                  d={(() => {
                    const tipX = xNew - dir * (newR + 1.4);
                    const baseX = tipX - dir * 4.8;
                    return `M ${tipX.toFixed(2)} ${cy} L ${baseX.toFixed(2)} ${(cy - 3.1).toFixed(2)} L ${baseX.toFixed(2)} ${(cy + 3.1).toFixed(2)} Z`;
                  })()}
                  fill={deltaColor}
                  opacity={0.85}
                />
              )}

              {/* Old open stone circle */}
              <circle
                cx={xOld}
                cy={cy}
                r={oldR}
                fill="#FBF9F4"
                stroke="#4F5866"
                strokeWidth={1.5}
              />
              {/* New filled directional dot */}
              <circle
                cx={xNew}
                cy={cy}
                r={newR}
                fill={deltaColor}
                stroke="#FBF9F4"
                strokeWidth={1.15}
              />

              {/* Δpp readout */}
              <text
                x={READOUT_RIGHT}
                y={rowY + 16.5}
                textAnchor="end"
                fontSize={11.2}
                fontWeight={600}
                fontFamily='"HakkaAtlas IPA", "Charis SIL", "Gentium Plus", serif'
                fill={deltaColor}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {deltaText}
              </text>

              {/* Holm significance badge */}
              {row.sig_holm ? (
                <g>
                  <rect
                    x={READOUT_RIGHT - 51}
                    y={rowY + 20.5}
                    width={51}
                    height={13.5}
                    rx={6.75}
                    fill="#F7E5E1"
                    stroke="#EBC9C2"
                    strokeWidth={0.7}
                  />
                  <text
                    x={READOUT_RIGHT - 25.5}
                    y={rowY + 30}
                    textAnchor="middle"
                    fontSize={7.9}
                    fontWeight={600}
                    fontFamily='"JetBrains Mono", ui-monospace, monospace'
                    fill="#B83B28"
                  >
                    q &lt; 0.05
                  </text>
                </g>
              ) : (
                <text
                  x={READOUT_RIGHT}
                  y={rowY + 30}
                  textAnchor="end"
                  fontSize={7.8}
                  fontFamily='"JetBrains Mono", ui-monospace, monospace'
                  fill="#9AA1AC"
                >
                  n.s.
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default DiachronySlopeChart;
