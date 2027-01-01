[World through time](../README.md) · [Viewer guide](viewer.md) · [Python models](models.md)

# Building the atlas

Use these steps to run the world viewer offline, develop it locally or publish it. To explore without installing anything, [open the live atlas](https://daniel-wareham.github.io/world-through-time/).

## Set up Python

Run the commands from the repository root. You need Python 3.11 or newer. These examples use a macOS or Linux shell and have been tested with Python 3.14 on macOS.

```sh
python3 -m venv "$HOME/.venvs/empire-shapes"
source "$HOME/.venvs/empire-shapes/bin/activate"
python -m pip install -r requirements.txt
```

## Build the viewer

Install Node.js 22 or newer with npm. The first build downloads the Cliopatria archive and Natural Earth land layer.

```sh
npm ci --prefix viewer
python viewer/world/prepare.py
python viewer/world/build.py
```

- **Offline** — open `build/world-viewer.html` directly. It includes all seven projections and the mesh exporter.
- **Local website** — run the following command and open [localhost](http://127.0.0.1:8000/). The page loads compressed `.bin` files over HTTP as you change projection.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory build/site
```

For interface changes, rerun `python viewer/world/build.py`. It reuses the compressed projection files. Rerun preparation when the data or example dates change. Use `python viewer/world/prepare.py pacific` to regenerate just the Pacific projection.

## Where to make changes

| Task | Start here |
|---|---|
| Change the source dates, region shapes or projection data | [prepare.py](../viewer/world/prepare.py) creates the map archives. Bump `VERSION` when the archive format changes and rebuild all projections. |
| Change how histories combine | [empires.js](../viewer/world/empires.js) defines affiliations, [hierarchy.js](../viewer/world/hierarchy.js) resolves subgroup choices and [groups.js](../viewer/world/groups.js) builds the catalogue. The Python generator reads [groups.toml](../groups.toml) separately. |
| Update settings or the main view | [settings.js](../viewer/world/settings.js) manages drafts and persistence. [main.js](../viewer/world/main.js) applies them to the current view. Both viewers share [years.js](../viewer/years.js). |
| Change browser exports | [jobs.js](../viewer/world/jobs.js) manages background jobs for crops, previews and downloads. [worker.js](../viewer/world/worker.js) runs the geometry code. [encode.js](../viewer/world/encode.js) writes STL and 3MF. |

## Test the viewer and exports

After building, run the routine checks from the repository root.

```sh
python -m unittest
npm --prefix viewer test
```

The JavaScript suite covers dates, settings, group membership, gestures, map loading, worker cancellation and representative meshes. Run these longer checks after changes to the geometry or data.

```sh
node viewer/world/test.mjs
node viewer/world/check-groups.mjs
```

The projection tests check year coverage, affiliations and geometry in all seven maps. For full desktop meshes of just the two combined histories, run `node viewer/world/check-groups.mjs build 0 '^(Rome|China)$'`. The third argument filters group names. Zero disables island bridges.

Use `node viewer/world/test-empires.mjs --full` to check all 13 full-history empire meshes. The shorter test checks representative years.

To check one name, use `node viewer/world/test.mjs '^Ming Dynasty$'`. The optional `python viewer/world/verify_all.py` requires PyMeshLab and checks the STL files independently for closed shells, winding and self-intersections. Allow about 650 MB of temporary space.

To save both formats for the presets, pass an existing output directory to `check-groups.mjs`. An optional second argument sets bridge thickness in millimetres, for example `node viewer/world/check-groups.mjs build 1.2`.

## Publish to GitHub Pages

Before publishing, open the local site and the standalone file. Try a projection change, a custom date range and a bridged mesh download. Check that cancelling a group edit leaves the selection unchanged and that reloading with **Remember settings** off restores defaults.

Source lives on `main`. Publish the **contents** of `build/site/` at the root of the `gh-pages` branch. Include `.nojekyll`, `index.html` and all seven `.bin` files.
