"""Package print meshes and their metadata in a self-contained offline viewer."""

import argparse
import base64
import gzip
import hashlib
import json
import subprocess
import sys
import urllib.request
from pathlib import Path

import numpy as np
import pyproj
import shapely
import trimesh

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT))
from atlas import tick

LAND = ROOT / "data/ne_50m_land.geojson"
SOURCE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_land.geojson"
DIGEST = "e874b27a51d146452be360cafb3cc50c86001074a67d534113e6534682f9826b"


def coastline():
    raw = (
        LAND.read_bytes()
        if LAND.exists()
        else urllib.request.urlopen(SOURCE, timeout=60).read()
    )
    if hashlib.sha256(raw).hexdigest() != DIGEST:
        raise ValueError("Unexpected Natural Earth land file")
    if not LAND.exists():
        LAND.write_bytes(raw)
    return shapely.from_geojson(raw)


def areas(mesh, heights):
    """A horizontal cross-section equals the signed XY projection of the faces above it."""
    tri = mesh.triangles
    u, v = tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]
    signed = (u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]) / 2
    a, b, c = np.sort(tri[:, :, 2], axis=1).T
    # First accumulate the contribution of completely uncut faces via a prefix sum.
    start = heights.searchsorted(a, side="right")
    stop = heights.searchsorted(c, side="right")
    sums = np.bincount(start, weights=signed, minlength=len(heights) + 1)
    result = np.cumsum(sums[::-1])[::-1][1:]
    # Only evaluate the partially submerged triangles at years that cross them.
    for batch in np.array_split(np.flatnonzero(stop > start), 32):
        counts = (stop - start)[batch]
        ids = np.repeat(batch, counts)
        year = np.arange(len(ids)) + np.repeat(
            start[batch] + counts - np.cumsum(counts), counts
        )
        h = heights[year]
        with np.errstate(divide="ignore", invalid="ignore"):
            fraction = np.where(
                h < b[ids],
                1 - (h - a[ids]) ** 2 / ((b[ids] - a[ids]) * (c[ids] - a[ids])),
                (c[ids] - h) ** 2 / ((c[ids] - b[ids]) * (c[ids] - a[ids])),
            )
        result += np.bincount(
            year, weights=signed[ids] * fraction, minlength=len(result)
        )
    return np.maximum(0, result)


def map_data(land, meta):
    settings = meta["settings"]
    project = pyproj.Transformer.from_crs(4326, settings["crs"], always_xy=True)
    unit = settings["km_per_mm"] * 1000
    origin = np.array(meta["mesh"]["global_offset_mm"][:2])
    w, h = meta["mesh"]["dimensions_mm"][:2]

    def local(coords):
        return np.column_stack(project.transform(*coords.T)) / unit - origin

    region = shapely.box(-w, -h, 2 * w, 2 * h)
    rings = []
    for g in land.geoms:
        projected = shapely.transform(g, local)
        if not shapely.intersects(region, projected):
            continue
        clipped = region.intersection(shapely.make_valid(projected)).simplify(0.018)
        for part in shapely.get_parts(clipped):
            for ring in shapely.get_rings(part):
                rings.append(shapely.get_coordinates(ring).round(3).tolist())
    return rings


def cutting_heights(lo, hi, step, info, height):
    """Bias cuts on the caps inwards, leaving years outside the solid empty."""
    heights = np.arange(lo, hi + 1, dtype=float) * step - info["global_offset_mm"][2]
    if lo == hi:
        heights[0] += step / 2
    eps = min(0.0001, step * 0.001)
    inset = min(2 * info["tolerance_mm"] + eps, step * 0.1, height / 2)
    # A sub-range can start or end in a gap, or small components may be filtered.
    near_mesh = (heights >= -inset) & (heights <= height + inset)
    heights[near_mesh] = np.clip(heights[near_mesh] + eps, inset, height - inset)
    return heights


