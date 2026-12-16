/**
 * HakkaAtlas — Vitest suite (w3_modes_viz)
 *
 * Covers mineral color utilities (bucketing, distance ramp, Chao formatting),
 * cartographic geometry (curved arcs, convex hull winding & closure),
 * ToneContourChart SVG rendering (curves, checked tones, missing values),
 * StackedBar rendering + selection callback, and structural sanity of the
 * static data bundle against atlas_manifest.json and dialects.json.
 */
import { describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
// @ts-expect-error -- Node built-ins are available in the Vitest runtime; @types/node is not installed.
import { readFileSync } from "node:fs";

import {
  CATEGORICAL_PALETTE,
  DISTANCE_RAMP,
  OTHER_BUCKET_COLOR,
  OTHER_BUCKET_KEY,
  QUADRANT_COLORS,
  SUBGROUP_COLORS,
  assignCategoryColors,
  formatChaoValue,
  formatReadingLabel,
  formatReadingByScheme,
  formatToneClass,
  interpolateDistanceColor,
  quadrantColor,
  splitHppSlots,
  subgroupColor,
  toSuperscript,
} from "../utils/colors";
import { reflexKeyFor } from "../components/modes/CharMapPanel";
import { buildPointsCollection } from "../utils/mapPoints";
import {
  applyDialectPointPriority,
  dialectPointPriority,
} from "../utils/dialects";
import {
  DEFAULT_DISPLAY_SCHEME,
  DISPLAY_SCHEME_OPTIONS,
  nextDisplayScheme,
} from "../utils/scheme";
import {
  READING_LABEL_IMAGE_PREFIX,
  readingLabelImageId,
} from "../utils/readingLabels";
import {
  REGION_PRESETS,
  REGION_PRESET_BY_KEY,
  buildCurvedArc,
  computeConvexHull,
  haversineKm,
} from "../utils/geo";
import { ToneContourChart } from "../components/viz/ToneContourChart";
import { StackedBar } from "../components/viz/StackedBar";
import type { StackedSegment } from "../components/viz/StackedBar";
import { MdsScatter } from "../components/viz/MdsScatter";
import { DiachronySlopeChart } from "../components/viz/DiachronySlopeChart";
import { SurprisalScatter } from "../components/viz/SurprisalScatter";
import { MobileBottomNav } from "../components/MobileBottomNav";
import { DialectInspector } from "../components/DialectInspector";
import type { ActiveCharContext } from "../components/DialectInspector";
import {
  MobileCharOverlay,
  resolveMobileCharQuery,
} from "../components/modes/MobileCharOverlay";
import type { MobileCharOverlayProps } from "../components/modes/MobileCharOverlay";
import { SurprisalPanel } from "../components/modes/SurprisalPanel";
import { AboutModal } from "../components/AboutModal";
import { TopBar } from "../components/TopBar";
import { useIsMobile } from "../utils/useIsMobile";
import {
  MC_KAIHE_BLANK,
  countActiveMCFilters,
  countActiveSoundFilters,
  getMCFacets,
  getSoundFacets,
  parseSoundGroup,
  queryMCLookup,
  querySoundGroups,
} from "../utils/charLookup";
import type {
  AtlasManifest,
  CharEntry,
  CharIndexFile,
  CompactReading,
  DiachronyFile,
  DialectRecord,
  DistancesFile,
  IslandsFile,
  MCLookupFile,
  MapPointDatum,
  SoundLookupFile,
  SurprisalFile,
  ToneSpec,
} from "../types/atlas";

/* ------------------------------------------------------------------ */
/*  colors.ts                                                          */
/* ------------------------------------------------------------------ */

describe("colors.ts — mineral palette & utilities", () => {
  it("exposes the contract palettes verbatim", () => {
    expect(CATEGORICAL_PALETTE).toHaveLength(10);
    expect(CATEGORICAL_PALETTE[0]).toBe("#B83B28");
    expect(CATEGORICAL_PALETTE[9]).toBe("#6C737E");
    expect(DISTANCE_RAMP).toHaveLength(7);
    expect(DISTANCE_RAMP[0]).toBe("#1F5A58");
    expect(DISTANCE_RAMP[DISTANCE_RAMP.length - 1]).toBe("#7D2322");
    expect(QUADRANT_COLORS.Q1_BUG).toBe("#B83B28");
    expect(QUADRANT_COLORS.Q2_SUBSTRATUM).toBe("#2A7B68");
    expect(QUADRANT_COLORS.Q3_CONVERGENT).toBe("#C48324");
  });

  it("interpolates the continuous distance ramp with clamped bounds", () => {
    expect(interpolateDistanceColor(0)).toBe("#1F5A58");
    expect(interpolateDistanceColor(1)).toBe("#7D2322");
    expect(interpolateDistanceColor(-10)).toBe("#1F5A58");
    expect(interpolateDistanceColor(99)).toBe("#7D2322");
    // Midpoint of the 7-stop ramp lands exactly on stop 4 (#E6D39A).
    expect(interpolateDistanceColor(0.5)).toBe("#E6D39A");
    // Quarter point blends stops 2 (#4A8E7F) and 3 (#A8C49B) 50/50.
    expect(interpolateDistanceColor(0.25)).toBe("#79A98D");
    // Custom [minD, maxD] window.
    expect(interpolateDistanceColor(5, 5, 10)).toBe("#1F5A58");
    expect(interpolateDistanceColor(10, 5, 10)).toBe("#7D2322");
    expect(interpolateDistanceColor(7.5, 5, 10)).toBe("#E6D39A");
    // Degenerate spans and non-finite values fall back to the closest stop.
    expect(interpolateDistanceColor(3, 4, 4)).toBe("#1F5A58");
    expect(interpolateDistanceColor(Number.NaN)).toBe("#1F5A58");
  });

  it("buckets categorical counts into top 9 pigments + Other", () => {
    const counts: Array<[string, number]> = [
      ["a", 50],
      ["b", 40],
      ["c", 35],
      ["d", 30],
      ["e", 25],
      ["f", 20],
      ["g", 15],
      ["h", 12],
      ["i", 10],
      ["j", 8],
      ["k", 5],
      ["l", 3],
    ];
    const { colorMap, legend } = assignCategoryColors(counts);
    expect(legend).toHaveLength(10);
    expect(legend[0]).toMatchObject({ key: "a", count: 50, color: CATEGORICAL_PALETTE[0] });
    expect(legend[8]).toMatchObject({ key: "i", count: 10, color: CATEGORICAL_PALETTE[8] });
    expect(legend[9].key).toBe(OTHER_BUCKET_KEY);
    expect(legend[9].count).toBe(16); // j + k + l
    expect(legend[9].color).toBe(OTHER_BUCKET_COLOR);
    expect(colorMap.get("a")).toBe(CATEGORICAL_PALETTE[0]);
    expect(colorMap.get("j")).toBe("#6C737E");
    expect(colorMap.get("l")).toBe("#6C737E");
    // Zero and non-finite counts are ignored.
    const filtered = assignCategoryColors([
      ["x", 0],
      ["y", 2],
      ["z", Number.NaN],
    ]);
    expect(filtered.legend).toHaveLength(1);
    expect(filtered.legend[0]).toMatchObject({ key: "y", count: 2 });
    // Empty input yields empty results.
    expect(assignCategoryColors([])).toEqual({ colorMap: new Map(), legend: [] });
  });

  it("formats compact readings and Chao tone values", () => {
    const tones: Record<string, ToneSpec> = {
      "1": { name: "陰平", value: "44" },
      "2": { name: "陽平", value: "11" },
      "5": { name: "去聲", value: "213" },
      "7": { name: "陰入", value: "" },
    };
    const reading: CompactReading = ["ng2", "ŋ̍2", "∅", "ŋ̍", "∅", "2", ""];
    expect(formatReadingByScheme(reading, "ipa", tones)).toBe("ŋ̍2");
    expect(formatReadingByScheme(reading, "hpp", tones)).toBe("ng2");
    expect(formatReadingByScheme(reading, "ipa_value", tones)).toBe("ŋ̍¹¹");
    // Falling/rising multi-digit Chao contour becomes superscripts.
    const qu: CompactReading = ["sui5", "sui5", "s", "ui", "∅", "5", ""];
    expect(formatReadingByScheme(qu, "ipa_value", tones)).toBe("sui²¹³");
    // Missing tone value leaves the bare IPA untouched.
    const ru: CompactReading = ["hag7", "hak7", "h", "ak", "k", "7", ""];
    expect(formatReadingByScheme(ru, "ipa_value", tones)).toBe("hak7");

    expect(toSuperscript("213")).toBe("²¹³");
    expect(formatChaoValue("31")).toBe("³¹");
    expect(formatChaoValue("?")).toBe("?");
    expect(formatChaoValue("")).toBe("");
    expect(formatToneClass("2", tones)).toBe("¹¹");
    expect(formatToneClass("7", tones)).toBe("7");
    expect(formatToneClass("∅", tones)).toBe("");

    // Canonical H++ slot splitting & H++ scheme reflex keys
    expect(splitHppSlots("ng2")).toEqual({ onset: "∅", rhyme: "ng", coda: "∅", tone: "2" });
    expect(splitHppSlots("hag7")).toEqual({ onset: "h", rhyme: "ag", coda: "g", tone: "7" });
    expect(splitHppSlots("njieen2")).toEqual({ onset: "nj", rhyme: "ieen", coda: "n", tone: "2" });
    expect(splitHppSlots("hiunnh7")).toEqual({ onset: "h", rhyme: "iunnh", coda: "h", tone: "7" });
    expect(splitHppSlots("linn5")).toEqual({ onset: "l", rhyme: "inn", coda: "∅", tone: "5" });
    expect(splitHppSlots("'iu1")).toEqual({ onset: "'", rhyme: "iu", coda: "∅", tone: "1" });
    expect(splitHppSlots("kuong3")).toEqual({ onset: "k", rhyme: "uong", coda: "ng", tone: "3" });
    expect(reflexKeyFor(ru, "onset", "hpp", tones)).toBe("h");
    expect(reflexKeyFor(ru, "coda", "hpp", tones)).toBe("g");
    expect(reflexKeyFor(ru, "full", "hpp", tones)).toBe("hag7");
  });

  it("resolves subgroup and quadrant colors from dataset labels", () => {
    expect(subgroupColor({ subgroup_short: "梅惠小片" })).toBe(SUBGROUP_COLORS["梅惠小片"]);
    expect(subgroupColor({ subgroup_en: "Tingzhou" })).toBe(SUBGROUP_COLORS["汀州片"]);
    expect(subgroupColor({ subgroup_short: "不存在" })).toBe("#6C737E");
    expect(quadrantColor("Q1_BUG")).toBe("#B83B28");
    expect(quadrantColor("Q2_SUBSTRATUM")).toBe("#2A7B68");
    expect(quadrantColor("Q3_LOCAL_WENBAI_OR_CONTACT")).toBe("#C48324");
    expect(quadrantColor("Q1_DATA_BUG_CANDIDATE")).toBe("#B83B28");
    expect(quadrantColor(null)).toBe(QUADRANT_COLORS.NORMAL);
  });
});

/* ------------------------------------------------------------------ */
/*  geo.ts                                                             */
/* ------------------------------------------------------------------ */

describe("geo.ts — curved arcs, convex hull & presets", () => {
  it("builds curved arcs with exact inclusive endpoints", () => {
    const from: [number, number] = [113.92, 22.55];
    const to: [number, number] = [104.18, 30.71];
    const arc = buildCurvedArc(from, to, 12);
    expect(arc).toHaveLength(13);
    expect(arc[0]).toEqual(from);
    expect(arc[arc.length - 1]).toEqual(to);

    // Midpoint bows away from the straight chord.
    const chordMid: [number, number] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const arcMid = arc[6];
    const bow = Math.hypot(arcMid[0] - chordMid[0], arcMid[1] - chordMid[1]);
    expect(bow).toBeGreaterThan(0.1);

    // Default step count returns 48 + 1 points; identical endpoints stay put.
    const defaultArc = buildCurvedArc(from, to);
    expect(defaultArc).toHaveLength(49);
    const still = buildCurvedArc(from, from);
    expect(still).toHaveLength(49);
    expect(still.every((p) => p[0] === from[0] && p[1] === from[1])).toBe(true);
    // Minimum of two steps (three points) is enforced.
    expect(buildCurvedArc(from, to, 0)).toHaveLength(3);
    // Input tuples are not mutated.
    expect(from).toEqual([113.92, 22.55]);
  });

  it("computes a closed counter-clockwise convex hull", () => {
    const square: Array<[number, number]> = [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
      [1, 1], // interior point must be dropped
    ];
    const hull = computeConvexHull(square);
    expect(hull).toHaveLength(5); // 4 vertices + closing vertex
    expect(hull[0]).toEqual(hull[hull.length - 1]);
    // Signed shoelace area is positive for counter-clockwise rings.
    let twiceArea = 0;
    for (let i = 0; i < hull.length - 1; i += 1) {
      twiceArea += hull[i][0] * hull[i + 1][1] - hull[i + 1][0] * hull[i][1];
    }
    expect(twiceArea / 2).toBeCloseTo(4, 6);
    // No interior point survives on the boundary ring.
    expect(hull.some((p) => p[0] === 1 && p[1] === 1)).toBe(false);
    // Degenerate sets return an empty ring.
    expect(computeConvexHull([[0, 0], [1, 1]])).toEqual([]);
    expect(computeConvexHull([[0, 0], [1, 1], [2, 2]])).toEqual([]);
    expect(computeConvexHull([])).toEqual([]);
    // Duplicates do not break the chain.
    expect(
      computeConvexHull([
        [0, 0],
        [0, 0],
        [3, 0],
        [3, 0],
        [0, 3],
      ])
    ).toHaveLength(4);
  });

  it("provides the 6 region presets and sane haversine distances", () => {
    expect(REGION_PRESETS).toHaveLength(6);
    expect(REGION_PRESET_BY_KEY.all.camera).toEqual([113.5, 21.8, 4.3]);
    expect(REGION_PRESET_BY_KEY.homeland.lon).toBe(115.6);
    expect(REGION_PRESET_BY_KEY.taiwan.zoom).toBe(7.6);
    const km = haversineKm([116.1176, 24.2991], [114.1694, 22.3193]);
    expect(km).toBeGreaterThan(200);
    expect(km).toBeLessThan(380);
    expect(haversineKm([115, 24], [115, 24])).toBe(0);
  });
});

/* ------------------------------------------------------------------ */
/*  ToneContourChart                                                   */
/* ------------------------------------------------------------------ */

const SIX_TONES: Record<string, ToneSpec> = {
  "1": { name: "陰平", value: "44" },
  "2": { name: "陽平", value: "11" },
  "3": { name: "上聲", value: "31" },
  "5": { name: "去聲", value: "53" },
  "7": { name: "陰入", value: "1" },
  "8": { name: "陽入", value: "5" },
};

describe("ToneContourChart — five-level Chao pitch staff SVG", () => {
  it("renders staff lines, tone names, Chao digits, curves and checked bars", () => {
    const html = renderToStaticMarkup(
      createElement(ToneContourChart, { tones: SIX_TONES, lang: "zh" })
    );
    expect(html).toContain("<svg");
    expect(html).toContain('viewBox="0 0');
    // Staff pitch levels 5 → 1.
    for (const level of ["5", "4", "3", "2", "1"]) {
      expect(html).toContain(`>${level}</text>`);
    }
    // All six tone names and Chao values appear.
    for (const name of ["陰平", "陽平", "上聲", "去聲", "陰入", "陽入"]) {
      expect(html).toContain(`>${name}</text>`);
    }
    for (const value of ["44", "11", "31", "53"]) {
      expect(html).toContain(`>${value}</text>`);
    }
    // Mineral tone-category colours: 平 indigo, 上 malachite, 去 vermilion, 入 ochre.
    expect(html).toContain("#244C6E");
    expect(html).toContain("#2A7B68");
    expect(html).toContain("#B83B28");
    expect(html).toContain("#C48324");
    // Smooth pitch curves + circular start/end anchor dots (4 multi-digit tones × 2).
    expect((html.match(/<path/g) ?? []).length).toBeGreaterThanOrEqual(8);
    expect((html.match(/<circle/g) ?? []).length).toBe(8);
    // Checked 入 tones are marked with the glottal ʔ and staccato bars.
    expect((html.match(/ʔ/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("undefined");
  });

  it("draws checked tones as short glottal bars without anchor dots", () => {
    const html = renderToStaticMarkup(
      createElement(ToneContourChart, {
        tones: {
          "7": { name: "陰入", value: "2" },
          "8": { name: "陽入", value: "5" },
        },
        compact: true,
      })
    );
    expect(html).toContain("<svg");
    expect(html).toContain("ʔ");
    expect(html).toContain('stroke-linecap="round"');
    // No circular start/end anchor dots for checked bars.
    expect(html).not.toContain("<circle");
    expect(html).toContain("#C48324");
  });

  it("handles missing Chao values gracefully and sorts tone classes cleanly", () => {
    const html = renderToStaticMarkup(
      createElement(ToneContourChart, {
        tones: {
          "01": { name: "超陰平", value: "35" },
          "1": { name: "陰平", value: "" },
          "2": { name: "陽平", value: "24" },
        },
      })
    );
    expect(html).toContain("?");
    expect(html).toContain("超陰平");
    expect(html).toContain("35");
    expect(html).toContain("24");
    // Tone class 1 precedes its sub-class 01, which precedes tone 2.
    const idx1 = html.indexOf(">陰平</text>");
    const idx01 = html.indexOf(">超陰平</text>");
    const idx2 = html.indexOf(">陽平</text>");
    expect(idx1).toBeGreaterThan(-1);
    expect(idx01).toBeGreaterThan(idx1);
    expect(idx2).toBeGreaterThan(idx01);
  });

  it("renders an editorial placeholder when no tones are recorded", () => {
    const html = renderToStaticMarkup(createElement(ToneContourChart, { tones: {} }));
    expect(html).not.toContain("<svg");
    expect(html).toContain("暫無聲調記音資料");
    const enHtml = renderToStaticMarkup(
      createElement(ToneContourChart, { tones: {}, lang: "en" })
    );
    expect(enHtml).toContain("No tone data recorded");
  });
});

/* ------------------------------------------------------------------ */
/*  StackedBar                                                         */
/* ------------------------------------------------------------------ */

const BAR_SEGMENTS: StackedSegment[] = [
  { key: "a", label: "梅惠", value: 50, color: "#B83B28", sublabel: "50%" },
  { key: "b", label: "龍華", value: 30, color: "#244C6E" },
  { key: "c", label: "汀州", value: 20, color: "#2A7B68" },
];

describe("StackedBar — proportion bar & selection callback", () => {
  it("renders proportional buttons, dims inactive segments and marks active", () => {
    const html = renderToStaticMarkup(
      createElement(StackedBar, {
        segments: BAR_SEGMENTS,
        activeKey: "b",
        onSelect: () => undefined,
        height: 12,
      })
    );
    expect((html.match(/<button/g) ?? []).length).toBe(3);
    expect((html.match(/aria-pressed="true"/g) ?? []).length).toBe(1);
    expect((html.match(/aria-pressed="false"/g) ?? []).length).toBe(2);
    // Non-active segments are dimmed to opacity 0.2.
    expect((html.match(/opacity:0\.2\b/g) ?? []).length).toBe(2);
    expect(html).toContain("width:50%");
    expect(html).toContain("width:30%");
    expect(html).toContain("width:20%");
    expect(html).toContain("梅惠");
  });

  it("renders a non-interactive bar when no callback is supplied", () => {
    const html = renderToStaticMarkup(
      createElement(StackedBar, { segments: BAR_SEGMENTS })
    );
    expect(html).not.toContain("<button");
    expect(html).toContain('role="img"');
    expect(html).toContain("龍華: 30.00 / 100.00");
  });

  it("renders a muted placeholder for empty or zero segments", () => {
    const html = renderToStaticMarkup(
      createElement(StackedBar, {
        segments: [{ key: "z", label: "零", value: 0, color: "#000000" }],
      })
    );
    expect(html).toContain("—");
    expect(html).not.toContain("<button");
  });

  it("invokes onSelect with the segment key and toggles active back to null", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    const onSelect = vi.fn();
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    env.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          createElement(StackedBar, {
            segments: BAR_SEGMENTS,
            activeKey: null,
            onSelect,
          })
        );
      });
      const buttons = host.querySelectorAll("button");
      expect(buttons).toHaveLength(3);
      await act(async () => {
        buttons[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenLastCalledWith("b");

      // Re-render with "b" active: clicking it toggles selection off.
      await act(async () => {
        root.render(
          createElement(StackedBar, {
            segments: BAR_SEGMENTS,
            activeKey: "b",
            onSelect,
          })
        );
      });
      const activeButtons = host.querySelectorAll("button");
      await act(async () => {
        activeButtons[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onSelect).toHaveBeenCalledTimes(2);
      expect(onSelect).toHaveBeenLastCalledWith(null);
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
    }
  });
});

/* ------------------------------------------------------------------ */
/*  Responsive helpers                                                 */
/* ------------------------------------------------------------------ */

function MobileProbe({ breakpoint }: { breakpoint?: number }) {
  const isMobile = useIsMobile(breakpoint);
  return createElement("span", { "data-mobile": String(isMobile) });
}

interface MatchMediaHarness {
  queries: string[];
  setMatches: (next: boolean) => void;
  restore: () => void;
}

function installMatchMedia(initial: boolean): MatchMediaHarness {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const queries: string[] = [];
  let matches = initial;
  const original = Object.getOwnPropertyDescriptor(window, "matchMedia");

  const fakeMatchMedia = (query: string): MediaQueryList => {
    queries.push(query);
    const mql = {
      get matches() {
        return matches;
      },
      media: query,
      onchange: null,
      addEventListener: (
        type: string,
        listener: (event: MediaQueryListEvent) => void
      ): void => {
        if (type === "change") listeners.add(listener);
      },
      removeEventListener: (
        type: string,
        listener: (event: MediaQueryListEvent) => void
      ): void => {
        if (type === "change") listeners.delete(listener);
      },
      addListener: (listener: (event: MediaQueryListEvent) => void): void => {
        listeners.add(listener);
      },
      removeListener: (listener: (event: MediaQueryListEvent) => void): void => {
        listeners.delete(listener);
      },
      dispatchEvent: (): boolean => true,
    };
    return mql as unknown as MediaQueryList;
  };

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: fakeMatchMedia,
  });

  return {
    queries,
    setMatches(next: boolean) {
      matches = next;
      const event = { matches: next } as MediaQueryListEvent;
      for (const listener of Array.from(listeners)) listener(event);
    },
    restore() {
      if (original) {
        Object.defineProperty(window, "matchMedia", original);
      } else {
        delete (window as unknown as { matchMedia?: typeof window.matchMedia }).matchMedia;
      }
    },
  };
}

describe("useIsMobile — safe matchMedia breakpoint hook", () => {
  it("falls back to false when window.matchMedia is unavailable", () => {
    const harness = installMatchMedia(false);
    delete (window as unknown as { matchMedia?: typeof window.matchMedia }).matchMedia;
    try {
      const html = renderToStaticMarkup(createElement(MobileProbe));
      expect(html).toContain('data-mobile="false"');
    } finally {
      harness.restore();
    }
  });

  it("reads the default 768px breakpoint and custom breakpoints", () => {
    const harness = installMatchMedia(true);
    try {
      const defaultHtml = renderToStaticMarkup(createElement(MobileProbe));
      expect(defaultHtml).toContain('data-mobile="true"');
      expect(harness.queries).toContain("(max-width: 767px)");

      const tabletHtml = renderToStaticMarkup(
        createElement(MobileProbe, { breakpoint: 1024 })
      );
      expect(tabletHtml).toContain('data-mobile="true"');
      expect(harness.queries).toContain("(max-width: 1023px)");
    } finally {
      harness.restore();
    }
  });

  it("responds to media-query change events", async () => {
    const harness = installMatchMedia(true);
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    env.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(createElement(MobileProbe));
      });
      expect(host.querySelector("span")?.getAttribute("data-mobile")).toBe("true");

      await act(async () => {
        harness.setMatches(false);
      });
      expect(host.querySelector("span")?.getAttribute("data-mobile")).toBe("false");
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
      harness.restore();
    }
  });
});

