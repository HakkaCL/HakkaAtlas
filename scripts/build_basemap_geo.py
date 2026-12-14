#!/usr/bin/env python3
"""Compile offline vector basemap GeoJSON layers for HakkaAtlas.

- Official standard China administrative boundaries (34 provincial units incl.
  Hong Kong/Macau SARs, Taiwan Province with Diaoyu & Chiwei Islands, Hainan
  with South China Sea islands, standard national border, and ten-dash line)
  from DataV.GeoAtlas (`areas_v3`).
- Pure land coastlines (no political borders) & rivers for surrounding East and
  Southeast Asia from Natural Earth 1:50m (Public Domain), cropped to East/SE Asia.
- Clean 5-degree editorial graticule.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

BBOX = (70.0, -15.0, 150.0, 52.0)  # min_lon, min_lat, max_lon, max_lat
SAR_ADCODES = {810000, 820000}


def _round_coords(obj: Any, precision: int = 4) -> Any:
    if isinstance(obj, list):
        if obj and isinstance(obj[0], (int, float)):
            return [round(float(obj[0]), precision), round(float(obj[1]), precision)]
        return [_round_coords(item, precision) for item in obj]
    return obj


def _iter_points(coords: Any):
    if not isinstance(coords, list) or not coords:
        return
    if isinstance(coords[0], (int, float)):
        yield coords[0], coords[1]
    else:
        for item in coords:
            yield from _iter_points(item)


def _intersects_bbox(geom: dict[str, Any], bbox: tuple[float, float, float, float]) -> bool:
    min_x, min_y, max_x, max_y = bbox
    xs: list[float] = []
    ys: list[float] = []
    for x, y in _iter_points(geom.get("coordinates", [])):
        xs.append(x)
        ys.append(y)
    if not xs:
        return False
    return not (max(xs) < min_x or min(xs) > max_x or max(ys) < min_y or min(ys) > max_y)


def _filter_ne_layer(src: Path, dst: Path, keep_props: tuple[str, ...] = ()) -> tuple[int, int]:
    data = json.loads(src.read_text(encoding="utf-8"))
    out_features: list[dict[str, Any]] = []
    for feat in data.get("features", []):
        geom = feat.get("geometry")
        if not geom or not _intersects_bbox(geom, BBOX):
            continue
        props = feat.get("properties") or {}
        slim_props = {k: props.get(k) for k in keep_props if props.get(k) is not None}
        out_features.append(
            {
                "type": "Feature",
                "properties": slim_props,
                "geometry": {
                    "type": geom["type"],
                    "coordinates": _round_coords(geom["coordinates"], 3),
                },
            }
        )
    text = json.dumps(
        {"type": "FeatureCollection", "features": out_features},
        ensure_ascii=False,
        separators=(",", ":"),
    )
    dst.write_text(text, encoding="utf-8")
    return len(out_features), len(text.encode("utf-8"))


def _sample_polyline(pts: list[list[float]], n_samples: int = 12) -> list[tuple[float, float]]:
    cum = [0.0]
    for i in range(1, len(pts)):
        cum.append(cum[-1] + math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
    total = cum[-1]
    if total <= 1e-12:
        return [(pts[0][0], pts[0][1])] * (n_samples + 1)
    out: list[tuple[float, float]] = []
    for k in range(n_samples + 1):
        target = total * (k / n_samples)
        lo = 0
        while lo + 1 < len(cum) and cum[lo + 1] < target:
            lo += 1
        hi = min(lo + 1, len(pts) - 1)
        seg = cum[hi] - cum[lo]
        frac = (target - cum[lo]) / seg if seg > 1e-12 else 0.0
        x = pts[lo][0] + frac * (pts[hi][0] - pts[lo][0])
        y = pts[lo][1] + frac * (pts[hi][1] - pts[lo][1])
        out.append((x, y))
    return out


def _capsule_centerline(ring: list[list[float]], n_samples: int = 12) -> list[list[float]]:
    """Extract exact smooth centerline LineString from a narrow capsule polygon."""
    pts = ring[:-1] if len(ring) > 1 and ring[0] == ring[-1] else list(ring)
    n = len(pts)
    best_d, ia, ib = -1.0, 0, 0
    for i in range(n):
        for j in range(i + 1, n):
            d = math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])
            if d > best_d:
                best_d, ia, ib = d, i, j
    path1 = pts[ia : ib + 1]
    path2 = list(reversed(pts[ib:] + pts[: ia + 1]))
    s1 = _sample_polyline(path1, n_samples)
    s2 = _sample_polyline(path2, n_samples)
    return [[round((a[0] + b[0]) / 2.0, 4), round((a[1] + b[1]) / 2.0, 4)] for a, b in zip(s1, s2)]


def _compile_china_datav(full_src: Path, outline_src: Path, geo_dir: Path) -> None:
    full_data = json.loads(full_src.read_text(encoding="utf-8"))
    outline_data = json.loads(outline_src.read_text(encoding="utf-8"))

    provinces: list[dict[str, Any]] = []
    ten_dash_features: list[dict[str, Any]] = []

    for feat in full_data.get("features", []):
        props = feat.get("properties") or {}
        adcode = props.get("adcode")
        geom = feat.get("geometry")
        if not geom:
            continue
        if adcode == "100000_JD":
            for idx, poly in enumerate(geom.get("coordinates", [])):
                ring = poly[0]
                centerline = _capsule_centerline(ring, n_samples=12)
                ten_dash_features.append(
                    {
                        "type": "Feature",
                        "properties": {"segment": idx + 1},
                        "geometry": {"type": "LineString", "coordinates": centerline},
                    }
                )
            continue
        ad_int = int(adcode) if str(adcode).isdigit() else 0
        provinces.append(
            {
                "type": "Feature",
                "properties": {
                    "adcode": ad_int,
                    "name": props.get("name", ""),
                    "kind": "sar" if ad_int in SAR_ADCODES else "province",
                },
                "geometry": {
                    "type": geom["type"],
                    "coordinates": _round_coords(geom["coordinates"], 4),
                },
            }
        )

    outlines: list[dict[str, Any]] = []
    for feat in outline_data.get("features", []):
        props = feat.get("properties") or {}
        geom = feat.get("geometry")
        if not geom or props.get("adcode") == "100000_JD":
            continue
        outlines.append(
            {
                "type": "Feature",
                "properties": {"adcode": props.get("adcode", 100000)},
                "geometry": {
                    "type": geom["type"],
                    "coordinates": _round_coords(geom["coordinates"], 4),
                },
            }
        )

    for fname, feats in (
        ("china_provinces.geojson", provinces),
        ("china_outline.geojson", outlines),
        ("china_ten_dash.geojson", ten_dash_features),
    ):
        text = json.dumps(
            {"type": "FeatureCollection", "features": feats},
            ensure_ascii=False,
            separators=(",", ":"),
        )
        (geo_dir / fname).write_text(text, encoding="utf-8")
        print(f"{fname:26s}: {len(feats):4d} features, {len(text.encode('utf-8'))/1024:6.1f} KB")


def _build_graticule(dst: Path) -> tuple[int, int]:
    features: list[dict[str, Any]] = []
    for lon in range(75, 150, 5):
        coords = [[lon, lat] for lat in range(-15, 55, 2)]
        features.append(
            {
                "type": "Feature",
                "properties": {"kind": "lon", "value": lon, "label": f"{lon}°E"},
                "geometry": {"type": "LineString", "coordinates": coords},
            }
        )
    for lat in range(-10, 55, 5):
        coords = [[lon, lat] for lon in range(70, 152, 2)]
        label = f"{lat}°N" if lat > 0 else ("0°" if lat == 0 else f"{-lat}°S")
        features.append(
            {
                "type": "Feature",
                "properties": {"kind": "lat", "value": lat, "label": label},
                "geometry": {"type": "LineString", "coordinates": coords},
            }
        )
    text = json.dumps(
        {"type": "FeatureCollection", "features": features},
        ensure_ascii=False,
        separators=(",", ":"),
    )
    dst.write_text(text, encoding="utf-8")
    return len(features), len(text.encode("utf-8"))


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    geo_dir = root / "public" / "geo"
    geo_dir.mkdir(parents=True, exist_ok=True)

    work_geo = root / ".work_geo"
    full_src = work_geo / "100000_full.json"
    outline_src = work_geo / "100000.json"
    if full_src.exists() and outline_src.exists():
        _compile_china_datav(full_src, outline_src, geo_dir)

    for ne_src, dst_name, props in (
        (work_geo / "ne_50m_land.geojson", "land.geojson", ()),
        (work_geo / "ne_50m_rivers_lake_centerlines.geojson", "rivers.geojson", ("name", "scalerank")),
    ):
        if ne_src.exists():
            n, sz = _filter_ne_layer(ne_src, geo_dir / dst_name, props)
            print(f"{dst_name:26s}: {n:4d} features, {sz/1024:6.1f} KB")

    if not (geo_dir / "graticule.geojson").exists():
        n, sz = _build_graticule(geo_dir / "graticule.geojson")
        print(f"{'graticule.geojson':26s}: {n:4d} features, {sz/1024:6.1f} KB")


if __name__ == "__main__":
    main()
