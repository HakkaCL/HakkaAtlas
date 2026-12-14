#!/usr/bin/env python3
"""Crop and quantize Natural Earth 50m GeoJSON files into compact East/SE Asia atlas layers."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

BBOX = (70.0, -15.0, 150.0, 52.0)  # min_lon, min_lat, max_lon, max_lat


def _round_coords(obj: Any, precision: int = 3) -> Any:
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


def _filter_layer(src: Path, dst: Path, keep_props: tuple[str, ...] = ()) -> tuple[int, int]:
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
    out_fc = {"type": "FeatureCollection", "features": out_features}
    text = json.dumps(out_fc, ensure_ascii=False, separators=(",", ":"))
    dst.write_text(text, encoding="utf-8")
    return len(out_features), len(text.encode("utf-8"))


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
    raw_dir = root / ".work_wp3"
    geo_dir = root / "public" / "geo"
    geo_dir.mkdir(parents=True, exist_ok=True)

    specs = [
        ("ne_50m_land.geojson", "land.geojson", ()),
        ("ne_50m_admin_0_boundary_lines_land.geojson", "borders.geojson", ("FEATURECLA",)),
        ("ne_50m_admin_1_states_provinces_lines.geojson", "provinces.geojson", ("ADM0_A3",)),
        ("ne_50m_rivers_lake_centerlines.geojson", "rivers.geojson", ("name", "scalerank")),
    ]
    for src_name, dst_name, props in specs:
        n, sz = _filter_layer(raw_dir / src_name, geo_dir / dst_name, props)
        print(f"{dst_name:20s}: {n:4d} features, {sz/1024:6.1f} KB")
    n, sz = _build_graticule(geo_dir / "graticule.geojson")
    print(f"{'graticule.geojson':20s}: {n:4d} features, {sz/1024:6.1f} KB")


if __name__ == "__main__":
    main()
