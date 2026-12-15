import type { FeatureCollection, Point } from "geojson";
import type { MapPointDatum } from "../types/atlas";

interface PointFeatureProps {
  slug: string;
  color: string;
  baseRadius: number;
  ringRadius: number;
  opacity: number;
  strokeColor: string;
  strokeWidth: number;
  isSelected: boolean;
  isHovered: boolean;
  isPinned: boolean;
  isHighlighted: boolean;
  sortKey: number;
  label: string;
  categoryKey: string;
}

export function buildPointsCollection(
  points: MapPointDatum[],
  selectedSlug: string | null | undefined,
  hoveredSlug: string | null | undefined,
  pinnedSlugs: string[],
): FeatureCollection<Point> {
  const pinned = new Set(pinnedSlugs);
  const features = points.map((p) => {
    const isSelected = selectedSlug != null && p.slug === selectedSlug;
    const isHovered = hoveredSlug != null && p.slug === hoveredSlug;
    const isPinned = pinned.has(p.slug);
    const isHighlighted = Boolean(p.isHighlighted);

    let boost = 1;
    if (isSelected) boost = 1.55;
    else if (isHovered) boost = 1.38;
    else if (isPinned) boost = 1.22;
    else if (isHighlighted) boost = 1.15;

    const rawRadius = Math.max(2.8, p.radius ?? 5.2);
    const baseRadius = rawRadius * boost;
    const ringRadius = baseRadius + 4.2;

    let boostPriority = 0;
    if (isSelected) boostPriority = 400;
    else if (isHovered) boostPriority = 500;
    else if (isPinned) boostPriority = 300;
    else if (isHighlighted) boostPriority = 200;

    let opacity = p.opacity ?? 1;
    if (isSelected || isHovered || isPinned) {
      opacity = Math.max(opacity, 0.96);
    }

    const props: PointFeatureProps = {
      slug: p.slug,
      color: p.color,
      baseRadius,
      ringRadius,
      opacity,
      strokeColor: p.strokeColor ?? "#FBF9F4",
      strokeWidth: p.strokeWidth ?? 1.5,
      isSelected,
      isHovered,
      isPinned,
      isHighlighted,
      // Higher circle-sort-key values draw on top and win hit-testing. Add the
      // dialect-tier tie-breaker below the interaction boosts so a curated
      // variety beats a co-located MCPDict twin by default, while explicit
      // selection/hover/pin/highlight states still take precedence.
      sortKey: boostPriority + rawRadius + (p.priority ?? 0),
      label: p.label ?? "",
      categoryKey: p.categoryKey ?? "",
    };
    return {
      type: "Feature" as const,
      id: p.slug,
      geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] },
      properties: props,
    };
  });
  return { type: "FeatureCollection", features };
}
