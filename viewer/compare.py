"""Measure horizontal clearances and true 3D intersections in the shared print frame."""

import manifold3d as m3
import numpy as np
import shapely
import trimesh


def sections(mesh, offset, heights):
    """Stitch identical intersections on adjacent faces by canonical edge order."""
    points = mesh.vertices + offset
    faces = np.asarray(mesh.faces)
    low, high = np.min(points[faces, 2], axis=1), np.max(points[faces, 2], axis=1)
    # Discard faces outside the entire shared interval before testing individual cuts.
    active = (high > heights[0]) & (low <= heights[-1])
    faces, low, high = faces[active], low[active], high[active]
    for z in heights:
        tri = faces[(low <= z) & (high > z)]
        edges = tri[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2)
        above = points[edges, 2] > z
        edges = np.sort(edges[above[:, 0] != above[:, 1]], axis=1)
        a, b = points[edges[:, 0]], points[edges[:, 1]]
        u = (z - a[:, 2]) / (b[:, 2] - a[:, 2])
        xy = a[:, :2] + u[:, None] * (b[:, :2] - a[:, :2])
        yield shapely.build_area(shapely.multilinestrings(xy.reshape(-1, 2, 2)))


def compare(primary, partner, paths, areas):
    for key in (
        "crs",
        "km_per_mm",
        "mm_per_year",
        "smooth_years",
        "cell_km",
        "transition",
    ):
        if primary["settings"][key] != partner["settings"][key]:
            raise ValueError(f"Pair has incompatible {key}")
    if not primary["lo"] <= partner["lo"] < partner["hi"] <= primary["hi"]:
        raise ValueError("The primary model must cover the comparison dates")
    offset = np.subtract(partner["origin"], primary["origin"])
    km = primary["settings"]["km_per_mm"]
    meshes = [trimesh.load_mesh(p.with_suffix(".stl")) for p in paths]
    first = partner["lo"] - primary["lo"]
    last = first + len(partner["heights"])
    # Use the very same plane in both solids, including Carthage's slightly inset caps.
    heights = np.array(partner["heights"]) + offset[2]
    primary["heights"][first:last] = heights.tolist()
    primary["areas"][first:last] = (
        (areas(meshes[0], heights) * km**2).round().astype(int).tolist()
    )
    focus = []
    measurements = []
    for i, (a, b) in enumerate(
        zip(
            sections(meshes[0], np.zeros(3), heights),
            sections(meshes[1], offset, heights),
        )
    ):
        for shape, expected in [
            (a, primary["areas"][first + i]),
            (b, partner["areas"][i]),
        ]:
            if abs(shape.area * km**2 - expected) > 1:
                raise ValueError(f"Unclosed section at tick {partner['lo'] + i}")
            if not shape.is_empty:
                focus.append(shape.bounds)
        if a.is_empty or b.is_empty:
            measurements.append(None)
            continue
        common = a.intersection(b)
        if common.area > 0:
            region = max(shapely.get_parts(common), key=lambda p: p.area)
            point = region.representative_point()
            pair = [[point.x, point.y]] * 2
        else:
            pair = shapely.get_coordinates(shapely.shortest_line(a, b)).tolist()
        measurements.append(
            {"overlap": common.area * km**2, "gap": a.distance(b) * km, "pair": pair}
        )

    def solid(mesh, delta):
        return m3.Manifold(
            m3.Mesh64(mesh.vertices + delta, mesh.faces.astype(np.uint64))
        )

    intersection = solid(meshes[0], np.zeros(3)) ^ solid(meshes[1], offset)
    if intersection.status() != m3.Error.NoError:
        raise ValueError("Unable to measure the solid intersection")
    volume = intersection.volume()
    print(f"{primary['label']} · common volume {volume:.6f} mm³", flush=True)
    return {
        "offset": offset.tolist(),
        "volume": volume,
        "measurements": measurements,
        "bounds": np.r_[np.min(focus, axis=0)[:2], np.max(focus, axis=0)[2:]].tolist(),
    }
