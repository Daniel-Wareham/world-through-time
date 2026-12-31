"""Build local print files, plus a sidecar recording how to locate them in spacetime."""

import argparse
import json
import tempfile
from dataclasses import asdict
from pathlib import Path

import numpy as np
import trimesh

import atlas
from solid import Grid, Settings, finish, surface


def generate(config, settings, output, tolerance):
    rows = list(atlas.records(config["members"]))
    frames = atlas.timeline(rows, config)
    grid = Grid(rows, settings)
    print(
        f"{len(rows)} records, {len(frames)} intervals, {len(grid.x)} × {len(grid.y)} grid",
        flush=True,
    )
    body = surface(grid, frames)
    print(f"Extracted {body.num_tri():,} triangles", flush=True)
    mesh, stats = finish(body, grid, frames[0].first, tolerance)
    if not mesh.is_volume:
        raise ValueError("Open or inconsistently oriented mesh")
    output.parent.mkdir(exist_ok=True, parents=True)
    # Stage exports and validate both before replacing any previous model.
    with tempfile.TemporaryDirectory(dir=output.parent) as folder:
        files = []
        for suffix in [".stl", ".3mf"]:
            path = Path(folder) / ("model" + suffix)
            mesh.export(path)
            saved = trimesh.load_mesh(path)
            if not saved.is_volume or not np.allclose(mesh.extents, saved.extents, atol=0.0001):
                raise ValueError(f"{path} failed round-trip validation")
            files.append(path)
        for path in files:
            path.replace(output.with_suffix(path.suffix))
    stats.update(
        dimensions_mm=mesh.extents.tolist(),
        volume_mm3=float(mesh.volume),
        triangles=len(mesh.faces),
        watertight=bool(mesh.is_watertight),
    )
    print(json.dumps(stats, indent=2))
    metadata = {
        "credit": atlas.CREDIT,
        "source": atlas.URL,
        "sha256": atlas.SHA256,
        "selection": config,
        "settings": asdict(settings),
        "mesh": stats,
        "frames": [
            {"start": atlas.civil(f.first), "end": atlas.civil(f.last), "rows": list(f.indices)}
            for f in frames
        ],
        "records": [r for r, _ in rows],
    }
    output.with_suffix(".json").write_text(json.dumps(metadata, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("name", nargs="?", default="rome", help="group or exact Cliopatria name")
    parser.add_argument("--catalog", metavar="SEARCH", help="list names containing SEARCH and exit")
    parser.add_argument("--groups", type=Path, default=atlas.ROOT / "groups.toml")
    parser.add_argument("--output", type=Path, help="extension-free output file prefix")
    parser.add_argument("--start", type=int)
    parser.add_argument("--end", type=int)
    for key, default in asdict(Settings()).items():
        parser.add_argument(
            "--" + key.replace("_", "-"), type=str if key == "crs" else float, default=default
        )
    parser.add_argument("--tolerance", default=0.003, type=float)
    args = parser.parse_args()
    if args.catalog is not None:
        atlas.catalog(args.catalog)
        return
    config = atlas.group(args.name, args.groups)
    config.update({k: v for k, v in vars(args).items() if k in ("start", "end") and v is not None})
    s = Settings(**{k: vars(args)[k] for k in asdict(Settings())})
    if (
        min(s.cell_km, s.km_per_mm, s.mm_per_year) <= 0
        or min(s.smooth_years, s.transition, s.stem_mm, s.min_volume, args.tolerance) < 0
    ):
        parser.error("Scales must be positive and thresholds non-negative")
    output = args.output or Path("build") / args.name.lower().replace(" ", "-")
    generate(config, s, output, args.tolerance)


if __name__ == "__main__":
    main()
