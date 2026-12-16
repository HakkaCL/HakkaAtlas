#!/usr/bin/env python3
"""Compile the static HakkaAtlas JSON bundle into ``public/data/``.

All inputs are read-only external data sources (a CLDF directory and the
PyHakka SQLite database).  Outputs conform to Section 2 of the WP3 contract.
The script uses only the Python standard library; NumPy is used opportunistically
for classical MDS eigen-decomposition with a pure-stdlib Jacobi/power fallback.
"""

from __future__ import annotations

import argparse
import csv
import gzip
import json
import math
import re
import sqlite3
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path
from typing import Any, Iterable

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))

from build_lookup_indexes import build_lookup_indexes as write_lookup_indexes

# Make sibling PyHakka package importable for deterministic IPA -> H++ derivation.
_SIBLING_PYHAKKA_SRC = (ROOT.parent / "hakka" / "python" / "src").resolve()
if _SIBLING_PYHAKKA_SRC.is_dir() and str(_SIBLING_PYHAKKA_SRC) not in sys.path:
    sys.path.insert(0, str(_SIBLING_PYHAKKA_SRC))

from pyhakka.phon import convert as _pyhakka_convert  # noqa: E402

# ---------------------------------------------------------------------------
# Contract constants
# ---------------------------------------------------------------------------
TIER_ORDER = ("standard", "core", "taiwan", "mcpdict")
TIER_RANK = {t: i for i, t in enumerate(TIER_ORDER)}

SUBGROUP_MAP: dict[str, tuple[str, str]] = {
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

ICONIC_IDS = (
    "ISO_05",
    "TONE_07",
    "INIT_31",
    "CODA_07",
    "CODA_01",
    "TONE_19",
    "INIT_26",
    "ISO_03",
)
ICONIC_SET = set(ICONIC_IDS)

FEATURED_CHARS: list[dict[str, str]] = [
    {
        "char": "魚",
        "tag_zh": "遇攝魚韻 · 疑母平聲",
        "tag_en": "Fish · 疑 initial, 魚 rhyme",
        "default_slot": "onset",
    },
    {
        "char": "飛",
        "tag_zh": "止攝微韻 · 幫母平聲",
        "tag_en": "Fly · 幫 initial, 微 rhyme",
        "default_slot": "rhyme",
    },
    {
        "char": "客",
        "tag_zh": "梗攝陌韻 · 溪母入聲",
        "tag_en": "Guest · checked tone, 陌 rhyme",
        "default_slot": "coda",
    },
    {
        "char": "話",
        "tag_zh": "蟹攝夬韻 · 匣母去聲",
        "tag_en": "Speech · 匣 initial, departing tone",
        "default_slot": "tone",
    },
    {
        "char": "食",
        "tag_zh": "曾攝職韻 · 船母入聲",
        "tag_en": "Eat · checked tone, 職 rhyme",
        "default_slot": "coda",
    },
    {
        "char": "水",
        "tag_zh": "止攝脂韻 · 書母上聲",
        "tag_en": "Water · rising tone, 脂 rhyme",
        "default_slot": "rhyme",
    },
    {
        "char": "日",
        "tag_zh": "臻攝真韻 · 日母入聲",
        "tag_en": "Sun · 日 initial, checked tone",
        "default_slot": "onset",
    },
    {
        "char": "樹",
        "tag_zh": "遇攝虞韻 · 常母去聲",
        "tag_en": "Tree · 常 initial, departing tone",
        "default_slot": "tone",
    },
    {
        "char": "花",
        "tag_zh": "假攝麻韻 · 曉母平聲",
        "tag_en": "Flower · full syllable, 麻 rhyme",
        "default_slot": "full",
    },
    {
        "char": "鼻",
        "tag_zh": "止攝脂韻 · 並母去聲",
        "tag_en": "Nose · 並 initial, departing tone",
        "default_slot": "tone",
    },
    {
        "char": "拖",
        "tag_zh": "果攝歌韻 · 透母去聲",
        "tag_en": "Pull · 歌 rhyme, substratum diagnostic",
        "default_slot": "tone",
    },
    {
        "char": "𠊎",
        "tag_zh": "客家話第一人稱本字",
        "tag_en": "I/me · Hakka first-person etymon",
        "default_slot": "onset",
    },
]

HOMELAND_ORDER = (
    "meihui",
    "longhua",
    "tingzhou",
    "yuxin",
    "ninglong",
    "yuebei",
    "tonggui",
)
HOMELAND_META: dict[str, tuple[str, str, str]] = {
    "meihui": ("梅惠", "Meihui", "#B83B28"),
    "longhua": ("龍華", "Longhua", "#244C6E"),
    "tingzhou": ("汀州", "Tingzhou", "#2A7B68"),
    "yuxin": ("雩信", "Yuxin", "#C48324"),
    "ninglong": ("寧龍", "Ninglong", "#6E4B7E"),
    "yuebei": ("粵北", "Yuebei", "#3C7A9E"),
    "tonggui": ("銅桂", "Tonggui", "#9E5138"),
}

# ---------------------------------------------------------------------------
# IPA slot splitter (clean raw-IPA onset / rhyme / coda / tone)
# ---------------------------------------------------------------------------
_VOWEL_ATOMS = set("aeioɔɛæəɤʌɜɘɚɑɐᴀᴇɪɒʊɯuyʉøœɵɿʅɨʮʯ")
_SYLLABIC_CONS = set("mnŋȵɲɳvʋl")
_CODA_CHARS = {"ŋ", "n", "m", "p", "t", "k", "ʔ", "ˀ"}
_MODIFIERS = set("ʰʲʷˠᵘᶠᵗⁿ")
_ONSETS = sorted(
    [
        "tʃʰ", "tʂʰ", "tɕʰ", "tsʰ", "tɹʰ", "ȶʰ", "cʰ", "kvʰ", "kʰʋ",
        "kʰv", "kʰw", "kʷʰ", "tɬʰ",
        "tʃ", "tʂ", "tɕ", "ts", "tɹ", "ȶ", "kv", "kʋ", "kw", "kʷ",
        "kᶠ", "kᵘ", "dz", "dʑ", "ŋɡ", "tɬ",
        "pʰ", "tʰ", "kʰ", "p'", "t'", "k'", "ts'", "tʃ'", "tɕ'", "tʂ'",
        "b", "p", "d", "t", "ɡ", "g", "ɟ", "k", "c", "ʔ", "m", "n",
        "ȵ", "ɲ", "ɳ", "ŋ", "ɴ",
        "f", "ɸ", "v", "ʋ", "w", "β", "s", "z", "ʃ", "ʒ", "ʂ", "ʐ",
        "ɕ", "ʑ", "θ", "ð", "ç", "ʝ", "x", "ɣ", "h", "ɦ",
        "l", "ɬ", "ɭ", "ɫ", "ɹ", "r", "j", "ɰ",
    ],
    key=len,
    reverse=True,
)
_TONE_RE = re.compile(r"([0-9]+(?:[a-c]|\*[0-9]*)?|[˥˦˧˨˩]+)$")


def _has_vowel(text: str) -> bool:
    for ch in text:
        if ch in _VOWEL_ATOMS:
            return True
        base = unicodedata.normalize("NFD", ch)[0]
        if base in _VOWEL_ATOMS:
            return True
    return False


def _strip_marks(text: str) -> str:
    return "".join(ch for ch in text if not unicodedata.combining(ch))


def _is_syllabic_seq(text: str) -> bool:
    stripped = _strip_marks(text)
    return len(stripped) == 1 and stripped in _SYLLABIC_CONS


def split_ipa_slots(raw_ipa: str) -> tuple[str, str, str, str]:
    """Split raw IPA into clean ``(onset, rhyme, coda, tone)`` strings.

    Zero onset and open coda are represented by ``"∅"``.  ``rhyme`` is the
    full final (medial + nucleus + coda) without the tone.  Malformed tokens
    are repaired conservatively (invisible spaces removed, stray ``?`` / ``)``
    dropped, multi-syllable cells reduced to their first syllable).
    """
    tok = (raw_ipa or "").strip()
    for ch in (
        "\u2006", "\u2009", "\u200a", "\u00a0", "\u200b", "\u200c",
        "\u200d", "\ufeff",
    ):
        tok = tok.replace(ch, "")
    if re.search(r"\s", tok):
        parts = [p for p in re.split(r"\s+", tok) if p]
        tok = parts[0] if parts else ""
    if "~" in tok:
        tok = tok.split("~", 1)[0]
    tok = tok.replace("?", "").replace(")", "").replace("`", "")
    tok = tok.strip("[]/ ")
    while tok and (unicodedata.combining(tok[0]) or tok[0] in _MODIFIERS):
        tok = tok[1:]

    tone = "∅"
    m = _TONE_RE.search(tok)
    if m:
        tone = m.group(1)
        tok = tok[: m.start()]
    tok = tok.strip()
    if not tok:
        return ("∅", "∅", "∅", tone)

    coda = "∅"
    if len(tok) > 1 and tok[-1] in _CODA_CHARS:
        cand = tok[-1]
        pref = tok[:-1]
        ok = _has_vowel(pref) or _is_syllabic_seq(pref)
        if not ok:
            for on in _ONSETS:
                if pref.startswith(on) and len(pref) > len(on) and _is_syllabic_seq(
                    pref[len(on):]
                ):
                    ok = True
                    break
        if ok:
            coda = cand
            tok = pref

    if _is_syllabic_seq(tok):
        return ("∅", tok if coda == "∅" else tok + coda, coda, tone)

    if not _has_vowel(tok):
        for on in _ONSETS:
            if tok == on:
                return (on, coda, coda, tone)
        for on in _ONSETS:
            if tok.startswith(on):
                rem = tok[len(on):]
                if rem == "":
                    return (on, coda, coda, tone)
                if rem in _CODA_CHARS and coda == "∅":
                    return (on, rem, "∅", tone)
                return (on, rem if coda == "∅" else rem + coda, coda, tone)
        return ("∅", tok if coda == "∅" else tok + coda, coda, tone)

    onset = "∅"
    nucleus_part = tok
    for on in _ONSETS:
        if tok.startswith(on) and len(tok) > len(on):
            rem = tok[len(on):]
            if _has_vowel(rem) or _is_syllabic_seq(rem):
                onset = on
                nucleus_part = rem
                break
    rhyme = nucleus_part if coda == "∅" else nucleus_part + coda
    return (onset or "∅", rhyme or "∅", coda or "∅", tone or "∅")


# ---------------------------------------------------------------------------
# Small helpers
# ---------------------------------------------------------------------------
def resolve_path(path_str: str, base: Path = ROOT) -> Path:
    p = Path(path_str)
    return p if p.is_absolute() else (base / p).resolve()


def read_tsv(path: Path) -> list[dict[str, str]]:
    with open(path, "r", encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh, delimiter="\t"))


