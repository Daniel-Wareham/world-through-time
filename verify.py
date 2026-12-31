"""Independent checks for a generated STL and 3MF. Requires pymeshlab."""

import argparse
import json
from pathlib import Path

import numpy as np
import pymeshlab
import trimesh


def inspect(path):
    mesh = trimesh.load_mesh(path)
    ms = pymeshlab.MeshSet()
    ms.add_mesh(pymeshlab.Mesh(np.asarray(mesh.vertices), np.asarray(mesh.faces, dtype=np.int32)))
    ms.compute_selection_by_self_intersections_per_face()
    intersections = ms.current_mesh().selected_face_number()
    if not mesh.is_volume or intersections:
        raise ValueError(
            f"{path} failed, volume={mesh.is_volume}, intersecting faces={intersections}"
        )
    parts = sorted(mesh.split(only_watertight=False), key=lambda p: -abs(p.volume))
    if not all(p.is_watertight and p.is_winding_consistent for p in parts):
        raise ValueError(f"{path} contains a defective shell")
    return {
        "file": path.name,
        "faces": len(mesh.faces),
        "watertight": bool(mesh.is_watertight),
        "winding_consistent": bool(mesh.is_winding_consistent),
        "self_intersecting_faces": intersections,
        "solids": sum(int(p.volume > 0) for p in parts),
        "internal_shells": sum(int(p.volume < 0) for p in parts),
        "main_height_mm": float(parts[0].extents[2]),
        "size_mm": mesh.extents.tolist(),
        "volume_mm3": float(mesh.volume),
    }


def verify(prefix):
    meta = json.loads(prefix.with_suffix(".json").read_text())
    checks = []
    for suffix in [".stl", ".3mf"]:
        report = inspect(prefix.with_suffix(suffix))
        expected = meta["mesh"]
        if (
            not np.allclose(report["size_mm"], expected["dimensions_mm"], atol=0.0001)
            or not np.isclose(report["volume_mm3"], expected["volume_mm3"])
            or report["faces"] != expected["triangles"]
            or report["solids"] != expected["solids"]
        ):
            raise ValueError("Export does not match build metadata")
        print(report, flush=True)
        checks.append(report)
    prefix.with_suffix(".checks.json").write_text(json.dumps(checks, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prefix", nargs="+", type=Path)
    for prefix in parser.parse_args().prefix:
        verify(prefix)
