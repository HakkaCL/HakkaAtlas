import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, JSX } from "react";
import maplibregl from "maplibre-gl";
import type {
  GeoJSONSource,
  LayerSpecification,
  MapLayerMouseEvent,
  MapLibreMap,
  StyleSpecification,
} from "maplibre-gl";
import type { FeatureCollection, LineString, Polygon } from "geojson";
import { Compass, Minus, Plus, Type } from "lucide-react";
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
import { pickLang, t } from "../i18n/strings";
import {
  GEOGRAPHIC_WATERMARKS,
  REGION_PRESETS,
  atlasPngFilename,
  buildCurvedArc,
  composeAtlasPng,
  downloadBlob,
} from "../utils/geo";
import { withAlpha } from "../utils/colors";
import { buildPointsCollection } from "../utils/mapPoints";
import {
  READING_LABEL_CANVAS_FONT,
  READING_LABEL_IMAGE_PIXEL_RATIO,
  READING_LABEL_IMAGE_PREFIX,
  readingLabelImageId,
  renderReadingLabelImage,
} from "../utils/readingLabels";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

interface VectorBasemapTheme {
  background: string;
  graticule: string;
  graticuleOpacity: number;
  worldFill: string;
  worldOutline: string;
  chinaFill: string;
  rivers: string;
  riversWidth: number;
  riversOpacity: number;
  provinces: string;
  provincesWidth: number;
  sars: string;
  chinaOutline: string;
  chinaOutlineWidth: number;
  tenDash: string;
}

const EDITORIAL_THEME: VectorBasemapTheme = {
  background: "#DDE6EC",
  graticule: "#C8D4DD",
  graticuleOpacity: 0.55,
  worldFill: "#EBE6DC",
  worldOutline: "#C4BDB1",
  chinaFill: "#F6F2EA",
  rivers: "#B3C9D7",
  riversWidth: 0.8,
  riversOpacity: 0.84,
  provinces: "#CFC7B7",
  provincesWidth: 0.75,
  sars: "#C0B8AA",
  chinaOutline: "#A49B8C",
  chinaOutlineWidth: 1.05,
  tenDash: "#8B8172",
};

const COMPACT_EDITORIAL_THEME: VectorBasemapTheme = {
  ...EDITORIAL_THEME,
  background: "#CFE0EB",
  worldFill: "#E5DFD3",
  chinaFill: "#F2ECE0",
  rivers: "#8DB3C8",
  riversWidth: 1.1,
  provinces: "#C2B8A6",
  provincesWidth: 0.85,
  chinaOutline: "#9B9182",
  chinaOutlineWidth: 1.15,
};

