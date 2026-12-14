import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, JSX } from "react";
import maplibregl from "maplibre-gl";
import type {
  GeoJSONSource,
  LayerSpecification,
  MapLayerMouseEvent,
  MapLibreMap,
  Marker as MapLibreMarker,
  StyleSpecification,
} from "maplibre-gl";
import type { FeatureCollection, LineString, Point, Polygon } from "geojson";
import { Compass, Minus, Plus } from "lucide-react";
import type {
  AtlasMapHandle,
  AtlasMapProps,
  BasemapStyle,
  Lang,
  MapArcDatum,
  MapPointDatum,
  MapPolygonDatum,
  RegionPresetKey,
} from "../types/atlas";
import { t } from "../i18n/strings";
import {
  GEOGRAPHIC_WATERMARKS,
  REGION_PRESETS,
  atlasPngFilename,
  buildCurvedArc,
  composeAtlasPng,
  downloadBlob,
} from "../utils/geo";
import { withAlpha } from "../utils/colors";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const CARTO_VOYAGER_TILES = "https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}@2x.png";
const ESRI_LIGHT_GRAY_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}";
const ESRI_LIGHT_GRAY_REF_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}";
const CARTO_PROBE_TILE =
  "https://a.basemaps.cartocdn.com/rastertiles/voyager/3/6/3@2x.png";

type ModernTileMode = "carto" | "esri";

let modernTileModePromise: Promise<ModernTileMode> | null = null;

function probeTileImage(url: string, timeoutMs = 4200): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || typeof Image === "undefined") {
      resolve(null);
      return;
    }
    const img = new Image();
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(null);
    }, timeoutMs);
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok ? img : null);
    };
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    img.crossOrigin = "anonymous";
    img.src = url;
  });
}

/**
 * Carto Voyager now serves "API KEY REQUIRED" placeholder tiles (256×256) to
 * keyless clients, whereas genuine @2x Voyager tiles are 512×512. Probe once
 * and gracefully fall back to the keyless Esri Light Gray modern basemap when
 * Carto tiles are unavailable, keeping the modern style crisp everywhere.
 */
function resolveModernTileMode(): Promise<ModernTileMode> {
  if (!modernTileModePromise) {
    modernTileModePromise = probeTileImage(CARTO_PROBE_TILE).then((img) =>
      img && img.naturalWidth >= 400 ? ("carto" as const) : ("esri" as const),
    );
  }
  return modernTileModePromise;
}

const EDITORIAL_LAYER_IDS = [
  "base-graticule",
  "base-land-fill",
  "base-land-outline",
  "base-rivers",
  "base-provinces",
  "base-borders",
] as const;

const OVERLAY_SOURCE_IDS = ["isogloss-polygons", "affinity-arcs", "dialect-points"] as const;

const INITIAL_VIEW = { center: [115.6, 24.4] as [number, number], zoom: 5.8 };

const EMPTY_PINNED: string[] = [];

const REGION_SHORT_EN: Record<RegionPresetKey, string> = {
  all: "Overview",
  homeland: "Homeland",
  meihui: "Meihui",
  taiwan: "Taiwan Six",
  islands: "Islands",
  nanyang: "Nanyang",
};

interface CoreLandmark {
  slug: string;
  label_zh: string;
  label_en: string;
  priority: number;
}

/** Curated core dialect landmarks (priority order, highest first). */
const CORE_LANDMARKS: CoreLandmark[] = [
  { slug: "meixian", label_zh: "梅縣", label_en: "Meixian", priority: 10 },
  { slug: "tw-sixian", label_zh: "臺灣四縣", label_en: "Taiwan Sixian", priority: 9 },
  { slug: "huiyang", label_zh: "惠陽", label_en: "Huiyang", priority: 8 },
  { slug: "changting", label_zh: "長汀", label_en: "Changting", priority: 8 },
  { slug: "tw-hailu", label_zh: "臺灣海陸", label_en: "Taiwan Hailu", priority: 8 },
  { slug: "hongkong-newterritories", label_zh: "香港新界", label_en: "HK New Territories", priority: 7 },
  { slug: "mcp:成都龍潭", label_zh: "成都龍潭", label_en: "Chengdu Longtan", priority: 7 },
  { slug: "tw-dabu", label_zh: "臺灣大埔", label_en: "Taiwan Dabu", priority: 6 },
  { slug: "tw-nansixian", label_zh: "臺灣南四縣", label_en: "Taiwan South Sixian", priority: 6 },
  { slug: "xingning", label_zh: "興寧", label_en: "Xingning", priority: 5 },
  { slug: "wuhua", label_zh: "五華", label_en: "Wuhua", priority: 5 },
  { slug: "shenzhen-baoan", label_zh: "深圳寶安", label_en: "Shenzhen Bao'an", priority: 5 },
];

/* ------------------------------------------------------------------ */
/*  Base style (editorial vector layers + dormant modern raster)       */
/* ------------------------------------------------------------------ */

function geoAssetUrl(file: string): string {
  if (typeof window === "undefined") return `./geo/${file}`;
  try {
    return new URL(`./geo/${file}`, window.location.href).toString();
  } catch {
    return `./geo/${file}`;
  }
}