def read_csv(path: Path) -> list[dict[str, str]]:
    with open(path, "r", encoding="utf-8-sig", newline="") as fh:
        return list(csv.DictReader(fh, delimiter=","))


def read_json(path: Path) -> Any:
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def write_json(path: Path, obj: Any) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    path.write_text(text, encoding="utf-8")
    return len(text.encode("utf-8"))


def parse_bool(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    s = str(value).strip().lower()
    return s in {"1", "true", "t", "yes"}


def opt_float(value: Any) -> float | None:
    if value is None:
        return None
    s = str(value).strip()
    if s == "" or s.lower() in {"na", "nan", "null", "none"}:
        return None
    v = float(s)
    if not math.isfinite(v):
        return None
    return v


def opt_int(value: Any) -> int | None:
    if value is None:
        return None
    s = str(value).strip()
    if s == "" or s.lower() in {"na", "nan", "null", "none"}:
        return None
    return int(float(s))


def opt_num(value: Any, default: float = 0.0) -> float:
    v = opt_float(value)
    return default if v is None else v


def read_distance_tsv(path: Path) -> tuple[list[str], list[str], list[list[float]]]:
    with open(path, "r", encoding="utf-8-sig", newline="") as fh:
        raw_rows = [line.rstrip("\n").split("\t") for line in fh if line.strip()]
    header = raw_rows[0]
    labels = [c.strip() for c in header[1:]]
    row_labels = [r[0].strip() for r in raw_rows[1:]]
    if labels != row_labels:
        raise ValueError(f"Distance matrix labels are not square/ordered: {path}")
    matrix: list[list[float]] = []
    for r in raw_rows[1:]:
        vals = [float(x) for x in r[1:]]
        if len(vals) != len(labels):
            raise ValueError(f"Malformed distance row in {path}: {len(vals)} != {len(labels)}")
        matrix.append(vals)
    return labels, row_labels, matrix


def classical_mds_2d(dist: list[list[float]]) -> list[tuple[float, float]]:
    """2-D classical (Torgerson) MDS normalized globally to [-1, 1]."""
    n = len(dist)
    if n == 0:
        return []
    d2 = [[dist[i][j] * dist[i][j] for j in range(n)] for i in range(n)]
    row_means = [sum(row) / n for row in d2]
    total_mean = sum(row_means) / n
    b = [
        [
            -0.5 * (d2[i][j] - row_means[i] - row_means[j] + total_mean)
            for j in range(n)
        ]
        for i in range(n)
    ]

    coords: list[list[float]]
    try:
        import numpy as np  # type: ignore

        arr = np.asarray(b, dtype=np.float64)
        arr = 0.5 * (arr + arr.T)
        vals, vecs = np.linalg.eigh(arr)
        order = np.argsort(vals)[::-1][:2]
        coords_np = np.zeros((n, 2), dtype=np.float64)
        for k, idx in enumerate(order):
            lam = float(vals[idx])
            if lam > 0:
                coords_np[:, k] = vecs[:, idx] * math.sqrt(lam)
        coords = coords_np.tolist()
    except Exception:
        coords = _mds_power_fallback(b)

    # Deterministic sign: largest-magnitude entry on each axis is positive.
    for axis in range(2):
        best_i = max(range(n), key=lambda i: abs(coords[i][axis]))
        if coords[best_i][axis] < 0:
            for i in range(n):
                coords[i][axis] = -coords[i][axis]

    max_abs = max((abs(v) for row in coords for v in row), default=0.0)
    if max_abs <= 0:
        return [(0.0, 0.0) for _ in range(n)]
    out: list[tuple[float, float]] = []
    for x, y in coords:
        nx = max(-1.0, min(1.0, round(x / max_abs, 6)))
        ny = max(-1.0, min(1.0, round(y / max_abs, 6)))
        out.append((nx, ny))
    return out


def _power_eigenpair(
    mat: list[list[float]],
    start: list[float],
    *,
    iterations: int = 1200,
    tol: float = 1e-13,
) -> tuple[float, list[float]]:
    n = len(mat)
    v = list(start)
    norm = math.sqrt(sum(x * x for x in v))
    if norm == 0:
        v = [1.0 / math.sqrt(n)] * n
    else:
        v = [x / norm for x in v]
    lam = 0.0
    for _ in range(iterations):
        w = [sum(mat[i][j] * v[j] for j in range(n)) for i in range(n)]
        nrm = math.sqrt(sum(x * x for x in w))
        if nrm == 0:
            break
        new_v = [x / nrm for x in w]
        diff = math.sqrt(sum((new_v[i] - v[i]) ** 2 for i in range(n)))
        v = new_v
        if diff < tol:
            break
    av = [sum(mat[i][j] * v[j] for j in range(n)) for i in range(n)]
    lam = sum(v[i] * av[i] for i in range(n))
    return lam, v


def _mds_power_fallback(b: list[list[float]]) -> list[list[float]]:
    n = len(b)
    start1 = [math.sin((i + 1) * 1.234567) + (1.0 if i % 3 == 0 else -0.5) for i in range(n)]
    lam1, v1 = _power_eigenpair(b, start1)
    if lam1 <= 0 or not math.isfinite(lam1):
        return [[0.0, 0.0] for _ in range(n)]
    b2 = [
        [
            b[i][j] - lam1 * v1[i] * v1[j]
            for j in range(n)
        ]
        for i in range(n)
    ]
    start2 = [math.cos((i + 1) * 0.876543) + (1.0 if i % 4 == 0 else -0.3) for i in range(n)]
    dot = sum(start2[i] * v1[i] for i in range(n))
    start2 = [start2[i] - dot * v1[i] for i in range(n)]
    lam2, v2 = _power_eigenpair(b2, start2)
    if lam2 <= 0 or not math.isfinite(lam2):
        lam2 = 0.0
        v2 = [0.0] * n
    s1 = math.sqrt(lam1)
    s2 = math.sqrt(lam2) if lam2 > 0 else 0.0
    return [[v1[i] * s1, v2[i] * s2] for i in range(n)]


def cluster_from_subgroup(subgroup: str) -> str | None:
    for key, cluster in (
        ("梅惠小片", "meihui"),
        ("龍華小片", "longhua"),
        ("汀州片", "tingzhou"),
        ("雩信片", "yuxin"),
        ("寧龍片", "ninglong"),
        ("粵北片", "yuebei"),
        ("銅桂片", "tonggui"),
    ):
        if key in subgroup:
            return cluster
    return None


def load_languages_base(cldf_dir: Path) -> tuple[list[dict[str, str]], dict[str, dict[str, str]]]:
    path = cldf_dir / "cldf" / "wordlist" / "languages.csv"
    rows = read_csv(path)
    base = [r for r in rows if r.get("Tier") not in ("tongyong", "diachronic")]
    by_slug = {r["Original_Slug"]: r for r in base}
    if len(base) != 229 or len(by_slug) != 229:
        raise ValueError(f"Expected 229 base language rows, got {len(base)} / {len(by_slug)}")
    return base, by_slug


def load_dialects(
    con: sqlite3.Connection,
    lang_by_slug: dict[str, dict[str, str]],
    delta_by_slug: dict[str, dict[str, Any]],
    mds_clad_by_slug: dict[str, list[float]],
    mds_phon_by_slug: dict[str, list[float]],
) -> list[dict[str, Any]]:
    con.row_factory = sqlite3.Row
    rows = [dict(r) for r in con.execute("SELECT * FROM dialects")]
    rows.sort(key=lambda r: (TIER_RANK.get(r["tier"], 99), int(r["id"])))

    records: list[dict[str, Any]] = []
    for r in rows:
        slug = str(r["slug"])
        lang = lang_by_slug[slug]
        subgroup = str(r["subgroup"])
        if subgroup not in SUBGROUP_MAP:
            raise ValueError(f"Unmapped subgroup for {slug}: {subgroup!r}")
        subgroup_short, subgroup_en = SUBGROUP_MAP[subgroup]
        tones = json.loads(r["tones_json"])
        if not isinstance(tones, dict):
            raise ValueError(f"Bad tones_json for {slug}")
        clean_tones = {
            str(k): {
                "name": str(v.get("name", "")),
                "value": str(v.get("value", "")),
            }
            for k, v in tones.items()
        }
        is_historical = parse_bool(lang["Is_Historical"])
        delta = delta_by_slug.get(slug, {})
        location = str(r["location"])
        rec = {
            "slug": slug,
            "cldf_id": str(lang["ID"]),
            "name_trad": str(r["name_trad"]),
            "name_simp": str(r["name_simp"]),
            "tier": str(r["tier"]),
            "subgroup": subgroup,
            "subgroup_short": subgroup_short,
            "subgroup_en": subgroup_en,
            "location": location,
            "province": location.split("/", 1)[0],
            "lat": float(lang["Latitude"]),
            "lon": float(lang["Longitude"]),
            "is_island": parse_bool(lang["Is_Strict_Island"]),
            "is_dispersed": parse_bool(lang["Is_Dispersed"]),
            "is_she": parse_bool(lang["Is_She"]),
            "is_historical": is_historical,
            "year": opt_int(lang.get("Year")),
            "tones": clean_tones,
            "char_count": int(r["char_count"]),
            "word_count": int(r["word_count"]),
            "license": str(r["source_license"]),
            "reference": str(r["reference"]),
            "delta_clad": None if is_historical else delta.get("delta_clad"),
            "q_clad": None if is_historical else delta.get("q_clad"),
            "delta_phon": None if is_historical else delta.get("delta_phon"),
            "q_phon": None if is_historical else delta.get("q_phon"),
            "mds_clad": None if is_historical else mds_clad_by_slug.get(slug),
            "mds_phon": None if is_historical else mds_phon_by_slug.get(slug),
        }
        if not rec["is_historical"]:
            if rec["mds_clad"] is None or rec["mds_phon"] is None:
                raise ValueError(f"Missing MDS coordinates for modern dialect {slug}")
            if rec["delta_clad"] is None or rec["delta_phon"] is None:
                raise ValueError(f"Missing delta scores for modern dialect {slug}")
        records.append(rec)
    return records


_INVISIBLE_SPACES_RE = re.compile(r"[\u2006\u2009\u200a\u00a0\u200b\u200c\u200d\ufeff]")


def derive_hpp_from_ipa(raw_ipa: str) -> str:
    """Derive canonical ASCII H++ from raw MCPDict IPA via PyHakka.

    Returns ``""`` only when the source IPA token is genuinely malformed
    (e.g. a vowel-less upstream typo such as ``ts1`` or ``ʔ8``).
    """
    cleaned = _INVISIBLE_SPACES_RE.sub("", (raw_ipa or "").strip())
    if not cleaned:
        return ""
    if "~" in cleaned:
        cleaned = cleaned.split("~", 1)[0].strip()
    if re.search(r"\s", cleaned):
        parts = [p for p in re.split(r"\s+", cleaned) if p]
        cleaned = parts[0] if parts else ""
    if not cleaned:
        return ""
    try:
        out = _pyhakka_convert(cleaned, src="ipa", dst="hpp")
        return out if out and out.isascii() else ""
    except Exception:
        return ""


def build_char_shards(
    con: sqlite3.Connection,
    out_dir: Path,
) -> tuple[dict[str, list[Any]], list[dict[str, str]], int, int, int, int]:
    """Build 128 char shards and the char-index metadata map."""
    con.row_factory = None
    cur = con.cursor()

    mc_by_char: dict[str, list[dict[str, str]]] = {}
    mc_summary: dict[str, str] = {}
    for row in cur.execute(
        """
        SELECT cp.char, p.mc_pos, p.mc_initial, p.mc_voicing, p.mc_she,
               p.mc_division, p.mc_kaihe, p.mc_tone
        FROM mc_char_positions AS cp
        JOIN mc_positions AS p ON p.id = cp.mc_pos_id
        ORDER BY cp.char, cp.mc_pos_id, p.id
        """
    ):
        ch = str(row[0])
        mc_by_char.setdefault(ch, []).append(
            {
                "mc_pos": str(row[1]),
                "initial": str(row[2]),
                "voicing": str(row[3]),
                "she": str(row[4]),
                "division": str(row[5]),
                "kaihe": str(row[6]),
                "tone": str(row[7]),
            }
        )
    for ch, pos_list in mc_by_char.items():
        mc_summary[ch] = " / ".join(p["mc_pos"] for p in pos_list)

    shards: dict[str, dict[str, Any]] = {f"{i:02x}": {} for i in range(128)}
    chars_meta: dict[str, list[Any]] = {}
    slot_cache: dict[str, tuple[str, str, str, str]] = {}
    hpp_cache: dict[str, str] = {}

    def slots_for(ipa: str) -> tuple[str, str, str, str]:
        cached = slot_cache.get(ipa)
        if cached is None:
            cached = split_ipa_slots(ipa)
            slot_cache[ipa] = cached
        return cached

    def hpp_for(ipa: str) -> str:
        cached = hpp_cache.get(ipa)
        if cached is None:
            cached = derive_hpp_from_ipa(ipa)
            hpp_cache[ipa] = cached
        return cached

    cur_char: str | None = None
    cur_readings: dict[str, list[list[str]]] = {}
    total_chars = 0
    total_readings = 0
    total_hpp_filled = 0
    total_hpp_derived = 0

    def finalize_char(ch: str, readings: dict[str, list[list[str]]]) -> None:
        nonlocal total_chars
        shard_hex = f"{ord(ch) % 128:02x}"
        mc_list = mc_by_char.get(ch, [])
        entry = {"mc": mc_list, "r": readings}
        shards[shard_hex][ch] = entry
        chars_meta[ch] = [shard_hex, len(readings), mc_summary.get(ch, "")]
        total_chars += 1

    for row in cur.execute(
        """
        SELECT cr.char, d.slug, cr.seq, cr.hpp, cr.ipa, cr.mark
        FROM char_readings AS cr
        JOIN dialects AS d ON d.id = cr.dialect_id
        ORDER BY cr.char, cr.dialect_id, cr.seq
        """
    ):
        ch = str(row[0])
        slug = str(row[1])
        hpp = "" if row[3] is None else str(row[3])
        ipa = "" if row[4] is None else str(row[4])
        mark = "" if row[5] is None else str(row[5])
        if not hpp and ipa:
            hpp = hpp_for(ipa)
            if hpp:
                total_hpp_derived += 1
        if hpp:
            total_hpp_filled += 1
        onset, rhyme, coda, tone = slots_for(ipa)
        compact = [hpp, ipa, onset, rhyme, coda, tone, mark]
        if ch != cur_char:
            if cur_char is not None:
                finalize_char(cur_char, cur_readings)
            cur_char = ch
            cur_readings = {}
        cur_readings.setdefault(slug, []).append(compact)
        total_readings += 1

    if cur_char is not None:
        finalize_char(cur_char, cur_readings)

    for shard_hex, data in shards.items():
        write_json(out_dir / "chars" / f"{shard_hex}.json", data)

    return (
        chars_meta,
        list(FEATURED_CHARS),
        total_chars,
        total_readings,
        total_hpp_filled,
        total_hpp_derived,
    )


def build_mc_features(cldf_dir: Path) -> list[dict[str, Any]]:
    catalog = read_json(cldf_dir / "data" / "mc" / "mc_feature_catalog.json")
    features = catalog["features"]
    if len(features) != 105:
        raise ValueError(f"Expected 105 MC features, got {len(features)}")
    out: list[dict[str, Any]] = []
    by_id: dict[str, dict[str, Any]] = {}
    for f in features:
        fid = str(f["id"])
        codes = [
            {
                "code": str(c["code_id"]),
                "name": str(c["label"]),
                "description": str(c["description"]),
            }
            for c in f["codes"]
        ]
        spec = {
            "id": fid,
            "name": str(f["name"]),
            "domain": str(f["domain"]),
            "description": str(f["description"]),
            "mc_condition": str(f["mc_condition"]),
            "target_slot": str(f["target_slot"]),
            "codes": codes,
            "is_iconic": fid in ICONIC_SET,
        }
        out.append(spec)
        by_id[fid] = spec
    # Keep the eight iconic presets first, in the contract's exact display order.
    ordered = [by_id[fid] for fid in ICONIC_IDS]
    ordered.extend(spec for spec in out if spec["id"] not in ICONIC_SET)
    return ordered


def build_mc_values(
    con: sqlite3.Connection,
    feature_order: list[str],
    dialect_order: list[str],
) -> dict[str, dict[str, list[Any]]]:
    con.row_factory = None
    rows = con.execute(
        """
        SELECT f.feature_id, d.slug, m.state_code, m.dominant_reflex,
               m.support_count, m.total_count, m.dominant_ratio,
               m.secondary_reflex, m.entropy_bits
        FROM mc_dialect_features AS m
        JOIN mc_features AS f ON f.feature_id = m.feature_id
        JOIN dialects AS d ON d.id = m.dialect_id
        """
    ).fetchall()
    raw: dict[tuple[str, str], list[Any]] = {}
    for row in rows:
        fid, slug = str(row[0]), str(row[1])
        dom_ratio = float(row[6])
        entropy = float(row[8])
        if not math.isfinite(dom_ratio):
            dom_ratio = 0.0
        if not math.isfinite(entropy):
            entropy = 0.0
        raw[(fid, slug)] = [
            str(row[2]),
            str(row[3]),
            int(row[4]),
            int(row[5]),
            round(dom_ratio, 6),
            "" if row[7] is None else str(row[7]),
            round(entropy, 6),
        ]
    out: dict[str, dict[str, list[Any]]] = {}
    for fid in feature_order:
        per_dialect: dict[str, list[Any]] = {}
        for slug in dialect_order:
            val = raw.get((fid, slug))
            if val is None:
                raise ValueError(f"Missing MC value for {fid}/{slug}")
            per_dialect[slug] = val
        out[fid] = per_dialect
    return out


def build_distances(
    wp4_dir: Path,
    id2slug: dict[str, str],
    modern_slugs: set[str],
) -> tuple[dict[str, Any], dict[str, list[float]], dict[str, list[float]]]:
    clad_labels, _, clad_mat = read_distance_tsv(
        wp4_dir / "e1" / "dist_cladistic96_225.tsv"
    )
    phon_labels, _, phon_mat = read_distance_tsv(
        wp4_dir / "e1" / "dist_phon_broad_225.tsv"
    )
    if clad_labels != phon_labels:
        raise ValueError("Cladistic and phonetic distance label orders differ")
    if len(clad_labels) != 225:
        raise ValueError(f"Expected 225 modern dialects in distance matrix, got {len(clad_labels)}")
    slugs = [id2slug[x] for x in clad_labels]
    if len(set(slugs)) != 225 or set(slugs) != modern_slugs:
        raise ValueError("Distance matrix dialects do not match the 225 modern dialects")

    n = len(slugs)
    clad_upper: list[int] = []
    phon_upper: list[int] = []
    for i in range(n):
        for j in range(i + 1, n):
            clad_upper.append(int(round(clad_mat[i][j] * 10000)))
            phon_upper.append(int(round(phon_mat[i][j] * 10000)))

    def nearest(mat: list[list[float]]) -> dict[str, list[list[Any]]]:
        res: dict[str, list[list[Any]]] = {}
        for i, slug in enumerate(slugs):
            pairs = sorted(
                ((mat[i][j], j) for j in range(n) if j != i),
                key=lambda t: (t[0], t[1]),
            )
            res[slug] = [[int(j), round(float(d), 6)] for d, j in pairs[:15]]
        return res

    distances = {
        "slugs": slugs,
        "clad_upper": clad_upper,
        "phon_upper": phon_upper,
        "nearest_clad": nearest(clad_mat),
        "nearest_phon": nearest(phon_mat),
    }
    mds_clad = classical_mds_2d(clad_mat)
    mds_phon = classical_mds_2d(phon_mat)
    mds_clad_by_slug = {
        slug: [mds_clad[i][0], mds_clad[i][1]] for i, slug in enumerate(slugs)
    }
    mds_phon_by_slug = {
        slug: [mds_phon[i][0], mds_phon[i][1]] for i, slug in enumerate(slugs)
    }
    return distances, mds_clad_by_slug, mds_phon_by_slug


def build_islands(
    wp4_dir: Path,
    lang_by_slug: dict[str, dict[str, str]],
    id2slug: dict[str, str],
    dialect_slug_set: set[str],
) -> dict[str, Any]:
    # Geographic centroids from the 127 reference homeland lects (E2 definition).
    homeland_rows: list[dict[str, str]] = []
    for r in lang_by_slug.values():
        if (
            r["Tier"] not in ("tongyong", "diachronic")
            and r["Is_Historical"] == "0"
            and r["Is_She"] == "0"
            and r["Is_Strict_Island"] == "0"
            and r["Is_Dispersed"] == "0"
            and r["Tier"] != "taiwan"
        ):
            homeland_rows.append(r)
    if len(homeland_rows) != 127:
        raise ValueError(f"Expected 127 reference homeland lects, got {len(homeland_rows)}")
    centroids: dict[str, tuple[float, float, int]] = {}
    for key in HOMELAND_ORDER:
        sub = [r for r in homeland_rows if cluster_from_subgroup(r["Subgroup"]) == key]
        if not sub:
            raise ValueError(f"Empty homeland cluster {key}")
        lat = sum(float(r["Latitude"]) for r in sub) / len(sub)
        lon = sum(float(r["Longitude"]) for r in sub) / len(sub)
        centroids[key] = (lat, lon, len(sub))

    homelands = []
    for key in HOMELAND_ORDER:
        name_zh, name_en, color = HOMELAND_META[key]
        lat, lon, _ = centroids[key]
        homelands.append(
            {
                "key": key,
                "name_zh": name_zh,
                "name_en": name_en,
                "lat": round(lat, 6),
                "lon": round(lon, 6),
                "color": color,
            }
        )

    attr_rows = read_tsv(
        wp4_dir / "e2" / "island_homeland_attribution.tsv"
    )
    if len(attr_rows) != 82:
        raise ValueError(f"Expected 82 island attributions, got {len(attr_rows)}")
    attributions: list[dict[str, Any]] = []
    for r in attr_rows:
        lect_id = str(r["lect_id"])
        slug = id2slug[lect_id]
        if slug not in dialect_slug_set:
            raise ValueError(f"Attribution slug not in dialects: {slug}")
        nearest_slug = id2slug[str(r["nearest_homeland_slug"])]
        if nearest_slug not in dialect_slug_set:
            raise ValueError(f"Nearest homeland slug not in dialects: {nearest_slug}")
        weights: dict[str, list[float]] = {}
        for key in HOMELAND_ORDER:
            weights[key] = [
                round(opt_num(r[f"w_{key}"]), 6),
                round(opt_num(r[f"w_{key}_ci_low"]), 6),
                round(opt_num(r[f"w_{key}_ci_high"]), 6),
            ]
        attributions.append(
            {
                "slug": slug,
                "cldf_id": lect_id,
                "name_trad": str(r["lect_name_trad"]),
                "location": str(r["location"]),
                "lat": round(opt_num(r["latitude"]), 6),
                "lon": round(opt_num(r["longitude"]), 6),
                "is_strict_island": parse_bool(r["is_strict_island"]),
                "is_dispersed": parse_bool(r["is_dispersed_flag"]),
                "migration_region": str(r["migration_region"]),
                "top1_homeland": str(r["top1_homeland"]),
                "top1_weight": round(opt_num(r["top1_weight"]), 6),
                "top2_homeland": str(r["top2_homeland"]),
                "top2_weight": round(opt_num(r["top2_weight"]), 6),
                "top1_bootstrap": round(opt_num(r["top1_bootstrap_support"]), 6),
                "nearest_homeland_slug": nearest_slug,
                "nearest_homeland_name": str(r["nearest_homeland_name"]),
                "nearest_homeland_dist": round(opt_num(r["nearest_homeland_dist"]), 6),
                "homeland_lat": round(opt_num(r["homeland_centroid_lat"]), 6),
                "homeland_lon": round(opt_num(r["homeland_centroid_lon"]), 6),
                "displacement_km": round(opt_num(r["displacement_km"]), 6),
                "founder_retention": round(opt_num(r["founder_retention"]), 6),
                "contact_mandarin": round(opt_num(r["contact_mandarin"]), 6),
                "contact_yue": round(opt_num(r["contact_yue_gx"]), 6),
                "contact_min": round(opt_num(r["contact_min"]), 6),
                "contact_composite": round(opt_num(r["contact_composite"]), 6),
                "weights": weights,
            }
        )

    stream_rows = read_tsv(
        wp4_dir / "e2" / "migration_stream_summary.tsv"
    )
    if len(stream_rows) != 11:
        raise ValueError(f"Expected 11 migration streams, got {len(stream_rows)}")
    streams: list[dict[str, Any]] = []
    for r in stream_rows:
        streams.append(
            {
                "region": str(r["migration_region"]),
                "n": int(float(r["n"])),
                "n_strict_islands": int(float(r["n_strict_islands"])),
                "founder_retention_mean": round(opt_num(r["founder_retention_mean"]), 6),
                "contact_mandarin_mean": round(opt_num(r["contact_mandarin_mean"]), 6),
                "contact_yue_mean": round(opt_num(r["contact_yue_gx_mean"]), 6),
                "contact_min_mean": round(opt_num(r["contact_min_mean"]), 6),
                "displacement_km_median": round(opt_num(r["displacement_km_median"]), 6),
                "dominant_homeland": str(r["dominant_inferred_homeland"]),
            }
        )

    return {
        "homelands": homelands,
        "attributions": attributions,
        "streams": streams,
    }


def build_diachrony(
    wp4_dir: Path,
    all_lang_by_slug: dict[str, dict[str, str]],
) -> dict[str, Any]:
    def point(
        slug: str,
        label_zh: str,
        label_en: str,
        year: int,
    ) -> dict[str, Any]:
        r = all_lang_by_slug.get(slug)
        if r is None:
            raise ValueError(f"Missing diachrony point slug in languages.csv: {slug}")
        return {
            "slug": slug,
            "label_zh": label_zh,
            "label_en": label_en,
            "year": year,
            "lat": round(float(r["Latitude"]), 6),
            "lon": round(float(r["Longitude"]), 6),
        }

    axes = [
        {
            "axis": "A1",
            "title_zh": "梅縣・嘉應 1900–2020",
            "title_en": "Meixian–Jiaying 1900–2020",
            "span_years": "1900–2020",
            "points": [
                point("mcp:1900梅惠", "1900 梅惠", "1900 Meihui", 1900),
                point("mcp:1926綜合", "1926 綜合", "1926 Zonghe", 1926),
                point("meixian-1995", "梅縣 1995", "Meixian 1995", 1995),
                point("meixian-2020", "梅縣 2020", "Meixian 2020", 2020),
            ],
            "summary_zh": (
                "梅縣／嘉應軸線以 1900 年梅惠、1926 年綜合、1995 年梅縣與 2020 年梅縣四個切面，"
                "重建 120 年間的語音演變。8 個時間跨度共檢驗 216 個變項；1900–2020 主跨度"
                "顯著檢出知莊章合流（+56.1 個百分點）、精知莊章舌尖化（+27.8）、全濁上歸陰平"
                "（+15.6）、-m 韻尾丟失（+10.3）與入聲塞音弱化（+8.2），而 -ŋ 前移為 -n"
                "（−18.8）亦達 Holm 校正顯著。"
            ),
            "summary_en": (
                "The Meixian–Jiaying trajectory reconstructs 120 years of sound change from four "
                "synchronic slices (1900 Meihui, 1926 Zonghe, 1995 and 2020 Meixian), covering "
                "216 tests across eight spans. On the primary 1900–2020 span, Holm-significant "
                "shifts include 知莊章 fronting/merger (+56.1 pp), apicalization (+27.8 pp), "
                "全濁上 merging into 陰平 (+15.6 pp), -m loss (+10.3 pp), stop-coda loss "
                "(+8.2 pp), and -ŋ > -n fronting (−18.8 pp)."
            ),
        },
        {
            "axis": "A2",
            "title_zh": "新安・惠陽・香港 1860–2024",
            "title_en": "Xin'an–Huiyang–Hong Kong 1860–2024",
            "span_years": "1860–2024",
            "points": [
                point("mcp:1860新安", "1860 新安", "1860 Xin'an", 1860),
                point("huiyang-1987", "惠陽 1987", "Huiyang 1987", 1987),
                point("shenzhen-baoan", "深圳寶安 2004", "Shenzhen Bao'an 2004", 2004),
                point("hongkong-newterritories", "香港新界 2020", "Hong Kong NT 2020", 2020),
                point("huiyang-danshui", "惠陽淡水 2024", "Huiyang Danshui 2024", 2024),
            ],
            "summary_zh": (
                "東江—珠江口軸線自 1860 年新安《馬太傳福音書客家俗話》延伸至 1987 年惠陽、"
                "2004 年深圳寶安、2020 年香港新界與 2024 年惠陽淡水，跨 166 年、8 個跨度共 216 "
                "項檢驗，其中 16 項達 Holm 顯著（12 項屬 primary span）。寶安／香港／淡水主跨度"
                "常見知莊章合流（+69.8 至 +73.3 個百分點）、寶安流攝一等元音高化（+100.0）、"
                "全濁去歸去（+76.2）與歸上（+78.6）；惠陽 1987 則見泥來合流（−71.4）與"
                "介音 i 弱化（−13.0）。"
            ),
            "summary_en": (
                "The East River–Pearl River axis runs from the 1860 Xin'an Gospel text through "
                "Huiyang 1987, Shenzhen Bao'an 2004, Hong Kong New Territories 2020 and Huiyang "
                "Danshui 2024: 166 years, eight spans and 216 tests, of which 16 are Holm-significant "
                "(12 in primary spans). Across Bao'an, Hong Kong and Danshui, 知莊章 fronting leads "
                "(+69.8 to +73.3 pp); Bao'an adds 流攝一等 raising (+100.0 pp), 全濁去 merging "
                "into tone 5 (+76.2 pp) and tone 3 (+78.6 pp), while Huiyang 1987 shows n > l "
                "(−71.4 pp) and medial-i reduction (−13.0 pp)."
            ),
        },
        {
            "axis": "A3",
            "title_zh": "汀州・長汀 1919–2023",
            "title_en": "Tingzhou–Changting 1919–2023",
            "span_years": "1919–2023",
            "points": [
                point("mcp:1919汀州", "1919 汀州", "1919 Tingzhou", 1919),
                point("changting", "長汀 2023", "Changting 2023", 2023),
            ],
            "summary_zh": (
                "汀州—長汀軸線比較 1919 年汀州《馬太福音》與 2023 年周存《長汀話詞典》，"
                "104 年間單一跨度共 27 項變項，其中 4 項達 Holm 顯著：見溪羣細音顎化"
                "（+78.2 個百分點）、-n 韻尾後移為 -ŋ（+43.2）、-m 韻尾後移為 -ŋ（+25.5）"
                "與入聲調類向舒聲重組（+16.0）。"
            ),
            "summary_en": (
                "The Tingzhou–Changting axis compares the 1919 Tingzhou Gospel of Matthew with "
                "the 2023 Changting dictionary of Zhou Cun across 104 years. Of 27 tests in the "
                "single span, four are Holm-significant: palatalization of velar initials before "
                "front vowels (+78.2 pp), -n > -ŋ velar merger (+43.2 pp), -m > -ŋ merger "
                "(+25.5 pp), and entering-tone redistribution into open tones (+16.0 pp)."
            ),
        },
    ]

    shift_rows = read_tsv(
        wp4_dir / "e3" / "diachronic_changes_all_axes.tsv"
    )
    if len(shift_rows) != 459:
        raise ValueError(f"Expected 459 diachronic shifts, got {len(shift_rows)}")
    shifts: list[dict[str, Any]] = []
    for r in shift_rows:
        shifts.append(
            {
                "axis": str(r["axis"]),
                "span_id": str(r["span_id"]),
                "span_label": str(r["span_label"]),
                "year1": int(float(r["year1"])),
                "year2": int(float(r["year2"])),
                "primary_span": parse_bool(r["primary_span"]),
                "variable": str(r["variable"]),
                "variable_label": str(r["variable_label"]),
                "family": str(r["family"]),
                "n_chars": int(float(r["n_chars"])),
                "old_rate": float(r["old_rate"]),
                "new_rate": float(r["new_rate"]),
                "delta_pp": float(r["delta_pp"]),
                "old_ci": [float(r["old_rate_ci_low"]), float(r["old_rate_ci_high"])],
                "new_ci": [float(r["new_rate_ci_low"]), float(r["new_rate_ci_high"])],
                "holm_q": opt_float(r["holm_q"]),
                "sig_holm": parse_bool(r["sig_holm"]),
                "transcription_sensitive": parse_bool(r["transcription_sensitive"]),
                "n_innovated": int(float(r["n_innovated"])),
                "n_reverted": int(float(r["n_reverted"])),
            }
        )

    example_rows = read_tsv(
        wp4_dir / "e3" / "changed_char_examples.tsv"
    )
    if len(example_rows) != 70:
        raise ValueError(f"Expected 70 changed-char examples, got {len(example_rows)}")
    examples: list[dict[str, Any]] = []
    for r in example_rows:
        examples.append(
            {
                "char": str(r["char"]),
                "axis": str(r["axis"]),
                "variable": str(r["variable"]),
                "old_bipa": str(r["old_bipa"]),
                "new_bipa": str(r["new_bipa"]),
                "hakka_freq": opt_float(r["hakka_freq"]),
                "mc_pos": str(r["mc_pos"]),
            }
        )

    diffusion_rows = read_tsv(
        wp4_dir / "e3" / "lexical_diffusion_regressions.tsv"
    )
    diffusion: list[dict[str, Any]] = []
    for r in diffusion_rows:
        diffusion.append(
            {
                "axis": str(r["axis"]),
                "span_id": str(r["span_id"]),
                "variable": str(r["variable"]),
                "n_chars": int(float(r["n_obs"])),
                "beta_freq": opt_float(r["beta_freq"]),
                "p_value": opt_float(r["p_freq"]),
                "direction": str(r["direction"]),
            }
        )

    return {
        "axes": axes,
        "shifts": shifts,
        "examples": examples,
        "diffusion": diffusion,
    }


def _canonicalize_q2_reflex(reflex: str) -> str:
    parts = str(reflex).split("|")
    if len(parts) == 5 and parts[2] == "ɔ":
        parts[2] = "o"
    return "|".join(parts)


def load_q2_substratum_groups(
    scores_path: Path,
) -> tuple[dict[tuple[str, str], set[str]], dict[tuple[str, str], set[str]]]:
    """Stream the E4 score table and collect Q2 groups by (char, reflex)."""
    ids: dict[tuple[str, str], set[str]] = defaultdict(set)
    names: dict[tuple[str, str], set[str]] = defaultdict(set)
    with gzip.open(scores_path, "rt", encoding="utf-8", newline="") as fh:
        reader = csv.reader(fh, delimiter="\t")
        header = next(reader)
        idx = {name: i for i, name in enumerate(header)}
        i_char = idx["char"]
        i_onset = idx["onset"]
        i_rhyme = idx["rhyme"]
        i_tone = idx["tone"]
        i_quad = idx["quadrant"]
        i_id = idx["Language_ID"]
        i_name = idx["dialect_name"]
        for row in reader:
            if row[i_quad] != "Q2_SUBSTRATUM_OR_PANHAKKA_IRREGULAR":
                continue
            key = (
                row[i_char],
                _canonicalize_q2_reflex(
                    f"{row[i_onset]}|{row[i_rhyme]}|{row[i_tone]}"
                ),
            )
            ids[key].add(row[i_id])
            names[key].add(row[i_name])
    return ids, names


def build_surprisal(
    wp4_dir: Path,
    scores_path: Path,
    id2slug: dict[str, str],
    dialect_slugs: list[str],
    dialect_slug_set: set[str],
) -> dict[str, Any]:
    qa_rows_raw = read_tsv(
        wp4_dir / "e4" / "mcpdict_qa_verified_pr.tsv"
    )
    if len(qa_rows_raw) != 189:
        raise ValueError(f"Expected 189 QA rows, got {len(qa_rows_raw)}")
    qa_rows: list[dict[str, Any]] = []
    for r in qa_rows_raw:
        slug = str(r["dialect_slug"])
        if slug not in dialect_slug_set:
            raise ValueError(f"QA row slug not in dialects: {slug}")
        qa_rows.append(
            {
                "candidate_id": str(r["candidate_id"]),
                "dialect_slug": slug,
                "tsv_file": str(r["tsv_file"]),
                "line_no": int(float(r["line_no"])),
                "char": str(r["char"]),
                "raw_cell": str(r["raw_cell"]),
                "bug_category": str(r["bug_category"]),
                "evidence_summary": str(r["evidence_summary"]),
                "suggested_fix": str(r["suggested_fix"]),
                "confidence": str(r["confidence"]),
            }
        )

    sub_raw = read_tsv(
        wp4_dir / "e4" / "substratum_candidates.tsv"
    )
    if len(sub_raw) != 150:
        raise ValueError(f"Expected 150 substratum candidates, got {len(sub_raw)}")
    q2_ids, q2_names = load_q2_substratum_groups(scores_path)

    substratum: list[dict[str, Any]] = []
    for r in sub_raw:
        key = (str(r["char"]), str(r["shared_irregular_reflex"]))
        ids = q2_ids.get(key)
        if not ids:
            raise ValueError(f"Missing Q2 dialect group for substratum row {r['rank']} {key}")
        n_dialects = int(float(r["n_dialects_sharing_irregular"]))
        if len(ids) != n_dialects:
            raise ValueError(
                f"Substratum group size mismatch for {key}: {len(ids)} != {n_dialects}"
            )
        first_names = [
            tok.strip()
            for tok in str(r["dialects"]).replace(" ...", "").split(", ")
            if tok.strip()
        ]
        available_names = q2_names.get(key, set())
        missing_names = [nm for nm in first_names if nm not in available_names]
        if missing_names:
            raise ValueError(f"Unresolved substratum names for {key}: {missing_names[:3]}")
        slugs = sorted(id2slug[lang_id] for lang_id in ids)
        if any(slug not in dialect_slug_set for slug in slugs):
            raise ValueError(f"Substratum slug missing from dialects for {key}")
        stratum = str(r.get("stratum") or "native")
        if stratum not in {
            "native",
            "mandarin_modern",
            "mandarin_historical",
            "mandarin_unattested_hist",
        }:
            raise ValueError(f"Unexpected Q2 stratum {stratum!r} at rank {r['rank']}")
        substratum.append(
            {
                "rank": int(float(r["rank"])),
                "char": str(r["char"]),
                "mc_pos": str(r["mc_pos"]),
                "n_dialects": n_dialects,
                "shared_reflex": str(r["shared_irregular_reflex"]),
                "mc_expected": str(r["regular_mc_expected"]),
                "mean_mc_surp": float(r["mean_mc_surp"]),
                "mean_peer_surp": float(r["mean_peer_surp"]),
                "global_share": float(r["reflex_global_share"]),
                "dialect_slugs": slugs,
                "example_ipa": str(r["example_raw_ipa"]),
                "stratum": stratum,
                "mandarin_pinyin": str(r.get("mandarin_pinyin") or ""),
                "diff_dims": str(r.get("diff_dims") or ""),
                "mandarin_match_dims": str(r.get("mandarin_match_dims") or ""),
                "hist_1860_1926_ipa": str(r.get("hist_1860_1926_ipa") or ""),
                "hist_char_attested": parse_bool(r.get("hist_char_attested", "1")),
                "hist_attested_irregular": parse_bool(r.get("hist_attested_irregular", "0")),
            }
        )

    top_raw = read_tsv(
        wp4_dir / "e4" / "top500_surprisal_audit.tsv"
    )
    if len(top_raw) != 500:
        raise ValueError(f"Expected 500 top-500 audit rows, got {len(top_raw)}")
    top500: list[dict[str, Any]] = []
    for r in top_raw:
        slug = str(r["dialect_slug"])
        if slug not in dialect_slug_set:
            raise ValueError(f"Top500 slug not in dialects: {slug}")
        top500.append(
            {
                "rank": int(float(r["rank"])),
                "dialect_slug": slug,
                "dialect_name": str(r["dialect_name"]),
                "tier_label": str(r["tier_label"]),
                "char": str(r["char"]),
                "raw_ipa": str(r["raw_ipa"]),
                "mc_pos": str(r["mc_pos"]),
                "surp_mc": float(r["surp_mc_total"]),
                "surp_peer": float(r["surp_peer_total"]),
                "surp_comb": float(r["surp_comb_total"]),
                "peer_agreement": float(r["peer_agreement"]),
                "consensus_ipa": str(r["consensus_raw_ipa"]),
                "observed_syllable": str(r["observed_syllable"]),
                "mc_expected_syllable": str(r["mc_expected_syllable"]),
                "quadrant": str(r["quadrant"]),
                "subtype": str(r["taxonomy_subtype"]),
                "evidence": str(r["evidence"]),
            }
        )

    dialect_qa_counts: dict[str, int] = {slug: 0 for slug in dialect_slugs}
    for row in qa_rows:
        dialect_qa_counts[row["dialect_slug"]] += 1
    dialect_substratum_counts: dict[str, int] = {slug: 0 for slug in dialect_slugs}
    for row in substratum:
        for slug in row["dialect_slugs"]:
            dialect_substratum_counts[slug] += 1

    return {
        "qa_rows": qa_rows,
        "substratum": substratum,
        "top500": top500,
        "dialect_qa_counts": dialect_qa_counts,
        "dialect_substratum_counts": dialect_substratum_counts,
    }


def main(argv: Iterable[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build HakkaAtlas static JSON bundle")
    parser.add_argument("--cldf-dir", default="../hakka-cldf", help="Path to hakka-cldf repo")
    parser.add_argument(
        "--wp4-dir",
        default=None,
        help="Optional path to WP4 data directory (defaults to --cldf-dir/data/wp4)",
    )
    parser.add_argument(
        "--sqlite-path",
        default="../hakka/python/src/pyhakka/data/hakka.sqlite3",
        help="Path to hakka.sqlite3",
    )
    parser.add_argument("--out-dir", default="public/data", help="Output directory")
    parser.add_argument(
        "--e4-scores",
        default=None,
        help="Optional path to E4 surprisal_scores_229.tsv.gz (defaults under --cldf-dir)",
    )
    args = parser.parse_args(list(argv) if argv is not None else None)

    cldf_dir = resolve_path(args.cldf_dir)
    wp4_dir = (
        resolve_path(args.wp4_dir)
        if args.wp4_dir
        else cldf_dir / "data" / "wp4"
    )
    sqlite_path = resolve_path(args.sqlite_path)
    out_dir = resolve_path(args.out_dir)
    scores_path = (
        resolve_path(args.e4_scores)
        if args.e4_scores
        else cldf_dir / "work" / "wp4_exp" / "e4_surprisal" / "surprisal_scores_229.tsv.gz"
    )
    if not cldf_dir.is_dir():
        raise SystemExit(f"CLDF directory not found: {args.cldf_dir}")
    if not wp4_dir.is_dir():
        raise SystemExit(f"WP4 data directory not found: {args.wp4_dir or wp4_dir}")
    if not sqlite_path.is_file():
        raise SystemExit(f"SQLite database not found: {args.sqlite_path}")
    if not scores_path.is_file():
        raise SystemExit(f"E4 scores table not found: {args.e4_scores or scores_path}")

    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "chars").mkdir(parents=True, exist_ok=True)

    base_lang, lang_by_slug = load_languages_base(cldf_dir)
    id2slug = {r["ID"]: r["Original_Slug"] for r in base_lang}
    all_lang_rows = read_csv(cldf_dir / "cldf" / "wordlist" / "languages.csv")
    all_lang_by_slug = {r["Original_Slug"]: r for r in all_lang_rows}

    con = sqlite3.connect(str(sqlite_path))
    try:
        con.row_factory = sqlite3.Row
        dialect_slugs = [
            str(r["slug"])
            for r in con.execute(
                "SELECT slug, tier, id FROM dialects"
            ).fetchall()
        ]
        dialect_slug_set = set(dialect_slugs)
        if len(dialect_slugs) != 229:
            raise ValueError(f"Expected 229 sqlite dialects, got {len(dialect_slugs)}")

        modern_slugs = {
            r["Original_Slug"]
            for r in base_lang
            if r["Is_Historical"] == "0"
        }
        if len(modern_slugs) != 225:
            raise ValueError(f"Expected 225 modern dialects, got {len(modern_slugs)}")

        # Delta scores (225 modern)
        delta_rows = read_tsv(
            wp4_dir / "e1" / "delta_scores_225.tsv"
        )
        delta_by_slug: dict[str, dict[str, Any]] = {}
        for r in delta_rows:
            slug = id2slug[str(r["lect_id"])]
            delta_by_slug[slug] = {
                "delta_clad": opt_float(r["delta_clad"]),
                "q_clad": opt_float(r["q_clad"]),
                "delta_phon": opt_float(r["delta_phon"]),
                "q_phon": opt_float(r["q_phon"]),
            }
        if len(delta_by_slug) != 225:
            raise ValueError(f"Expected 225 delta-score rows, got {len(delta_by_slug)}")

        # Distances + MDS
        distances, mds_clad_by_slug, mds_phon_by_slug = build_distances(
            wp4_dir, id2slug, modern_slugs
        )

        # Dialects
        dialects = load_dialects(
            con, lang_by_slug, delta_by_slug, mds_clad_by_slug, mds_phon_by_slug
        )
        if len(dialects) != 229:
            raise ValueError(f"Expected 229 dialect records, got {len(dialects)}")

        # MC features & values
        mc_features = build_mc_features(cldf_dir)
        feature_order = [f["id"] for f in mc_features]
        dialect_order = [d["slug"] for d in dialects]
        mc_values = build_mc_values(con, feature_order, dialect_order)

        # Character shards
        (
            chars_meta,
            featured,
            total_chars,
            total_readings,
            total_hpp_filled,
            total_hpp_derived,
        ) = build_char_shards(con, out_dir)
        simp_rows = con.execute("SELECT simp, trad FROM simp_trad").fetchall()
        if len(simp_rows) != 3316:
            raise ValueError(f"Expected 3316 simp_trad pairs, got {len(simp_rows)}")
        trad_by_simp: dict[str, list[str]] = defaultdict(list)
        for simp_raw, trad_raw in simp_rows:
            simp = str(simp_raw)
            trad = str(trad_raw)
            if trad not in trad_by_simp[simp]:
                trad_by_simp[simp].append(trad)
        # The SQLite table has 3,316 variant pairs but only 3,178 distinct
        # Simplified keys.  Contract type is Record<string, string>, so retain
        # one canonical Traditional form per Simplified char, preferring a form
        # present in the character shards and with the widest attested cover.
        simp_to_trad: dict[str, str] = {}
        for simp in sorted(trad_by_simp):
            candidates = trad_by_simp[simp]
            candidates.sort(
                key=lambda tr: (
                    0 if tr in chars_meta else 1,
                    -int(chars_meta[tr][1]) if tr in chars_meta else 0,
                    tr,
                )
            )
            simp_to_trad[simp] = candidates[0]
        for f in FEATURED_CHARS:
            if f["char"] not in chars_meta:
                raise ValueError(f"Featured char missing from shards: {f['char']}")
        corr = {r[0]: r[1] for r in con.execute("SELECT slug, tier FROM dialects")}
        if any(str(s).startswith("ty_") or str(t) == "tongyong" for s, t in corr.items()):
            raise ValueError("Restricted tongyong entries leaked into dialects")

        islands = build_islands(wp4_dir, lang_by_slug, id2slug, dialect_slug_set)
        diachrony = build_diachrony(wp4_dir, all_lang_by_slug)
        surprisal = build_surprisal(
            wp4_dir,
            scores_path,
            id2slug,
            dialect_order,
            dialect_slug_set,
        )
    finally:
        con.close()

    manifest = {
        "version": "0.1.0",
        "dialects_total": len(dialects),
        "dialects_modern": sum(1 for d in dialects if not d["is_historical"]),
        "dialects_historical": sum(1 for d in dialects if d["is_historical"]),
        "mc_features_total": len(mc_features),
        "char_count_total": len(chars_meta),
        "char_shards": 128,
        "island_attributions": len(islands["attributions"]),
        "diachronic_tests": len(diachrony["shifts"]),
        "qa_anomalies": len(surprisal["qa_rows"]),
        "substratum_candidates": len(surprisal["substratum"]),
        "surprisal_audit_rows": len(surprisal["top500"]),
    }

    char_index = {
        "shards": 128,
        "featured": featured,
        "chars": chars_meta,
        "simp_to_trad": simp_to_trad,
    }

    outputs = [
        ("atlas_manifest.json", manifest),
        ("dialects.json", dialects),
        ("char_index.json", char_index),
        ("mc_features.json", mc_features),
        ("mc_values.json", mc_values),
        ("distances.json", distances),
        ("islands.json", islands),
        ("diachrony.json", diachrony),
        ("surprisal.json", surprisal),
    ]
    sizes: dict[str, int] = {}
    for name, obj in outputs:
        sizes[name] = write_json(out_dir / name, obj)
    # Reverse lookups are derived from the freshly written char shards +
    # char_index.json, so they stay in step with the main bundle.
    sizes.update(write_lookup_indexes(out_dir))

    shard_bytes = 0
    for i in range(128):
        p = out_dir / "chars" / f"{i:02x}.json"
        shard_bytes += p.stat().st_size
    total_bytes = sum(sizes.values()) + shard_bytes

    print("HakkaAtlas static data built successfully")
    print(f"  output: {out_dir.relative_to(ROOT) if out_dir.is_relative_to(ROOT) else out_dir}")
    print(f"  dialects: {len(dialects)} (modern {manifest['dialects_modern']}, historical {manifest['dialects_historical']})")
    print(
        f"  characters: {total_chars} distinct, {total_readings} readings across 128 shards "
        f"(H++ coverage: {total_hpp_filled}/{total_readings} = "
        f"{total_hpp_filled / total_readings * 100:.3f}%, PyHakka-derived: {total_hpp_derived})"
    )
    print(f"  MC features: {len(mc_features)} x {len(dialect_order)} dialects = {len(mc_features) * len(dialect_order)} values")
    print(f"  islands: {len(islands['homelands'])} homelands, {len(islands['attributions'])} attributions, {len(islands['streams'])} streams")
    print(f"  diachrony: {len(diachrony['shifts'])} shifts, {len(diachrony['examples'])} examples, {len(diachrony['diffusion'])} diffusion rows")
    print(f"  surprisal: {len(surprisal['qa_rows'])} QA, {len(surprisal['substratum'])} substratum, {len(surprisal['top500'])} top500")
    for name, size in sizes.items():
        print(f"    {name}: {size:,} bytes")
    print(f"    chars/*.json: {shard_bytes:,} bytes (128 files)")
    print(f"  TOTAL: {total_bytes:,} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
