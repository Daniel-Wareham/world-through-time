import gzip
import tempfile
import unittest
from dataclasses import replace
from pathlib import Path

import numpy as np
import trimesh
from shapely.geometry import MultiPolygon, box

import atlas
from generate import write_model
from solid import Grid, Settings, finish, sample, surface
from viewer.build import areas, cutting_heights
from viewer.world.build import cached_projection


def row(name, start, end, geometry=None):
    return ({"Name": name, "FromYear": start, "ToYear": end}, geometry)


class Files(unittest.TestCase):
    def test_partial_or_stale_map_cache(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "map.gz"
            content = gzip.compress(b'{"version":3,"projection":"earth"}')
            path.write_bytes(content)
            self.assertIsNotNone(cached_projection(path, "earth", 3))
            self.assertIsNone(cached_projection(path, "north", 3))
            self.assertIsNone(cached_projection(path, "earth", 4))
            path.write_bytes(content[:-4])
            self.assertIsNone(cached_projection(path, "earth", 3))

    def test_bad_metadata_preserves_previous_model(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / "print"
            previous = [output.with_suffix(ext) for ext in (".stl", ".3mf", ".json")]
            for path in previous:
                path.write_bytes(b"previous")
            with self.assertRaises(ValueError):
                write_model(output, trimesh.creation.box(), {"volume": float("nan")})
            for path in previous:
                self.assertEqual(path.read_bytes(), b"previous")


class Chronology(unittest.TestCase):
    def test_dates(self):
        self.assertEqual(atlas.tick(476) - atlas.tick(-753), 1228)
        self.assertEqual(atlas.tick(1) - atlas.tick(-1), 1)
        with self.assertRaises(ValueError):
            atlas.tick(0)
        for year in (-10, -1, 1, 10):
            self.assertEqual(atlas.civil(atlas.tick(year)), year)

    def test_offline_viewer_leaves_missing_end_years_empty(self):
        cube = trimesh.creation.box().apply_translation([0, 0, 0.5])
        info = {"global_offset_mm": [0, 0, 2], "tolerance_mm": 0.003}
        heights = cutting_heights(1, 4, 1, info, cube.extents[2])
        np.testing.assert_allclose(areas(cube, heights), [0, 1, 1, 0])

    def test_union_and_gap(self):
        rows = [row("A", -5, 0), row("B", -2, 2), row("C", 4, 8)]
        frames = atlas.timeline(rows, {"members": ["A", "B", "C"]})
        self.assertEqual([f.indices for f in frames], [(0,), (0, 1), (1,), (), (2,)])
        self.assertEqual(frames[2].first, 1)

    def test_require_explicit_extension(self):
        rows = [row("A", -750, 475)]
        config = {"members": ["A"], "start": -753, "end": 476}
        with self.assertRaises(ValueError):
            atlas.timeline(rows, config)
        config.update(extend_first=3, extend_last=1)
        (frame,) = atlas.timeline(rows, config)
        self.assertEqual(frame.last - frame.first, 1228)

    @unittest.skipUnless(atlas.ARCHIVE.exists(), "local Cliopatria archive unavailable")
    def test_real_selections(self):
        for key, count in [("rome", 124), ("ming-qing", 88), ("Ming Dynasty", 29)]:
            config = atlas.group(key)
            rows = list(atlas.records(config["members"]))
            self.assertEqual(len(rows), count)
            self.assertTrue(all(f.indices for f in atlas.timeline(rows, config)))


class Geometry(unittest.TestCase):
    def setUp(self):
        mainland, island = box(0, 0, 3, 3), box(4, 1, 5, 2)
        self.rows = [row("A", -20, 0, mainland), row("B", 1, 25, MultiPolygon([mainland, island]))]
        self.frames = atlas.timeline(self.rows, {"members": ["A", "B"]})

    def build(self, settings):
        grid = Grid(self.rows, settings)
        model = surface(grid, self.frames)
        return finish(model, grid, self.frames[0].first, 0)

    def test_connected_mainland_and_floating_island(self):
        mesh, info = self.build(Settings(smooth_years=2))
        self.assertTrue(mesh.is_volume)
        self.assertEqual(info["solids"], 2)
        mainland, island = sorted(mesh.split(), key=lambda m: -m.volume)
        self.assertAlmostEqual(mainland.extents[2], 4.4, places=4)
        self.assertGreater(island.bounds[0, 2], 0)

    def test_independent_scales(self):
        base = Settings()
        m, _ = self.build(base)
        scaled, _ = self.build(replace(base, km_per_mm=15, mm_per_year=0.3))
        np.testing.assert_allclose(scaled.extents / m.extents, [2, 2, 3], atol=0.0001)

    def test_gap_remains_empty_when_smoothed(self):
        self.rows[1][0]["FromYear"] = 2
        frames = atlas.timeline(self.rows, {"members": ["A", "B"]})
        fields, times = sample(Grid(self.rows, Settings(smooth_years=4)), frames)
        self.assertLess(fields[times == 20].max(), 0)

    def test_empty_interval_does_not_inherit_neighbouring_territory(self):
        area = box(0, 0, 6, 6)
        rows = [row("A", 1, 1, area), row("B", 12, 12, area)]
        frames = atlas.timeline(rows, {"members": ["A", "B"]})
        fields, times = sample(Grid(rows, Settings()), frames)
        # Long constant intervals may omit interior layers.
        np.testing.assert_array_equal(times, [-1, 0, 1, 10, 11, 12])
        self.assertLess(fields[(times >= 1) & (times <= 10)].max(), 0)
        self.assertTrue(all(fields[times == t].max() > 0 for t in (0, 11)))

    def test_invalid_parameters_are_rejected_before_allocating(self):
        for invalid in (
            Settings(cell_km=float("nan")),
            Settings(mm_per_year=float("inf")),
            Settings(cell_km=1e-9),
            Settings(smooth_years=-1),
        ):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                Grid(self.rows, invalid)
        with self.assertRaises(ValueError):
            Settings().validate(float("nan"))

    def test_single_year(self):
        self.frames = atlas.timeline(self.rows, {"members": ["A", "B"], "start": 12, "end": 12})
        mesh, _ = self.build(Settings(min_volume=0))
        self.assertTrue(mesh.is_volume)
        self.assertAlmostEqual(mesh.extents[2], 0.1, places=5)


if __name__ == "__main__":
    unittest.main()