function buildAtlasStyle(): StyleSpecification {
  return {
    version: 8,
    name: "HakkaAtlas Editorial",
    sources: {
      graticule: { type: "geojson", data: geoAssetUrl("graticule.geojson") },
      land: { type: "geojson", data: geoAssetUrl("land.geojson") },
      rivers: { type: "geojson", data: geoAssetUrl("rivers.geojson") },
      provinces: { type: "geojson", data: geoAssetUrl("provinces.geojson") },
      borders: { type: "geojson", data: geoAssetUrl("borders.geojson") },
      "carto-voyager": {
        type: "raster",
        tiles: [CARTO_VOYAGER_TILES],
        tileSize: 256,
        maxzoom: 19,
        attribution: "© OpenStreetMap contributors © CARTO",
      },
      "esri-gray": {
        type: "raster",
        tiles: [ESRI_LIGHT_GRAY_TILES],
        tileSize: 256,
        maxzoom: 16,
        attribution: "Esri, HERE, Garmin, © OpenStreetMap contributors",
      },
      "esri-gray-ref": {
        type: "raster",
        tiles: [ESRI_LIGHT_GRAY_REF_TILES],
        tileSize: 256,
        maxzoom: 16,
      },
    },
    layers: [
      {
        id: "base-background",
        type: "background",
        paint: { "background-color": "#DDE6EC" },
      },
      {
        id: "base-raster-modern",
        type: "raster",
        source: "carto-voyager",
        layout: { visibility: "none" },
        paint: {
          "raster-saturation": -0.26,
          "raster-contrast": -0.02,
          "raster-fade-duration": 140,
        },
      },
      {
        id: "base-raster-esri",
        type: "raster",
        source: "esri-gray",
        layout: { visibility: "none" },
        paint: {
          "raster-contrast": 0.02,
          "raster-fade-duration": 140,
        },
      },
      {
        id: "base-raster-esri-ref",
        type: "raster",
        source: "esri-gray-ref",
        layout: { visibility: "none" },
        paint: {
          "raster-opacity": 0.72,
          "raster-fade-duration": 140,
        },
      },
      {
        id: "base-graticule",
        type: "line",
        source: "graticule",
        paint: {
          "line-color": "#E8E3D9",
          "line-width": 0.65,
          "line-opacity": 0.9,
        },
      },
      {
        id: "base-land-fill",
        type: "fill",
        source: "land",
        paint: {
          "fill-color": "#F4EFE6",
          "fill-antialias": true,
        },
      },
      {
        id: "base-land-outline",
        type: "line",
        source: "land",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#B5AEA0",
          "line-width": 0.7,
          "line-opacity": 0.92,
        },
      },
      {
        id: "base-rivers",
        type: "line",
        source: "rivers",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#B5CAD6",
          "line-width": 0.75,
          "line-opacity": 0.86,
        },
      },
      {
        id: "base-provinces",
        type: "line",
        source: "provinces",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#CFC7B8",
          "line-width": 0.65,
          "line-dasharray": [2.5, 2.5],
          "line-opacity": 0.9,
        },
      },
      {
        id: "base-borders",
        type: "line",
        source: "borders",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#AFA696",
          "line-width": 0.85,
          "line-opacity": 0.88,
        },
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/*  Dynamic overlay layers                                             */
/* ------------------------------------------------------------------ */

const ISOGLOSS_FILL_LAYER: LayerSpecification = {
  id: "isogloss-fill",
  type: "fill",
  source: "isogloss-polygons",
  paint: {
    "fill-color": ["coalesce", ["get", "fillColor"], "#B83B28"],
    "fill-opacity": 0.13,
  },
};

const ISOGLOSS_LINE_LAYER: LayerSpecification = {
  id: "isogloss-line",
  type: "line",
  source: "isogloss-polygons",
  layout: { "line-join": "round", "line-cap": "round" },
  paint: {
    "line-color": ["coalesce", ["get", "strokeColor"], "#B83B28"],
    "line-width": 1.4,
    "line-opacity": 0.85,
    "line-dasharray": [4, 3],
  },
};

const ARC_CASING_LAYER: LayerSpecification = {
  id: "affinity-arcs-casing",
  type: "line",
  source: "affinity-arcs",
  layout: { "line-join": "round", "line-cap": "round" },
  paint: {
    "line-color": "#FBF9F4",
    "line-width": ["+", ["coalesce", ["get", "width"], 1.6], 2.2],
    "line-opacity": 0.5,
  },
};

const ARC_LINE_LAYER: LayerSpecification = {
  id: "affinity-arcs-line",
  type: "line",
  source: "affinity-arcs",
  layout: { "line-join": "round", "line-cap": "round" },
  paint: {
    "line-color": ["coalesce", ["get", "color"], "#244C6E"],
    "line-width": ["coalesce", ["get", "width"], 1.6],
    "line-opacity": ["coalesce", ["get", "opacity"], 0.7],
  },
};

const POINT_RING_LAYER: LayerSpecification = {
  id: "dialect-points-ring",
  type: "circle",
  source: "dialect-points",
  filter: ["any", ["get", "isSelected"], ["get", "isHovered"], ["get", "isPinned"]],
  paint: {
    "circle-color": "#B83B28",
    "circle-opacity": ["case", ["get", "isSelected"], 0.07, 0],
    "circle-radius": [
      "interpolate",
      ["linear"],
      ["zoom"],
      2.5,
      ["*", ["coalesce", ["get", "ringRadius"], 9.4], 0.72],
      5.5,
      ["coalesce", ["get", "ringRadius"], 9.4],
      8.5,
      ["*", ["coalesce", ["get", "ringRadius"], 9.4], 1.35],
      11.5,
      ["*", ["coalesce", ["get", "ringRadius"], 9.4], 1.9],
    ],
    "circle-stroke-color": [
      "case",
      ["get", "isSelected"],
      "#1B2028",
      ["get", "isHovered"],
      "#1B2028",
      "#B83B28",
    ],
    "circle-stroke-width": [
      "case",
      ["get", "isSelected"],
      2,
      ["get", "isHovered"],
      1.8,
      1.5,
    ],
    "circle-stroke-opacity": 0.92,
  },
};