describe("MobileBottomNav — five-tab phone navigation", () => {
  const noop = (): void => undefined;

  it("renders five Chinese tabs, one active state and an active hairline", () => {
    const html = renderToStaticMarkup(
      createElement(MobileBottomNav, { mode: "char", onModeChange: noop, lang: "zh" })
    );
    expect((html.match(/<button/g) ?? []).length).toBe(5);
    for (const label of ["字音", "同言線", "親緣島", "百年", "驚奇度"]) {
      expect(html).toContain(`${label}</span>`);
    }
    expect((html.match(/aria-current="page"/g) ?? []).length).toBe(1);
    expect((html.match(/aria-pressed="true"/g) ?? []).length).toBe(1);
    expect((html.match(/aria-pressed="false"/g) ?? []).length).toBe(4);
    expect(html).toContain("bg-seal");
    expect(html).toContain("md:hidden");
  });

  it("renders the crisp English labels", () => {
    const html = renderToStaticMarkup(
      createElement(MobileBottomNav, { mode: "surprisal", onModeChange: noop, lang: "en" })
    );
    for (const label of ["Sounds", "Isogloss", "Phylo", "History", "Audit"]) {
      expect(html).toContain(`${label}</span>`);
    }
    expect((html.match(/aria-pressed="true"/g) ?? []).length).toBe(1);
  });

  it("invokes onModeChange with the tapped five-mode tab", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    const onModeChange = vi.fn();
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    env.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(
          createElement(MobileBottomNav, {
            mode: "char",
            onModeChange,
            lang: "zh",
          })
        );
      });
      const buttons = host.querySelectorAll("button");
      expect(buttons).toHaveLength(5);

      await act(async () => {
        buttons[3].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onModeChange).toHaveBeenCalledTimes(1);
      expect(onModeChange).toHaveBeenLastCalledWith("diachrony");

      await act(async () => {
        buttons[4].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onModeChange).toHaveBeenLastCalledWith("surprisal");
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
    }
  });
});

