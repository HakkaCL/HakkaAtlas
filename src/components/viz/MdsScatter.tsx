/**
 * MdsScatter — Pure SVG 2-D Classical MDS scatter of all 225 modern varieties.
 *
 * Points are coloured by subgroup (SUBGROUP_COLORS); the focal variety is an
 * enlarged vermilion-ringed diamond with dashed crosshair hairlines. Hovering
 * a dot enlarges it with a crisp ink ring and floating paper callout, and syncs
 * live with AtlasMap through `onHoverDialect`; clicking selects the dialect.
 */
import { useMemo, useState } from "react";
import type { JSX } from "react";
import type { DialectRecord, DistanceMetric, Lang } from "../../types/atlas";
import { subgroupColor } from "../../utils/colors";

export interface MdsScatterProps {
  dialects: DialectRecord[];
  metric: DistanceMetric;
  focalSlug: string;
  selectedSlug?: string | null;
  hoveredSlug?: string | null;
  onSelectDialect?: (slug: string) => void;
  onHoverDialect?: (slug: string | null) => void;
  lang?: Lang;
  height?: number;
}

interface MdsPoint {
  dialect: DialectRecord;
  x: number;
  y: number;
  color: string;
}

const W = 360;
const PAD_LEFT = 18;
const PAD_RIGHT = 14;
const PAD_TOP = 12;
const PAD_BOTTOM = 22;

function isCjk(ch: string): boolean {
  return /[\u2e80-\u9fff\uf900-\ufaff]/.test(ch);
}

