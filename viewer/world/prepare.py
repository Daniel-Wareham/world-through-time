"""Compile Cliopatria into shared polygon rings for the offline atlas."""

import gzip
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely as sh

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(HERE.parent))

from projections import EQUAL, EXTENTS, Projection, polygons

import atlas
from build import coastline

VERSION = 3
OUTPUT = ROOT / "build/world-data.json.gz"


def output(name):
    return OUTPUT if name == "earth" else OUTPUT.with_name(f"world-{name}.json.gz")


def encode(g):
    # Integer coordinates in 1/100 km. Exterior CCW, holes CW for positive fill.
    g = sh.orient_polygons(g)
    return tuple(
        tuple(np.rint(np.asarray(r.coords)[:-1] * 100).astype(int).ravel().tolist())
        for r in sh.get_rings(g)
    )


def build(name="earth"):
    projection = Projection(name)
    destination = output(name)
    print("Preparing", name, flush=True)
    names = sorted(
        {p["Name"] for p, _ in atlas.records()},
        key=lambda x: (x.strip("()").casefold(), x),
    )
    by_name = {name: i for i, name in enumerate(names)}
    rows = []
    parts = {}
    overview = {}
    cache = {}
    stats = defaultdict(int)

    def outlines(geo):
        ids, simple = [], []
        for g in polygons(geo):
            key = g.wkb
            if key not in cache:
                shapes = []
                for poly in projection.pieces(g):
                    if poly.bounds[2] - poly.bounds[0] > 31000:
                        stats["broad polygons"] += 1
                    fine = sh.set_precision(poly.simplify(4), 0.01)
                    for piece in polygons(fine):
                        rings = encode(piece)
                        pid = parts.setdefault(rings, len(parts))
                        outline = max(
                            polygons(sh.set_precision(piece.simplify(32), 0.01)),
                            key=lambda v: v.area,
                            default=piece,
                        )
                        coarse = encode(outline)
                        cid = overview.setdefault(coarse, len(overview))
                        shapes.append((pid, cid, piece.area))
                cache[key] = shapes
            for pid, cid, area in cache[key]:
                ids.append(pid)
                simple.append((cid, area))
        if not ids:
            raise ValueError("No surviving geometry")
        # All records retain at least their largest fragment in the far view.
        main = max(simple, key=lambda pair: pair[1])[0]
        visible = [cid for cid, area in simple if area >= 800 or cid == main]
        return ids, visible

    # 1279–1293 only has pan-Mongol records. Partition them in geographic
    # space so the same early Yuan estimate works in every projection.
    transitions = {}
    for p, geo in atlas.records(by_name):
        first, last = atlas.tick(p["FromYear"] or 1), atlas.tick(p["ToYear"] or -1)
        if first > last:
            raise ValueError(p["Name"])
        if (p["Name"] == "Mongol Empire" and first in (1279, 1285)) or (
            p["Name"] == "Yuan Dynasty" and first == 1294
        ):
            transitions[first] = (len(rows), sh.make_valid(geo))
        ids, visible = outlines(geo)
        rows.append(
            [
                by_name[p["Name"]],
                first,
                last,
                ids,
                visible,
                round(p["Area"]),
                p["Wikidata"],
            ]
        )
        if len(rows) % 2000 == 0:
            print(len(rows), len(parts), flush=True)
    # Match the chronology of the two original print examples.
    rome = atlas.group("rome")
    earliest = min(
        (r for r in rows if names[r[0]] == rome["members"][0]), key=lambda r: r[1]
    )
    latest = max(
        (r for r in rows if names[r[0]] == rome["members"][-1]), key=lambda r: r[2]
    )
    earliest[1] = atlas.tick(rome["start"])
    latest[2] = atlas.tick(rome["end"])
    carthage = atlas.group("carthage")
    latest = max(
        (r for r in rows if names[r[0]] in carthage["members"]), key=lambda r: r[2]
    )
    latest[2] = atlas.tick(carthage["end"])
    if (
        len(names) != 1594
        or len(rows) != 12869
        or min(r[1] for r in rows) != -3399
        or max(r[2] for r in rows) != 2024
    ):
        raise ValueError("Unexpected archive coverage")
    yuan = []
    mask = transitions[1294][1]
    for start in (1279, 1285):
        index, mongol = transitions[start]
        inside = sh.intersection(mongol, mask)
        outside = sh.difference(mongol, mask)
        # Apportion the source area using Equal Earth, independent of the display projection.
        share = (
            sh.transform(inside, EQUAL.transform, interleaved=False).area
            / sh.transform(mongol, EQUAL.transform, interleaved=False).area
        )
        yuan.append(
            [
                index,
                *outlines(inside),
                *outlines(outside),
                round(rows[index][5] * share),
            ]
        )
    land = []
    for piece in polygons(coastline()):
        for poly in projection.pieces(piece):
            if poly.area > 500:
                land.extend(encode(c) for c in polygons(poly.simplify(10)))
    grids = projection.grid()
    out = {
        "version": VERSION,
        "projection": name,
        "extent": EXTENTS[name],
        "names": names,
        "rows": rows,
        "yuan": yuan,
        "parts": list(parts),
        "coarse": list(overview),
        "land": land,
        "grid": grids,
    }
    destination.parent.mkdir(exist_ok=True)
    payload = json.dumps(out, ensure_ascii=False, separators=(",", ":")).encode()
    destination.write_bytes(gzip.compress(payload, compresslevel=6, mtime=0))
    print(
        len(names),
        len(rows),
        len(parts),
        len(overview),
        len(payload),
        destination.stat().st_size,
        stats,
    )
    print(
        "Overview vertices",
        sum(len(r) // 2 for row in rows for j in row[4] for r in out["coarse"][j]),
    )
    print(
        "Fine vertices",
        sum(len(r) // 2 for row in rows for j in row[3] for r in out["parts"][j]),
    )


if __name__ == "__main__":
    for target in sys.argv[1:] or EXTENTS:
        build(target)
