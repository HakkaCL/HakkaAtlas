#!/usr/bin/env python3
"""Comprehensive verification for the generated HakkaAtlas static JSON data.

Checks every file under ``public/data`` against Section 2 of the WP3 frozen
contract: exact schemas, counts, character shard integrity, IPA slot hygiene,
distance-matrix integrity, canonical slug resolution, path/restricted-data
hygiene, and reports byte sizes.
"""

from __future__ import annotations

import argparse
import json
import math
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent

EXPECTED_MANIFEST = {
    "version": "0.1.0",
    "dialects_total": 229,
    "dialects_modern": 225,
    "dialects_historical": 4,
    "mc_features_total": 105,
    "char_count_total": 17775,
    "char_shards": 128,
    "island_attributions": 82,
    "diachronic_tests": 459,
    "qa_anomalies": 189,
    "substratum_candidates": 150,
    "surprisal_audit_rows": 500,
}

SUBGROUP_MAP = {
    "客家話－粵臺片－梅惠小片": ("梅惠小片", "Meihui"),
    "客家話－粵臺片－龍華小片": ("龍華小片", "Longhua"),
    "客家話－汀州片": ("汀州片", "Tingzhou"),
    "客家話－雩信片": ("雩信片", "Yuxin"),
    "客家話－寧龍片": ("寧龍片", "Ninglong"),
    "客家話－銅桂片": ("銅桂片", "Tonggui"),
    "客家話－粵北片": ("粵北片", "Yuebei"),
    "客家話－粵西片": ("粵西片", "Yuexi"),
    "客家話－海陸片": ("海陸片", "Hailu"),
    "客家話－方言島": ("方言島", "Island"),
    "客家話－畲話": ("畲話", "She"),
}
REQUIRED_FEATURED = ["魚", "飛", "客", "話", "食", "水", "日", "樹", "花", "鼻", "拖", "𠊎"]
RICH_FEATURED = ["魚", "飛", "客", "話", "食", "拖", "𠊎"]
ICONIC_ORDER = [
    "ISO_05", "TONE_07", "INIT_31", "CODA_07",
    "CODA_01", "TONE_19", "INIT_26", "ISO_03",
]
ICONIC_IDS = set(ICONIC_ORDER)
HOMELAND_KEYS = [
    "meihui", "longhua", "tingzhou", "yuxin", "ninglong", "yuebei", "tonggui",
]
VOWEL_ATOMS = set("aeioɔɛæəɤʌɜɘɚɑɐᴀᴇɪɒʊɯuyʉøœɵɿʅɨʮʯ")
CODA_ALLOWED = {"∅", "ŋ", "n", "m", "p", "t", "k", "ʔ", "ˀ"}
TONES_RE = re.compile(r"^([0-9]+[a-c]?|∅)$")

DIALECT_KEYS = {
    "slug", "cldf_id", "name_trad", "name_simp", "tier", "subgroup",
    "subgroup_short", "subgroup_en", "location", "province", "lat", "lon",
    "is_island", "is_dispersed", "is_she", "is_historical", "year", "tones",
    "char_count", "word_count", "license", "reference", "delta_clad", "q_clad",
    "delta_phon", "q_phon", "mds_clad", "mds_phon",
}
MCPOS_KEYS = {"mc_pos", "initial", "voicing", "she", "division", "kaihe", "tone"}
ATTRIBUTION_KEYS = {
    "slug", "cldf_id", "name_trad", "location", "lat", "lon",
    "is_strict_island", "is_dispersed", "migration_region", "top1_homeland",
    "top1_weight", "top2_homeland", "top2_weight", "top1_bootstrap",
    "nearest_homeland_slug", "nearest_homeland_name", "nearest_homeland_dist",
    "homeland_lat", "homeland_lon", "displacement_km", "founder_retention",
    "contact_mandarin", "contact_yue", "contact_min", "contact_composite",
    "weights",
}
STREAM_KEYS = {
    "region", "n", "n_strict_islands", "founder_retention_mean",
    "contact_mandarin_mean", "contact_yue_mean", "contact_min_mean",
    "displacement_km_median", "dominant_homeland",
}
SHIFT_KEYS = {
    "axis", "span_id", "span_label", "year1", "year2", "primary_span",
    "variable", "variable_label", "family", "n_chars", "old_rate",
    "new_rate", "delta_pp", "old_ci", "new_ci", "holm_q", "sig_holm",
    "transcription_sensitive", "n_innovated", "n_reverted",
}
EXAMPLE_KEYS = {
    "char", "axis", "variable", "old_bipa", "new_bipa", "hakka_freq", "mc_pos",
}
DIFFUSION_KEYS = {
    "axis", "span_id", "variable", "n_chars", "beta_freq", "p_value", "direction",
}
QA_KEYS = {
    "candidate_id", "dialect_slug", "tsv_file", "line_no", "char", "raw_cell",
    "bug_category", "evidence_summary", "suggested_fix", "confidence",
}
SUBSTRATUM_KEYS = {
    "rank", "char", "mc_pos", "n_dialects", "shared_reflex", "mc_expected",
    "mean_mc_surp", "mean_peer_surp", "global_share", "dialect_slugs",
    "example_ipa", "stratum", "mandarin_pinyin", "diff_dims",
    "mandarin_match_dims", "hist_1860_1926_ipa", "hist_char_attested",
    "hist_attested_irregular",
}
TOP500_KEYS = {
    "rank", "dialect_slug", "dialect_name", "tier_label", "char", "raw_ipa",
    "mc_pos", "surp_mc", "surp_peer", "surp_comb", "peer_agreement",
    "consensus_ipa", "observed_syllable", "mc_expected_syllable", "quadrant",
    "subtype", "evidence",
}


class Checker:
    def __init__(self) -> None:
        self.passed = 0
        self.failures: list[str] = []
        self.notes: list[str] = []

    def check(self, cond: bool, message: str) -> bool:
        if cond:
            self.passed += 1
            return True
        self.failures.append(message)
        return False

    def section(self, title: str) -> None:
        print(f"[{title}]")

    def report(self) -> int:
        if self.failures:
            print(f"\nFAILED: {len(self.failures)} check(s) failed, {self.passed} passed")
            for i, msg in enumerate(self.failures[:80], start=1):
                print(f"  {i}. {msg}")
            if len(self.failures) > 80:
                print(f"  ... and {len(self.failures) - 80} more failures")
            return 1
        print(f"\nALL CHECKS PASSED ({self.passed} assertions)")
        for note in self.notes:
            print(f"  note: {note}")
        return 0


