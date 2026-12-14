/**
 * StackedBar — Horizontal stacked proportion bar in warm archival paper style.
 *
 * Used by the MC isogloss distribution, dialetc inspector homeland mixture,
 * and migration-stream contact summaries. Non-active segments dim smoothly when
 * an `activeKey` is set, segments expose a crisp hover readout, and clicking a
 * segment toggles selection (`onSelect(key | null)`).
 */
import { useMemo, useState } from "react";
import type { CSSProperties, JSX } from "react";

export interface StackedSegment {
  key: string;
  label: string;
  value: number;
  color: string;
  sublabel?: string;
}

export interface StackedBarProps {
  segments: StackedSegment[];
  activeKey?: string | null;
  onSelect?: (key: string | null) => void;
  height?: number;
}

interface ResolvedSegment extends StackedSegment {
  fraction: number;
  percent: number;
}

export function StackedBar({
  segments,
  activeKey = null,
  onSelect,
  height = 14,
}: StackedBarProps): JSX.Element {
  const [hoverKey, setHoverKey] = useState<string | null>(null);

  const resolved = useMemo<ResolvedSegment[]>(() => {
    const positive = (segments ?? []).filter(
      (seg) => Number.isFinite(seg.value) && seg.value > 0
    );
    const total = positive.reduce((sum, seg) => sum + seg.value, 0);
    if (total <= 0) return [];
    return positive.map((seg) => ({
      ...seg,
      fraction: seg.value / total,
      percent: (seg.value / total) * 100,
    }));
  }, [segments]);

  const totalValue = useMemo(
    () => resolved.reduce((sum, seg) => sum + seg.value, 0),
    [resolved]
  );

  if (resolved.length === 0) {
    return (
      <div
        className="flex w-full items-center justify-center rounded-full border border-dashed border-paper-border bg-paper/70 text-[10px] text-ink-muted"
        style={{ height: Math.max(height, 14) }}
      >
        —
      </div>
    );
  }

  // Tooltip target: the hovered/focused segment only (selection is shown by the ring/dim states).
  const tipSeg = resolved.find((seg) => seg.key === hoverKey) ?? null;

  // Position the readout near the hovered segment centre, clamped for narrow rails
  let tipLeftPct = 50;
  if (tipSeg) {
    let acc = 0;
    for (const seg of resolved) {
      if (seg.key === tipSeg.key) {
        tipLeftPct = (acc + seg.percent / 2);
        break;
      }
      acc += seg.percent;
    }
    tipLeftPct = Math.max(14, Math.min(86, tipLeftPct));
  }

  const interactive = typeof onSelect === "function";

  return (
    <div className="relative w-full select-none">
      {/* Floating parchment tooltip */}
      {tipSeg && (
        <div
          className="pointer-events-none absolute z-20 -top-1 -translate-y-full -translate-x-1/2 whitespace-nowrap rounded-md border border-paper-border bg-paper-elevated/95 px-2 py-1 text-[10px] leading-tight text-ink shadow-atlasSm backdrop-blur-sm"
          style={{ left: `${tipLeftPct}%` }}
          role="status"
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: tipSeg.color }}
            />
            <span className="font-medium">{tipSeg.label}</span>
            <span className="font-ipa tabular-nums text-ink-secondary">
              {tipSeg.percent >= 10
                ? `${tipSeg.percent.toFixed(0)}%`
                : `${tipSeg.percent.toFixed(1)}%`}
            </span>
            {tipSeg.sublabel && (
              <span className="text-ink-muted">· {tipSeg.sublabel}</span>
            )}
          </span>
        </div>
      )}

      {/* Bar track */}
      <div
        className="flex w-full items-stretch overflow-hidden rounded-full bg-paper-warm/80"
        style={{ height, gap: resolved.length > 1 ? 1.5 : 0 }}
        onMouseLeave={() => setHoverKey(null)}
      >
        {resolved.map((seg, index) => {
          const isActive = activeKey === seg.key;
          const dimmed = activeKey != null && !isActive;
          const isHovered = hoverKey === seg.key;
          const roundLeft = index === 0;
          const roundRight = index === resolved.length - 1;
          const radiusClass = `${roundLeft ? "rounded-l-full" : ""} ${roundRight ? "rounded-r-full" : ""}`;
          const style: CSSProperties = {
            width: `${seg.fraction * 100}%`,
            backgroundColor: seg.color,
            opacity: dimmed ? 0.2 : isHovered ? 1 : 0.94,
            transform: isHovered ? "scaleY(1.12)" : "scaleY(1)",
            transformOrigin: "center",
            transition:
              "opacity 200ms ease, transform 160ms ease, filter 160ms ease",
            filter: isHovered ? "saturate(1.08) brightness(1.03)" : "none",
            boxShadow: isActive
              ? "inset 0 0 0 1.5px rgba(251, 249, 244, 0.9)"
              : "inset 0 0 0 0.5px rgba(251, 249, 244, 0.28)",
          };

          const title = `${seg.label}${seg.sublabel ? ` (${seg.sublabel})` : ""} — ${seg.percent.toFixed(1)}%`;

          if (interactive) {
            return (
              <button
                key={seg.key}
                type="button"
                title={title}
                aria-label={`${title}${isActive ? " · selected" : ""}`}
                aria-pressed={isActive}
                className={`${radiusClass} relative block min-w-[3px] cursor-pointer border-0 p-0 outline-none focus-visible:ring-2 focus-visible:ring-seal/60 focus-visible:ring-offset-1 focus-visible:ring-offset-paper-elevated`}
                style={style}
                onMouseEnter={() => setHoverKey(seg.key)}
                onFocus={() => setHoverKey(seg.key)}
                onBlur={() => setHoverKey((prev) => (prev === seg.key ? null : prev))}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect?.(activeKey === seg.key ? null : seg.key);
                }}
              >
                <span className="sr-only">{title}</span>
              </button>
            );
          }

          return (
            <div
              key={seg.key}
              role="img"
              aria-label={title}
              className={`${radiusClass} relative block min-w-[3px]`}
              style={style}
              onMouseEnter={() => setHoverKey(seg.key)}
            >
              <span className="sr-only">{title}</span>
            </div>
          );
        })}
      </div>

      {/* Accessible summary for screen readers */}
      <span className="sr-only">
        {resolved
          .map((seg) => `${seg.label}: ${seg.value.toFixed(2)} / ${totalValue.toFixed(2)}`)
          .join("; ")}
      </span>
    </div>
  );
}

export default StackedBar;
