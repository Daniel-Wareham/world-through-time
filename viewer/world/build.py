"""Bundle hosted and standalone world atlases, including the export worker and WASM."""

import base64
import gzip
import json
import shutil
import subprocess
import zlib
from pathlib import Path

import numpy as np
import shapely as sh

HERE = Path(__file__).resolve().parent
MODULES = HERE.parent / "node_modules"
BUILD = HERE.parents[1] / "build"


def bundle(name):
    js = subprocess.check_output(
        [
            MODULES / ".bin/esbuild",
            name,
            "--bundle",
            "--minify",
            "--format=iife",
            "--target=es2022",
            "--legal-comments=none",
            "--external:node:module",
            "--log-override:empty-import-meta=silent",
        ],
        cwd=HERE,
        text=True,
    )
    return js.replace("</script", r"<\/script")


def encoded(path):
    return base64.b64encode(path.read_bytes()).decode("ascii")


def cached_projection(path, name, version):
    """Read through the gzip checksum before reusing or publishing a cached map."""
    try:
        with gzip.open(path) as stream:
            data = json.load(stream)
    except (
        FileNotFoundError,
        gzip.BadGzipFile,
        EOFError,
        zlib.error,
        UnicodeError,
        json.JSONDecodeError,
    ):
        return None
    if (
        isinstance(data, dict)
        and data.get("version") == version
        and data.get("projection") == name
    ):
        return data
    return None


def thumbnail(data):
    """Draw the actual projected coastline and graticule without loading extra maps at runtime."""
    w, h = data["extent"]
    scale = 300 / w
    height = round(h * scale)

    def line(coords, closed=False):
        xy = np.reshape(coords, (-1, 2)) * scale / (100 if closed else 1)
        if closed and np.ptp(xy, axis=0).max() < 3:
            return ""
        shape = sh.LinearRing(xy) if closed else sh.LineString(xy)
        points = shape.simplify(1.1, preserve_topology=False).coords
        if not points:
            return ""
        return (
            "M"
            + " ".join(f"{round(x)},{-round(y)}" for x, y in points)
            + ("Z" if closed else "")
        )

    land = "".join(line(ring, True) for poly in data["land"] for ring in poly)
    grid = "".join(line(points) for points in data["grid"])
    return (
        f'<label class="projectionTile"><input name="projection" type="radio" value="{data["projection"]}">'
        f'<svg aria-hidden="true" viewBox="-302 {-height - 2} 604 {height * 2 + 4}">'
        f'<path d="{grid}" fill="none" stroke="#abc2bb" stroke-width="2"/>'
        f'<path d="{land}" fill="currentColor" fill-rule="evenodd"/>'
        "</svg><span></span></label>"
    )


def build():
    import prepare

    site = BUILD / "site"
    site.mkdir(parents=True, exist_ok=True)
    (site / ".nojekyll").touch()
    archives = []
    previews = []
    for name in prepare.EXTENTS:
        path = prepare.output(name)
        data = cached_projection(path, name, prepare.VERSION)
        if data is None:
            prepare.build(name)
            data = cached_projection(path, name, prepare.VERSION)
            if data is None:
                raise ValueError(f"Could not build the {name} projection")
        previews.append(thumbnail(data))
        del data
        shutil.copyfile(path, site / f"{name}.bin")
        archives.append(
            f'<script type="application/octet-stream" id="archive-{name}">{encoded(path)}</script>'
        )
    html = (HERE / "index.html").read_text()
    licenses = "\n".join(
        (MODULES / name / "LICENSE").read_text()
        for name in ["three", "manifold-3d", "earcut", "fflate"]
    )
    for token, value in [
        ("__VERSION__", str(prepare.VERSION)),
        ("/*STYLE*/", (HERE / "style.css").read_text()),
        ("__LICENSES__", licenses.replace("--", "- -")),
        ("__WORKER__", bundle("worker.js")),
        ("/*CODE*/", bundle("main.js")),
        ("__WASM__", encoded(MODULES / "manifold-3d/manifold.wasm")),
        ("__PREVIEWS__", "\n".join(previews)),
    ]:
        assert html.count(token) == 1
        html = html.replace(token, value)
    dest = BUILD / "world-viewer.html"
    assert html.count("__ARCHIVES__") == 1
    (site / "index.html").write_text(html.replace("__ARCHIVES__", ""))
    dest.write_text(html.replace("__ARCHIVES__", "\n".join(archives)))
    print(dest, dest.stat().st_size)


if __name__ == "__main__":
    build()