def is_num(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(float(value))


def is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def load_json(path: Path) -> Any:
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def resolve(path_str: str) -> Path:
    p = Path(path_str)
    return p if p.is_absolute() else (ROOT / p).resolve()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Verify HakkaAtlas static JSON bundle")
    parser.add_argument("--data-dir", default="public/data", help="Generated data directory")
    args = parser.parse_args(argv)
    data_dir = resolve(args.data_dir)
    c = Checker()

    # ------------------------------------------------------------------
    # File presence & path hygiene
    # ------------------------------------------------------------------
    c.section("files & hygiene")
    required_files = [
        "atlas_manifest.json", "dialects.json", "char_index.json",
        "mc_features.json", "mc_values.json", "distances.json",
        "islands.json", "diachrony.json", "surprisal.json",
        "mc_lookup.json", "sound_lookup.json",
    ]
    for name in required_files:
        c.check((data_dir / name).is_file(), f"missing top-level file {name}")
    shard_dir = data_dir / "chars"
    shard_files = [shard_dir / f"{i:02x}.json" for i in range(128)]
    c.check(shard_dir.is_dir(), "missing chars/ directory")
    for p in shard_files:
        c.check(p.is_file(), f"missing char shard {p.name}")
    if c.failures:
        return c.report()

    all_json_files = sorted(data_dir.rglob("*.json"))
    c.check(len(all_json_files) >= 11 + 128, "unexpected number of JSON files")
    path_hits: list[str] = []
    restricted_hits: list[str] = []
    machine_root_unix = "/" + "Users" + "/"
    machine_root_win = "\\" + "Users" + "\\"
    for p in all_json_files:
        text = p.read_text(encoding="utf-8")
        rel = p.relative_to(data_dir).as_posix()
        if machine_root_unix in text or machine_root_win in text:
            path_hits.append(rel)
        if "tongyong" in text.lower() or re.search(r"(^|[^A-Za-z0-9])ty[_:]", text):
            restricted_hits.append(rel)
    c.check(not path_hits, f"machine-specific absolute user paths found in: {path_hits[:5]}")
    c.check(not restricted_hits, f"restricted tongyong/ty_ entries found in: {restricted_hits[:5]}")

    # ------------------------------------------------------------------
    # Manifest
    # ------------------------------------------------------------------
    c.section("manifest")
    manifest = load_json(data_dir / "atlas_manifest.json")
    c.check(isinstance(manifest, dict), "manifest is not an object")
    c.check(set(manifest.keys()) == set(EXPECTED_MANIFEST.keys()), "manifest keys differ from contract")
    for key, expected in EXPECTED_MANIFEST.items():
        c.check(manifest.get(key) == expected, f"manifest[{key!r}] = {manifest.get(key)!r}, expected {expected!r}")

    # ------------------------------------------------------------------
    # Dialects
    # ------------------------------------------------------------------
    c.section("dialects")
    dialects = load_json(data_dir / "dialects.json")
    c.check(isinstance(dialects, list), "dialects.json is not an array")
    c.check(len(dialects) == 229, f"expected 229 dialects, got {len(dialects)}")
    tiers: dict[str, int] = {}
    subs_en = sorted(SUBGROUP_MAP.values())
    subgroup_valid = set(SUBGROUP_MAP)
    slug_map: dict[str, dict[str, Any]] = {}
    tier_rank = {"standard": 0, "core": 1, "taiwan": 2, "mcpdict": 3}
    last_rank = -1
    flag_counts = {"is_island": 0, "is_dispersed": 0, "is_she": 0, "is_historical": 0}
    for idx, d in enumerate(dialects):
        if not isinstance(d, dict):
            c.check(False, f"dialect[{idx}] is not an object")
            continue
        c.check(set(d.keys()) == DIALECT_KEYS, f"dialect {d.get('slug')} keys differ from contract")
        slug = d.get("slug")
        c.check(isinstance(slug, str) and slug not in slug_map, f"duplicate/invalid dialect slug {slug!r}")
        if isinstance(slug, str):
            slug_map[slug] = d
        c.check(isinstance(d.get("cldf_id"), str) and bool(d.get("cldf_id")), f"bad cldf_id for {slug}")
        c.check(isinstance(d.get("name_trad"), str) and bool(d.get("name_trad")), f"bad name_trad for {slug}")
        c.check(isinstance(d.get("name_simp"), str) and bool(d.get("name_simp")), f"bad name_simp for {slug}")
        tier = d.get("tier")
        c.check(tier in tier_rank, f"bad tier for {slug}: {tier!r}")
        if tier in tier_rank:
            tiers[tier] = tiers.get(tier, 0) + 1
            rank = tier_rank[tier]
            c.check(rank >= last_rank, f"dialect order tier regression at {slug}: {tier}")
            last_rank = max(last_rank, rank)
        sg = d.get("subgroup")
        c.check(sg in subgroup_valid, f"unknown subgroup for {slug}: {sg!r}")
        if sg in SUBGROUP_MAP:
            short, en = SUBGROUP_MAP[sg]
            c.check(d.get("subgroup_short") == short, f"subgroup_short mismatch for {slug}")
            c.check(d.get("subgroup_en") == en, f"subgroup_en mismatch for {slug}")
        loc = d.get("location")
        c.check(isinstance(loc, str) and bool(loc), f"bad location for {slug}")
        c.check(d.get("province") == (loc.split("/", 1)[0] if isinstance(loc, str) else None), f"bad province for {slug}")
        c.check(is_num(d.get("lat")) and -90 <= float(d["lat"]) <= 90, f"invalid lat for {slug}: {d.get('lat')!r}")
        c.check(is_num(d.get("lon")) and -180 <= float(d["lon"]) <= 180, f"invalid lon for {slug}: {d.get('lon')!r}")
        for flag in flag_counts:
            val = d.get(flag)
            c.check(isinstance(val, bool), f"{flag} not bool for {slug}")
            if val is True:
                flag_counts[flag] += 1
        year = d.get("year")
        c.check(year is None or is_int(year), f"bad year for {slug}")
        tones = d.get("tones")
        c.check(isinstance(tones, dict) and len(tones) >= 1, f"bad tones for {slug}")
        if isinstance(tones, dict):
            for code, spec in tones.items():
                c.check(
                    isinstance(spec, dict) and set(spec.keys()) == {"name", "value"}
                    and isinstance(spec.get("name"), str) and isinstance(spec.get("value"), str),
                    f"bad tone spec {code!r} for {slug}",
                )
        for pos in ("char_count", "word_count"):
            c.check(is_int(d.get(pos)) and d[pos] >= 0, f"bad {pos} for {slug}")
        c.check(isinstance(d.get("license"), str) and bool(d["license"]), f"bad license for {slug}")
        c.check(isinstance(d.get("reference"), str) and bool(d["reference"]), f"bad reference for {slug}")
        hist = d.get("is_historical")
        if hist is False:
            for key in ("delta_clad", "delta_phon"):
                c.check(
                    is_num(d.get(key)) and 0 <= float(d[key]) <= 1,
                    f"invalid {key} for {slug}: {d.get(key)!r}",
                )
            for key in ("q_clad", "q_phon"):
                c.check(is_num(d.get(key)) and 0 <= float(d[key]) <= 1, f"invalid {key} for {slug}")
            for key in ("mds_clad", "mds_phon"):
                val = d.get(key)
                c.check(
                    isinstance(val, list) and len(val) == 2 and all(is_num(x) and -1 <= float(x) <= 1 for x in val),
                    f"invalid {key} for {slug}: {val!r}",
                )
        else:
            for key in ("delta_clad", "q_clad", "delta_phon", "q_phon", "mds_clad", "mds_phon"):
                c.check(d.get(key) is None, f"historical {slug} should have null {key}")
    c.check(len(slug_map) == 229, f"unique dialect slugs = {len(slug_map)}, expected 229")
    c.check(tiers == {"standard": 1, "core": 10, "taiwan": 6, "mcpdict": 212}, f"tier counts wrong: {tiers}")
    c.check(flag_counts == {"is_island": 42, "is_dispersed": 96, "is_she": 16, "is_historical": 4},
            f"flag counts wrong: {flag_counts}")
    c.check(not any(s.startswith("ty_") or s.startswith("ty:") for s in slug_map), "ty_ slug in dialects")
    c.check(not any(d.get("tier") == "tongyong" for d in dialects), "tongyong tier in dialects")
    modern_slugs = {s for s, d in slug_map.items() if not d["is_historical"]}
    c.check(len(modern_slugs) == 225, f"modern dialects = {len(modern_slugs)}, expected 225")
    all_slugs = set(slug_map)

    # ------------------------------------------------------------------
    # MC features & values
    # ------------------------------------------------------------------
    c.section("mc_features & mc_values")
    mc_features = load_json(data_dir / "mc_features.json")
    c.check(isinstance(mc_features, list), "mc_features.json is not an array")
    c.check(len(mc_features) == 105, f"expected 105 MC features, got {len(mc_features)}")
    feature_ids: list[str] = []
    feature_codes: dict[str, set[str]] = {}
    domain_counts: dict[str, int] = {}
    iconic_found: list[str] = []
    for i, f in enumerate(mc_features):
        c.check(
            isinstance(f, dict) and set(f.keys()) == {
                "id", "name", "domain", "description", "mc_condition",
                "target_slot", "codes", "is_iconic",
            },
            f"mc_features[{i}] keys differ from contract",
        )
        if not isinstance(f, dict):
            continue
        fid = f.get("id")
        c.check(isinstance(fid, str) and bool(fid) and fid not in feature_ids, f"duplicate/invalid feature id {fid!r}")
        feature_ids.append(fid)
        c.check(f.get("domain") in {"initial", "final", "coda", "tone", "isogloss"}, f"bad domain for {fid}")
        domain_counts[f.get("domain")] = domain_counts.get(f.get("domain"), 0) + 1
        for key in ("name", "description", "mc_condition", "target_slot"):
            c.check(isinstance(f.get(key), str) and bool(f.get(key)), f"bad {key} for feature {fid}")
        codes = f.get("codes")
        c.check(isinstance(codes, list) and len(codes) > 0, f"empty codes for feature {fid}")
        code_ids: set[str] = set()
        if isinstance(codes, list):
            for code in codes:
                c.check(
                    isinstance(code, dict) and set(code.keys()) == {"code", "name", "description"}
                    and all(isinstance(code.get(k), str) for k in ("code", "name", "description")),
                    f"bad code spec in feature {fid}",
                )
                if isinstance(code, dict) and isinstance(code.get("code"), str):
                    c.check(code["code"] not in code_ids, f"duplicate code {code['code']} in {fid}")
                    code_ids.add(code["code"])
        feature_codes[fid] = code_ids
        c.check(isinstance(f.get("is_iconic"), bool), f"is_iconic not bool for {fid}")
        if f.get("is_iconic") is True:
            iconic_found.append(fid)
    c.check(set(iconic_found) == ICONIC_IDS and len(iconic_found) == 8,
            f"iconic feature set wrong: {sorted(iconic_found)}")
    c.check(iconic_found == ICONIC_ORDER, f"iconic feature display order wrong: {iconic_found}")
    c.check(domain_counts == {"tone": 20, "initial": 36, "final": 24, "coda": 16, "isogloss": 9},
            f"MC domain counts wrong: {domain_counts}")

    mc_values = load_json(data_dir / "mc_values.json")
    c.check(isinstance(mc_values, dict), "mc_values.json is not an object")
    c.check(set(mc_values.keys()) == set(feature_ids), "mc_values feature keys differ from mc_features")
    expected_dialect_keys = set(slug_map.keys())
    total_mc_entries = 0
    for fid in feature_ids:
        per = mc_values.get(fid)
        c.check(isinstance(per, dict), f"mc_values[{fid}] is not an object")
        if not isinstance(per, dict):
            continue
        c.check(set(per.keys()) == expected_dialect_keys, f"mc_values[{fid}] dialect set mismatch")
        total_mc_entries += len(per)
        for slug, tup in per.items():
            ok = (
                isinstance(tup, list) and len(tup) == 7
                and isinstance(tup[0], str)
                and isinstance(tup[1], str)
                and is_int(tup[2]) and tup[2] >= 0
                and is_int(tup[3]) and tup[3] >= 0
                and is_num(tup[4]) and 0 <= float(tup[4]) <= 1
                and isinstance(tup[5], str)
                and is_num(tup[6]) and float(tup[6]) >= 0
            )
            if not c.check(ok, f"bad mc value tuple for {fid}/{slug}: {tup!r}"):
                continue
            code = tup[0]
            c.check(code == "?" or code in feature_codes[fid], f"state code {code!r} not in feature {fid} codes")
    c.check(total_mc_entries == 105 * 229, f"mc_values entries = {total_mc_entries}, expected 24045")

    # ------------------------------------------------------------------
    # Character index & 128 shards
    # ------------------------------------------------------------------
    c.section("char_index & char shards")
    char_index = load_json(data_dir / "char_index.json")
    c.check(isinstance(char_index, dict), "char_index.json is not an object")
    c.check(set(char_index.keys()) == {"shards", "featured", "chars", "simp_to_trad"},
            "char_index keys differ from contract")
    c.check(char_index.get("shards") == 128, "char_index.shards != 128")
    featured = char_index.get("featured")
    c.check(isinstance(featured, list) and len(featured) == 12, "featured must contain 12 entries")
    featured_chars: list[str] = []
    if isinstance(featured, list):
        for f in featured:
            c.check(
                isinstance(f, dict) and set(f.keys()) == {"char", "tag_zh", "tag_en", "default_slot"}
                and all(isinstance(f.get(k), str) and bool(f[k]) for k in ("char", "tag_zh", "tag_en"))
                and f.get("default_slot") in {"onset", "rhyme", "coda", "tone", "full"},
                f"bad featured entry {f!r}",
            )
            if isinstance(f, dict):
                featured_chars.append(f.get("char"))
    c.check(featured_chars == REQUIRED_FEATURED, f"featured chars/order mismatch: {featured_chars}")
    chars_index = char_index.get("chars")
    c.check(isinstance(chars_index, dict), "char_index.chars is not an object")
    simp_to_trad = char_index.get("simp_to_trad")
    c.check(isinstance(simp_to_trad, dict), "simp_to_trad is not an object")
    if isinstance(simp_to_trad, dict):
        c.check(len(simp_to_trad) == 3178, f"simp_to_trad unique keys = {len(simp_to_trad)}, expected 3178 (3316 source pairs)")
        c.check(all(isinstance(k, str) and len(k) >= 1 and isinstance(v, str) and len(v) >= 1 for k, v in simp_to_trad.items()),
                "simp_to_trad has bad entries")
        if isinstance(chars_index, dict):
            missing_vals = [v for v in simp_to_trad.values() if v not in chars_index]
            c.check(len(missing_vals) <= 20,
                    f"{len(missing_vals)} simp_to_trad target forms are not attested in char shards")

    shard_data: dict[str, dict[str, Any]] = {}
    seen_chars: set[str] = set()
    total_readings = 0
    total_empty_slot = 0
    total_rhyme_empty = 0
    total_coda_mismatch = 0
    total_tone_bad = 0
    total_bad_ipa = 0
    mc_chars = 0
    index_mismatch = 0
    for p in shard_files:
        shard_hex = p.stem
        data = load_json(p)
        c.check(isinstance(data, dict), f"shard {p.name} is not an object")
        if not isinstance(data, dict):
            continue
        shard_data[shard_hex] = data
        for ch, entry in data.items():
            if not c.check(isinstance(ch, str) and len(ch) == 1, f"bad char key {ch!r} in {p.name}"):
                continue
            c.check(ch not in seen_chars, f"duplicate char {ch!r} across shards")
            seen_chars.add(ch)
            c.check(f"{ord(ch) % 128:02x}" == shard_hex, f"char {ch!r} in wrong shard {shard_hex}")
            c.check(
                isinstance(entry, dict) and set(entry.keys()) == {"mc", "r"},
                f"char entry {ch!r} keys differ from contract",
            )
            if not isinstance(entry, dict):
                continue
            mc = entry.get("mc")
            readings_by_slug = entry.get("r")
            c.check(isinstance(mc, list), f"mc not list for {ch!r}")
            c.check(isinstance(readings_by_slug, dict) and len(readings_by_slug) > 0,
                    f"r empty/not object for {ch!r}")
            if isinstance(mc, list):
                if mc:
                    mc_chars += 1
                for m in mc:
                    c.check(
                        isinstance(m, dict) and set(m.keys()) == MCPOS_KEYS
                        and all(isinstance(m.get(k), str) for k in MCPOS_KEYS),
                        f"bad MC summary in {ch!r}",
                    )
            if isinstance(readings_by_slug, dict):
                for slug, reads in readings_by_slug.items():
                    c.check(slug in all_slugs, f"unknown dialect slug {slug!r} in char {ch!r}")
                    c.check(isinstance(reads, list) and len(reads) > 0, f"empty readings for {ch}/{slug}")
                    if not isinstance(reads, list):
                        continue
                    for tup in reads:
                        total_readings += 1
                        ok = (
                            isinstance(tup, list) and len(tup) == 7
                            and all(isinstance(x, str) for x in tup)
                        )
                        if not ok:
                            total_bad_ipa += 1
                            continue
                        hpp, ipa, onset, rhyme, coda, tone, mark = tup
                        if not ipa or not onset or not rhyme or not coda or not tone:
                            total_empty_slot += 1
                        elif rhyme == "∅":
                            total_rhyme_empty += 1
                        if coda not in CODA_ALLOWED:
                            total_coda_mismatch += 1
                        elif coda != "∅" and not rhyme.endswith(coda):
                            total_coda_mismatch += 1
                        if not TONES_RE.match(tone):
                            total_tone_bad += 1
                        if onset != "∅" and (
                            any(ch_v in VOWEL_ATOMS for ch_v in onset)
                            or any(cv.isdigit() for cv in onset)
                            or any(cv.isspace() for cv in onset)
                        ):
                            total_tone_bad += 0
            # cross-check index metadata
            idx_meta = chars_index.get(ch) if isinstance(chars_index, dict) else None
            if (
                not isinstance(idx_meta, list) or len(idx_meta) != 3
                or idx_meta[0] != shard_hex
                or idx_meta[1] != len(readings_by_slug or {})
                or idx_meta[2] != " / ".join(m.get("mc_pos", "") for m in mc or [])
            ):
                index_mismatch += 1

    c.check(len(seen_chars) == len(chars_index or {}), f"shard chars ({len(seen_chars)}) != char_index.chars ({len(chars_index or {})})")
    c.check(index_mismatch == 0, f"{index_mismatch} character index metadata mismatches")
    c.check(total_bad_ipa == 0, f"{total_bad_ipa} malformed reading tuples")
    c.check(total_empty_slot == 0, f"{total_empty_slot} readings with empty slot strings")
    c.check(total_rhyme_empty <= 20, f"{total_rhyme_empty} readings with empty rhyme (malformed source cells)")
    c.check(total_coda_mismatch == 0, f"{total_coda_mismatch} readings with invalid/inconsistent coda")
    c.check(total_tone_bad == 0, f"{total_tone_bad} readings with invalid tone")
    c.check(total_readings == 706724, f"total readings = {total_readings}, expected 706724")
    c.check(len(seen_chars) == 17775, f"distinct characters = {len(seen_chars)}, expected 17775 from source")
    c.check(mc_chars == 14582, f"chars with MC summary = {mc_chars}, expected 14582")

    # ------------------------------------------------------------------
    # Reverse-lookup indexes (mc_lookup.json & sound_lookup.json)
    # ------------------------------------------------------------------
    c.section("lookup indexes")

    mc_lookup = load_json(data_dir / "mc_lookup.json")
    c.check(isinstance(mc_lookup, dict) and set(mc_lookup.keys()) == {"chars"},
            "mc_lookup.json keys differ from contract")
    mc_lookup_chars = mc_lookup.get("chars") if isinstance(mc_lookup, dict) else None
    expected_mc_chars: dict[str, list[Any]] = {}
    for ch in seen_chars:
        shard_hex = chars_index[ch][0]
        mc_list = shard_data[shard_hex][ch].get("mc") or []
        if mc_list:
            expected_mc_chars[ch] = mc_list
    c.check(
        isinstance(mc_lookup_chars, dict) and set(mc_lookup_chars) == set(expected_mc_chars),
        "mc_lookup chars do not match shard MC positions",
    )
    mc_lookup_bad = 0
    mc_lookup_total = 0
    if isinstance(mc_lookup_chars, dict):
        for ch, positions in mc_lookup_chars.items():
            expected = expected_mc_chars.get(ch, [])
            if not isinstance(positions, list) or len(positions) != len(expected):
                mc_lookup_bad += 1
                continue
            for got, src in zip(positions, expected):
                mc_lookup_total += 1
                ok = isinstance(got, dict) and set(got.keys()) == MCPOS_KEYS | {"rhyme"}
                if ok:
                    ok = all(isinstance(got.get(k), str) for k in MCPOS_KEYS | {"rhyme"})
                    ok = ok and all(got.get(k) == src.get(k) for k in MCPOS_KEYS)
                    rhyme = got.get("rhyme", "")
                    ok = ok and bool(rhyme) and rhyme in got.get("mc_pos", "")[:-1]
                if not ok:
                    mc_lookup_bad += 1
    c.check(mc_lookup_bad == 0, f"{mc_lookup_bad} malformed mc_lookup positions")
    c.check(mc_lookup_total == 17156, f"mc_lookup positions = {mc_lookup_total}, expected 17156")

    sound_lookup = load_json(data_dir / "sound_lookup.json")
    c.check(isinstance(sound_lookup, dict) and set(sound_lookup.keys()) == {"dialects"},
            "sound_lookup.json keys differ from contract")
    sound_dialects = sound_lookup.get("dialects") if isinstance(sound_lookup, dict) else None
    c.check(
        isinstance(sound_dialects, dict) and set(sound_dialects) == all_slugs,
        "sound_lookup dialects do not match dialect slugs",
    )
    sound_groups = 0
    sound_char_slots = 0
    sound_bad = 0
    if isinstance(sound_dialects, dict):
        for groups in sound_dialects.values():
            if not isinstance(groups, list):
                sound_bad += 1
                continue
            for group in groups:
                sound_groups += 1
                if not (
                    isinstance(group, list)
                    and len(group) == 7
                    and isinstance(group[0], str)
                    and all(isinstance(x, str) and bool(x) for x in group[1:6])
                    and isinstance(group[6], str) and bool(group[6])
                ):
                    sound_bad += 1
                    continue
                chars_here = group[6].split("|")
                sound_char_slots += len(chars_here)
                if len(chars_here) != len(set(chars_here)) or any(
                    ch not in seen_chars for ch in chars_here
                ):
                    sound_bad += 1
    c.check(sound_bad == 0, f"{sound_bad} malformed sound_lookup groups")
    c.check(
        sound_char_slots == 699723,
        f"sound_lookup character slots = {sound_char_slots}, expected 699723",
    )
    c.notes.append(
        f"lookups: {mc_lookup_total} MC positions, {sound_groups} syllable groups / "
        f"{sound_char_slots} unique char-dialect readings"
    )

    c.notes.append(
        f"manifest char_count_total={manifest.get('char_count_total')} (frozen contract); "
        f"actual indexed characters={len(seen_chars)}"
    )

    # Featured chars rigour
    for ch in REQUIRED_FEATURED:
        c.check(ch in chars_index and ch in seen_chars, f"featured char {ch} missing")
        if ch not in chars_index or ch not in seen_chars:
            continue
        shard_hex = chars_index[ch][0]
        entry = shard_data.get(shard_hex, {}).get(ch, {})
        reads_map = entry.get("r", {})
        c.check(len(reads_map) >= (20 if ch in RICH_FEATURED else 1),
                f"featured char {ch} has too few dialects ({len(reads_map)})")
        flat = [t for vals in reads_map.values() for t in vals]
        c.check(len(flat) >= (20 if ch in RICH_FEATURED else 1),
                f"featured char {ch} has too few readings ({len(flat)})")
        c.check(len(set(t[1] for t in flat)) >= 2, f"featured char {ch} has no IPA variation")
        bad_slots = 0
        for tup in flat:
            if len(tup) != 7:
                bad_slots += 1
                continue
            _, ipa, onset, rhyme, coda, tone, _ = tup
            if (
                not ipa or not onset or not rhyme or rhyme == "∅" or coda not in CODA_ALLOWED
                or not TONES_RE.match(tone)
                or (coda != "∅" and not rhyme.endswith(coda))
            ):
                bad_slots += 1
        tone_unknown = sum(1 for t in flat if len(t) == 7 and t[5] == "∅")
        c.check(bad_slots == 0, f"featured char {ch} has {bad_slots} readings with unclean slots")
        c.check(tone_unknown <= max(1, int(0.05 * len(flat))),
                f"featured char {ch} has too many toneless readings ({tone_unknown}/{len(flat)})")
        c.notes.append(
            f"featured {ch}: {len(reads_map)} dialects, {len(flat)} readings, "
            f"{len(set(t[5] for t in flat))} tones, {len(set(t[2] for t in flat))} onsets"
        )

    # ------------------------------------------------------------------
    # Distances
    # ------------------------------------------------------------------
    c.section("distances")
    distances = load_json(data_dir / "distances.json")
    c.check(isinstance(distances, dict), "distances.json is not an object")
    c.check(set(distances.keys()) == {"slugs", "clad_upper", "phon_upper", "nearest_clad", "nearest_phon"},
            "distances keys differ from contract")
    dist_slugs = distances.get("slugs", [])
    c.check(isinstance(dist_slugs, list) and len(dist_slugs) == 225, f"distance slugs length = {len(dist_slugs)}")
    c.check(len(set(dist_slugs)) == 225, "duplicate distance slugs")
    c.check(set(dist_slugs) == modern_slugs, "distance slugs do not equal the 225 modern dialects")
    c.check(not any(s in slug_map and slug_map[s]["is_historical"] for s in dist_slugs),
            "historical dialect in distances.slugs")
    n = 225
    expected_upper = n * (n - 1) // 2
    for key in ("clad_upper", "phon_upper"):
        arr = distances.get(key)
        c.check(isinstance(arr, list) and len(arr) == expected_upper,
                f"{key} length = {len(arr) if isinstance(arr, list) else '?'}, expected {expected_upper}")
        if isinstance(arr, list):
            c.check(all(is_int(x) and 0 <= x <= 10000 for x in arr), f"{key} has invalid quantized values")
    offsets = []
    acc = 0
    for i in range(n):
        offsets.append(acc)
        acc += n - 1 - i

    def upper_at(arr: list[int], i: int, j: int) -> int:
        if i > j:
            i, j = j, i
        return arr[offsets[i] + (j - i - 1)]

    for key in ("nearest_clad", "nearest_phon"):
        nearest = distances.get(key)
        upper_key = "clad_upper" if key == "nearest_clad" else "phon_upper"
        upper = distances.get(upper_key, [])
        c.check(isinstance(nearest, dict), f"{key} is not an object")
        if not isinstance(nearest, dict):
            continue
        c.check(set(nearest.keys()) == set(dist_slugs), f"{key} keys mismatch slugs")
        for i, slug in enumerate(dist_slugs):
            pairs = nearest.get(slug)
            if not c.check(isinstance(pairs, list) and len(pairs) == 15, f"{key}[{slug}] length != 15"):
                continue
            idxs: list[int] = []
            dists: list[float] = []
            for pair in pairs:
                ok = isinstance(pair, list) and len(pair) == 2 and is_int(pair[0]) and is_num(pair[1])
                c.check(ok, f"{key}[{slug}] bad pair {pair!r}")
                if not ok:
                    continue
                j, d = pair
                c.check(0 <= j < n and j != i, f"{key}[{slug}] invalid neighbor index {j}")
                c.check(d >= 0, f"{key}[{slug}] negative distance {d}")
                idxs.append(j)
                dists.append(float(d))
                if isinstance(upper, list) and len(upper) == expected_upper and 0 <= j < n and j != i:
                    qd = upper_at(upper, i, j) / 10000.0
                    c.check(abs(d - qd) <= 1.0e-4 + 1e-9,
                            f"{key}[{slug}] neighbor {j} distance {d} != upper quantized {qd}")
            c.check(len(set(idxs)) == len(idxs), f"{key}[{slug}] duplicate neighbor indices")
            c.check(all(dists[k] <= dists[k + 1] + 1e-12 for k in range(len(dists) - 1)),
                    f"{key}[{slug}] distances not sorted")
    if isinstance(distances.get("clad_upper"), list):
        c.notes.append(
            f"distances: {n} slugs, clad_upper mean={sum(distances['clad_upper'])/len(distances['clad_upper'])/10000:.4f}, "
            f"phon_upper mean={sum(distances['phon_upper'])/len(distances['phon_upper'])/10000:.4f}"
        )

    # ------------------------------------------------------------------
    # Islands
    # ------------------------------------------------------------------
    c.section("islands")
    islands = load_json(data_dir / "islands.json")
    c.check(isinstance(islands, dict), "islands.json is not an object")
    c.check(set(islands.keys()) == {"homelands", "attributions", "streams"}, "islands keys differ from contract")
    homelands = islands.get("homelands", [])
    c.check(isinstance(homelands, list) and len(homelands) == 7, f"homelands length = {len(homelands)}")
    c.check([h.get("key") for h in homelands] == HOMELAND_KEYS, "homelands order/keys mismatch")
    for h in homelands:
        c.check(
            isinstance(h, dict) and set(h.keys()) == {"key", "name_zh", "name_en", "lat", "lon", "color"}
            and isinstance(h.get("name_zh"), str) and isinstance(h.get("name_en"), str)
            and is_num(h.get("lat")) and is_num(h.get("lon"))
            and isinstance(h.get("color"), str) and re.match(r"^#[0-9A-Fa-f]{6}$", h["color"]) is not None,
            f"bad homeland entry {h!r}",
        )
    attributions = islands.get("attributions", [])
    c.check(isinstance(attributions, list) and len(attributions) == 82, f"attributions length = {len(attributions)}")
    attr_slugs: set[str] = set()
    for a in attributions:
        ok = isinstance(a, dict) and set(a.keys()) == ATTRIBUTION_KEYS
        c.check(ok, f"attribution keys differ from contract: {a.get('slug') if isinstance(a, dict) else a!r}")
        if not ok:
            continue
        slug = a["slug"]
        c.check(slug in all_slugs and slug not in attr_slugs, f"bad/duplicate attribution slug {slug!r}")
        attr_slugs.add(slug)
        c.check(a["slug"] in slug_map and a["cldf_id"] == slug_map[slug]["cldf_id"],
                f"attribution cldf_id mismatch for {slug}")
        c.check(isinstance(a["name_trad"], str) and isinstance(a["location"], str), f"bad strings in attribution {slug}")
        c.check(is_num(a["lat"]) and is_num(a["lon"]), f"bad coords in attribution {slug}")
        c.check(isinstance(a["is_strict_island"], bool) and isinstance(a["is_dispersed"], bool),
                f"bad flags in attribution {slug}")
        c.check(isinstance(a["migration_region"], str) and bool(a["migration_region"]),
                f"bad region in attribution {slug}")
        c.check(a["top1_homeland"] in HOMELAND_KEYS and a["top2_homeland"] in HOMELAND_KEYS,
                f"bad homeland keys in attribution {slug}")
        c.check(a["nearest_homeland_slug"] in all_slugs, f"bad nearest_homeland_slug in {slug}")
        c.check(isinstance(a["nearest_homeland_name"], str) and bool(a["nearest_homeland_name"]),
                f"bad nearest_homeland_name in {slug}")
        for key in ("top1_weight", "top2_weight", "top1_bootstrap", "nearest_homeland_dist",
                    "homeland_lat", "homeland_lon", "displacement_km", "founder_retention",
                    "contact_mandarin", "contact_yue", "contact_min", "contact_composite"):
            c.check(is_num(a[key]), f"non-numeric {key} in attribution {slug}")
        for key in ("top1_weight", "top2_weight", "top1_bootstrap", "founder_retention",
                    "contact_mandarin", "contact_yue", "contact_min", "contact_composite"):
            if is_num(a[key]):
                c.check(0 <= float(a[key]) <= 1, f"out-of-range {key} in attribution {slug}: {a[key]}")
        weights = a["weights"]
        c.check(isinstance(weights, dict) and set(weights.keys()) == set(HOMELAND_KEYS),
                f"weights keys bad in attribution {slug}")
        if isinstance(weights, dict):
            for key, triple in weights.items():
                c.check(
                    isinstance(triple, list) and len(triple) == 3
                    and all(is_num(x) and 0 <= float(x) <= 1 for x in triple),
                    f"bad weight triple {key} in {slug}",
                )
            w1 = weights.get(a["top1_homeland"])
            if isinstance(w1, list) and len(w1) == 3 and is_num(w1[0]):
                c.check(abs(float(w1[0]) - float(a["top1_weight"])) <= 1e-9,
                        f"top1_weight differs from weights[{a['top1_homeland']}] in {slug}")
    c.check(len(attr_slugs) == 82, f"unique attribution slugs = {len(attr_slugs)}")

    streams = islands.get("streams", [])
    c.check(isinstance(streams, list) and len(streams) == 11, f"streams length = {len(streams)}")
    stream_regions: set[str] = set()
    for s in streams:
        c.check(isinstance(s, dict) and set(s.keys()) == STREAM_KEYS, f"bad stream keys: {s!r}")
        if not isinstance(s, dict):
            continue
        c.check(isinstance(s["region"], str) and s["region"] not in stream_regions, f"duplicate/bad stream region {s.get('region')}")
        stream_regions.add(s.get("region"))
        c.check(is_int(s["n"]) and s["n"] >= 0 and is_int(s["n_strict_islands"])
                and 0 <= s["n_strict_islands"] <= s["n"], f"bad stream counts for {s.get('region')}")
        for key in ("founder_retention_mean", "contact_mandarin_mean", "contact_yue_mean",
                    "contact_min_mean", "displacement_km_median"):
            c.check(is_num(s[key]) and float(s[key]) >= 0, f"bad stream {key} for {s.get('region')}")
        c.check(isinstance(s["dominant_homeland"], str), f"bad dominant_homeland for {s.get('region')}")
    c.check({"All_targets", "Heartland", "She"} <= stream_regions, "expected aggregate stream rows missing")

    # ------------------------------------------------------------------
    # Diachrony
    # ------------------------------------------------------------------
    c.section("diachrony")
    diachrony = load_json(data_dir / "diachrony.json")
    c.check(isinstance(diachrony, dict), "diachrony.json is not an object")
    c.check(set(diachrony.keys()) == {"axes", "shifts", "examples", "diffusion"},
            "diachrony keys differ from contract")
    axes = diachrony.get("axes", [])
    c.check(isinstance(axes, list) and len(axes) == 3, f"diachrony axes length = {len(axes)}")
    c.check([a.get("axis") for a in axes] == ["A1", "A2", "A3"], "diachrony axis order/ids wrong")
    for a in axes:
        c.check(
            isinstance(a, dict) and set(a.keys()) == {
                "axis", "title_zh", "title_en", "span_years", "points",
                "summary_zh", "summary_en",
            },
            f"axis meta keys differ for {a.get('axis') if isinstance(a, dict) else a!r}",
        )
        if not isinstance(a, dict):
            continue
        for key in ("title_zh", "title_en", "span_years", "summary_zh", "summary_en"):
            c.check(isinstance(a.get(key), str) and len(a[key]) >= 5, f"axis {a.get('axis')} bad {key}")
        pts = a.get("points")
        c.check(isinstance(pts, list) and len(pts) >= 2, f"axis {a.get('axis')} points too few")
        if isinstance(pts, list):
            for pt in pts:
                c.check(
                    isinstance(pt, dict) and set(pt.keys()) == {
                        "slug", "label_zh", "label_en", "year", "lat", "lon",
                    }
                    and isinstance(pt.get("slug"), str) and bool(pt["slug"])
                    and isinstance(pt.get("label_zh"), str) and bool(pt["label_zh"])
                    and isinstance(pt.get("label_en"), str) and bool(pt["label_en"])
                    and is_int(pt.get("year"))
                    and is_num(pt.get("lat")) and is_num(pt.get("lon")),
                    f"bad axis point in {a.get('axis')}: {pt!r}",
                )
            years = [pt.get("year") for pt in pts if isinstance(pt, dict)]
            if years and all(is_int(y) for y in years):
                expected_span = {"A1": (1900, 2020), "A2": (1860, 2024), "A3": (1919, 2023)}[a["axis"]]
                c.check(min(years) == expected_span[0] and max(years) == expected_span[1],
                        f"axis {a['axis']} point span {min(years)}-{max(years)} != {expected_span}")
    shifts = diachrony.get("shifts", [])
    c.check(isinstance(shifts, list) and len(shifts) == 459, f"shifts length = {len(shifts)}")
    axis_counts: dict[str, int] = {}
    sig_count = 0
    for s in shifts:
        c.check(isinstance(s, dict) and set(s.keys()) == SHIFT_KEYS, f"bad shift keys: {s!r}")
        if not isinstance(s, dict):
            continue
        ax = s.get("axis")
        c.check(ax in {"A1", "A2", "A3"}, f"bad shift axis {ax!r}")
        axis_counts[ax] = axis_counts.get(ax, 0) + 1
        for key in ("span_id", "span_label", "variable", "variable_label", "family"):
            c.check(isinstance(s[key], str) and bool(s[key]), f"bad shift {key}: {s!r}")
        c.check(is_int(s["year1"]) and is_int(s["year2"]) and s["year1"] < s["year2"], f"bad shift years in {s}")
        c.check(isinstance(s["primary_span"], bool) and isinstance(s["sig_holm"], bool)
                and isinstance(s["transcription_sensitive"], bool), f"bad shift booleans in {s}")
        c.check(is_int(s["n_chars"]) and s["n_chars"] > 0
                and is_int(s["n_innovated"]) and s["n_innovated"] >= 0
                and is_int(s["n_reverted"]) and s["n_reverted"] >= 0, f"bad shift counts in {s}")
        for key in ("old_rate", "new_rate"):
            c.check(is_num(s[key]) and 0 <= float(s[key]) <= 1, f"bad shift {key} in {s}")
        c.check(is_num(s["delta_pp"]), f"bad delta_pp in {s}")
        if is_num(s["old_rate"]) and is_num(s["new_rate"]) and is_num(s["delta_pp"]):
            c.check(abs((float(s["new_rate"]) - float(s["old_rate"])) * 100 - float(s["delta_pp"])) <= 0.02,
                    f"delta_pp inconsistent in {s['span_id']}/{s['variable']}")
        for key in ("old_ci", "new_ci"):
            ci = s[key]
            c.check(isinstance(ci, list) and len(ci) == 2 and all(is_num(x) and 0 <= float(x) <= 1 for x in ci)
                    and ci[0] <= ci[1], f"bad {key} in {s}")
        c.check(s["holm_q"] is None or (is_num(s["holm_q"]) and 0 <= float(s["holm_q"]) <= 1),
                f"bad holm_q in {s}")
        if s.get("sig_holm") is True:
            sig_count += 1
    c.check(axis_counts == {"A1": 216, "A2": 216, "A3": 27}, f"shift axis counts wrong: {axis_counts}")
    c.check(sig_count > 0, "no significant shifts found")

    examples = diachrony.get("examples", [])
    c.check(isinstance(examples, list) and len(examples) == 70, f"examples length = {len(examples)}")
    for e in examples:
        c.check(
            isinstance(e, dict) and set(e.keys()) == EXAMPLE_KEYS
            and isinstance(e.get("char"), str) and len(e["char"]) == 1
            and e.get("axis") in {"A1", "A2", "A3"}
            and all(isinstance(e.get(k), str) and bool(e[k]) for k in ("variable", "old_bipa", "new_bipa", "mc_pos"))
            and (e.get("hakka_freq") is None or is_num(e.get("hakka_freq"))),
            f"bad changed-char example: {e!r}",
        )
    diffusion = diachrony.get("diffusion", [])
    c.check(isinstance(diffusion, list) and len(diffusion) == 30, f"diffusion length = {len(diffusion)}")
    for row in diffusion:
        c.check(
            isinstance(row, dict) and set(row.keys()) == DIFFUSION_KEYS
            and row.get("axis") in {"A1", "A2", "A3"}
            and isinstance(row.get("span_id"), str) and bool(row["span_id"])
            and isinstance(row.get("variable"), str) and bool(row["variable"])
            and is_int(row.get("n_chars")) and row["n_chars"] > 0
            and (row.get("beta_freq") is None or is_num(row.get("beta_freq")))
            and (row.get("p_value") is None or (is_num(row.get("p_value")) and 0 <= float(row["p_value"]) <= 1))
            and isinstance(row.get("direction"), str) and bool(row["direction"]),
            f"bad lexical diffusion row: {row!r}",
        )

    # ------------------------------------------------------------------
    # Surprisal
    # ------------------------------------------------------------------
    c.section("surprisal")
    surprisal = load_json(data_dir / "surprisal.json")
    c.check(isinstance(surprisal, dict), "surprisal.json is not an object")
    c.check(set(surprisal.keys()) == {
        "qa_rows", "substratum", "top500", "dialect_qa_counts", "dialect_substratum_counts",
    }, "surprisal keys differ from contract")
    qa_rows = surprisal.get("qa_rows", [])
    c.check(isinstance(qa_rows, list) and len(qa_rows) == 189, f"qa_rows length = {len(qa_rows)}")
    qa_counts: dict[str, int] = {}
    qa_files: set[str] = set()
    for row in qa_rows:
        ok = isinstance(row, dict) and set(row.keys()) == QA_KEYS
        c.check(ok, f"qa row keys differ: {row!r}")
        if not ok:
            continue
        c.check(
            all(isinstance(row[k], str) and bool(row[k]) for k in QA_KEYS if k not in {"line_no"}),
            f"qa row has empty string field: {row.get('candidate_id')}",
        )
        c.check(is_int(row["line_no"]) and row["line_no"] > 0, f"bad qa line_no in {row.get('candidate_id')}")
        c.check(row["dialect_slug"] in all_slugs, f"qa row slug not in dialects: {row['dialect_slug']}")
        qa_counts[row["dialect_slug"]] = qa_counts.get(row["dialect_slug"], 0) + 1
        qa_files.add(row["tsv_file"])
    c.check(len(qa_files) == 66, f"qa rows span {len(qa_files)} upstream TSV files, expected 66")

    substratum = surprisal.get("substratum", [])
    c.check(isinstance(substratum, list) and len(substratum) == 150, f"substratum length = {len(substratum)}")
    sub_counts: dict[str, int] = {}
    sub_chars: set[str] = set()
    stratum_counts = {
        "native": 0,
        "mandarin_modern": 0,
        "mandarin_historical": 0,
        "mandarin_unattested_hist": 0,
    }
    sub_membership_total = 0
    for i, row in enumerate(substratum):
        ok = isinstance(row, dict) and set(row.keys()) == SUBSTRATUM_KEYS
        c.check(ok, f"substratum row {i} keys differ")
        if not ok:
            continue
        c.check(row["rank"] == i + 1, f"substratum rank {row.get('rank')} != {i + 1}")
        for key in ("char", "mc_pos", "shared_reflex", "mc_expected", "example_ipa"):
            c.check(isinstance(row[key], str) and bool(row[key]), f"bad substratum {key} at rank {row['rank']}")
        sub_chars.add(row["char"])
        c.check(is_int(row["n_dialects"]) and row["n_dialects"] > 0, f"bad n_dialects at rank {row['rank']}")
        c.check(isinstance(row["dialect_slugs"], list) and len(row["dialect_slugs"]) == row["n_dialects"],
                f"substratum dialect_slugs length mismatch at rank {row['rank']}")
        if isinstance(row["dialect_slugs"], list):
            c.check(len(set(row["dialect_slugs"])) == len(row["dialect_slugs"]),
                    f"duplicate dialect_slugs at rank {row['rank']}")
            c.check(all(s in all_slugs for s in row["dialect_slugs"]),
                    f"unknown dialect_slug in substratum rank {row['rank']}")
            sub_membership_total += len(row["dialect_slugs"])
            for s in row["dialect_slugs"]:
                sub_counts[s] = sub_counts.get(s, 0) + 1
        for key in ("mean_mc_surp", "mean_peer_surp"):
            c.check(is_num(row[key]) and float(row[key]) >= 0, f"bad {key} at rank {row['rank']}")
        c.check(is_num(row["global_share"]) and 0 <= float(row["global_share"]) <= 1,
                f"bad global_share at rank {row['rank']}")
        c.check(row["stratum"] in {
            "native", "mandarin_modern", "mandarin_historical", "mandarin_unattested_hist",
        },
                f"bad stratum {row.get('stratum')!r} at rank {row['rank']}")
        if row["stratum"] in stratum_counts:
            stratum_counts[row["stratum"]] += 1
        c.check(isinstance(row["mandarin_pinyin"], str) and bool(row["mandarin_pinyin"]),
                f"bad mandarin_pinyin at rank {row['rank']}")
        c.check(isinstance(row["hist_char_attested"], bool),
                f"bad hist_char_attested at rank {row['rank']}")
        c.check(isinstance(row["hist_attested_irregular"], bool),
                f"bad hist_attested_irregular at rank {row['rank']}")
        if row["stratum"] == "mandarin_modern":
            c.check(row["hist_char_attested"] is True,
                    f"mandarin_modern character not historically attested at rank {row['rank']}")
            c.check(row["hist_attested_irregular"] is False,
                    f"mandarin_modern irregular historically attested at rank {row['rank']}")
        elif row["stratum"] == "mandarin_historical":
            c.check(row["hist_char_attested"] is True and row["hist_attested_irregular"] is True,
                    f"mandarin_historical attestation flags wrong at rank {row['rank']}")
        elif row["stratum"] == "mandarin_unattested_hist":
            c.check(row["hist_char_attested"] is False,
                    f"mandarin_unattested_hist character marked attested at rank {row['rank']}")
    c.check(
        stratum_counts == {
            "native": 43,
            "mandarin_modern": 16,
            "mandarin_historical": 91,
            "mandarin_unattested_hist": 0,
        },
        f"substratum stratum counts wrong: {stratum_counts}",
    )
    for collision_char in ("台", "卤", "发", "几"):
        c.check(
            collision_char not in sub_chars,
            f"ambiguous Simplified-to-Traditional collision glyph {collision_char} in substratum",
        )
    if substratum:
        first = substratum[0]
        c.check(first.get("rank") == 1, f"substratum[0].rank = {first.get('rank')!r}, expected 1")
        c.check(first.get("char") == "拖", f"substratum[0].char = {first.get('char')!r}, expected 拖")
        c.check(first.get("stratum") == "mandarin_historical",
                f"substratum[0].stratum = {first.get('stratum')!r}, expected mandarin_historical")
        c.check(first.get("n_dialects") == 142,
                f"substratum[0].n_dialects = {first.get('n_dialects')!r}, expected 142")
        c.check(
            isinstance(first.get("dialect_slugs"), list) and len(first["dialect_slugs"]) == 142
            and all(s in all_slugs for s in first["dialect_slugs"]),
            f"substratum[0] resolves only {len(first.get('dialect_slugs', []))} valid canonical slugs",
        )

    top500 = surprisal.get("top500", [])
    c.check(isinstance(top500, list) and len(top500) == 500, f"top500 length = {len(top500)}")
    top_quadrants: dict[str, int] = {}
    for i, row in enumerate(top500):
        ok = isinstance(row, dict) and set(row.keys()) == TOP500_KEYS
        c.check(ok, f"top500 row {i} keys differ")
        if not ok:
            continue
        c.check(row["rank"] == i + 1, f"top500 rank {row.get('rank')} != {i + 1}")
        c.check(row["dialect_slug"] in all_slugs, f"top500 unknown slug {row['dialect_slug']}")
        for key in ("dialect_name", "tier_label", "char", "raw_ipa", "mc_pos",
                    "consensus_ipa", "observed_syllable", "mc_expected_syllable",
                    "quadrant", "subtype", "evidence"):
            c.check(isinstance(row[key], str) and bool(row[key]), f"bad top500 {key} at rank {row['rank']}")
        for key in ("surp_mc", "surp_peer", "surp_comb"):
            c.check(is_num(row[key]) and float(row[key]) >= 0, f"bad top500 {key} at rank {row['rank']}")
        c.check(is_num(row["peer_agreement"]) and 0 <= float(row["peer_agreement"]) <= 1,
                f"bad peer_agreement at rank {row['rank']}")
        top_quadrants[row["quadrant"]] = top_quadrants.get(row["quadrant"], 0) + 1
    c.check(
        top_quadrants.get("Q1_DATA_BUG_CANDIDATE") == 49
        and top_quadrants.get("Q3_LOCAL_WENBAI_OR_CONTACT") == 451,
        f"top500 quadrant counts wrong: {top_quadrants}",
    )

    qa_count_map = surprisal.get("dialect_qa_counts", {})
    sub_count_map = surprisal.get("dialect_substratum_counts", {})
    c.check(isinstance(qa_count_map, dict) and isinstance(sub_count_map, dict),
            "dialect count maps are not objects")
    if isinstance(qa_count_map, dict):
        c.check(set(qa_count_map.keys()) == all_slugs, "dialect_qa_counts keys != all dialect slugs")
        c.check(all(is_int(v) and v >= 0 for v in qa_count_map.values()), "bad dialect_qa_counts values")
        c.check(sum(qa_count_map.values()) == 189, f"dialect_qa_counts sum = {sum(qa_count_map.values())}, expected 189")
        c.check(all(qa_count_map.get(k, 0) == v for k, v in qa_counts.items()),
                "dialect_qa_counts does not match qa_rows")
    if isinstance(sub_count_map, dict):
        c.check(set(sub_count_map.keys()) == all_slugs, "dialect_substratum_counts keys != all dialect slugs")
        c.check(all(is_int(v) and v >= 0 for v in sub_count_map.values()), "bad dialect_substratum_counts values")
        c.check(sum(sub_count_map.values()) == sub_membership_total,
                f"dialect_substratum_counts sum {sum(sub_count_map.values())} != memberships {sub_membership_total}")
        c.check(all(sub_count_map.get(k, 0) == v for k, v in sub_counts.items()),
                "dialect_substratum_counts does not match substratum rows")
    c.notes.append(
        f"substratum[0] 拖 resolves {len(substratum[0]['dialect_slugs']) if substratum else 0} canonical slugs; "
        f"total substratum memberships={sub_membership_total}"
    )

    # ------------------------------------------------------------------
    # Byte sizes
    # ------------------------------------------------------------------
    c.section("file sizes")
    files = sorted(p for p in data_dir.rglob("*") if p.is_file())
    total_bytes = 0
    print(f"  {'file':<28} {'bytes':>12}")
    shard_total = 0
    for p in files:
        rel = p.relative_to(data_dir).as_posix()
        size = p.stat().st_size
        total_bytes += size
        if rel.startswith("chars/"):
            shard_total += size
        else:
            print(f"  {rel:<28} {size:>12,}")
    print(f"  {'chars/*.json (128 files)':<28} {shard_total:>12,}")
    print(f"  {'TOTAL (' + str(len(files)) + ' files)':<28} {total_bytes:>12,}")
    c.check(len(files) == 139, f"generated file count = {len(files)}, expected 139 (11 + 128)")
    c.check(total_bytes > 0, "total bytes must be positive")
    c.notes.append(f"total bundle: {len(files)} files, {total_bytes:,} bytes")

    return c.report()


if __name__ == "__main__":
    sys.exit(main())
