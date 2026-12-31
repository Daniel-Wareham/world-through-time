"""Projection windows in longitude/latitude. Cut before projecting any ring."""

from dataclasses import dataclass
from itertools import pairwise
from math import atan, degrees, pi, sinh

import numpy as np
import pyproj
import shapely as sh

EQUAL = pyproj.Transformer.from_crs(4326, 8857, always_xy=True)
# Polar Lambert azimuthal equal-area on the WGS84 ellipsoid.
POLAR = {
    "north": pyproj.Transformer.from_crs(4326, 6931, always_xy=True),
    "south": pyproj.Transformer.from_crs(4326, 6932, always_xy=True),
}
DISK = 12743  # Kilometres, rounded up from twice the authalic radius.
MAX_LAT = degrees(atan(sinh(pi)))
RADIUS = 6371.0088
HALF = pi * RADIUS
MERCATOR = pi * 6378.137
EXTENTS = {
    "earth": (17250, 8400),
    "plate": (HALF, HALF / 2),
    "pacific": (HALF, HALF / 2),
    "interrupted": (HALF, HALF / 2),
    "mercator": (MERCATOR, MERCATOR),
    **{name: (DISK, DISK) for name in POLAR},
}


@dataclass(frozen=True)
class Window:
    west: float = -180
    east: float = 180
    south: float = -90
    north: float = 90
    offset: float = 0

    def project(self, points, name):
        lon, lat = points.T
        if name == "earth":
            return np.column_stack(EQUAL.transform(lon, lat)) / 1000
        if name in POLAR:
            # The antipode expands to the outer circle. PROJ rejects the
            # exact point, so take the limit along each meridian instead.
            lat = (
                np.maximum(lat, -89.999999)
                if name == "north"
                else np.minimum(lat, 89.999999)
            )
            xy = np.column_stack(POLAR[name].transform(lon, lat, errcheck=True)) / 1000
            # Both sides of the source date line share the same meridian.
            xy[np.abs(lon) == 180, 0] = 0
            return xy
        phi = np.radians(lat)
        if name == "mercator":
            return (
                np.column_stack((np.radians(lon), np.arcsinh(np.tan(phi)))) * 6378.137
            )
        if name == "interrupted":
            center = (self.west + self.east) / 2
            lon = center + (lon - center) * np.cos(phi)
        return np.column_stack((np.radians(lon + self.offset), phi)) * RADIUS


def windows(name):
    if name == "mercator":
        return [Window(south=-MAX_LAT, north=MAX_LAT)]
    if name == "pacific":
        return [Window(-180, 0, offset=180), Window(0, 180, offset=-180)]
    if name == "interrupted":
        # Six lobes share the equator. Each has its own central meridian.
        return [
            Window(a, b, south, north)
            for cuts, south, north in [
                ([-180, -40, 180], 0, 90),
                ([-180, -100, -20, 80, 180], -90, 0),
            ]
            for a, b in pairwise(cuts)
        ]
    return [Window()]


def polygons(g):
    if g.geom_type == "Polygon":
        if not g.is_empty and g.area > 0:
            yield g
    elif hasattr(g, "geoms"):
        for child in g.geoms:
            yield from polygons(child)


class Projection:
    def __init__(self, name):
        self.name = name
        self.curved = name == "interrupted" or name in POLAR
        self.windows = [
            (w, sh.box(w.west, w.south, w.east, w.north)) for w in windows(name)
        ]

    def pieces(self, geometry):
        # Cliopatria and Natural Earth already split at the antimeridian.
        # Never silently connect opposite sides of the world on new input.
        a, b, c, d = geometry.bounds
        if c - a > 180 and b > -89:
            for ring in sh.get_rings(geometry):
                if np.any(np.abs(np.diff(sh.get_coordinates(ring)[:, 0])) > 180):
                    raise ValueError("Unexpected unsplit antimeridian crossing")
        # Degenerate interior rings can make segmentize drop an entire
        # polygon. Preserve the valid area before any geographic operation.
        if self.curved and not geometry.is_valid:
            geometry = sh.make_valid(geometry)
        for w, clip in self.windows:
            if a >= w.east or c <= w.west or b >= w.north or d <= w.south:
                continue
            part = geometry
            if a < w.west or c > w.east or b < w.south or d > w.north:
                if not sh.is_valid(part):
                    part = sh.make_valid(part)
                part = sh.intersection(part, clip)
            for fragment in polygons(part):
                if self.curved:
                    # Follow curved cuts and parallels, including the polar rim.
                    fragment = sh.segmentize(fragment, 1)
                local = sh.transform(
                    fragment, lambda pts, window=w: window.project(pts, self.name)
                )
                yield from polygons(local if local.is_valid else sh.make_valid(local))

    def grid(self):
        lines = []
        for w, _ in self.windows:

            def line(x, y, window=w):
                return (
                    window.project(np.column_stack((x, y)), self.name)
                    .round(1)
                    .ravel()
                    .tolist()
                )

            for lat in sorted(
                {
                    w.south,
                    w.north,
                    *[k for k in range(-90, 91, 30) if w.south <= k <= w.north],
                }
            ):
                lines.append(line(np.linspace(w.west, w.east, 121), np.full(121, lat)))
            for lon in sorted(
                {
                    w.west,
                    w.east,
                    *[k for k in range(-180, 181, 30) if w.west <= k <= w.east],
                }
            ):
                lines.append(line(np.full(91, lon), np.linspace(w.south, w.north, 91)))
        return lines
