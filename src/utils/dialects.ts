import type { DialectRecord, DialectTier, MapPointDatum } from "../types/atlas";

/**
 * Map-symbol preference by data tier. When two varieties share (almost) the
 * same coordinates — e.g. 大埔百侯 is both a curated core point and an MCPDict
 * corpus point — the curated one must be drawn, hovered and clicked first.
 * Higher values sort later in MapLibre's circle-sort-key order (on top).
 */
const TIER_MAP_PRIORITY: Record<DialectTier, number> = {
  standard: 4,
  core: 3,
  taiwan: 2,
  mcpdict: 1,
};

export function dialectPointPriority(tier: DialectTier): number {
  return TIER_MAP_PRIORITY[tier] ?? 0;
}

/**
 * Attach map-only metadata to dialect points without changing the original
 * point data: a dialect-tier tie-breaker and, when no label was supplied, a
 * default place-name label (character mode supplies its reading label first).
 * Slugs that are not dialects (e.g. homeland centroids) are left untouched.
 */
export function applyDialectPointPriority(
  points: MapPointDatum[],
  dialects: readonly DialectRecord[],
): MapPointDatum[] {
  const dialectBySlug = new Map<string, DialectRecord>();
  for (const dialect of dialects) dialectBySlug.set(dialect.slug, dialect);
  return points.map((point) => {
    const dialect = dialectBySlug.get(point.slug);
    if (!dialect) return point;
    return {
      ...point,
      priority: dialectPointPriority(dialect.tier),
      label: point.label ?? dialect.name_trad,
    };
  });
}