const POINT_LAYER: LayerSpecification = {
  id: "dialect-points",
  type: "circle",
  source: "dialect-points",
  layout: {
    "circle-sort-key": ["coalesce", ["get", "sortKey"], 0],
  },
  paint: {
    "circle-color": ["coalesce", ["get", "color"], "#6C737E"],
    "circle-radius": [
      "interpolate",
      ["linear"],
      ["zoom"],
      2.5,
      ["*", ["coalesce", ["get", "baseRadius"], 5.2], 0.72],
      5.5,
      ["coalesce", ["get", "baseRadius"], 5.2],
      8.5,
      ["*", ["coalesce", ["get", "baseRadius"], 5.2], 1.35],
      11.5,
      ["*", ["coalesce", ["get", "baseRadius"], 5.2], 1.9],
    ],
    "circle-opacity": ["coalesce", ["get", "opacity"], 1],
    "circle-stroke-color": ["coalesce", ["get", "strokeColor"], "#FBF9F4"],
    "circle-stroke-width": ["coalesce", ["get", "strokeWidth"], 1.5],
    "circle-stroke-opacity": 0.96,
  },
};

const OVERLAY_LAYERS: LayerSpecification[] = [
  ISOGLOSS_FILL_LAYER,
  ISOGLOSS_LINE_LAYER,
  ARC_CASING_LAYER,
  ARC_LINE_LAYER,
  POINT_RING_LAYER,
  POINT_LAYER,
];

/* ------------------------------------------------------------------ */
/*  GeoJSON builders                                                   */
/* ------------------------------------------------------------------ */

function emptyFeatureCollection(): FeatureCollection {
  return { type: "FeatureCollection", features: [] };
}

const EMPTY_ARCS_FC: FeatureCollection<LineString> = {
  type: "FeatureCollection",
  features: [],
};

const EMPTY_POLYGONS_FC: FeatureCollection<Polygon> = {
  type: "FeatureCollection",
  features: [],
};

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

function buildPointsCollection(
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
      sortKey: boostPriority + rawRadius,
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

function buildArcsCollection(arcs: MapArcDatum[]): FeatureCollection<LineString> {
  const features = arcs.map((arc) => ({
    type: "Feature" as const,
    id: arc.id,
    geometry: {
      type: "LineString" as const,
      coordinates: buildCurvedArc(arc.from, arc.to, 44),
    },
    properties: {
      id: arc.id,
      color: arc.color,
      width: arc.width ?? 1.6,
      opacity: arc.opacity ?? 0.68,
      label: arc.label ?? "",
    },
  }));
  return { type: "FeatureCollection", features };
}

function closeRing(ring: Array<[number, number]>): Array<[number, number]> {
  if (ring.length === 0) return ring;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) return ring;
  return [...ring, [first[0], first[1]]];
}

function buildPolygonsCollection(polygons: MapPolygonDatum[]): FeatureCollection<Polygon> {
  const features = polygons
    .map((poly) => closeRing(poly.coordinates))
    .map((ring, idx) => ({ ring, poly: polygons[idx] }))
    .filter(({ ring }) => ring.length >= 4)
    .map(({ ring, poly }) => ({
      type: "Feature" as const,
      id: poly.id,
      geometry: {
        type: "Polygon" as const,
        coordinates: [ring as [number, number][]],
      },
      properties: {
        id: poly.id,
        fillColor: poly.fillColor,
        strokeColor: poly.strokeColor,
        label: poly.label ?? "",
      },
    }));
  return { type: "FeatureCollection", features };
}

function applyBasemapVisibility(
  map: MapLibreMap,
  basemap: BasemapStyle,
  tileMode: ModernTileMode,
): void {
  const modern = basemap === "modern";
  for (const id of EDITORIAL_LAYER_IDS) {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, "visibility", modern ? "none" : "visible");
    }
  }
  const setVisibility = (id: string, visible: boolean) => {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
    }
  };
  setVisibility("base-raster-modern", modern && tileMode === "carto");
  setVisibility("base-raster-esri", modern && tileMode === "esri");
  setVisibility("base-raster-esri-ref", modern && tileMode === "esri");
}

