"""Cliopatria source, exact polity selectors and civil chronology."""

import hashlib
import json
import tomllib
import urllib.request
import zipfile
from dataclasses import dataclass
from pathlib import Path

from shapely.geometry import shape

ROOT = Path(__file__).resolve().parent
ARCHIVE = ROOT / "data/cliopatria.geojson.zip"
URL = (
    "https://raw.githubusercontent.com/Seshat-Global-History-Databank/"
    "cliopatria/v0.2.2/cliopatria.geojson.zip"
)
SHA256 = "20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003"
CREDIT = (
    "Adapted from Cliopatria v0.2.2, Bennett et al., Seshat Global History "
    "Databank, https://doi.org/10.1038/s41597-025-04516-9, CC BY 4.0 "
    "https://creativecommons.org/licenses/by/4.0/ . Projected, grouped, "
    "interpolated, rasterised and meshed. See build settings for modifications."
)


def fetch():
    ARCHIVE.parent.mkdir(exist_ok=True)
    if not ARCHIVE.exists():
        with urllib.request.urlopen(URL, timeout=120) as response:
            raw = response.read()
        if hashlib.sha256(raw).hexdigest() != SHA256:
            raise ValueError("Unexpected archive checksum")
        ARCHIVE.write_bytes(raw)
    with ARCHIVE.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != SHA256:
            raise ValueError(f"Incorrect Cliopatria version or damaged file: {ARCHIVE}")


def records(members=None):
    """Stream the pinned release, which stores one feature per line."""
    fetch()
    decoder = json.JSONDecoder()
    with zipfile.ZipFile(ARCHIVE) as z, z.open("cliopatria.geojson") as file:
        for line in file:
            if not line.startswith(b'{ "type": "Feature",'):
                continue
            props = decoder.raw_decode(line.split(b'"properties": ', 1)[1].decode())[0]
            if props["Type"] == "POLITY" and (members is None or props["Name"] in members):
                geometry = (
                    None
                    if members is None
                    else shape(json.loads(line.strip().rstrip(b","))["geometry"])
                )
                yield props, geometry


def catalog(query):
    entries = {}
    for props, _ in records():
        name = props["Name"]
        if query.casefold() in name.casefold():
            entries.setdefault(name, []).append(props)
    for name, rows in sorted(entries.items()):
        print(
            name,
            min(r["FromYear"] for r in rows),
            max(r["ToYear"] for r in rows),
            f"{len(rows)} records",
            ", ".join(sorted({r["Wikidata"] for r in rows})),
            sep=" | ",
        )


def tick(year):
    if year == 0:
        raise ValueError("Use -1 for 1 BC or 1 for AD 1, never year zero")
    return year + (year < 0)


def civil(t):
    return t - (t <= 0)


def group(key, path=ROOT / "groups.toml"):
    return tomllib.loads(path.read_text()).get(key, {"members": [key]})


@dataclass
class Frame:
    first: int  # consecutive time ticks, inclusive
    last: int
    indices: tuple


def timeline(rows, config):
    missing = set(config["members"]) - {p["Name"] for p, _ in rows}
    if missing or not rows:
        raise ValueError(f"Unknown or empty selection {missing}. Check the catalog.")
    # The release sometimes uses zero as an interval boundary. Omit it.
    spans = [(tick(p["FromYear"] or 1), tick(p["ToYear"] or -1)) for p, _ in rows]
    lo, hi = min(a for a, b in spans), max(b for a, b in spans)
    first = tick(config.get("start", civil(lo)))
    last = tick(config.get("end", civil(hi)))
    if (
        first > last
        or first < lo - config.get("extend_first", 0)
        or last > hi + config.get("extend_last", 0)
    ):
        raise ValueError("Dates fall outside the selected data or are reversed")
    frames = []
    for t in range(first, last + 1):
        target = min(hi, max(lo, t))
        active = tuple(i for i, (a, b) in enumerate(spans) if a <= target <= b)
        if frames and frames[-1].indices == active:
            frames[-1].last = t
        else:
            frames.append(Frame(t, t, active))
    return frames