const CLEAN_PLATE_THEME: VectorBasemapTheme = {
  background: "#EDF3F7",
  graticule: "#DCE5ED",
  graticuleOpacity: 0.65,
  worldFill: "#F3F5F7",
  worldOutline: "#D4DCE3",
  chinaFill: "#FFFFFF",
  rivers: "#CFE0EC",
  riversWidth: 0.65,
  riversOpacity: 0.55,
  provinces: "#CFD7DF",
  provincesWidth: 0.72,
  sars: "#C4CDD6",
  chinaOutline: "#8D9AA7",
  chinaOutlineWidth: 1.0,
  tenDash: "#7A8896",
};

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
  const th = EDITORIAL_THEME;
  return {
    version: 8,
    name: "HakkaAtlas Standard Editorial",
    sources: {
      graticule: { type: "geojson", data: geoAssetUrl("graticule.geojson") },
      land: { type: "geojson", data: geoAssetUrl("land.geojson") },
      "china-provinces": { type: "geojson", data: geoAssetUrl("china_provinces.geojson") },
      "china-outline": { type: "geojson", data: geoAssetUrl("china_outline.geojson") },
      "china-ten-dash": { type: "geojson", data: geoAssetUrl("china_ten_dash.geojson") },
      rivers: { type: "geojson", data: geoAssetUrl("rivers.geojson") },
    },
    layers: [
      {
        id: "base-background",
        type: "background",
        paint: { "background-color": th.background },
      },
      {
        id: "base-graticule",
        type: "line",
        source: "graticule",
        paint: {
          "line-color": th.graticule,
          "line-width": 0.6,
          "line-opacity": th.graticuleOpacity,
        },
      },
      {
        id: "base-world-land-fill",
        type: "fill",
        source: "land",
        paint: {
          "fill-color": th.worldFill,
          "fill-outline-color": th.worldFill,
          "fill-antialias": true,
        },
      },
      {
        id: "base-china-fill",
        type: "fill",
        source: "china-provinces",
        paint: {
          "fill-color": th.chinaFill,
          "fill-antialias": true,
        },
      },
      {
        id: "base-rivers",
        type: "line",
        source: "rivers",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": th.rivers,
          "line-width": th.riversWidth,
          "line-opacity": th.riversOpacity,
        },
      },
      {
        id: "base-china-provinces",
        type: "line",
        source: "china-provinces",
        filter: ["==", ["get", "kind"], "province"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": th.provinces,
          "line-width": th.provincesWidth,
          "line-dasharray": [2.5, 2.5],
          "line-opacity": 0.92,
        },
      },
      {
        id: "base-china-sars",
        type: "line",
        source: "china-provinces",
        filter: ["==", ["get", "kind"], "sar"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": th.sars,
          "line-width": 0.7,
          "line-dasharray": [1.5, 2.2],
          "line-opacity": 0.85,
        },
      },
      {
        id: "base-china-outline",
        type: "line",
        source: "china-outline",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": th.chinaOutline,
          "line-width": th.chinaOutlineWidth,
          "line-opacity": 0.95,
        },
      },
      {
        id: "base-china-ten-dash",
        type: "line",
        source: "china-ten-dash",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": th.tenDash,
          "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.45, 6, 1.85, 9, 2.2],
          "line-opacity": 0.9,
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

const PLACE_LABEL_FONT = ["Noto Serif TC", "Songti TC", "sans-serif"];

/**
 * Place-name labels live in the WebGL symbol layer so MapLibre's own collision
 * detection declutters them as the camera moves, and so the same labels are
 * captured by getCanvas() when the atlas is exported as PNG.
 * Curated tiers arrive with a larger sortKey, so they win label placement
 * over co-located MCPDict corpus points.
 */
const PLACE_LABEL_LAYER: LayerSpecification = {
  id: "dialect-place-labels",
  type: "symbol",
  source: "dialect-points",
  filter: ["!=", ["get", "label"], ""],
  layout: {
    "text-field": ["get", "label"],
    "text-font": PLACE_LABEL_FONT,
    "text-size": [
      "interpolate",
      ["linear"],
      ["zoom"],
      3.5,
      9,
      5.8,
      10.5,
      8,
      11.5,
      11,
      13,
    ],
    "text-anchor": "top",
    "text-offset": [0, 0.45],
    "text-padding": 1.5,
    "text-max-width": 9,
    "text-line-height": 1.1,
    "text-allow-overlap": false,
    "text-ignore-placement": false,
    "symbol-sort-key": ["-", 1000, ["get", "sortKey"]],
  },
  paint: {
    "text-color": "#26323D",
    "text-halo-color": "rgba(251, 249, 244, 0.96)",
    "text-halo-width": 1.6,
    "text-halo-blur": 0.35,
  },
};

/**
 * Character-mode labels are pre-rendered reading images (see
 * utils/readingLabels.ts): browser text shaping keeps IPA combining marks
 * intact while this symbol layer still provides collision decluttering.
 */
const READING_LABEL_LAYER: LayerSpecification = {
  id: "dialect-reading-labels",
  type: "symbol",
  source: "dialect-points",
  filter: ["!=", ["get", "label"], ""],
  layout: {
    "icon-image": ["concat", READING_LABEL_IMAGE_PREFIX, ["get", "label"]],
    "icon-size": [
      "interpolate",
      ["linear"],
      ["zoom"],
      3.5,
      0.75,
      5.8,
      0.875,
      8,
      0.96,
      11,
      1.08,
    ],
    "icon-anchor": "top",
    "icon-offset": [0, 2],
    "icon-padding": 2,
    "icon-allow-overlap": false,
    "icon-ignore-placement": false,
    "symbol-sort-key": ["-", 1000, ["get", "sortKey"]],
  },
};

const OVERLAY_LAYERS: LayerSpecification[] = [
  ISOGLOSS_FILL_LAYER,
  ISOGLOSS_LINE_LAYER,
  ARC_CASING_LAYER,
  ARC_LINE_LAYER,
  POINT_RING_LAYER,
  POINT_LAYER,
  PLACE_LABEL_LAYER,
  READING_LABEL_LAYER,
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

function applyBasemapTheme(
  map: MapLibreMap,
  basemap: BasemapStyle,
  compact: boolean,
): void {
  if (!map.getLayer("base-china-fill")) return;
  const th =
    basemap === "modern"
      ? CLEAN_PLATE_THEME
      : compact
        ? COMPACT_EDITORIAL_THEME
        : EDITORIAL_THEME;
  try {
    map.setPaintProperty("base-background", "background-color", th.background);
    map.setPaintProperty("base-graticule", "line-color", th.graticule);
    map.setPaintProperty("base-graticule", "line-opacity", th.graticuleOpacity);
    map.setPaintProperty("base-world-land-fill", "fill-color", th.worldFill);
    map.setPaintProperty("base-world-land-fill", "fill-outline-color", th.worldFill);
    map.setPaintProperty("base-china-fill", "fill-color", th.chinaFill);
    map.setPaintProperty("base-rivers", "line-color", th.rivers);
    map.setPaintProperty("base-rivers", "line-width", th.riversWidth);
    map.setPaintProperty("base-rivers", "line-opacity", th.riversOpacity);
    map.setPaintProperty("base-china-provinces", "line-color", th.provinces);
    map.setPaintProperty("base-china-provinces", "line-width", th.provincesWidth);
    map.setPaintProperty("base-china-sars", "line-color", th.sars);
    map.setPaintProperty("base-china-outline", "line-color", th.chinaOutline);
    map.setPaintProperty("base-china-outline", "line-width", th.chinaOutlineWidth);
    map.setPaintProperty("base-china-ten-dash", "line-color", th.tenDash);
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

export function AtlasMap({
  points,
  arcs,
  polygons,
  selectedSlug,
  hoveredSlug,
  pinnedSlugs,
  basemap,
  showPlaceLabels = true,
  onShowPlaceLabelsChange,
  pointLabelKind = "place",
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
  topOffsetPx = 0,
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
  const [regionMenuOpen, setRegionMenuOpen] = useState(false);

  const pinned = pinnedSlugs ?? EMPTY_PINNED;

  // Latest-value refs consumed by imperative MapLibre handlers.
  const basemapRef = useRef<BasemapStyle>(basemap);
  const langRef = useRef<Lang>(lang);
  const compactRef = useRef<boolean>(compact);
  const flyToTargetRef = useRef(flyToTarget);
  const onSelectRef = useRef(onSelectDialect);
  const onHoverRef = useRef(onHoverDialect);
  const showPlaceLabelsRef = useRef(showPlaceLabels);
  const pointLabelKindRef = useRef(pointLabelKind);
  const readingLabelImageIdsRef = useRef<Set<string>>(new Set());
  basemapRef.current = basemap;
  langRef.current = lang;
  compactRef.current = compact;
  flyToTargetRef.current = flyToTarget;
  onSelectRef.current = onSelectDialect;
  onHoverRef.current = onHoverDialect;
  showPlaceLabelsRef.current = showPlaceLabels;
  pointLabelKindRef.current = pointLabelKind;

  const hoveredSlugRef = useRef<string | null>(hoveredSlug ?? null);
  const cursorSlugRef = useRef<string | null>(null);

  useEffect(() => {
    hoveredSlugRef.current = hoveredSlug ?? null;
  }, [hoveredSlug]);

  // Close the compact mobile region menu when leaving the phone char layout
  // or when a dialect gets selected.
  useEffect(() => {
    if (!isMobile || !hideCameraBar || selectedSlug) setRegionMenuOpen(false);
  }, [isMobile, hideCameraBar, selectedSlug]);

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
      const showLabels = showPlaceLabelsRef.current;
      const readingLabels = pointLabelKindRef.current === "reading";
      map.setLayoutProperty(
        PLACE_LABEL_LAYER.id,
        "visibility",
        showLabels && !readingLabels ? "visible" : "none",
      );
      map.setLayoutProperty(
        READING_LABEL_LAYER.id,
        "visibility",
        "none",
      );
      applyBasemapTheme(map, basemapRef.current, compactRef.current);

      map.on("mousemove", "dialect-points", handlePointMove);
      map.on("mouseleave", "dialect-points", handlePointLeave);
      map.on("click", "dialect-points", handlePointClick);
      // The label is a larger click target than its tiny marker; use the same
      // selection handler so clicking a point label opens that dialect too.
      map.on("click", "dialect-place-labels", handlePointClick);
      map.on("click", "dialect-reading-labels", handlePointClick);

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
    applyBasemapTheme(map, basemap, compact);
  }, [basemap, compact, loaded]);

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
  /*  Toggle the canvas-rendered point-label symbol layer             */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    map.setLayoutProperty(
      PLACE_LABEL_LAYER.id,
      "visibility",
      showPlaceLabels && pointLabelKind !== "reading" ? "visible" : "none",
    );
  }, [loaded, pointLabelKind, showPlaceLabels]);

  /* ---------------------------------------------------------------- */
  /*  Build/recycle the canvas-rendered character-reading label images */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;

    if (pointLabelKind !== "reading") {
      map.setLayoutProperty(READING_LABEL_LAYER.id, "visibility", "none");
      for (const id of Array.from(readingLabelImageIdsRef.current)) {
        if (map.hasImage(id)) map.removeImage(id);
      }
      readingLabelImageIdsRef.current.clear();
      return;
    }

    const labels = Array.from(
      new Set(
        pointsFc.features
          .map((feature) => String(feature.properties?.label ?? ""))
          .filter((label) => label.length > 0),
      ),
    );
    const currentIds = readingLabelImageIdsRef.current;
    const imagesReady =
      currentIds.size === labels.length &&
      labels.every((label) => map.hasImage(readingLabelImageId(label)));

    if (imagesReady) {
      map.setLayoutProperty(
        READING_LABEL_LAYER.id,
        "visibility",
        showPlaceLabels ? "visible" : "none",
      );
      return;
    }

    map.setLayoutProperty(READING_LABEL_LAYER.id, "visibility", "none");
    let cancelled = false;

    const syncImages = async () => {
      if (typeof document !== "undefined" && document.fonts?.load) {
        try {
          await document.fonts.load(READING_LABEL_CANVAS_FONT, labels.join(" "));
        } catch {
          /* fall back to the available font stack */
        }
      }
      if (cancelled) return;

      const nextIds = new Set<string>();
      for (const label of labels) {
        const id = readingLabelImageId(label);
        nextIds.add(id);
        if (map.hasImage(id)) continue;
        const image = renderReadingLabelImage(label);
        if (image) {
          map.addImage(id, image, { pixelRatio: READING_LABEL_IMAGE_PIXEL_RATIO });
        }
      }

      for (const id of Array.from(readingLabelImageIdsRef.current)) {
        if (nextIds.has(id)) continue;
        if (map.hasImage(id)) map.removeImage(id);
        readingLabelImageIdsRef.current.delete(id);
      }
      for (const id of nextIds) readingLabelImageIdsRef.current.add(id);
      map.setLayoutProperty(
        READING_LABEL_LAYER.id,
        "visibility",
        showPlaceLabels ? "visible" : "none",
      );
      map.triggerRepaint();
    };

    void syncImages();
    return () => {
      cancelled = true;
    };
  }, [loaded, pointLabelKind, pointsFc, showPlaceLabels]);

  /* ---------------------------------------------------------------- */
  /*  Tooltip positioning (cursor-tracking or projected external)     */
  /* ---------------------------------------------------------------- */

  const pointMap = useMemo(() => {
    const m = new Map<string, MapPointDatum>();
    for (const p of points) m.set(p.slug, p);
    return m;
  }, [points]);

  const pinnedSet = useMemo(() => new Set(pinned), [pinned]);
  const pointLabelsAreReadings = pointLabelKind === "reading";
  const hidePointLabelsLabel = pointLabelsAreReadings
    ? pickLang(lang, "隱藏字音", "Hide readings")
    : pickLang(lang, "隱藏地名", "Hide place names");
  const showPointLabelsLabel = pointLabelsAreReadings
    ? pickLang(lang, "顯示字音", "Show readings")
    : pickLang(lang, "顯示地名", "Show place names");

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
      {ui.tooltips.naturalEarthCredit}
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
        backgroundColor: isModern ? "#EDF3F7" : compact ? "#CFE0EB" : "#DDE6EC",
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
                  className="inline-flex items-center rounded-full px-2 py-0.5 font-ipa text-[11px] font-medium leading-tight"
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
                <span className="font-ipa text-[17px] font-semibold leading-tight tracking-normal text-ink tabular-nums">
                  {activePoint.tooltipValue}
                </span>
              )}
            </div>
          )}

          {activePoint.tooltipExtra && (
            <div className="mt-2 border-t border-paper-border/75 pt-1.5 font-ipa text-[11.5px] leading-snug text-ink-secondary">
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
            className="pointer-events-none absolute left-3 z-20 max-w-[calc(100%-24px)]"
            style={{ top: topOffsetPx > 0 ? topOffsetPx : hideCameraBar ? 10 : 48 }}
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
            {ui.tooltips.naturalEarthCredit}
          </span>
        </div>
      )}

      {/* Mobile char mode: compact floating region-preset menu beside the zoom stack */}
      {!compact && isMobile && hideCameraBar && regionMenuOpen && (
        <div
          role="group"
          aria-label={ui.tooltips.regionCamera}
          className="atlas-panel animate-atlas-fade absolute z-20 flex flex-col gap-0.5 rounded-xl p-1 shadow-atlas"
          style={{ bottom: (bottomOffsetPx || 68) + 10, right: 50 }}
        >
          {REGION_PRESETS.map((preset) => {
            const active = activePreset === preset.key;
            const label = lang === "en" ? REGION_SHORT_EN[preset.key] : preset.label_zh;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => {
                  setActivePreset(preset.key);
                  flyTo(preset.lon, preset.lat, preset.zoom);
                  setRegionMenuOpen(false);
                }}
                title={lang === "en" ? preset.label_en : preset.label_zh}
                aria-pressed={active}
                className={[
                  "h-7 whitespace-nowrap rounded-lg border px-2.5 text-left text-[11px] font-medium transition-colors duration-150",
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
            if (isMobile && hideCameraBar) {
              setRegionMenuOpen((prev) => !prev);
              return;
            }
            const map = mapRef.current;
            if (map) map.easeTo({ bearing: 0, pitch: 0, duration: 400 });
          }}
          title={
            isMobile && hideCameraBar ? ui.tooltips.regionCamera : ui.tooltips.resetNorth
          }
          aria-label={
            isMobile && hideCameraBar ? ui.tooltips.regionCamera : ui.tooltips.resetNorth
          }
          aria-expanded={isMobile && hideCameraBar ? regionMenuOpen : undefined}
          aria-pressed={isMobile && hideCameraBar ? regionMenuOpen : undefined}
          className={[
            "grid place-items-center transition-colors",
            compact ? "h-7 w-7" : isMobile ? "h-8 w-8" : "h-9 w-9",
            isMobile && hideCameraBar && regionMenuOpen
              ? "bg-seal-soft/70 text-seal"
              : "text-ink-secondary hover:bg-paper-warm/80 hover:text-seal",
          ].join(" ")}
        >
          <Compass size={compact ? 14 : isMobile ? 15 : 16} strokeWidth={1.9} aria-hidden="true" />
        </button>
        {onShowPlaceLabelsChange && !compact && (
          <button
            type="button"
            onClick={() => onShowPlaceLabelsChange(!showPlaceLabels)}
            title={showPlaceLabels ? hidePointLabelsLabel : showPointLabelsLabel}
            aria-label={showPlaceLabels ? hidePointLabelsLabel : showPointLabelsLabel}
            aria-pressed={showPlaceLabels}
            className={[
              "grid place-items-center transition-colors",
              compact ? "h-7 w-7" : isMobile ? "h-8 w-8" : "h-9 w-9",
              showPlaceLabels
                ? "bg-seal-soft/60 text-seal hover:bg-seal-soft/80"
                : "text-ink-secondary hover:bg-paper-warm/80 hover:text-ink",
            ].join(" ")}
          >
            <Type size={compact ? 14 : isMobile ? 15 : 16} strokeWidth={1.9} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

export default AtlasMap;