/** Slightly richer paper/ocean contrast for the embedded compact mini-map. */
function applyCompactEditorialTone(map: MapLibreMap): void {
  if (!map.getLayer("base-land-fill")) return;
  try {
    map.setPaintProperty("base-background", "background-color", "#CFE0EB");
    map.setPaintProperty("base-land-fill", "fill-color", "#F0E9DC");
    map.setPaintProperty("base-land-outline", "line-color", "#9F9686");
    map.setPaintProperty("base-land-outline", "line-width", 0.9);
    map.setPaintProperty("base-rivers", "line-color", "#8DB3C8");
    map.setPaintProperty("base-rivers", "line-width", 1.15);
    map.setPaintProperty("base-provinces", "line-color", "#C4BAA8");
    map.setPaintProperty("base-provinces", "line-width", 0.85);
  } catch {
    /* paint properties unavailable before style load */
  }
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

interface CursorHover {
  slug: string;
  x: number;
  y: number;
}

interface CoreMarkerEntry {
  slug: string;
  el: HTMLDivElement;
  priority: number;
}

export function AtlasMap({
  points,
  arcs,
  polygons,
  selectedSlug,
  hoveredSlug,
  pinnedSlugs,
  basemap,
  showCoreLabels = false,
  lang,
  flyToTarget,
  onSelectDialect,
  onHoverDialect,
  mapRefHandle,
  compact = false,
  leftOffsetPx = 0,
  rightOffsetPx = 0,
  hideCameraBar = false,
  isMobile = false,
  bottomOffsetPx = 0,
}: AtlasMapProps): JSX.Element {
  const ui = t(lang);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  const [loaded, setLoaded] = useState(false);
  const [mapError, setMapError] = useState(false);
  const [cursorHover, setCursorHover] = useState<CursorHover | null>(null);
  const [, setViewTick] = useState(0);
  const [activePreset, setActivePreset] = useState<RegionPresetKey | null>(null);
  const [modernTileMode, setModernTileMode] = useState<ModernTileMode>("carto");

  const pinned = pinnedSlugs ?? EMPTY_PINNED;

  // Latest-value refs consumed by imperative MapLibre handlers.
  const basemapRef = useRef<BasemapStyle>(basemap);
  const langRef = useRef<Lang>(lang);
  const compactRef = useRef<boolean>(compact);
  const flyToTargetRef = useRef(flyToTarget);
  const onSelectRef = useRef(onSelectDialect);
  const onHoverRef = useRef(onHoverDialect);
  const modernTileModeRef = useRef<ModernTileMode>(modernTileMode);
  basemapRef.current = basemap;
  langRef.current = lang;
  compactRef.current = compact;
  flyToTargetRef.current = flyToTarget;
  onSelectRef.current = onSelectDialect;
  onHoverRef.current = onHoverDialect;
  modernTileModeRef.current = modernTileMode;

  const hoveredSlugRef = useRef<string | null>(hoveredSlug ?? null);
  const cursorSlugRef = useRef<string | null>(null);
  const coreMarkersRef = useRef<CoreMarkerEntry[]>([]);
  const coreMarkerObjsRef = useRef<MapLibreMarker[]>([]);
  const declutterCoreRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    hoveredSlugRef.current = hoveredSlug ?? null;
  }, [hoveredSlug]);

  useEffect(() => {
    let cancelled = false;
    void resolveModernTileMode().then((mode) => {
      if (cancelled) return;
      modernTileModeRef.current = mode;
      setModernTileMode(mode);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------------------------------------------------------------- */
  /*  GeoJSON collections for dynamic overlays                        */
  /* ---------------------------------------------------------------- */

  const pinnedKey = pinned.join("|");
  // Keep array identity stable when membership is unchanged (e.g. inline []).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stablePinned = useMemo(() => pinned, [pinnedKey]);
  const pointsFc = useMemo(
    () => buildPointsCollection(points, selectedSlug, hoveredSlug, stablePinned),
    [points, selectedSlug, hoveredSlug, stablePinned],
  );
  const arcsFc = useMemo(
    () => (arcs && arcs.length > 0 ? buildArcsCollection(arcs) : EMPTY_ARCS_FC),
    [arcs],
  );
  const polygonsFc = useMemo(
    () => (polygons && polygons.length > 0 ? buildPolygonsCollection(polygons) : EMPTY_POLYGONS_FC),
    [polygons],
  );

  /* ---------------------------------------------------------------- */
  /*  Map lifecycle (created exactly once per mount)                  */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    setMapError(false);
    setLoaded(false);

    let map: MapLibreMap;
    try {
      map = new maplibregl.Map({
        container,
        style: buildAtlasStyle(),
        center: INITIAL_VIEW.center,
        zoom: INITIAL_VIEW.zoom,
        minZoom: 2,
        maxZoom: 14,
        attributionControl: false,
        canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        renderWorldCopies: false,
        fadeDuration: 120,
      });
    } catch {
      setMapError(true);
      return;
    }

    mapRef.current = map;
    // Offline-safe: tile/source network errors are swallowed gracefully.
    map.on("error", () => undefined);

    let rafId: number | null = null;

    const handlePointMove = (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      const props = feature?.properties as Record<string, unknown> | undefined;
      const slugVal = props?.slug;
      if (typeof slugVal !== "string" || !slugVal) return;
      const canvas = map.getCanvas();
      if (canvas.style.cursor !== "pointer") canvas.style.cursor = "pointer";
      cursorSlugRef.current = slugVal;
      setCursorHover({ slug: slugVal, x: e.point.x, y: e.point.y });
      if (hoveredSlugRef.current !== slugVal) {
        hoveredSlugRef.current = slugVal;
        onHoverRef.current?.(slugVal);
      }
    };

    const handlePointLeave = () => {
      const hadCursorHover = cursorSlugRef.current !== null;
      cursorSlugRef.current = null;
      const canvas = map.getCanvas();
      if (canvas.style.cursor === "pointer") canvas.style.cursor = "";
      setCursorHover(null);
      if (hadCursorHover) {
        hoveredSlugRef.current = null;
        onHoverRef.current?.(null);
      }
    };

    const handlePointClick = (e: MapLayerMouseEvent) => {
      const feature = e.features?.[0];
      const props = feature?.properties as Record<string, unknown> | undefined;
      const slugVal = props?.slug;
      if (typeof slugVal === "string" && slugVal) {
        onSelectRef.current?.(slugVal);
      }
    };

    const scheduleViewUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        declutterCoreRef.current?.();
        if (hoveredSlugRef.current && !cursorSlugRef.current) {
          setViewTick((v) => v + 1);
        }
      });
    };

    map.on("load", () => {
      // Dynamic overlay sources
      for (const sourceId of OVERLAY_SOURCE_IDS) {
        map.addSource(sourceId, { type: "geojson", data: emptyFeatureCollection() });
      }
      for (const layer of OVERLAY_LAYERS) {
        map.addLayer(layer);
      }
      applyBasemapVisibility(map, basemapRef.current, modernTileModeRef.current);
      if (compactRef.current) applyCompactEditorialTone(map);

      map.on("mousemove", "dialect-points", handlePointMove);
      map.on("mouseleave", "dialect-points", handlePointLeave);
      map.on("click", "dialect-points", handlePointClick);

      setLoaded(true);
    });

    map.on("dragstart", () => {
      if (cursorSlugRef.current !== null) {
        cursorSlugRef.current = null;
        const canvas = map.getCanvas();
        if (canvas.style.cursor === "pointer") canvas.style.cursor = "";
        setCursorHover(null);
        hoveredSlugRef.current = null;
        onHoverRef.current?.(null);
      }
    });

    map.on("move", scheduleViewUpdate);
    map.on("moveend", scheduleViewUpdate);
    map.on("resize", scheduleViewUpdate);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        if (mapRef.current === map) map.resize();
      });
      resizeObserver.observe(container);
    }

    const handleWindowResize = () => {
      if (mapRef.current === map) map.resize();
    };
    window.addEventListener("resize", handleWindowResize);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleWindowResize);
      resizeObserver?.disconnect();
      if (mapRef.current === map) mapRef.current = null;
      try {
        map.remove();
      } catch {
        /* map already disposed */
      }
      setLoaded(false);
    };
  }, []);

  /* ---------------------------------------------------------------- */
  /*  Sync dynamic overlays without recreating the map                */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const polySrc = map.getSource("isogloss-polygons") as GeoJSONSource | undefined;
    const arcSrc = map.getSource("affinity-arcs") as GeoJSONSource | undefined;
    const pointSrc = map.getSource("dialect-points") as GeoJSONSource | undefined;
    polySrc?.setData(polygonsFc);
    arcSrc?.setData(arcsFc);
    pointSrc?.setData(pointsFc);
  }, [loaded, polygonsFc, arcsFc, pointsFc]);

  /* ---------------------------------------------------------------- */
  /*  Basemap switching                                               */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    applyBasemapVisibility(map, basemap, modernTileMode);
  }, [basemap, loaded, modernTileMode]);

  /* ---------------------------------------------------------------- */
  /*  Camera flyTo requests from App                                  */
  /* ---------------------------------------------------------------- */

  const flySeq = flyToTarget?.seq ?? 0;
  useEffect(() => {
    const map = mapRef.current;
    const target = flyToTargetRef.current;
    if (!map || !loaded || !target) return;
    map.flyTo({
      center: [target.lon, target.lat],
      zoom: target.zoom,
      duration: 1200,
      essential: true,
    });
    // Only re-run when a new request sequence arrives (not on object identity).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flySeq, loaded]);

  /* ---------------------------------------------------------------- */
  /*  PNG export + imperative handle                                  */
  /* ---------------------------------------------------------------- */

  const exportPng = useCallback((title: string) => {
    const map = mapRef.current;
    if (!map) return;
    map.triggerRepaint();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const mapCanvas = map.getCanvas();
        void composeAtlasPng({ mapCanvas, title, lang: langRef.current }).then((blob) => {
          if (!blob) return;
          downloadBlob(blob, atlasPngFilename(title));
        });
      });
    });
  }, []);

  const flyTo = useCallback((lon: number, lat: number, zoom: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({ center: [lon, lat], zoom, duration: 1150, essential: true });
  }, []);

  useEffect(() => {
    if (!mapRefHandle) return;
    const handle: AtlasMapHandle = { exportPng, flyTo };
    mapRefHandle.current = handle;
    return () => {
      if (mapRefHandle.current === handle) mapRefHandle.current = null;
    };
  }, [mapRefHandle, exportPng, flyTo]);

  /* ---------------------------------------------------------------- */
  /*  Non-interactive geographic watermarks                           */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded || compact) return;

    const markers = GEOGRAPHIC_WATERMARKS.map((w) => {
      const el = document.createElement("div");
      el.className = [
        "atlas-watermark",
        w.kind === "sea" ? "atlas-watermark--sea" : "",
        lang === "en" ? "atlas-watermark--en" : "",
      ]
        .filter(Boolean)
        .join(" ");
      el.textContent = lang === "en" ? w.label_en : w.label_zh;
      el.setAttribute("aria-hidden", "true");
      return new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([w.lon, w.lat])
        .addTo(map);
    });

    return () => {
      for (const marker of markers) marker.remove();
    };
  }, [loaded, lang, compact]);

  /* ---------------------------------------------------------------- */
  /*  Core dialect landmark labels (with greedy overlap declutter)    */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;

    for (const marker of coreMarkerObjsRef.current) marker.remove();
    coreMarkerObjsRef.current = [];
    coreMarkersRef.current = [];
    declutterCoreRef.current = null;

    if (!showCoreLabels || compact) return;

    const pointBySlug = new Map<string, MapPointDatum>();
    for (const p of points) pointBySlug.set(p.slug, p);

    const entries: CoreMarkerEntry[] = [];
    const markerObjs: MapLibreMarker[] = [];

    for (const lm of CORE_LANDMARKS) {
      const point = pointBySlug.get(lm.slug);
      if (!point) continue;
      const el = document.createElement("div");
      el.className = `atlas-core-label${lang === "en" ? " atlas-core-label--en" : ""}`;
      el.textContent = lang === "en" ? lm.label_en : lm.label_zh;
      el.setAttribute("aria-hidden", "true");
      el.style.opacity = "0";
      const marker = new maplibregl.Marker({
        element: el,
        anchor: "bottom",
        offset: [0, -8],
      })
        .setLngLat([point.lon, point.lat])
        .addTo(map);
      markerObjs.push(marker);
      entries.push({ slug: lm.slug, el, priority: lm.priority });
    }

    coreMarkerObjsRef.current = markerObjs;
    coreMarkersRef.current = entries;

    const declutter = () => {
      const container = containerRef.current;
      if (!container || entries.length === 0) return;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const cRect = container.getBoundingClientRect();
      const placed: Array<{ l: number; t: number; r: number; b: number }> = [];

      for (const entry of entries) {
        const rect = entry.el.getBoundingClientRect();
        const w = rect.width;
        const h = rect.height;
        if (!w || !h) {
          entry.el.style.opacity = "0";
          continue;
        }
        const l = rect.left - cRect.left;
        const t = rect.top - cRect.top;
        const r = l + w;
        const b = t + h;
        const inside = r > 6 && l < cw - 6 && b > 6 && t < ch - 6;
        if (!inside) {
          entry.el.style.opacity = "0";
          continue;
        }
        const overlaps = placed.some(
          (p) => !(r + 4 < p.l || l - 4 > p.r || b + 4 < p.t || t - 4 > p.b),
        );
        if (overlaps) {
          entry.el.style.opacity = "0";
          continue;
        }
        entry.el.style.opacity = "1";
        placed.push({ l, t, r, b });
      }
    };

    declutterCoreRef.current = declutter;
    const raf = window.requestAnimationFrame(declutter);

    return () => {
      window.cancelAnimationFrame(raf);
      for (const marker of markerObjs) marker.remove();
      coreMarkerObjsRef.current = [];
      coreMarkersRef.current = [];
      declutterCoreRef.current = null;
    };
  }, [loaded, showCoreLabels, compact, points, lang]);

  /* ---------------------------------------------------------------- */
  /*  Tooltip positioning (cursor-tracking or projected external)     */
  /* ---------------------------------------------------------------- */

  const pointMap = useMemo(() => {
    const m = new Map<string, MapPointDatum>();
    for (const p of points) m.set(p.slug, p);
    return m;
  }, [points]);

  const pinnedSet = useMemo(() => new Set(pinned), [pinned]);

  const activeSlug = cursorHover?.slug ?? hoveredSlug ?? null;
  const activePoint = activeSlug ? pointMap.get(activeSlug) : undefined;

  let tooltipStyle: CSSProperties | null = null;
  if (activePoint) {
    let x: number | null = null;
    let y: number | null = null;
    if (cursorHover && cursorHover.slug === activePoint.slug) {
      x = cursorHover.x;
      y = cursorHover.y;
    } else {
      const map = mapRef.current;
      if (map) {
        const projected = map.project([activePoint.lon, activePoint.lat]);
        x = projected.x;
        y = projected.y;
      }
    }
    if (x !== null && y !== null) {
      const cw = containerRef.current?.clientWidth ?? window.innerWidth;
      const ch = containerRef.current?.clientHeight ?? window.innerHeight;
      if (isMobile) {
        const edge = 8;
        const anchorX = Math.max(edge, Math.min(cw - edge, x));
        const tipW = Math.max(80, Math.min(252, Math.max(120, cw - edge * 2)));
        const tipH = 168;
        let left = anchorX + 16;
        if (left + tipW > cw - edge) left = anchorX - tipW - 14;
        left = Math.max(edge, Math.min(left, cw - edge - tipW));
        let top = y - 24;
        if (top + tipH > ch - edge) top = ch - tipH - edge;
        top = Math.max(edge, top);
        tooltipStyle = { left, top, width: tipW };
      } else {
        const margin = 12;
        const safeLeft = compact ? margin : leftOffsetPx + margin;
        const safeRight = compact ? cw - margin : cw - rightOffsetPx - margin;
        const availW = Math.max(160, safeRight - safeLeft);
        const tipW = Math.max(80, Math.min(252, availW));
        const tipH = 168;
        let left = x + 16;
        if (left + tipW > safeRight) left = x - tipW - 14;
        left = Math.max(safeLeft, Math.min(left, Math.max(safeLeft, safeRight - tipW)));
        let top = y - 24;
        if (top + tipH > ch - margin) top = ch - tipH - margin;
        top = Math.max(margin, top);
        tooltipStyle = { left, top, width: tipW };
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Render                                                          */
  /* ---------------------------------------------------------------- */

  if (mapError) {
    return (
      <div className="relative flex h-full w-full items-center justify-center bg-[#DDE6EC] p-6">
        <div className="atlas-panel max-w-sm rounded-2xl p-5 text-center">
          <div className="mx-auto mb-3 grid h-9 w-9 place-items-center rounded-[7px] bg-seal font-serif text-lg font-semibold text-paper-elevated">
            客
          </div>
          <div className="font-serif text-[15px] font-semibold text-ink">{ui.errors.mapUnavailable}</div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-secondary">
            {ui.errors.mapUnavailableHint}
          </p>
        </div>
      </div>
    );
  }

  const isModern = basemap === "modern";
  const tooltipColor = activePoint?.color ?? "#6C7380";

  const renderAttribution = (modernClass: string, editorialClass = modernClass): JSX.Element => (
    <span className={isModern ? modernClass : editorialClass}>
      {isModern ? (
        modernTileMode === "esri" ? (
          <>
            ©{" "}
            <a
              href="https://www.esri.com/"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-paper-borderStrong underline-offset-2 hover:text-ink"
            >
              Esri
            </a>{" "}
            · HERE · Garmin ·{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-paper-borderStrong underline-offset-2 hover:text-ink"
            >
              OpenStreetMap
            </a>{" "}
            contributors
          </>
        ) : (
          <>
            ©{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-paper-borderStrong underline-offset-2 hover:text-ink"
            >
              OpenStreetMap
            </a>{" "}
            contributors ©{" "}
            <a
              href="https://carto.com/attributions"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-paper-borderStrong underline-offset-2 hover:text-ink"
            >
              CARTO
            </a>
          </>
        )
      ) : (
        ui.tooltips.naturalEarthCredit
      )}
    </span>
  );

  return (
    <div
      ref={rootRef}
      className={[
        "relative h-full w-full overflow-hidden",
        isModern ? "atlas-map--modern" : "",
        compact ? "atlas-map--compact" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={{
        backgroundColor: isModern ? "#E9EDE8" : compact ? "#CFE0EB" : "#DDE6EC",
      }}
    >
      <div ref={containerRef} className="absolute inset-0" aria-label="HakkaAtlas map" />

      {/* Floating cursor-tracking parchment tooltip */}
      {activePoint && tooltipStyle && !(isMobile && Boolean(selectedSlug)) && (
        <div
          role="tooltip"
          className="atlas-panel animate-atlas-fade pointer-events-none absolute z-30 rounded-xl px-3.5 py-3 text-left"
          style={tooltipStyle}
        >
          <div className="flex items-start gap-2.5">
            <span
              className="mt-[3px] h-3 w-3 shrink-0 rounded-full border-2 border-paper-elevated shadow-sm"
              style={{ backgroundColor: activePoint.color }}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="font-serif text-[13.5px] font-semibold leading-snug text-ink">
                {activePoint.tooltipTitle}
              </div>
              {activePoint.tooltipSubtitle && (
                <div className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
                  {activePoint.tooltipSubtitle}
                </div>
              )}
            </div>
          </div>

          {(activePoint.tooltipBadge || activePoint.tooltipValue) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {activePoint.tooltipBadge && (
                <span
                  className="inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-medium leading-tight"
                  style={{
                    backgroundColor: withAlpha(tooltipColor, 0.13),
                    color: "#1B2028",
                    boxShadow: `inset 0 0 0 1px ${withAlpha(tooltipColor, 0.3)}`,
                  }}
                >
                  {activePoint.tooltipBadge}
                </span>
              )}
              {activePoint.tooltipValue && (
                <span className="font-ipa text-[16px] font-bold leading-tight tracking-wide text-ink tabular-nums">
                  {activePoint.tooltipValue}
                </span>
              )}
            </div>
          )}

          {activePoint.tooltipExtra && (
            <div className="mt-2 border-t border-paper-border/75 pt-1.5 text-[11px] leading-snug text-ink-secondary">
              {activePoint.tooltipExtra}
            </div>
          )}

          {pinnedSet.has(activePoint.slug) && (
            <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-seal">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-seal" aria-hidden="true" />
              {ui.tooltips.pinned}
            </div>
          )}
        </div>
      )}

      {/* Mobile: top scrollable regional camera pills + compact attribution */}
      {!compact && isMobile && (
        <>
          {!hideCameraBar && (
            <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-20">
              <div
                className="no-scrollbar atlas-panel animate-atlas-fade pointer-events-auto flex items-center gap-0.5 overflow-x-auto whitespace-nowrap rounded-full px-1.5 py-1"
                role="group"
                aria-label={ui.tooltips.regionCamera}
              >
                <span className="shrink-0 pl-1 pr-0.5 text-ink-muted" aria-hidden="true">
                  <Compass size={12} strokeWidth={1.8} />
                </span>
                {REGION_PRESETS.map((preset) => {
                  const active = activePreset === preset.key;
                  const label =
                    lang === "en" ? REGION_SHORT_EN[preset.key] : preset.label_zh;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => {
                        setActivePreset(preset.key);
                        flyTo(preset.lon, preset.lat, preset.zoom);
                      }}
                      title={lang === "en" ? preset.label_en : preset.label_zh}
                      aria-pressed={active}
                      className={[
                        "h-7 shrink-0 rounded-full border px-2.5 text-[11px] font-medium transition-colors duration-150",
                        active
                          ? "border-seal/40 bg-seal-soft/75 text-seal"
                          : "border-transparent text-ink-secondary hover:bg-paper-warm/75 hover:text-ink",
                      ].join(" ")}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div
            className={[
              "pointer-events-none absolute left-3 z-20 max-w-[calc(100%-24px)]",
              hideCameraBar ? "top-2.5" : "top-[48px]",
            ].join(" ")}
          >
            {renderAttribution(
              "pointer-events-auto inline-block max-w-full rounded-full bg-paper-elevated/70 px-2 py-0.5 text-[9px] leading-relaxed tracking-wide text-ink-secondary backdrop-blur-sm",
            )}
          </div>
        </>
      )}

      {/* Desktop: bottom-left regional camera flight pills + attribution (shifts smoothly beside open left rail) */}
      {!compact && !isMobile && !hideCameraBar && (
        <div
          className="pointer-events-none absolute bottom-3 z-20 flex flex-col items-start gap-1.5 transition-[left] duration-200"
          style={{
            left: leftOffsetPx + 12,
            maxWidth: `calc(100% - ${leftOffsetPx + rightOffsetPx + 76}px)`,
          }}
        >
          <div
            className="atlas-panel animate-atlas-fade pointer-events-auto flex flex-wrap items-center gap-0.5 rounded-full px-1.5 py-1"
            role="group"
            aria-label={ui.tooltips.regionCamera}
          >
            <span className="pl-1 pr-0.5 text-ink-muted" aria-hidden="true">
              <Compass size={12} strokeWidth={1.8} />
            </span>
            {REGION_PRESETS.map((preset) => {
              const active = activePreset === preset.key;
              const label =
                lang === "en" ? REGION_SHORT_EN[preset.key] : preset.label_zh;
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => {
                    setActivePreset(preset.key);
                    flyTo(preset.lon, preset.lat, preset.zoom);
                  }}
                  title={lang === "en" ? preset.label_en : preset.label_zh}
                  aria-pressed={active}
                  className={[
                    "h-7 rounded-full border px-2.5 text-[11.5px] font-medium transition-colors duration-150",
                    active
                      ? "border-seal/40 bg-seal-soft/75 text-seal"
                      : "border-transparent text-ink-secondary hover:bg-paper-warm/75 hover:text-ink",
                  ].join(" ")}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div className="px-2">
            {renderAttribution(
              "rounded-full bg-paper-elevated/75 px-2 py-0.5 text-[9.5px] leading-relaxed text-ink-secondary backdrop-blur-sm",
              "rounded-full bg-paper-elevated/70 px-2 py-0.5 text-[9.5px] leading-relaxed tracking-wide text-ink-secondary backdrop-blur-sm",
            )}
          </div>
        </div>
      )}

      {compact && (
        <div className="pointer-events-none absolute bottom-1.5 left-2 z-20">
          <span className="rounded-full bg-paper-elevated/75 px-1.5 py-0.5 text-[9px] leading-tight text-ink-secondary backdrop-blur-sm">
            {isModern
              ? modernTileMode === "esri"
                ? "© Esri · HERE · Garmin · OpenStreetMap contributors"
                : ui.tooltips.mapDataCredit
              : ui.tooltips.naturalEarthCredit}
          </span>
        </div>
      )}

      {/* Bottom-right: custom warm-paper zoom controls (shifts smoothly left of open Inspector) */}
      <div
        className={[
          "atlas-panel absolute z-20 flex flex-col divide-y divide-paper-border/70 overflow-hidden",
          compact
            ? "bottom-2 right-2 rounded-lg"
            : isMobile
              ? "right-2.5 rounded-lg"
              : "bottom-3 rounded-xl transition-[right] duration-200",
        ].join(" ")}
        style={
          compact
            ? undefined
            : isMobile
              ? { bottom: (bottomOffsetPx || 68) + 10 }
              : { right: rightOffsetPx + 12 }
        }
      >
        <button
          type="button"
          onClick={() => {
            const map = mapRef.current;
            if (map) map.zoomIn({ duration: 240 });
          }}
          title={ui.tooltips.zoomIn}
          aria-label={ui.tooltips.zoomIn}
          className={[
            "grid place-items-center text-ink-secondary transition-colors hover:bg-paper-warm/80 hover:text-ink",
            compact ? "h-7 w-7" : isMobile ? "h-8 w-8" : "h-9 w-9",
          ].join(" ")}
        >
          <Plus size={compact ? 14 : isMobile ? 15 : 16} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => {
            const map = mapRef.current;
            if (map) map.zoomOut({ duration: 240 });
          }}
          title={ui.tooltips.zoomOut}
          aria-label={ui.tooltips.zoomOut}
          className={[
            "grid place-items-center text-ink-secondary transition-colors hover:bg-paper-warm/80 hover:text-ink",
            compact ? "h-7 w-7" : isMobile ? "h-8 w-8" : "h-9 w-9",
          ].join(" ")}
        >
          <Minus size={compact ? 14 : isMobile ? 15 : 16} strokeWidth={1.9} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => {
            const map = mapRef.current;
            if (map) map.easeTo({ bearing: 0, pitch: 0, duration: 400 });
          }}
          title={ui.tooltips.resetNorth}
          aria-label={ui.tooltips.resetNorth}
          className={[
            "grid place-items-center text-ink-secondary transition-colors hover:bg-paper-warm/80 hover:text-seal",
            compact ? "h-7 w-7" : isMobile ? "h-8 w-8" : "h-9 w-9",
          ].join(" ")}
        >
          <Compass size={compact ? 14 : isMobile ? 15 : 16} strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default AtlasMap;
