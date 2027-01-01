[World through time](../README.md) · [Viewer guide](viewer.md) · [Data and attribution](data.md)

# Making models with Python

The [online atlas](https://daniel-wareham.github.io/world-through-time/) can [export stepped models](viewer.md#printing-a-history) directly. Use the Python generator for smoother transitions, finer control over small features or your own lists of historical states.

[Generate Rome](#generate-rome) · [Print checks](#inspect-the-models) · [Other histories](#choose-a-polity-or-a-history) · [Roman viewer](#roman-viewer) · [Rome and Carthage](#rome-and-carthage) · [Mesh method](#how-the-mesh-is-made)

## Generate Rome

First [set up Python](build.md#set-up-python). Run all commands from the repository root. The example follows the Roman Kingdom, Republic, Empire and Western Empire from 753 BC through AD 476. East is +X, north is +Y and later years sit higher on the Z axis.

```sh
python generate.py rome --stem-mm 2.4 --smooth-years 4 --output build/rome-smooth
python generate.py rome --output build/rome-scale
python -m unittest -v
```

The first run downloads the [versioned archive](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/v0.2.2) if missing, verifies its SHA-256 and caches it in `data/`. The archive and generated models are excluded from Git. Each run writes both mesh formats and a JSON sidecar with the source records, dates, settings, bounds and assembly offset. Imports are checked for watertightness, winding, positive total volume and dimensions. To check the actual files for intersecting faces, individual closed shells, component counts and volume agreement, run the following commands.

```sh
python -m pip install pymeshlab
python verify.py build/rome-smooth build/rome-scale
```

The verification report distinguishes detached solids from the tiny enclosed voids left by the map transitions. These do not open onto the exterior. Check for trapped material if using liquid resin.

![Smoothed Roman print model and three horizontal sections](../build/rome-preview.png)

## Inspect the models

Open a 3MF in a slicer to preserve millimetres and the placement of the loose pieces. For STL, select millimetres. The preview colours indicate time only. The files are uncoloured.

| Model | Files | Width × depth × height | Interpretation |
|---|---|---|---|
| Smoothed | `build/rome-smooth.3mf` · `.stl` · [Checks](../build/rome-smooth.checks.json) | 170.9 × 120.4 × 122.8 mm | Four-year Gaussian smoothing and a nominal 2.4 mm stem for the very early city |
| More detail | `build/rome-scale.3mf` · `.stl` · [Checks](../build/rome-scale.checks.json) | 173.6 × 159.9 × 122.8 mm | Same map and year scales, unreinforced, no extra temporal filter |

The long, narrow stem corresponds to centuries when Rome occupied a tiny part of the final footprint. The western state still held territory at the end, so the surface terminates in a flat section. On the detailed model a short-lived southern projection in the 25–20 BC record adds about 35 mm of depth. The filter suppresses much of it.

**Printing.** Each file contains one continuous full-height body and 42 detached solids. Britain appears in two separate stretches of time. Keep the parts in place when importing. Auto-arranging them or dropping each part to the bed destroys the time relationships. The model is top-heavy with broad overhangs. For filament printing, try a sideways orientation, supports under all islands and a brim. Check the sliced layers for thin ledges and tiny islands. Removing supports will leave detached pieces loose. The widened stem alone cannot support an upright display. No supports, base or connectors are built in. These files passed software checks only.

## Choose a polity or a history

```sh
python generate.py --catalog "Roman"
python generate.py --catalog "Dynasty"
python generate.py "Ming Dynasty" --cell-km 24
python generate.py "Qing Dynasty" --cell-km 24
python generate.py ming-qing --cell-km 24
python generate.py rome-both --end 476
python generate.py "Roman Republic" --start -250 --end -100 --km-per-mm 25 --mm-per-year 0.4
```

Use negative years for BC and positive years for AD. The year after `-1` is `1`.

A name selects an exact Cliopatria POLITY. A key in [groups.toml](../groups.toml) selects an editable list. The group uses the first and last available dates unless overridden. Common years are combined geographically. Years with no active record stay empty, even when smoothing is enabled. Use `--groups another.toml` for a different interpretation. Groupings are editorial choices. Ming–Qing demonstrates a pair of dynasties, with the dataset's own transition between 1644 and 1645. Add further named members to extend the history. Check the catalog for parallel or competing states before combining them. Disjoint territories or gaps can naturally give multiple solids.

| Setting | Default | Effect |
|---|---:|---|
| `--km-per-mm` | 30 | Projected kilometres per physical millimetre, larger values shrink the map |
| `--mm-per-year` | 0.1 | Height of one elapsed year |
| `--cell-km` | 10 | Horizontal grid interval. Smaller values resolve finer borders and use more memory |
| `--transition` | 12 | Maximum years for a boundary change, shortened to preserve nearby records. Use 1 for abrupt transitions |
| `--smooth-years` | 0 | Gaussian standard deviation in years. Positive values soften ledges and can erase brief events |
| `--stem-mm` | 0 | Optional minimum disk diameter for a tiny single-polygon footprint |
| `--min-volume` | 1 | Drop disconnected solids below this many mm³. Set to 0 to keep every resolved solid |
| `--tolerance` | 0.003 | Surface simplification tolerance in mm. Recheck for intersections after changes |
| `--crs` | EPSG:8857 | Equal Earth. Alternative projections must use metres |

For very large regions, increase the cell size before increasing print size. The array limit is 480 million cells and the mesher needs additional RAM. Global or antimeridian-spanning histories can require tiling or another projection. The tool does not split seam-crossing polygons automatically.

## Roman viewer

After [building the Roman viewer](#rebuild-the-viewer), open `build/rome-viewer.html` in a modern browser with WebGL 2. The file embeds both meshes, the coastline and the viewer code. It works offline and can be moved on its own.

- Drag to rotate, scroll or pinch to zoom, and right-drag to pan. Use the circular arrow to reset the camera.
- Drag the teal handle on the horizontal plane, the left ruler or the timeline. Click the large date to type a year such as `44 BC`. Arrow keys step one year at a time and skip year zero.
- **Slice** cuts away later territory. **Full model** restores the entire sculpture. The map shows the selected year's section facing north. Its corner button fits the territory, useful for early Rome.
- Use Play or Space to run the timeline. Click the speed multiplier to change pace. The Model menu switches between Smoothed and Detailed at the same year.

The map and cap use loops cut directly from the STL triangles. The area chart uses the signed projection of every face above each annual cut. Areas describe the model, including the widened stem in Smoothed. Annual interpolation cannot resolve uncertainty in the historical record. The first and last cuts sit about 0.006 mm inside the end faces to account for mesh simplification. The map uses [Natural Earth land polygons](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/) for modern coastline context.

### Rebuild the viewer

After generating [the two Roman models](#generate-rome), use the same Python environment plus Node.js 22+ and npm. Run from the project root. This downloads a checksum-verified Natural Earth layer on first use.

```sh
npm ci --prefix viewer
python viewer/build.py
node viewer/check.mjs
```

The last command checks every year's closed contours against the independently computed chart area. To build a separate HTML file for another generated model, pass the file prefix of its STL and JSON pair. Multiple prefixes create a model menu.

```sh
python generate.py ming-qing --cell-km 24
python viewer/build.py build/ming-qing --title "Ming and Qing" --year 1650 --out build/ming-qing.html
node viewer/check.mjs build/ming-qing.html
```

## Rome and Carthage

After [building the comparison](#rebuild-the-comparison), open `build/rome-carthage.html` in a WebGL 2 browser. **Rome is terracotta, Carthage teal and overlapping sections gold.** The viewer aligns the original solids in space and time using their saved global offsets. Both use 30 projected km per mm and 0.1 mm per elapsed year. The first Carthaginian face is 10.3 mm above the start of Rome.

![Rome and Carthage cut at 204 BC](../build/rome-carthage-preview.png)

- Start at **204 BC**, the largest annual overlap in the detailed models. Click **Inspect** to zoom to the largest patch on the linked map. In years without overlap it marks the closest pair of points. A separation can include sea or another state's territory.
- Use **Punic Wars** to expand 264–146 BC on the chart and slow playback. Try **218 BC** through **201 BC** to see the transfer of territory. The **Shared years** range covers 650–146 BC. **All years** includes the rest of Rome. These controls set the timeline and camera framing. The 3D slice retains the earlier history below it.
- Select either colour key to hide or show that layer. Select **Full model** to display the complete, aligned solids. A finished state's earlier volume remains below the cut after its final year, while its outline disappears from the map.

| Carthage model | Files | Width × depth × height | Common volume with matching Rome |
|---|---|---|---|
| Detailed | `build/carthage-scale.3mf` · `.stl` · [Checks](../build/carthage-scale.checks.json) | 89.1 × 58.4 × 50.4 mm | 2.279 mm³ |
| Smoothed | `build/carthage-smooth.3mf` · `.stl` · [Checks](../build/carthage-smooth.checks.json) | 79.1 × 49.0 × 50.4 mm | 0 mm³ |

Both models use all 28 Cliopatria Carthage records. The mapped history starts in 650 BC. The example ends the final record (197–145 BC) at the [destruction of Carthage in 146 BC](https://artistproject.metmuseum.org/toah/ht/04/eust.html). The [Met's Iberian chronology](https://www.metmuseum.org/ko/toah/ht/04/eusi) also supplies the dates for the war labels. No founding outline was extrapolated.

The original atlas polygons have no positive-area overlap for this pair. Independent rasterisation, interpolation and simplification produce small collisions in 16 annual cuts of the detailed models. In the smoothed pair the smallest measured horizontal gap is about 10.3 projected km (0.34 mm) at 206 BC. Smoothing can erase thin features. Neither pair is guaranteed to interlock physically. The standalone print files use local origins. Their JSON sidecars preserve placement. Carthage has detached components just like Rome.

### Rebuild the comparison

First [generate both Roman models](#generate-rome) and install PyMeshLab for verification. Install the [viewer dependencies](#rebuild-the-viewer) with `npm ci --prefix viewer` using Node.js 22 or newer. Run these commands from the project root.

```sh
python generate.py carthage --output build/carthage-scale
python generate.py carthage --smooth-years 4 --output build/carthage-smooth
python verify.py build/carthage-scale build/carthage-smooth
python viewer/build.py build/rome-scale build/rome-smooth --compare build/carthage-scale build/carthage-smooth --title "Rome & Carthage" --year -204 --out build/rome-carthage.html
node viewer/check.mjs build/rome-carthage.html
```

The builder pairs each input with the corresponding `--compare` entry. The first model must cover the dates of the second. Use `--names` to change both legend labels for other pairs. [compare.py](../viewer/compare.py) checks scales, matches the actual cutting heights, measures slice intersections and distances, then independently intersects the two full solids using Manifold. The viewer preserves the original geometry of both models.

## How the mesh is made

[atlas.py](../atlas.py) resolves inclusive dates and preserves record IDs. [solid.py](../solid.py) projects the geometry, repairs invalid polygons and unions simultaneous territories. It samples each cell at four locations and computes a signed distance to the border. Blending these fields allows islands to appear or vanish without pairing up polygon vertices. The default holds long records steady except near transitions. The optional time filter applies to annual interpolation weights. The extra annual positions are estimates. Narrow channels and small islands may disappear at grid resolution.

Marching cubes extracts a closed surface, with caps at the first and last dates. Manifold simplifies it before [generate.py](../generate.py) writes and reloads both formats. Both models and their JSON metadata are staged together so a validation failure leaves previous files in place. The models use the same projected grid. Add each JSON `mesh.global_offset_mm` to its local XYZ coordinates to place it in the common frame, whose Z origin is 1 BC. When comparing builds, keep the projection, grid, horizontal and vertical scales identical.

**Exact physical interlocking is future work.** Independent masks can overlap or leave gaps. A multi-empire build will need a shared assignment of territory at each date, a single interface for each pair of neighbours, and print clearance. The optional widened stem also changes the original footprint.