/* ------------------------------------------------------------------ */
/*  MobileCharOverlay — mobile sound-map search + live legend dock     */
/* ------------------------------------------------------------------ */

describe("MobileCharOverlay — direct search, slots & live legend dock", () => {
  const charIndex = readData<CharIndexFile>("char_index.json");
  const legend = [
    { key: "ŋ", label: "ŋ", count: 107, color: CATEGORICAL_PALETTE[0] },
    { key: "ȵ", label: "ȵ", count: 108, color: CATEGORICAL_PALETTE[1] },
  ];
  const baseProps = (): MobileCharOverlayProps => ({
    lang: "zh",
    charIndex,
    selectedChar: "魚",
    entryLoading: false,
    slot: "onset",
    onSlotChange: vi.fn(),
    scheme: "ipa",
    onSchemeChange: vi.fn(),
    scope: "all",
    includeHistorical: false,
    activeReflex: null,
    onActiveReflexChange: vi.fn(),
    legendModel: { legend, total: 215 },
    onSelectChar: vi.fn(),
    onOpenSheet: vi.fn(),
  });

  it("renders the search input, scheme toggle, 5 slot buttons, proportional bar & legend chips with exact percentages", () => {
    const html = renderToStaticMarkup(
      createElement(MobileCharOverlay, baseProps())
    );
    // Direct search input at 16px (prevents iOS Safari focus zoom).
    expect(html).toContain("<input");
    expect(html).toContain("text-[16px]");
    expect(html).toContain("placeholder:text-ink-muted/70");
    // 1-tap scheme toggle.
    expect(html).toContain(">IPA</button>");
    // 5 phonological slot buttons.
    for (const label of ["聲母", "韻母", "韻尾", "聲調", "全音節"]) {
      expect(html).toContain(`>${label}</button>`);
    }
    // Proportional stacked bar: 107/215 and 108/215 widths with mineral colors.
    expect(html).toMatch(/style="width:49\.7\d*%;background-color:#B83B28"/);
    expect(html).toMatch(/style="width:50\.2\d*%;background-color:#244C6E"/);
    // Interactive legend chips with exact percentages & counts.
    expect(html).toContain(">ŋ</span>");
    expect(html).toContain(">ȵ</span>");
    expect(html).toContain("49.8%");
    expect(html).toContain("50.2%");
    expect(html).toContain("(107)");
    expect(html).toContain("(108)");
    expect(html).toContain("215 點");
    // Filter indicator hidden on default scope, sheet-detail trigger present.
    expect(html).not.toContain("bg-seal ring-2");
    expect(html).toContain("篩選／詳情");
  });

  it("shows loading skeleton, empty legend fallback and active filter dot", () => {
    const loadingHtml = renderToStaticMarkup(
      createElement(MobileCharOverlay, {
        ...baseProps(),
        entryLoading: true,
      })
    );
    expect(loadingHtml).toContain("atlas-skeleton");
    expect(loadingHtml).toContain("載入記音…");

    const emptyHtml = renderToStaticMarkup(
      createElement(MobileCharOverlay, {
        ...baseProps(),
        legendModel: { legend: [], total: 0 },
      })
    );
    expect(emptyHtml).toContain("暫無記音資料");

    const filteredHtml = renderToStaticMarkup(
      createElement(MobileCharOverlay, {
        ...baseProps(),
        scope: "islands",
        activeReflex: "ŋ",
      })
    );
    expect(filteredHtml).toContain("bg-seal ring-2");
    expect(filteredHtml).toContain("清除隔離");
    expect(filteredHtml).toContain("顯示全部");
    expect(filteredHtml).toContain("opacity-55");
  });

  it("invokes onActiveReflexChange on chip tap and cycles onSchemeChange on scheme toggle", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    env.IS_REACT_ACT_ENVIRONMENT = true;
    const props = baseProps();
    const onActiveReflexChange = vi.fn();
    const onSchemeChange = vi.fn();
    const onSlotChange = vi.fn();

    try {
      await act(async () => {
        root.render(
          createElement(MobileCharOverlay, {
            ...props,
            onActiveReflexChange,
            onSchemeChange,
            onSlotChange,
          })
        );
      });
      expect(host.querySelector("input")).not.toBeNull();
      const buttons = Array.from(host.querySelectorAll("button"));

      const schemeButton = buttons.find((b) => b.textContent?.trim() === "IPA");
      expect(schemeButton).toBeDefined();
      await act(async () => {
        schemeButton!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onSchemeChange).toHaveBeenLastCalledWith("ipa_value");

      await act(async () => {
        root.render(
          createElement(MobileCharOverlay, {
            ...props,
            scheme: "ipa_value",
            onActiveReflexChange,
            onSchemeChange,
            onSlotChange,
          })
        );
      });
      const chaoButton = Array.from(host.querySelectorAll("button")).find(
        (b) => b.textContent?.trim() === "調值"
      );
      expect(chaoButton).toBeDefined();
      await act(async () => {
        chaoButton!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onSchemeChange).toHaveBeenLastCalledWith("hpp");

      await act(async () => {
        root.render(
          createElement(MobileCharOverlay, {
            ...props,
            scheme: "hpp",
            onActiveReflexChange,
            onSchemeChange,
            onSlotChange,
          })
        );
      });
      const hppButton = Array.from(host.querySelectorAll("button")).find(
        (b) => b.textContent?.trim() === "H++"
      );
      expect(hppButton).toBeDefined();
      await act(async () => {
        hppButton!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onSchemeChange).toHaveBeenLastCalledWith("ipa");

      // Five slot buttons; tapping 韻母 calls onSlotChange("rhyme").
      const slotLabels = ["聲母", "韻母", "韻尾", "聲調", "全音節"];
      const slotButtons = Array.from(host.querySelectorAll("button")).filter((b) =>
        slotLabels.includes(b.textContent?.trim() ?? "")
      );
      expect(slotButtons).toHaveLength(5);
      await act(async () => {
        slotButtons[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onSlotChange).toHaveBeenLastCalledWith("rhyme");

      // Legend chip toggles isolation on, then off when already active.
      const chip = Array.from(host.querySelectorAll("button")).find((b) =>
        b.textContent?.includes("49.8%")
      );
      expect(chip).toBeDefined();
      await act(async () => {
        chip!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onActiveReflexChange).toHaveBeenLastCalledWith("ŋ");

      await act(async () => {
        root.render(
          createElement(MobileCharOverlay, {
            ...props,
            activeReflex: "ŋ",
            onActiveReflexChange,
            onSchemeChange,
            onSlotChange,
          })
        );
      });
      const activeChip = Array.from(host.querySelectorAll("button")).find((b) =>
        b.textContent?.includes("49.8%")
      );
      expect(activeChip?.getAttribute("aria-pressed")).toBe("true");
      await act(async () => {
        activeChip!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onActiveReflexChange).toHaveBeenLastCalledWith(null);
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
    }
  });

  it("resolves simplified characters to attested traditional forms", () => {
    expect(resolveMobileCharQuery("鱼", charIndex)).toEqual({
      queryChar: "鱼",
      resolvedChar: "魚",
      wasSimplified: true,
      attested: true,
    });
    expect(resolveMobileCharQuery("  魚 ", charIndex)).toMatchObject({
      queryChar: "魚",
      resolvedChar: "魚",
      wasSimplified: false,
      attested: true,
    });
    expect(resolveMobileCharQuery("A", charIndex).attested).toBe(false);
    expect(resolveMobileCharQuery("   ", charIndex).queryChar).toBe("");
  });
});

/* ------------------------------------------------------------------ */
/*  DialectInspector — Mode 1 character reading spotlight              */
/* ------------------------------------------------------------------ */

describe("DialectInspector — activeCharContext reading spotlight", () => {
  const dialects = readData<DialectRecord[]>("dialects.json");
  const meixian = dialects.find((d) => d.slug === "meixian");
  const noop = (): void => undefined;

  it("renders attested primary reading, alternate notation and multiple readings", () => {
    if (!meixian) throw new Error("meixian fixture missing");
    const activeCharContext: ActiveCharContext = {
      char: "魚",
      mcSummary: "疑開三C魚平",
      readings: [
        ["ng2", "ŋ̍2", "∅", "ŋ̍", "∅", "2", "="],
        ["ng3", "ŋ̍3", "∅", "ŋ̍", "∅", "3", "-"],
      ] as CompactReading[],
      scheme: "ipa",
      slot: "onset",
      reflexKey: "∅",
      reflexColor: "#B83B28",
    };
    const html = renderToStaticMarkup(
      createElement(DialectInspector, {
        dialect: meixian,
        dialects: [meixian],
        lang: "zh",
        onTogglePin: noop,
        onClose: noop,
        activeCharContext,
      })
    );
    // Spotlight card contents.
    expect(html).toContain("字音對照");
    expect(html).toContain(">魚</div>");
    expect(html).toContain("ŋ̍2");
    expect(html).toContain("H++ ng2");
    expect(html).toContain("調值 ¹¹");
    expect(html).toContain("聲母 ∅");
    expect(html).toContain("#B83B28");
    expect(html).toContain(">白</span>");
    // Second (literary) reading chip.
    expect(html).toContain("ŋ̍3");
    expect(html).toContain(">文</span>");
    expect(html).toContain("疑開三C魚平");
    // Spotlight is rendered at the very top of the scrollable inspector body.
    const spotlightIdx = html.indexOf("字音對照");
    expect(spotlightIdx).toBeGreaterThan(-1);
    expect(spotlightIdx).toBeLessThan(html.indexOf("聲調系統與五度調值"));
    expect(spotlightIdx).toBeLessThan(html.indexOf("設為親緣焦點"));
  });

  it("offers a homophone lookup action that returns the dialect and primary reading", async () => {
    if (!meixian) throw new Error("meixian fixture missing");
    const onLookupHomophones = vi.fn();
    const activeCharContext: ActiveCharContext = {
      char: "魚",
      mcSummary: "疑開三C魚平",
      readings: [["ng2", "ŋ̍2", "∅", "ŋ̍", "∅", "2", ""]],
      scheme: "ipa",
      slot: "onset",
      reflexKey: "∅",
      reflexColor: "#B83B28",
    };
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    env.IS_REACT_ACT_ENVIRONMENT = true;
    const originalScrollTo = HTMLElement.prototype.scrollTo;
    HTMLElement.prototype.scrollTo = vi.fn();
    try {
      await act(async () => {
        root.render(
          createElement(DialectInspector, {
            dialect: meixian,
            dialects: [meixian],
            lang: "zh",
            onTogglePin: noop,
            onClose: noop,
            activeCharContext,
            onLookupHomophones,
          }),
        );
      });
      const button = Array.from(host.querySelectorAll("button")).find((candidate) =>
        candidate.textContent?.includes("查同音字"),
      );
      expect(button).toBeTruthy();
      await act(async () => {
        button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onLookupHomophones).toHaveBeenCalledWith("meixian", activeCharContext.readings[0]);
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
      HTMLElement.prototype.scrollTo = originalScrollTo;
    }
  });

  it("formats the primary reading with hpp/ipa_value schemes cleanly", () => {
    if (!meixian) throw new Error("meixian fixture missing");
    const base: ActiveCharContext = {
      char: "魚",
      readings: [["ng2", "ŋ̍2", "∅", "ŋ̍", "∅", "2", "="]],
      scheme: "hpp",
      slot: "onset",
      reflexKey: "∅",
      reflexColor: "#B83B28",
    };
    const hppHtml = renderToStaticMarkup(
      createElement(DialectInspector, {
        dialect: meixian,
        dialects: [meixian],
        lang: "zh",
        onTogglePin: noop,
        onClose: noop,
        activeCharContext: base,
      })
    );
    expect(hppHtml).toContain(">ng2</span>");
    expect(hppHtml).toContain("IPA ŋ̍2");
    expect(hppHtml).toContain("調值 ¹¹");

    const chaoHtml = renderToStaticMarkup(
      createElement(DialectInspector, {
        dialect: meixian,
        dialects: [meixian],
        lang: "zh",
        onTogglePin: noop,
        onClose: noop,
        activeCharContext: { ...base, scheme: "ipa_value" },
      })
    );
    expect(chaoHtml).toContain("ŋ̍¹¹");
    expect(chaoHtml).toContain("IPA ŋ̍2");
    expect(chaoHtml).toContain("H++ ng2");
    if (meixian.q_clad !== null) {
      expect(chaoHtml).toContain(`>${meixian.q_clad.toFixed(4)}</div>`);
    }
    if (meixian.q_phon !== null) {
      expect(chaoHtml).toContain(`>${meixian.q_phon.toFixed(4)}</div>`);
    }
  });

  it("renders an unattested fallback when the dialect has no reading", () => {
    if (!meixian) throw new Error("meixian fixture missing");
    const html = renderToStaticMarkup(
      createElement(DialectInspector, {
        dialect: meixian,
        dialects: [meixian],
        lang: "zh",
        onTogglePin: noop,
        onClose: noop,
        activeCharContext: {
          char: "魚",
          mcSummary: "疑開三C魚平",
          readings: [],
          scheme: "ipa",
          slot: "onset",
          reflexKey: null,
          reflexColor: null,
        },
      })
    );
    expect(html).toContain("此方言未收錄此字");
    expect(html).toContain(">魚</div>");
    expect(html).not.toContain("聲母 ∅");
  });
});

/* ------------------------------------------------------------------ */
/*  Additional SVG viz smoke checks                                    */
/* ------------------------------------------------------------------ */

function readData<T>(name: string): T {
  const g = globalThis as { process?: { cwd?: () => string } };
  const root = g.process?.cwd?.() ?? ".";
  return JSON.parse(readFileSync(`${root}/public/data/${name}`, "utf8")) as T;
}

describe("Data bundle — structural sanity", () => {
  const manifest = readData<AtlasManifest>("atlas_manifest.json");
  const dialects = readData<DialectRecord[]>("dialects.json");

  it("matches atlas_manifest.json counts against dialects.json", () => {
    expect(manifest.version).toBe("0.1.0");
    expect(dialects).toHaveLength(manifest.dialects_total);
    expect(manifest.dialects_total).toBe(229);
    expect(dialects.filter((d) => d.is_historical)).toHaveLength(manifest.dialects_historical);
    expect(manifest.dialects_historical).toBe(4);
    expect(dialects.filter((d) => !d.is_historical)).toHaveLength(manifest.dialects_modern);
    expect(manifest.dialects_modern).toBe(225);
  });

  it("contains well-formed dialect records with tones and MDS coordinates", () => {
    const slugs = new Set<string>();
    let modernWithMdsClad = 0;
    let modernWithMdsPhon = 0;
    let historicalWithMds = 0;
    for (const d of dialects) {
      expect(slugs.has(d.slug)).toBe(false);
      slugs.add(d.slug);
      expect(typeof d.name_trad).toBe("string");
      expect(d.name_trad.length).toBeGreaterThan(0);
      expect(Number.isFinite(d.lat)).toBe(true);
      expect(Number.isFinite(d.lon)).toBe(true);
      expect(["standard", "core", "taiwan", "mcpdict"]).toContain(d.tier);
      expect(d.tones).toBeTruthy();
      for (const [key, spec] of Object.entries(d.tones)) {
        expect(key).toMatch(/^[0-9]+[ab]?$/);
        expect(typeof spec.name).toBe("string");
        expect(spec.value).toMatch(/^\d*$/);
      }
      if (d.is_historical) {
        expect(d.mds_clad).toBeNull();
        expect(d.mds_phon).toBeNull();
        if (d.mds_clad !== null) historicalWithMds += 1;
      } else {
        expect(Array.isArray(d.mds_clad)).toBe(true);
        expect(Array.isArray(d.mds_phon)).toBe(true);
        for (const key of ["delta_clad", "delta_phon", "q_clad", "q_phon"] as const) {
          const val = d[key];
          expect(typeof val).toBe("number");
          if (typeof val === "number") {
            expect(val).toBeGreaterThanOrEqual(0);
            expect(val).toBeLessThanOrEqual(1);
          }
        }
        if (Array.isArray(d.mds_clad) && d.mds_clad.every(Number.isFinite)) {
          modernWithMdsClad += 1;
        }
        if (Array.isArray(d.mds_phon) && d.mds_phon.every(Number.isFinite)) {
          modernWithMdsPhon += 1;
        }
      }
      // No dictionary definitions/glosses or machine-specific paths leak in.
      expect(`${d.location} ${d.reference}`).not.toContain("/Users/");
    }
    expect(historicalWithMds).toBe(0);
    expect(modernWithMdsClad).toBe(225);
    expect(modernWithMdsPhon).toBe(225);
    // Standard + core + Taiwan + MCPDict coverage.
    expect(slugs.has("meixian")).toBe(true);
    expect(slugs.has("huiyang")).toBe(true);
    expect(slugs.has("changting")).toBe(true);
    expect(slugs.has("tw-sixian")).toBe(true);
    expect(slugs.has("mcp:成都龍潭")).toBe(true);
  });

  it("keeps distances, islands, diachrony, surprisal & char shards consistent", () => {
    const distances = readData<DistancesFile>("distances.json");
    const islands = readData<IslandsFile>("islands.json");
    const diachrony = readData<DiachronyFile>("diachrony.json");
    const surprisal = readData<SurprisalFile>("surprisal.json");
    const charIndex = readData<CharIndexFile>("char_index.json");
    const slugs = new Set(dialects.map((d) => d.slug));

    // Distances matrix.
    expect(distances.slugs).toHaveLength(225);
    expect(distances.clad_upper).toHaveLength((225 * 224) / 2);
    expect(distances.phon_upper).toHaveLength((225 * 224) / 2);
    expect(new Set(distances.slugs).size).toBe(225);
    for (const slug of distances.slugs) {
      expect(slugs.has(slug)).toBe(true);
      expect(distances.nearest_clad[slug]?.length).toBeGreaterThan(0);
      expect(distances.nearest_phon[slug]?.length).toBeGreaterThan(0);
    }

    // Islands / Paper E2.
    expect(islands.homelands).toHaveLength(7);
    // The seven NNLS components are not the same thing as the six that win
    // Top-1 on the 82 targets: Tonggui has no top-1 target but still carries
    // admixture weight and stays in the model basis.
    const top1Homelands = new Set(islands.attributions.map((a) => a.top1_homeland));
    expect(top1Homelands.size).toBe(6);
    expect(islands.homelands.map((h) => h.key).filter((key) => !top1Homelands.has(key))).toEqual([
      "tonggui",
    ]);
    expect(islands.attributions.some((a) => (a.weights.tonggui?.[0] ?? 0) > 0.05)).toBe(true);
    expect(islands.attributions).toHaveLength(manifest.island_attributions);
    expect(manifest.island_attributions).toBe(82);
    expect(islands.attributions.filter((a) => a.is_strict_island)).toHaveLength(42);
    for (const a of islands.attributions) {
      expect(slugs.has(a.slug)).toBe(true);
      expect(islands.homelands.some((h) => h.key === a.top1_homeland)).toBe(true);
      expect(a.displacement_km).toBeGreaterThanOrEqual(0);
      expect(a.founder_retention).toBeGreaterThanOrEqual(0);
      expect(a.founder_retention).toBeLessThanOrEqual(1);
    }

    // Diachrony.
    expect(diachrony.axes).toHaveLength(3);
    expect(diachrony.shifts).toHaveLength(manifest.diachronic_tests);
    expect(manifest.diachronic_tests).toBe(459);
    for (const axis of diachrony.axes) {
      expect(axis.points.length).toBeGreaterThanOrEqual(2);
      for (const p of axis.points) {
        expect(Number.isFinite(p.lat)).toBe(true);
        expect(Number.isFinite(p.lon)).toBe(true);
      }
    }
    for (const row of diachrony.shifts) {
      expect(row.old_rate).toBeGreaterThanOrEqual(0);
      expect(row.new_rate).toBeLessThanOrEqual(1);
      expect(row.old_ci).toHaveLength(2);
      expect(row.new_ci).toHaveLength(2);
      expect(Number.isFinite(row.delta_pp)).toBe(true);
    }
    expect(diachrony.examples.length).toBeGreaterThan(0);
    expect(diachrony.diffusion.length).toBeGreaterThan(0);

    // Surprisal & QA.
    expect(surprisal.substratum).toHaveLength(manifest.substratum_candidates);
    expect(manifest.substratum_candidates).toBe(150);
    expect(surprisal.qa_rows).toHaveLength(manifest.qa_anomalies);
    expect(manifest.qa_anomalies).toBe(189);
    expect(surprisal.top500).toHaveLength(manifest.surprisal_audit_rows);
    expect(manifest.surprisal_audit_rows).toBe(500);
    const dialectSet = new Set(dialects.map((d) => d.slug));
    const stratumCounts: Record<string, number> = {
      native: 0,
      mandarin_modern: 0,
      mandarin_historical: 0,
      mandarin_unattested_hist: 0,
    };
    for (const row of surprisal.substratum) {
      for (const s of row.dialect_slugs) expect(dialectSet.has(s)).toBe(true);
      expect(Number.isFinite(row.mean_mc_surp)).toBe(true);
      expect(Number.isFinite(row.mean_peer_surp)).toBe(true);
      expect([
        "native",
        "mandarin_modern",
        "mandarin_historical",
        "mandarin_unattested_hist",
      ]).toContain(row.stratum);
      expect(row.stratum in stratumCounts).toBe(true);
      expect(typeof row.mandarin_pinyin).toBe("string");
      expect(row.mandarin_pinyin.length).toBeGreaterThan(0);
      expect(typeof row.hist_char_attested).toBe("boolean");
      expect(typeof row.hist_attested_irregular).toBe("boolean");
      if (row.stratum in stratumCounts) stratumCounts[row.stratum] += 1;
    }
    expect(stratumCounts.native).toBe(43);
    expect(stratumCounts.mandarin_modern).toBe(16);
    expect(stratumCounts.mandarin_historical).toBe(91);
    expect(stratumCounts.mandarin_unattested_hist).toBe(0);
    for (const collisionChar of ["台", "卤", "发", "几"]) {
      expect(surprisal.substratum.some((row) => row.char === collisionChar)).toBe(false);
    }
    const mandarinModernRows = surprisal.substratum.filter(
      (row) => row.stratum === "mandarin_modern",
    );
    expect(mandarinModernRows).toHaveLength(16);
    for (const row of mandarinModernRows) {
      expect(row.hist_char_attested).toBe(true);
      expect(row.hist_attested_irregular).toBe(false);
    }
    const substratumByRank = new Map(surprisal.substratum.map((row) => [row.rank, row]));
    for (const [rank, char] of [
      [1, "拖"],
      [2, "打"],
      [3, "缸"],
      [4, "摸"],
      [5, "譜"],
      [6, "慌"],
    ] as const) {
      const row = substratumByRank.get(rank);
      expect(row?.char).toBe(char);
      expect(row?.stratum).toBe("mandarin_historical");
      expect(row?.hist_char_attested).toBe(true);
      expect(row?.hist_attested_irregular).toBe(true);
    }
    for (const [rank, char] of [
      [9, "謎"],
      [31, "礦"],
      [44, "闖"],
      [55, "拼"],
      [63, "估"],
      [79, "棵"],
    ] as const) {
      const row = substratumByRank.get(rank);
      expect(row?.char).toBe(char);
      expect(row?.stratum).toBe("mandarin_modern");
      expect(row?.hist_char_attested).toBe(true);
      expect(row?.hist_attested_irregular).toBe(false);
    }
    for (const [rank, char] of [
      [24, "爸"],
      [26, "蚊"],
      [27, "猫"],
      [28, "母"],
      [29, "箍"],
      [34, "梯"],
      [45, "鳥"],
      [47, "聾"],
      [69, "褲"],
      [137, "杉"],
    ] as const) {
      const row = substratumByRank.get(rank);
      expect(row?.char).toBe(char);
      expect(row?.stratum).toBe("native");
    }
    expect(new Set(surprisal.qa_rows.map((row) => row.tsv_file)).size).toBe(66);
    for (const row of surprisal.qa_rows) {
      expect(dialectSet.has(row.dialect_slug)).toBe(true);
      expect(typeof row.raw_cell).toBe("string");
      expect(typeof row.suggested_fix).toBe("string");
      expect(row.line_no).toBeGreaterThan(0);
    }
    for (const row of surprisal.top500) {
      expect(dialectSet.has(row.dialect_slug)).toBe(true);
      expect(Number.isFinite(row.surp_mc)).toBe(true);
      expect(Number.isFinite(row.surp_peer)).toBe(true);
    }
    expect(surprisal.top500.filter((row) => row.quadrant.startsWith("Q1")).length).toBe(49);
    expect(surprisal.top500.filter((row) => row.quadrant.startsWith("Q3")).length).toBe(451);

    // Character index + shard lookup (魚 and 侯).
    expect(charIndex.shards).toBe(128);
    expect(Object.keys(charIndex.chars)).toHaveLength(manifest.char_count_total);
    expect(manifest.char_count_total).toBe(17775);
    const fishMeta = charIndex.chars["魚"];
    expect(fishMeta).toBeDefined();
    expect(fishMeta[1]).toBeGreaterThan(200);
    const shardHex = (ord: number): string => (ord % 128).toString(16).padStart(2, "0");
    const fishShard = readData<Record<string, CharEntry>>(`chars/${shardHex("魚".codePointAt(0)!)}.json`);
    const fish = fishShard["魚"];
    expect(fish).toBeDefined();
    expect(Array.isArray(fish.mc)).toBe(true);
    expect(fish.mc[0].mc_pos.length).toBeGreaterThan(0);
    const fishMeixian = fish.r["meixian"];
    expect(fishMeixian?.length).toBeGreaterThan(0);
    expect(fishMeixian[0]).toHaveLength(7);
    expect(fishMeixian[0][1]).toContain("ŋ");
    expect(fish.r["mcp:1860新安"]?.[0]?.[1]).toBe("ŋ̍2");
  });
});

describe("Curated-over-MCPDict map point priority", () => {
  const dialects = readData<DialectRecord[]>("dialects.json");
  const bySlug = new Map(dialects.map((d) => [d.slug, d]));
  const dabu = bySlug.get("dabu-baihou")!;
  const mcpDabu = bySlug.get("mcp:大埔百候")!;

  const pointFor = (slug: string): MapPointDatum => {
    const d = bySlug.get(slug)!;
    return {
      slug: d.slug,
      lat: d.lat,
      lon: d.lon,
      color: "#000000",
      tooltipTitle: d.name_trad,
    };
  };

  it("orders data tiers curated first: standard > core > taiwan > mcpdict", () => {
    expect(dialectPointPriority("standard")).toBeGreaterThan(dialectPointPriority("core"));
    expect(dialectPointPriority("core")).toBeGreaterThan(dialectPointPriority("taiwan"));
    expect(dialectPointPriority("taiwan")).toBeGreaterThan(dialectPointPriority("mcpdict"));
  });

  it("makes the curated Dabu Baihou marker win hit-testing over its co-located MCPDict twin", () => {
    // The two records genuinely share the same coordinates.
    expect(dabu.lat).toBe(mcpDabu.lat);
    expect(dabu.lon).toBe(mcpDabu.lon);

    // Even when the MCPDict point comes first in source order, the curated
    // point must carry the higher circle-sort-key (drawn/hit-tested on top).
    const points = applyDialectPointPriority(
      [pointFor(mcpDabu.slug), pointFor(dabu.slug)],
      dialects,
    );
    const fc = buildPointsCollection(points, null, null, []);
    const ranked = [...fc.features].sort(
      (a, b) => Number(b.properties!.sortKey) - Number(a.properties!.sortKey),
    );
    expect(ranked[0].properties!.slug).toBe("dabu-baihou");
    expect(ranked[1].properties!.slug).toBe("mcp:大埔百候");
  });

  it("labels every dialect point with its traditional name for the canvas label layer", () => {
    const points = applyDialectPointPriority(
      [pointFor(dabu.slug), pointFor(mcpDabu.slug)],
      dialects,
    );
    expect(points[0].label).toBe("大埔百侯");
    expect(points[1].label).toBe("大埔百候");
    const fc = buildPointsCollection(points, null, null, []);
    expect(fc.features[0].properties!.label).toBe("大埔百侯");

    const [homeland] = applyDialectPointPriority(
      [{ slug: "homeland:test", lat: 24, lon: 116, color: "#000", tooltipTitle: "Test" }],
      dialects,
    );
    expect(homeland.label).toBeUndefined();
    expect(homeland.priority).toBeUndefined();
  });

  it("still lets an explicit selection or hover outrank the tier tie-breaker", () => {
    const points = applyDialectPointPriority(
      [pointFor(mcpDabu.slug), pointFor(dabu.slug)],
      dialects,
    );
    const fc = buildPointsCollection(points, mcpDabu.slug, null, []);
    const ranked = [...fc.features].sort(
      (a, b) => Number(b.properties!.sortKey) - Number(a.properties!.sortKey),
    );
    expect(ranked[0].properties!.slug).toBe("mcp:大埔百候");
  });

  it("preserves a character-reading label (and an empty label) instead of the place name", () => {
    const [withReading, withoutReading] = applyDialectPointPriority(
      [
        { ...pointFor(dabu.slug), label: "ng2" },
        { ...pointFor(mcpDabu.slug), label: "" },
      ],
      dialects,
    );
    expect(withReading.label).toBe("ng2");
    expect(withoutReading.label).toBe("");
  });
});

describe("Display scheme order & character-reading map labels", () => {
  const tones: Record<string, ToneSpec> = {
    "2": { name: "陽平", value: "11" },
  };
  const reading: CompactReading = ["ng2", "ŋ̍2", "∅", "ŋ̍", "∅", "2", ""];

  it("puts H++ first, IPA second and uses H++ as the default scheme", () => {
    expect(DISPLAY_SCHEME_OPTIONS).toEqual(["hpp", "ipa", "ipa_value"]);
    expect(DEFAULT_DISPLAY_SCHEME).toBe("hpp");
    expect(nextDisplayScheme("hpp")).toBe("ipa");
    expect(nextDisplayScheme("ipa")).toBe("ipa_value");
    expect(nextDisplayScheme("ipa_value")).toBe("hpp");
  });

  it("formats point labels by active scheme and falls back from missing H++ to IPA", () => {
    expect(formatReadingLabel(reading, "hpp", tones)).toBe("ng2");
    expect(formatReadingLabel(reading, "ipa", tones)).toBe("ŋ̍2");
    expect(formatReadingLabel(reading, "ipa_value", tones)).toBe("ŋ̍¹¹");

    const noHpp: CompactReading = ["", "ŋ̍2", "∅", "ŋ̍", "∅", "2", ""];
    expect(formatReadingLabel(noHpp, "hpp", tones)).toBe("ŋ̍2");
  });

  it("keeps distinct canvas-image ids for reading labels with IPA marks", () => {
    expect(readingLabelImageId("ŋ̍2")).toBe(`${READING_LABEL_IMAGE_PREFIX}ŋ̍2`);
    expect(readingLabelImageId("ŋ̍2")).not.toBe(readingLabelImageId("ŋ2"));
  });
});

describe("Reverse character lookup — MC position & single-dialect homophones", () => {
  const mcLookup = readData<MCLookupFile>("mc_lookup.json");
  const soundLookup = readData<SoundLookupFile>("sound_lookup.json");
  const charIndex = readData<CharIndexFile>("char_index.json");

  it("combines MC facets and sorts characters by dialect coverage", () => {
    const matches = queryMCLookup(mcLookup, charIndex, {
      she: "山",
      division: "三",
      tone: "平",
    });
    expect(matches.length).toBe(333);
    expect(matches.some((m) => m.char === "仙")).toBe(true);
    expect(
      matches.every((m) =>
        m.entries.every((e) => e.she === "山" && e.division === "三" && e.tone === "平"),
      ),
    ).toBe(true);
    for (let i = 1; i < matches.length; i += 1) {
      expect(matches[i - 1].attested).toBeGreaterThanOrEqual(matches[i].attested);
    }
    expect(queryMCLookup(mcLookup, charIndex, {})).toEqual([]);
  });

  it("returns every matching MC position and supports the unspecified kaihe facet", () => {
    const fish = queryMCLookup(mcLookup, charIndex, {
      initial: "疑",
      voicing: "次濁",
      she: "遇",
      rhyme: "魚",
      division: "三",
      kaihe: "開",
      tone: "平",
    }).find((m) => m.char === "魚");
    expect(fish?.entries.map((entry) => entry.mc_pos)).toContain("疑開三C魚平");
    expect(countActiveMCFilters({ initial: "疑", she: "遇" })).toBe(2);

    const blank = queryMCLookup(mcLookup, charIndex, {
      initial: "見",
      kaihe: MC_KAIHE_BLANK,
    });
    expect(blank.length).toBeGreaterThan(0);
    expect(blank.every((m) => m.entries.every((e) => e.kaihe === ""))).toBe(true);
    expect(queryMCLookup(mcLookup, charIndex, { kaihe: "開" }).length).toBeGreaterThan(0);
  });

  it("exposes ordered MC facets for all seven lookup filters", () => {
    const facets = getMCFacets(mcLookup);
    expect(facets.initial).toHaveLength(38);
    expect(facets.initial[0]).toBe("幫");
    expect(facets.she).toHaveLength(16);
    expect(facets.she[0]).toBe("通");
    expect(facets.rhyme).toContain("魚");
    expect(facets.division).toEqual(["一", "二", "三", "四"]);
    expect(facets.tone).toEqual(["平", "上", "去", "入"]);
    expect(facets.kaihe).toEqual(["開", "合"]);
    expect(facets.voicing).toEqual(["全清", "次清", "全濁", "次濁"]);
  });

  it("finds Meixian homophones by exact IPA or H++ syllable", () => {
    const meixian = soundLookup.dialects.meixian;
    expect(meixian.length).toBe(1677);

    const byIpa = querySoundGroups(meixian, { query: "ŋ̩2" });
    expect(byIpa).toHaveLength(1);
    expect(parseSoundGroup(byIpa[0]).chars).toContain("魚");

    // Exact H++ wins over substring matches such as cong2 / cang2.
    const byHpp = querySoundGroups(meixian, { query: "ng2" });
    expect(byHpp).toHaveLength(1);
    expect(byHpp[0][0]).toBe("ng2");
    expect(parseSoundGroup(byHpp[0]).ipa).toBe("ŋ̩2");
  });

  it("narrows one dialect by onset, rhyme, coda and tone facets", () => {
    const meixian = soundLookup.dialects.meixian;
    const matches = querySoundGroups(meixian, { onset: "∅", tone: "2" });
    expect(matches).toHaveLength(18);
    expect(matches.every((g) => g[2] === "∅" && g[5] === "2")).toBe(true);

    const partial = querySoundGroups(meixian, { query: "ŋ̩" });
    expect(partial.length).toBeGreaterThan(0);
    expect(partial.every((g) => g[1].toLowerCase().includes("ŋ̩"))).toBe(true);

    const facets = getSoundFacets(meixian);
    expect(facets.onset).toContain("∅");
    expect(facets.tone).toContain("2");
    expect(countActiveSoundFilters({ query: " ", onset: "∅" })).toBe(1);
    expect(querySoundGroups(meixian, {})).toEqual([]);
  });

  it("keeps each variety's homophone index separate (Dabu Baihou vs Meixian)", () => {
    const dabu = querySoundGroups(soundLookup.dialects["dabu-baihou"], { query: "ŋi2" });
    expect(dabu.some((g) => parseSoundGroup(g).chars.includes("魚"))).toBe(true);
    expect(
      querySoundGroups(soundLookup.dialects.meixian, { query: "ŋi2" }).some((g) =>
        parseSoundGroup(g).chars.includes("魚"),
      ),
    ).toBe(false);
    expect(Object.keys(soundLookup.dialects)).toHaveLength(229);
  });
});

describe("Bespoke SVG visualizations — render smoke checks", () => {
  const dialects = readData<DialectRecord[]>("dialects.json");
  const diachrony = readData<DiachronyFile>("diachrony.json");
  const surprisal = readData<SurprisalFile>("surprisal.json");

  it("renders MdsScatter with focal diamond, crosshairs and 225 modern points", () => {
    const html = renderToStaticMarkup(
      createElement(MdsScatter, {
        dialects,
        metric: "clad",
        focalSlug: "meixian",
        selectedSlug: "huiyang",
        lang: "zh",
      })
    );
    expect(html).toContain("<svg");
    expect(html).toContain("rotate(45");
    expect(html).toContain("stroke-dasharray=\"3 3\"");
    expect(html).toContain("梅縣");
    expect(html).toContain("225 現代方言點");
    expect(html).not.toContain("NaN");
  });

  it("renders DiachronySlopeChart dumbbell rows with Δpp readout & significance pill", () => {
    const rows = diachrony.shifts.filter(
      (s) => s.axis === "A2" && s.span_id === "A2_1860_baoan"
    );
    const html = renderToStaticMarkup(
      createElement(DiachronySlopeChart, {
        rows,
        year1: 1860,
        year2: 2004,
        lang: "zh",
      })
    );
    expect(html).toContain("<svg");
    expect(html).toContain("pp");
    expect(html).toContain("q &lt; 0.05");
    expect(html).toContain("1860 T1 舊讀");
    expect(html).toContain("2004 T2 新讀");
    expect(html).toContain("0%");
    expect(html).toContain("100%");
    expect(html).not.toContain("NaN");
  });

  it("renders SurprisalScatter quadrant backdrops and top-500 dots", () => {
    const html = renderToStaticMarkup(
      createElement(SurprisalScatter, {
        rows: surprisal.top500,
        lang: "zh",
      })
    );
    expect(html).toContain("<svg");
    expect(html).toContain("Q1 上游勘誤候選");
    expect(html).toContain("Q3 地方文白／接觸");
    expect(html).toContain("低同儕 Q2");
    expect(html).toContain("MC 驚奇度");
    expect(html).toContain("同儕驚奇度");
    expect((html.match(/role="button"/g) ?? []).length).toBe(500);
    expect(html).not.toContain("NaN");
  });
});

describe("SurprisalPanel — Q2 Mandarin stratification", () => {
  const surprisal = readData<SurprisalFile>("surprisal.json");
  const dialects = readData<DialectRecord[]>("dialects.json");

  const baseProps = (activeSubstratumRank: number | null) => ({
    surprisal,
    dialects,
    lang: "zh" as const,
    tab: "q2" as const,
    onTabChange: vi.fn(),
    activeSubstratumRank,
    onActiveSubstratumChange: vi.fn(),
    activeQuadrant: null,
    onActiveQuadrantChange: vi.fn(),
    selectedSlug: null,
    onSelectDialect: vi.fn(),
    onFlyTo: vi.fn(),
  });

  it("renders stratum pills, Mandarin & historical evidence for 拖 (rank 1)", () => {
    const html = renderToStaticMarkup(createElement(SurprisalPanel, baseProps(1)));
    expect(html).toContain("全部");
    expect(html).toContain("固有底層");
    expect(html).toContain("現代推普");
    expect(html).toContain("官話／普推");
    for (const count of ["(150)", "(43)", "(16)", "(91)"]) {
      expect(html).toContain(count);
    }
    expect(html).not.toContain("(0)");
    expect(html).not.toContain("歷史未見");
    expect(html).toContain("普通話對照");
    expect(html).toContain("tuō");
    expect(html).toContain("1900梅惠");
    expect(html).not.toContain("NaN");
  });

  it("renders Putonghua-stratum evidence for 礦 (rank 31) and 謎 (rank 9)", () => {
    const kuangHtml = renderToStaticMarkup(createElement(SurprisalPanel, baseProps(31)));
    expect(kuangHtml).toContain("現代推普");
    expect(kuangHtml).toContain("kuàng");
    expect(kuangHtml).toContain("1900梅惠");
    expect(kuangHtml).toContain("僅錄非普通話");
    expect(kuangHtml).not.toContain("NaN");

    const miHtml = renderToStaticMarkup(createElement(SurprisalPanel, baseProps(9)));
    expect(miHtml).toContain("現代推普");
    expect(miHtml).toContain("mí");
    expect(miHtml).toContain("1900梅惠");
    expect(miHtml).toContain("僅錄非普通話");
    expect(miHtml).not.toContain("NaN");
  });

  it("renders native-stratum evidence for 蚊 (rank 26)", () => {
    const html = renderToStaticMarkup(createElement(SurprisalPanel, baseProps(26)));
    expect(html).toContain("固有底層");
    expect(html).toContain("wén");
    expect(html).toContain("偏離中古且異於現代普通話");
    expect(html).not.toContain("NaN");
  });

  it("shows the historically unattested quarantine pill only when populated", () => {
    const hiddenHtml = renderToStaticMarkup(createElement(SurprisalPanel, baseProps(null)));
    expect(hiddenHtml).not.toContain("歷史未見");

    const withUnattested: SurprisalFile = {
      ...surprisal,
      substratum: surprisal.substratum.map((row, idx) =>
        idx === 0
          ? {
              ...row,
              stratum: "mandarin_unattested_hist" as const,
              hist_char_attested: false,
              hist_attested_irregular: false,
            }
          : row,
      ),
    };
    const shownHtml = renderToStaticMarkup(
      createElement(SurprisalPanel, { ...baseProps(1), surprisal: withUnattested }),
    );
    expect(shownHtml).toContain("歷史未見");
    expect(shownHtml).toContain("(1)");
    expect(shownHtml).not.toContain("NaN");
  });

  it("filters Q2 list rows and counter by stratum pills", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    env.IS_REACT_ACT_ENVIRONMENT = true;

    try {
      await act(async () => {
        root.render(createElement(SurprisalPanel, baseProps(null)));
      });
      expect(host.textContent).toContain("150 / 150");

      const findPill = (label: string): HTMLButtonElement => {
        const button = Array.from(host.querySelectorAll("button")).find((el) =>
          (el.textContent ?? "").trim().startsWith(label)
        );
        if (!button) throw new Error(`pill not found: ${label}`);
        return button;
      };

      await act(async () => {
        findPill("固有底層").dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(host.textContent).toContain("43 / 150");
      expect(host.textContent).toContain("爸");
      expect(host.textContent).toContain("母");
      expect(host.textContent).toContain("蚊");
      expect(host.textContent).toContain("梯");
      expect(host.textContent).not.toContain("拖");

      await act(async () => {
        findPill("現代推普").dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(host.textContent).toContain("16 / 150");
      expect(host.textContent).toContain("謎");
      expect(host.textContent).toContain("拼");
      expect(host.textContent).toContain("礦");
      expect(host.textContent).toContain("闖");
      expect(host.textContent).not.toContain("拖");

      await act(async () => {
        findPill("官話／普推").dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(host.textContent).toContain("91 / 150");
      expect(host.textContent).toContain("拖");
      expect(host.textContent).toContain("打");
      expect(host.textContent).toContain("缸");
      expect(host.textContent).toContain("摸");
      expect(host.textContent).not.toContain("謎");
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
    }
  });
});

/* ------------------------------------------------------------------ */
/*  AboutModal & TopBar About entry                                    */
/* ------------------------------------------------------------------ */

describe("AboutModal & TopBar About trigger", () => {
  const sampleManifest: AtlasManifest = {
    version: "0.1.0",
    dialects_total: 229,
    dialects_modern: 225,
    dialects_historical: 4,
    mc_features_total: 105,
    char_count_total: 17775,
    char_shards: 128,
    island_attributions: 82,
    diachronic_tests: 459,
    qa_anomalies: 189,
    substratum_candidates: 150,
    surprisal_audit_rows: 500,
  };

  it("returns empty markup when closed", () => {
    const html = renderToStaticMarkup(
      createElement(AboutModal, {
        open: false,
        lang: "zh",
        manifest: sampleManifest,
        onClose: vi.fn(),
        onSelectMode: vi.fn(),
      })
    );
    expect(html).toBe("");
  });

  it("renders bilingual coverage metrics, 5 modes, sources, ecosystem links, and BibTeX", () => {
    const htmlZh = renderToStaticMarkup(
      createElement(AboutModal, {
        open: true,
        lang: "zh",
        manifest: sampleManifest,
        onClose: vi.fn(),
        onSelectMode: vi.fn(),
      })
    );
    expect(htmlZh).toContain("客家方言數字地圖集");
    expect(htmlZh).toContain("229");
    expect(htmlZh).toContain("17,775");
    expect(htmlZh).toContain("105");
    expect(htmlZh).toContain("189 + 150");
    expect(htmlZh).toContain("43 條固有底層");
    expect(htmlZh).toContain("五大探索模式");
    expect(htmlZh).toContain("DataV.GeoAtlas");
    expect(htmlZh).toContain("https://github.com/HakkaCL/Hakka-CLDF");
    expect(htmlZh).toContain("https://hakkacl.github.io/rime-hakka-web/");
    expect(htmlZh).toContain("@misc{huang2026hakkacldf");

    const htmlEn = renderToStaticMarkup(
      createElement(AboutModal, {
        open: true,
        lang: "en",
        manifest: sampleManifest,
        onClose: vi.fn(),
        onSelectMode: vi.fn(),
      })
    );
    expect(htmlEn).toContain("Digital Linguistic Atlas of Hakka");
    expect(htmlEn).toContain("43 native/archaic");
    expect(htmlEn).toContain("Five Exploration Modes");
    expect(htmlEn).toContain("Factual-Only Copyright Firewall");
    expect(htmlEn).toContain("Copy BibTeX");
  });

  it("jumps directly to a selected mode and closes when a mode card is clicked", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    env.IS_REACT_ACT_ENVIRONMENT = true;
    const onClose = vi.fn();
    const onSelectMode = vi.fn();

    try {
      await act(async () => {
        root.render(
          createElement(AboutModal, {
            open: true,
            lang: "zh",
            manifest: sampleManifest,
            onClose,
            onSelectMode,
          })
        );
      });

      const isoglossBtn = Array.from(host.querySelectorAll("button")).find(
        (el) =>
          (el.textContent ?? "").includes("同言線") && (el.textContent ?? "").includes("前往探索")
      );
      expect(isoglossBtn).toBeTruthy();

      await act(async () => {
        isoglossBtn!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onSelectMode).toHaveBeenCalledWith("isogloss");
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
    }
  });

  it("renders TopBar About button and triggers onToggleAbout", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root: Root = createRoot(host);
    const env = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    env.IS_REACT_ACT_ENVIRONMENT = true;
    const onToggleAbout = vi.fn();

    try {
      await act(async () => {
        root.render(
          createElement(TopBar, {
            mode: "char",
            onModeChange: vi.fn(),
            lang: "zh",
            onLangChange: vi.fn(),
            basemap: "editorial",
            onBasemapChange: vi.fn(),
            onToggleComparator: vi.fn(),
            onExportPng: vi.fn(),
            aboutOpen: false,
            onToggleAbout,
          })
        );
      });

      const aboutBtn = host.querySelector<HTMLButtonElement>('button[aria-label="關於"]');
      expect(aboutBtn).toBeTruthy();
      await act(async () => {
        aboutBtn!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      expect(onToggleAbout).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => {
        root.unmount();
      });
      host.remove();
    }
  });
});