def pack(prefix, land, label):
    meta = json.loads(prefix.with_suffix(".json").read_text())
    mesh = trimesh.load_mesh(prefix.with_suffix(".stl"))
    dims = meta["mesh"]["dimensions_mm"]
    if len(mesh.faces) != meta["mesh"]["triangles"] or not np.allclose(
        mesh.extents, dims
    ):
        raise ValueError(f"Mesh and metadata disagree for {prefix}")
    frames = meta["frames"]
    records = meta["records"]
    lo, hi = tick(frames[0]["start"]), tick(frames[-1]["end"])
    settings = meta["settings"]
    heights = cutting_heights(
        lo, hi, settings["mm_per_year"], meta["mesh"], mesh.extents[2]
    )
    curve = areas(mesh, heights) * settings["km_per_mm"] ** 2
    # Keep the exact float32 STL coordinates and topology. Delta encoding helps gzip.
    xyz = mesh.vertices.astype("<f4").T.copy()
    idx = np.diff(mesh.faces.ravel(), prepend=0).astype("<i4")
    raw = xyz.tobytes() + idx.tobytes()
    packed = base64.b64encode(gzip.compress(raw, compresslevel=4, mtime=0)).decode()
    info = {
        "label": label,
        "dims": dims,
        "origin": meta["mesh"]["global_offset_mm"],
        "lo": lo,
        "hi": hi,
        "settings": settings,
        "heights": heights.tolist(),
        "areas": curve.round().astype(int).tolist(),
        "land": map_data(land, meta) if land is not None else [],
        "vertices": len(mesh.vertices),
        "data": packed,
        "frames": [
            [
                tick(f["start"]),
                tick(f["end"]),
                " + ".join(dict.fromkeys(records[i]["Name"] for i in f["rows"])),
            ]
            for f in frames
        ],
    }
    print(
        f"{label} · {len(mesh.faces):,} triangles · {len(packed) / 1e6:.1f} MB",
        flush=True,
    )
    return info


def build(args):
    bundle = subprocess.check_output(
        [
            HERE / "node_modules/.bin/esbuild",
            "main.js",
            "--bundle",
            "--minify",
            "--target=es2021",
            "--legal-comments=none",
        ],
        cwd=HERE,
        text=True,
    )
    models = []
    land = coastline()
    if args.compare and len(args.compare) != len(args.inputs):
        raise ValueError("Provide one comparison model for each primary model")
    for i, p in enumerate(args.inputs):
        label = {"rome-smooth": "Smoothed", "rome-scale": "Detailed"}.get(
            p.stem, p.stem
        )
        model = pack(p, land, label)
        if args.compare:
            from compare import compare

            other = args.compare[i]
            model["partner"] = pack(other, None, args.names[1])
            model["name"] = args.names[0]
            model["comparison"] = compare(model, model["partner"], [p, other], areas)
        models.append(model)
    payload = json.dumps(
        {"models": models, "title": args.title, "year": tick(args.year)},
        separators=(",", ":"),
    )
    license_text = (HERE / "node_modules/three/LICENSE").read_text()
    page = (HERE / "index.html").read_text()
    page = page.replace("/*STYLE*/", (HERE / "style.css").read_text())
    page = page.replace("/*CODE*/", bundle.replace("</script", "<\\/script"))
    page = page.replace("THREE_LICENSE", license_text)
    page = page.replace("VIEWER_DATA", payload.replace("<", r"\u003c"))
    args.out.parent.mkdir(exist_ok=True, parents=True)
    args.out.write_text(page)
    print(args.out)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "inputs",
        nargs="*",
        type=Path,
        default=[ROOT / "build/rome-smooth", ROOT / "build/rome-scale"],
    )
    parser.add_argument("--compare", nargs="+", type=Path)
    parser.add_argument("--names", nargs=2, default=["Rome", "Carthage"])
    parser.add_argument("--title", default="Rome through time")
    parser.add_argument("--year", type=int, default=117)
    parser.add_argument("--out", type=Path, default=ROOT / "build/rome-viewer.html")
    build(parser.parse_args())
