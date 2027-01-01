"""Intersect projected polygon histories with a common grid and loft their level sets."""

import itertools
import math
from dataclasses import dataclass

import manifold3d as m3
import numpy as np
import pyproj
import shapely
import trimesh
from scipy import ndimage
from skimage.measure import marching_cubes


@dataclass
class Settings:
    km_per_mm: float = 30
    mm_per_year: float = 0.1
    cell_km: float = 10
    transition: float = 12  # maximum width in years
    smooth_years: float = 0  # standard deviation of an optional temporal filter
    stem_mm: float = 0
    min_volume: float = 1  # cubic millimetres
    crs: str = "EPSG:8857"  # Equal Earth

    def validate(self, tolerance=0):
        scales = (self.cell_km, self.km_per_mm, self.mm_per_year)
        thresholds = (self.smooth_years, self.transition, self.stem_mm, self.min_volume, tolerance)
        if any(not math.isfinite(n) or n <= 0 for n in scales) or any(
            not math.isfinite(n) or n < 0 for n in thresholds
        ):
            raise ValueError(
                "Scales must be finite and positive, thresholds finite and non-negative"
            )


MAX_CELLS = 480_000_000


class Grid:
    def __init__(self, rows, settings):
        settings.validate()
        self.settings = settings
        project = pyproj.Transformer.from_crs(4326, settings.crs, always_xy=True)
        if (
            not project.target_crs.is_projected
            or project.target_crs.axis_info[0].unit_name != "metre"
        ):
            raise ValueError("Use a projected CRS in metres")
        self.shapes = [
            shapely.make_valid(shapely.transform(g, project.transform, interleaved=False))
            for _, g in rows
        ]
        step = settings.cell_km * 1000
        bounds = shapely.total_bounds(self.shapes) / step
        if not np.isfinite(bounds).all():
            raise ValueError("Empty geometry or invalid projection bounds")
        xmin, ymin, xmax, ymax = bounds
        self.pitch = settings.cell_km / settings.km_per_mm
        margin = 5 + math.ceil(settings.stem_mm / (2 * self.pitch))
        x0, x1 = math.floor(xmin) - margin, math.ceil(xmax) + margin + 1
        y0, y1 = math.floor(ymin) - margin, math.ceil(ymax) + margin + 1
        # At least one real layer and two guard planes must fit, even for a single year.
        if (x1 - x0) * (y1 - y0) * 3 > MAX_CELLS:
            raise ValueError("Map grid too large. Increase --cell-km.")
        self.x = np.arange(x0, x1)
        self.y = np.arange(y0, y1)
        self.step = step

    def field(self, indices):
        """Positive inside. Subpixel coverage stabilises diagonal and narrow coasts."""
        g = shapely.union_all([self.shapes[i] for i in indices])
        if self.settings.stem_mm and not g.is_empty:
            # Enlarge only a tiny, single founding territory, never individual islands.
            radius = self.settings.stem_mm * self.settings.km_per_mm * 500
            if g.area < np.pi * radius**2 and g.geom_type == "Polygon":
                g = g.union(g.centroid.buffer(radius))
        mask = np.zeros((len(self.y), len(self.x)), dtype=np.float32)
        if not g.is_empty:
            shapely.prepare(g)
            for dx in [-0.25, 0.25]:
                for dy in [-0.25, 0.25]:
                    mask += (
                        shapely.contains_xy(
                            g, (self.x + dx) * self.step, (self.y[:, None] + dy) * self.step
                        )
                        * 0.25
                    )
        inside = mask >= 0.5
        if not inside.any():
            return np.full_like(mask, -12)
        dist = ndimage.distance_transform_edt(inside) - ndimage.distance_transform_edt(~inside)
        dist += mask - 0.5 - np.sign(dist)
        # Limit influence from distant coastlines on the birth of new components.
        return ndimage.gaussian_filter(np.clip(dist, -12, 12), 0.68, output=np.float32)


def schedule(frames, width):
    """Return (time, frame index) anchors. Long holds use only their endpoints."""
    anchors = []
    for i, frame in enumerate(frames):
        middle = (frame.first + frame.last) / 2
        # Never extend a transition through a period with no recorded territory.
        half = max(0, (width - 1) / 2) if frame.indices else 0
        left = half if i and frames[i - 1].indices else 0
        right = half if i + 1 < len(frames) and frames[i + 1].indices else 0
        a, b = min(frame.first + left, middle), max(frame.last - right, middle)
        anchors.append((a, i))
        if b > a:
            anchors.append((b, i))
    return anchors