function estimateTextWidth(text: string, fontSize: number): number {
  let units = 0;
  for (const ch of Array.from(text)) {
    units += isCjk(ch) ? 1 : 0.56;
  }
  return units * fontSize;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function MdsScatter({
  dialects,
  metric,
  focalSlug,
  selectedSlug = null,
  hoveredSlug = null,
  onSelectDialect,
  onHoverDialect,
  lang = "zh",
  height = 248,
}: MdsScatterProps): JSX.Element {
  const [internalHover, setInternalHover] = useState<string | null>(null);
  const H = height;

  const layout = useMemo(() => {
    const raw = dialects
      .filter((d) => !d.is_historical)
      .map((d) => {
        const coord = metric === "clad" ? d.mds_clad : d.mds_phon;
        return coord ? { dialect: d, mx: coord[0], my: coord[1] } : null;
      })
      .filter((v): v is { dialect: DialectRecord; mx: number; my: number } => v !== null);

    if (raw.length === 0) {
      return { points: [] as MdsPoint[], plot: { x: PAD_LEFT, y: PAD_TOP, w: W - PAD_LEFT - PAD_RIGHT, h: H - PAD_TOP - PAD_BOTTOM }, zero: null as { x: number; y: number } | null };
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const r of raw) {
      if (r.mx < minX) minX = r.mx;
      if (r.mx > maxX) maxX = r.mx;
      if (r.my < minY) minY = r.my;
      if (r.my > maxY) maxY = r.my;
    }
    const spanX = Math.max(1e-6, maxX - minX);
    const spanY = Math.max(1e-6, maxY - minY);
    const plotW = W - PAD_LEFT - PAD_RIGHT;
    const plotH = H - PAD_TOP - PAD_BOTTOM;
    const scale = Math.min(plotW / spanX, plotH / spanY);
    const drawnW = spanX * scale;
    const drawnH = spanY * scale;
    const offX = PAD_LEFT + (plotW - drawnW) / 2;
    const offY = PAD_TOP + (plotH - drawnH) / 2;

    const toX = (mx: number) => offX + (mx - minX) * scale;
    const toY = (my: number) => offY + (maxY - my) * scale;

    const points: MdsPoint[] = raw.map((r) => ({
      dialect: r.dialect,
      x: toX(r.mx),
      y: toY(r.my),
      color: subgroupColor(r.dialect),
    }));

    const zero =
      minX <= 0 && maxX >= 0 && minY <= 0 && maxY >= 0
        ? { x: toX(0), y: toY(0) }
        : null;

    return { points, plot: { x: PAD_LEFT, y: PAD_TOP, w: plotW, h: plotH }, zero };
  }, [dialects, metric, H]);

  const { points, plot, zero } = layout;
  const bySlug = useMemo(() => {
    const map = new Map<string, MdsPoint>();
    for (const p of points) map.set(p.dialect.slug, p);
    return map;
  }, [points]);

  const focal = bySlug.get(focalSlug) ?? null;
  const activeHoverSlug = internalHover ?? hoveredSlug;
  const hovered = activeHoverSlug ? bySlug.get(activeHoverSlug) ?? null : null;
  const selected = selectedSlug ? bySlug.get(selectedSlug) ?? null : null;
  const hoveredExternal = hoveredSlug ? bySlug.get(hoveredSlug) ?? null : null;
  const calloutPoint = hovered ?? hoveredExternal;

  if (points.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-paper-border bg-paper/70 text-xs text-ink-muted"
        style={{ height }}
      >
        {lang === "en" ? "No MDS coordinates available" : "暫無 MDS 親緣座標"}
      </div>
    );
  }

  // Floating callout geometry for the hovered variety
  let callout: {
    x: number;
    y: number;
    w: number;
    h: number;
    textX: number;
    textY: number;
    name: string;
    color: string;
  } | null = null;
  if (calloutPoint) {
    const name = calloutPoint.dialect.name_trad || calloutPoint.dialect.slug;
    const fontSize = 9.5;
    const boxW = Math.min(
      W - 8,
      Math.max(48, estimateTextWidth(name, fontSize) + 24)
    );
    const boxH = 21;
    const bx = clamp(calloutPoint.x - boxW / 2, 4, W - boxW - 4);
    const above = calloutPoint.y > 38;
    const by = clamp(above ? calloutPoint.y - 28 : calloutPoint.y + 14, 4, H - boxH - 4);
    callout = {
      x: bx,
      y: by,
      w: boxW,
      h: boxH,
      textX: bx + 16,
      textY: by + 13.6,
      name,
      color: calloutPoint.color,
    };
  }

  return (
    <div className="relative w-full">
      <svg
        role="img"
        aria-label={
          lang === "en"
            ? "Two-dimensional MDS affinity scatter of 225 modern Hakka varieties"
            : "225 個現代客家方言點二維 MDS 親緣散點圖"
        }
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full"
        preserveAspectRatio="xMidYMid meet"
        onMouseLeave={() => {
          if (internalHover) {
            setInternalHover(null);
            onHoverDialect?.(null);
          }
        }}
      >
        {/* Paper plot field */}
        <rect
          x={plot.x - 4}
          y={plot.y - 4}
          width={plot.w + 8}
          height={plot.h + 8}
          rx={8}
          fill="#FAF7F1"
          stroke="#EFEAE0"
          strokeWidth={1}
        />

        {/* Subtle quarter graticule */}
        {[0.25, 0.5, 0.75].map((f) => (
          <g key={`grid-${f}`} opacity={0.55}>
            <line
              x1={plot.x + plot.w * f}
              y1={plot.y}
              x2={plot.x + plot.w * f}
              y2={plot.y + plot.h}
              stroke="#EFEAE0"
              strokeWidth={0.7}
            />
            <line
              x1={plot.x}
              y1={plot.y + plot.h * f}
              x2={plot.x + plot.w}
              y2={plot.y + plot.h * f}
              stroke="#EFEAE0"
              strokeWidth={0.7}
            />
          </g>
        ))}

        {/* Zero-axes if the origin lies inside the projection */}
        {zero && (
          <g opacity={0.65}>
            <line
              x1={zero.x}
              y1={plot.y}
              x2={zero.x}
              y2={plot.y + plot.h}
              stroke="#DDD5C6"
              strokeWidth={0.8}
              strokeDasharray="2 3"
            />
            <line
              x1={plot.x}
              y1={zero.y}
              x2={plot.x + plot.w}
              y2={zero.y}
              stroke="#DDD5C6"
              strokeWidth={0.8}
              strokeDasharray="2 3"
            />
          </g>
        )}

        {/* Axis captions */}
        <text
          x={W - 8}
          y={H - 6}
          textAnchor="end"
          fontSize={7.5}
          fontFamily='"JetBrains Mono", ui-monospace, monospace'
          fill="#7C8491"
          opacity={0.85}
        >
          MDS-1
        </text>
        <text
          x={9}
          y={PAD_TOP + 2}
          fontSize={7.5}
          fontFamily='"JetBrains Mono", ui-monospace, monospace'
          fill="#7C8491"
          opacity={0.85}
          transform={`rotate(-90 9 ${PAD_TOP + 2})`}
          textAnchor="end"
        >
          MDS-2
        </text>

        {/* Background dots (stable DOM order to prevent hover flicker) */}
        {points.map((p) => {
          if (p.dialect.slug === focalSlug) return null;
          const isSel = p.dialect.slug === selectedSlug;
          const isHov =
            p.dialect.slug === activeHoverSlug || p.dialect.slug === hoveredSlug;
          const r = isHov ? 4.6 : isSel ? 3.9 : 2.35;
          return (
            <g
              key={p.dialect.slug}
              className="cursor-pointer outline-none"
              role="button"
              tabIndex={0}
              aria-label={`${p.dialect.name_trad} · ${p.dialect.subgroup_short}`}
              onMouseEnter={() => {
                setInternalHover(p.dialect.slug);
                onHoverDialect?.(p.dialect.slug);
              }}
              onMouseLeave={() => {
                setInternalHover((prev) => (prev === p.dialect.slug ? null : prev));
                onHoverDialect?.(null);
              }}
              onFocus={() => {
                setInternalHover(p.dialect.slug);
                onHoverDialect?.(p.dialect.slug);
              }}
              onBlur={() => {
                setInternalHover((prev) => (prev === p.dialect.slug ? null : prev));
                onHoverDialect?.(null);
              }}
              onClick={() => onSelectDialect?.(p.dialect.slug)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectDialect?.(p.dialect.slug);
                }
              }}
            >
              <title>
                {`${p.dialect.name_trad} · ${p.dialect.subgroup_short} · δ ${
                  metric === "clad" ? p.dialect.delta_clad ?? "—" : p.dialect.delta_phon ?? "—"
                }`}
              </title>
              {/* Generous transparent hit target */}
              <circle cx={p.x} cy={p.y} r={6.5} fill="transparent" pointerEvents="all" />
              <circle
                cx={p.x}
                cy={p.y}
                r={r}
                fill={p.color}
                fillOpacity={isHov || isSel ? 1 : 0.76}
                stroke={isHov || isSel ? "#1B2028" : "#FBF9F4"}
                strokeWidth={isHov || isSel ? 1.4 : 0.8}
              />
            </g>
          );
        })}

        {/* Focal crosshair hairlines */}
        {focal && (
          <g pointerEvents="none">
            <line
              x1={focal.x}
              y1={plot.y}
              x2={focal.x}
              y2={plot.y + plot.h}
              stroke="#B83B28"
              strokeWidth={0.8}
              strokeDasharray="3 3"
              opacity={0.45}
            />
            <line
              x1={plot.x}
              y1={focal.y}
              x2={plot.x + plot.w}
              y2={focal.y}
              stroke="#B83B28"
              strokeWidth={0.8}
              strokeDasharray="3 3"
              opacity={0.45}
            />
            {/* Faint crosshair centre ring */}
            <circle
              cx={focal.x}
              cy={focal.y}
              r={10.5}
              fill="none"
              stroke="#B83B28"
              strokeWidth={0.9}
              opacity={0.3}
            />
            {/* Vermilion-ringed diamond */}
            <g transform={`rotate(45 ${focal.x} ${focal.y})`}>
              <rect
                x={focal.x - 5.6}
                y={focal.y - 5.6}
                width={11.2}
                height={11.2}
                rx={1.2}
                fill="#B83B28"
                stroke="#FBF9F4"
                strokeWidth={1.6}
              />
              <rect
                x={focal.x - 8.2}
                y={focal.y - 8.2}
                width={16.4}
                height={16.4}
                rx={1.8}
                fill="none"
                stroke="#B83B28"
                strokeWidth={1.25}
              />
            </g>
            <circle
              cx={focal.x}
              cy={focal.y}
              r={1.8}
              fill="#FBF9F4"
              opacity={0.92}
            />
            {/* Permanent focal name tag, clamped inside plot */}
            {(() => {
              const label = focal.dialect.name_trad;
              const tw = estimateTextWidth(label, 9) + 6;
              const rightSide = focal.x < W - 64;
              const tx = rightSide
                ? clamp(focal.x + 12, plot.x + 4, W - 4 - tw)
                : clamp(focal.x - 12 - tw, 4, W - 4 - tw);
              const ty = clamp(focal.y - 10, plot.y + 8, plot.y + plot.h - 4);
              return (
                <g>
                  <text
                    x={tx}
                    y={ty}
                    fontSize={9}
                    fontWeight={600}
                    fontFamily='"Noto Serif TC", "Source Han Serif TC", Georgia, serif'
                    fill="#B83B28"
                    stroke="#FBF9F4"
                    strokeWidth={2.6}
                    paintOrder="stroke"
                  >
                    {label}
                  </text>
                </g>
              );
            })()}
          </g>
        )}

        {/* Selected ring overlay (non-hovered) */}
        {selected &&
          selected.dialect.slug !== activeHoverSlug &&
          selected.dialect.slug !== focalSlug && (
          <g pointerEvents="none">
            <circle
              cx={selected.x}
              cy={selected.y}
              r={5.2}
              fill={selected.color}
              stroke="#1B2028"
              strokeWidth={1.4}
            />
            <circle
              cx={selected.x}
              cy={selected.y}
              r={7.6}
              fill="none"
              stroke="#1B2028"
              strokeWidth={0.8}
              opacity={0.45}
            />
          </g>
        )}

        {/* Hovered dot enlarged with crisp ink ring */}
        {hovered && hovered.dialect.slug !== focalSlug && (
          <g pointerEvents="none">
            <circle
              cx={hovered.x}
              cy={hovered.y}
              r={5.4}
              fill={hovered.color}
              stroke="#1B2028"
              strokeWidth={1.5}
            />
            <circle
              cx={hovered.x}
              cy={hovered.y}
              r={8.4}
              fill="none"
              stroke="#1B2028"
              strokeWidth={0.8}
              opacity={0.4}
            />
          </g>
        )}

        {/* Floating name callout */}
        {callout && (
          <g pointerEvents="none">
            <rect
              x={callout.x}
              y={callout.y}
              width={callout.w}
              height={callout.h}
              rx={5}
              fill="#FBF9F4"
              stroke="#DFD8CA"
              strokeWidth={0.9}
            />
            <circle cx={callout.x + 8} cy={callout.y + callout.h / 2} r={2.4} fill={callout.color} />
            <text
              x={callout.textX}
              y={callout.textY}
              fontSize={9.5}
              fontWeight={600}
              fontFamily='"Noto Serif TC", "Source Han Serif TC", Georgia, serif'
              fill="#1B2028"
            >
              {callout.name}
            </text>
          </g>
        )}
      </svg>

      {/* Footer micro-caption */}
      <div className="mt-1 flex items-center justify-between px-0.5 text-[9.5px] text-ink-muted">
        <span>
          {lang === "en"
            ? `225 modern varieties · ${metric === "clad" ? "Cladistic" : "Phonetic"} MDS`
            : `225 現代方言點 · ${metric === "clad" ? "分支距離" : "語音距離"} MDS`}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2 w-2 rotate-45 border border-seal bg-seal" />
          {lang === "en" ? "Focal" : "焦點"}
        </span>
      </div>
    </div>
  );
}

export default MdsScatter;
