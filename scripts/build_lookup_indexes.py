#!/usr/bin/env python3
"""Build compact reverse-lookup indexes from the generated character shards.

The atlas UI already supports 字 → 音.  These two indexes make the inverse
queries cheap without loading all 128 char shards in the browser:

* ``mc_lookup.json`` — character → Middle Chinese positions (with rhyme facet)
  for the 中古地位查字 lookup.
* ``sound_lookup.json`` — dialect → syllable group → characters, for the
  single-dialect 同音字 lookup.  Each group is
  ``[hpp, ipa, onset, rhyme, coda, tone, "字|字|…"]``.

Run directly after ``build_atlas_data.py`` (which also calls it automatically):
    python3 scripts/build_lookup_indexes.py --data-dir public/data
"""

from __future__ import annotations

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent

# mc_pos always reads like 疑開三C魚平 / 透開四先上 / 明三B真平.
# Group 1 is the MC rhyme, after initial + (optional 開/合) + division +
# (optional A/B/C) and before the tone.
_MC_RHYME_RE = re.compile(r"^.(?:開|合)?[一二三四][ABC]?(.+?)[平上去入]$")


def _write_json(path: Path, obj: Any) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    path.write_text(text, encoding="utf-8")
    return len(text.encode("utf-8"))


def extract_mc_rhyme(mc_pos: str) -> str:
    match = _MC_RHYME_RE.match(mc_pos)
    if not match:
        raise ValueError(f"Cannot extract rhyme from MC position {mc_pos!r}")
    return match.group(1)


def build_mc_lookup(shards: dict[str, dict[str, Any]]) -> dict[str, Any]:
    """Return {"chars": {char: [MCPosSummary + rhyme, ...]}}."""
    chars: dict[str, list[dict[str, str]]] = {}
    for shard in shards.values():
        for ch, entry in shard.items():
            mc = entry.get("mc") or []
            if not mc:
                continue
            positions: list[dict[str, str]] = []
            for pos in mc:
                rhyme = extract_mc_rhyme(pos["mc_pos"])
                positions.append(
                    {
                        "mc_pos": pos["mc_pos"],
                        "initial": pos["initial"],
                        "voicing": pos["voicing"],
                        "she": pos["she"],
                        "division": pos["division"],
                        "kaihe": pos["kaihe"],
                        "tone": pos["tone"],
                        "rhyme": rhyme,
                    }
                )
            chars[ch] = positions
    return {"chars": chars}


def build_sound_lookup(
    shards: dict[str, dict[str, Any]],
    coverage: dict[str, int],
) -> dict[str, Any]:
    """Return {"dialects": {slug: [[hpp, ipa, onset, rhyme, coda, tone, chars], ...]}}."""
    grouped: dict[str, dict[tuple[str, str, str, str, str, str], list[str]]] = defaultdict(
        lambda: defaultdict(list)
    )
    for shard in shards.values():
        for ch, entry in shard.items():
            for slug, readings in entry.get("r", {}).items():
                for reading in readings:
                    key = tuple(reading[:6])
                    bucket = grouped[slug][key]
                    if not bucket or bucket[-1] != ch:
                        bucket.append(ch)

    dialects: dict[str, list[list[str]]] = {}
    for slug in sorted(grouped):
        groups: list[list[str]] = []
        for key, chars in grouped[slug].items():
            ordered = sorted(dict.fromkeys(chars), key=lambda c: (-coverage.get(c, 0), c))
            groups.append([*key, "|".join(ordered)])
        # Stable, useful order: more homophones first, then reading text.
        groups.sort(key=lambda g: (-len(g[6].split("|")), g[0], g[1]))
        dialects[slug] = groups
    return {"dialects": dialects}


def build_lookup_indexes(data_dir: Path) -> dict[str, int]:
    """Read ``chars/*.json`` + ``char_index.json`` and write both lookup files."""
    data_dir = Path(data_dir)
    shard_dir = data_dir / "chars"
    shards: dict[str, dict[str, Any]] = {}
    for i in range(128):
        path = shard_dir / f"{i:02x}.json"
        shards[path.stem] = json.loads(path.read_text(encoding="utf-8"))

    char_index = json.loads((data_dir / "char_index.json").read_text(encoding="utf-8"))
    coverage = {ch: int(meta[1]) for ch, meta in char_index["chars"].items()}

    mc_lookup = build_mc_lookup(shards)
    sound_lookup = build_sound_lookup(shards, coverage)

    sizes = {
        "mc_lookup.json": _write_json(data_dir / "mc_lookup.json", mc_lookup),
        "sound_lookup.json": _write_json(data_dir / "sound_lookup.json", sound_lookup),
    }
    print(
        "  lookups: "
        f"{len(mc_lookup['chars'])} MC-labelled chars, "
        f"{sum(len(v) for v in sound_lookup['dialects'].values())} syllable groups"
    )
    return sizes


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build HakkaAtlas lookup indexes")
    parser.add_argument("--data-dir", default=str(ROOT / "public" / "data"))
    args = parser.parse_args(argv)
    build_lookup_indexes(Path(args.data_dir))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