def sample(grid, frames):
    anchors = schedule(frames, grid.settings.transition)
    times, indices = np.array(anchors).T
    n = frames[-1].last - frames[0].first + 1
    # Linear blends at civil years plus fractional anchors for even-length intervals.
    t = np.union1d(times, np.arange(times[0], times[-1] + 1))
    weights = np.zeros((len(t), len(frames)))
    for j, (a, b) in enumerate(itertools.pairwise(times)):
        active = (t >= a) & (t < b)
        u = (t[active] - a) / (b - a)
        weights[active, int(indices[j])] += 1 - u
        weights[active, int(indices[j + 1])] += u
    weights[-1, -1] = 1
    sigma = grid.settings.smooth_years
    if sigma:
        # Filter interpolation weights, not a second full-size 3D volume.
        # Sampling at integer years avoids overweighting fractional knots.
        weights = ndimage.gaussian_filter1d(
            weights[t == np.floor(t)], sigma, axis=0, mode="nearest", truncate=3
        )
        t = np.arange(n) + times[0]
        # A gap in coverage is explicitly empty, even between two similar borders.
        for i, frame in enumerate(frames):
            if not frame.indices:
                gap = (t >= frame.first) & (t <= frame.last)
                weights[gap] = 0
                weights[gap, i] = 1
    # Skip interior layers of constant spans without compressing elapsed time.
    changes = np.any(np.diff(weights, axis=0) != 0, axis=1)
    retain = np.r_[True, changes] | np.r_[changes, True]
    weights = weights[retain]
    z = np.r_[-1, t[retain] - times[0], n]
    dims = (len(z), len(grid.y), len(grid.x))
    if math.prod(dims) > MAX_CELLS:
        raise ValueError(f"Grid {dims} is too large. Increase --cell-km or narrow the dates.")
    field = np.zeros(dims, dtype=np.float32)
    for i, frame in enumerate(frames):
        source = grid.field(frame.indices)
        for k in np.flatnonzero(weights[:, i]):
            field[k + 1] += np.float32(weights[k, i]) * source
    # Avoid zeros at lattice nodes. Mirrored outer planes form flat terminal caps.
    for layer in field[1:-1]:
        small = np.abs(layer) < 0.002
        layer[small] = np.where(layer[small] < 0, -0.002, 0.002)
    field[0] = -np.abs(field[1])
    field[-1] = -np.abs(field[-2])
    return field, z


def surface(grid, frames):
    field, years = sample(grid, frames)
    if field.max() < 0:
        raise ValueError("No territory resolved. Try a smaller --cell-km.")
    vertices, faces, _, _ = marching_cubes(field, level=0, allow_degenerate=False)
    del field
    xyz = vertices[:, ::-1].copy()
    xyz[:, :2] *= grid.pitch
    time = np.interp(xyz[:, 2], np.arange(len(years)), years)
    # Flatten guard layers exactly at the two endpoints.
    xyz[:, 2] = time.clip(0, years[-2]) * grid.settings.mm_per_year
    if years[-2] == 0:
        xyz[:, 2] = (time + 0.5) * grid.settings.mm_per_year
    solid = m3.Manifold(m3.Mesh(xyz, faces.astype(np.uint32)))
    if solid.status() != m3.Error.NoError:
        raise ValueError(f"Invalid surface: {solid.status()}")
    if solid.volume() < 0:
        solid = m3.Manifold(m3.Mesh(xyz, faces[:, ::-1].astype(np.uint32)))
    return solid


def finish(solid, grid, first, tolerance=0.003):
    parts = solid.simplify(tolerance).decompose()
    keep = [p for p in parts if abs(p.volume()) >= grid.settings.min_volume]
    if not keep:
        raise ValueError("No component survived. Lower --min-volume.")
    mesh = trimesh.util.concatenate(
        [
            trimesh.Trimesh(part.vert_properties[:, :3], part.tri_verts, process=False)
            for part in (p.to_mesh() for p in keep)
        ]
    )
    # Simplification may move boundary vertices by small fractions of a layer.
    # Restore the absolute date planes with a linear (topology-preserving) rescale.
    low, high = solid.bounding_box()[2::3]
    if np.allclose(mesh.bounds[:, 2], [low, high], atol=2 * tolerance):
        mesh.vertices[:, 2] = (
            low + (mesh.vertices[:, 2] - mesh.bounds[0, 2]) * (high - low) / mesh.extents[2]
        )
    origin = np.array(
        [grid.x[0] * grid.pitch, grid.y[0] * grid.pitch, first * grid.settings.mm_per_year]
    )
    origin += mesh.bounds[0]
    mesh.apply_translation(-mesh.bounds[0])
    return mesh, {
        "solids": len(keep),
        "culled": len(parts) - len(keep),
        "global_offset_mm": origin.tolist(),
        "tolerance_mm": tolerance,
    }
