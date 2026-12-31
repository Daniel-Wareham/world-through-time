# World through time

[Explore the interactive atlas](https://daniel-wareham.github.io/world-through-time/) · [Build it locally](#rebuild-and-test-the-world-viewer) · [Data and attribution](#attribution)

Every horizontal cut is a map. Time runs upwards, east is +X and north is +Y. The first example traces the Roman Kingdom, Republic, Empire and Western Empire from 753 BC to AD 476.

![Rendered Roman mesh and three horizontal sections](build/rome-preview.png)

## Exploring the atlas

Open the viewer in a browser with WebGL 2. The website fetches one projection at a time. The standalone build embeds all seven projections and works offline, including mesh exports. The opening slice is AD 1913. **Full history** shows the entire solid while keeping the selected year's map beside it.

![World through time at AD 1913](build/world-preview.png)

- **Explore** by dragging the 3D model to orbit, right-dragging to pan and scrolling to zoom. Drag the orange handle, vertical ruler or timeline to move the cut. Click the displayed date to enter a year such as `264 BC`. Use the arrow keys for single years, Shift plus an arrow for decades and Space for playback. Use the **Time scale** slider below the model or type a height per century. **Settings → Print units** switches between millimetres and inches. For example, 12.7 mm per century equals 0.5 in per century. Changing units preserves the physical scale. **Auto** fits each view, using a nominal map width of 160 mm for the world overview and the desktop print proportions for an isolated history. **Time ↑** switches to **Time ↓**. Earlier layers then sit above the selected year. The camera moves underneath to expose the cut, so the orientation of the map in 3D changes. The side map keeps its orientation. In the polar views, the compass marks the chosen pole or points towards it when it is off screen. Changing the selection, comparison, time window, projection or view mode returns the scale to **Auto**. Scrubbing within Slice, orbiting, zooming and converting units preserve a manual scale. Time direction is saved locally where supported.
- **View limits** lets you draw a rectangle on the current map and enter an inclusive year range. Use either limit independently or both together. Scroll or use **Zoom to selection** and redraw for a more precise crop. **Reset both** followed by **Apply limits** restores the full extent. The timeline menu also trims the visible years. **Full history** respects the limits. Cropping recomputes areas and the downloadable outlines for the selected region. A search for a history outside the date range can take you to another year.
- **Select** on the model, map or list. Search covers all years, member names and Wikidata IDs. If the history is absent in the current year, selection jumps to the end of its largest recorded interval by area. **Isolate** frames the full history using finer outlines. **World** restores the previous world view's dates.
- **Compare** with a second history by selecting its name after clicking Compare. For example, choose Rome, compare with Carthage and enter `204 BC`. The two shapes share one map and time axis. The viewer keeps the chosen year if both have records, otherwise it finds their nearest shared year. Disjoint histories open in Full history mode. Switch between their names to choose which mesh to download. The default scales and origin match across both files while in comparison mode. Import them as parts of one assembly to preserve alignment. The peer may start above the build plate.
- **Settings → Political groupings** lets you search by group or member, select whole regions or individual records and add custom histories. The panel opens on the selected history when it has a matching preset. **Combine Eastern and Western Rome** starts checked. Open either Roman group to separate them.
- **Settings → Map projection** shows a preview of each map. Choose one to read how it affects the geography. **Apply settings** updates the world, year map, isolated histories, bridge preview and downloads together. Switching projection clears any rectangular crop because its coordinates belong to the old map. It retains the year limits and selection. For a side-by-side print, use the same projection for both files.
- **Download mesh** offers a coloured 3MF or binary STL in millimetres. Choose the whole history, through the selected year, one year or the current timeline range. With limits active the default export uses the cropped map and the years in view. The export direction initially follows the viewer. You can override the time range and direction in the download menu. The default fits approximately 160 mm across the longer horizontal side and up to 140 mm tall. Adjust the map and time scales independently. The Shared scale button uses 30 projected km/mm and 10 mm per century. A time scale you set on the viewer carries over to downloads. Print dimensions, bridge thickness and map scale follow the unit preference. Geographic distances stay in projected kilometres. The files always use millimetres, including the unitless STL coordinates. Large histories may take time and memory to combine. Closing the download window cancels the job.

### Political groupings

**Remember custom groupings** is off by default. With it off, edits last until the page reloads. The next visit starts with whole empires, combined Rome and all preset groups enabled. This also applies to browsers that saved groups before the switch was introduced.

To keep your setup, turn on **Remember custom groupings** and choose **Apply settings**. The viewer stores custom groups, regional splits and individual assignments in this browser. Turning the switch off and applying removes the saved grouping choices while leaving the current view intact. Units, projection, time direction and overlapping collections are saved independently.

**Rome** runs from 753 BC to AD 1452. Eastern Rome includes the Nicaean Empire, whose records cover the gap between Byzantine outlines in AD 1227–1278. Switch off **Combine Eastern and Western Rome** for the original Roman history ending in AD 476. The separate Python example keeps that earlier endpoint.

**China** has a layer for every year from 2100 BC through AD 2024. Search for China, choose **Isolate** and try 245 BC, AD 1280 or AD 1918. The [nine editable sections](viewer/world/china.js) include the state of Qin before unification, rival and successor states during divided periods, and republican and modern records. Use **By period** to make an independent group for each section, or **Separate** to inspect individual dynasties. A combined history represents a choice of territories to display together. Simultaneous states were often rivals.

- For AD 1279–1293, Cliopatria maps the Mongol Empire without a separate Yuan outline. The viewer intersects the Mongol outlines for 1279 and 1285 with the first Yuan outline from 1294. It labels this region as an estimate and leaves the remainder with the Mongol Empire. Removing Yuan from China returns the region to the Mongol Empire.
- The preset includes the earlier Republic of China records through 1949 and both the People's Republic of China and **Republic of China (Taiwan)** from 1950. To view or export Taiwan separately, open **Settings → Political groupings → China → From 1912**, set **Republic of China (Taiwan)** to **Separate** and apply. The earlier records stay grouped.

![England and Britain grouped separately from British South Asia](build/world-groupings.png)

The British Empire starts with **Whole empire** selected. Search for **British Raj** or **England and Britain** in the viewer and isolate the combined result. Its 23 identities include the four home states, both colonial empire records, the East India Company, the Raj, African administrations and Gulf affiliations. The full selection spans AD 936–2024 because the preset includes predecessor and successor states. Use **View limits** to narrow the period.

To compare **England and Britain** with **British South Asia** as two independent histories, open **Settings → Political groupings → British Empire**. Choose **Home only**, then select **Own group** on the **South Asia** row. Choose **Apply settings**. Search for either history, select **Compare** and add the other. Both can be downloaded separately.

| Section choice | Result |
| --- | --- |
| **Empire** or **China** | Combines records across all sections using this choice. |
| **Own group** | Gives the section its own colour, search result and mesh. |
| **Separate** | Leaves each record available on its own. |

Choose **By region** to group all eligible sections independently. Expand a section to override individual records. For example, keep the East India Company and the Raj together and change British Ceylon to **Separate**. The labels beneath each heading preview the resulting groups and record counts. Any group left with one member becomes a separate record when you apply settings.

The 13 empire presets cover Britain, France, Spain, Portugal, the Netherlands, Belgium, Germany, Italy, Denmark, Sweden, Russia, Austria and the Ottomans. **Include all empires** applies all available members across these presets. **Group presets** returns to the default member lists while respecting active custom groups. All 13 start in **Whole empire** mode, including Belgium and the Belgian Congo.

**New group** and **Edit** let you choose additional records or rename a history. Each record belongs to at most one active group. Release records from an existing group before assigning them elsewhere. **Save group** returns to the settings draft. Use **Apply settings** to update the viewer, previews and exports.

The [preset definitions](viewer/world/empires.js) are editable interpretations of Cliopatria records. Each entry shows its first and last years, which can include gaps. One record may contain several territories, and a home state can already contain overseas land. The presets exclude overlapping parenthesised summaries and do not add later independent countries based on former colonial ties. The British preset includes Qatar in 1916–1972 and the Emirate of Kuwait in 1922–1960, following the archive's British membership intervals. Earlier rows remain separate. The exporter unions contemporaneous outlines, while the area chart sums source areas and may count overlapping claims twice.

### Map projections

**North Pole** and **South Pole** use Lambert azimuthal equal-area projections on the WGS84 ellipsoid. The chosen pole sits at the centre. Land area is preserved across the disc, while shapes stretch around the rim. The map covers the whole world, so you can change projection without losing a selected country.

To compare Arctic territories, choose **North Pole**, apply the settings, select **Russia** and use **Compare** to add **Canada**. Set the year to AD 2024 and choose **View from above**. For just that year's outlines, set both dates in **View limits** to AD 2024. The source record for the Russian Federation ends at 180° longitude and omits the part of Chukotka beyond that meridian. The viewer retains the supplied boundary.

![Settings showing all seven projection previews](build/world-projections.png)

**Equal Earth** is the default. **Plate Carrée** uses a rectangular longitude and latitude grid. **Pacific-centred Plate Carrée** moves the cut to Greenwich. **Web Mercator** stretches high latitudes and stops at about 85.05° north and south. **Interrupted sinusoidal** uses two northern and four southern lobes. Recorded areas remain unchanged across projections. Cropped areas are estimates in projected square kilometres and can be distorted.

The source polygons already split at the antimeridian. The builder clips them at each additional geographic cut before projecting and simplifying the outlines. Separated pieces retain their identity and dates. They stay detached unless island bridges are enabled. Try Ghana in the Pacific view or Greenland under Denmark in the interrupted view. A bridge across the map edges can span almost the full print width.

### Connecting detached territory

Select a history, then turn on **Island bridges**. The viewer isolates that history and shows its bridges in gold. In a comparison, use **Switch to** to preview the other history. Move the slice to see the bars reach their endpoints through time. Switching the preview on also checks **Connect islands at acquisition and loss** in **Download mesh**.

![Rome with the island bridges highlighted in gold](build/rome-bridge-preview.png)

For a custom width, period or print scale, use **Download mesh → Preview in 3D** with connections enabled. Return to **Download mesh** to save the result. The preview and exporter use the same bar positions and dimensions. The preview draws the bars over the atlas outlines. The exported mesh fuses them into the body and simplifies the joints. Gold is a viewing aid only.

The default bar thickness is 1.2 mm. The exporter decomposes the assembled mesh and treats detached positive-volume pieces, including exclaves, as islands. At both ends of each occupation it links the nearest shores of the piece and a larger contemporary piece, ranked by volume. It measures the shorelines in the middle of the first and last recorded years of the export, then unions the bars into the mesh. The connectors represent the transfer of territory symbolically. The dates and routes are inferred from the available shapes, and cropping can introduce new endpoints.

Brief occupations can share one bar. If no larger piece exists at an endpoint there is no bridge there. Time gaps, unsupported spans and fragile connections can remain. Check your slicer's supports and minimum feature size. Bars are a print option and do not appear on the historical map.

The original downward Rome 3MF and STL examples use 125 bars to join 67 pieces into one connected body. Both files passed independent mesh checks.

### Coverage and print geometry

The atlas uses all 12,869 Cliopatria v0.2.2 POLITY records under 1,594 names, from 3400 BC through AD 2024. The source has 508 distinct start dates. Its coverage varies across time and place. Empty space means no displayed record. Parenthesised collections may duplicate their constituents and are hidden by default. Search can still select them. The chart counts displayed identities in the world view. For isolated histories it sums recorded areas, so concurrent claims can count land twice.

Each overview simplifies outlines at 32 projected km and omits fragments under 800 projected km² while keeping at least one per record. The year map, isolation and downloads use 4 km simplification. The world viewer uses the first and last Roman outlines for the extensions to 753 BC and AD 476 and clips Carthage at 146 BC, matching the original examples. The time axis goes directly from 1 BC to AD 1.

The browser holds each boundary through its recorded interval and gives each labelled year one layer of thickness. This produces stepped edges, preserves gaps and keeps short-lived states visible. For smooth interpolation use the Python generator below. The exporter uses Manifold in a local worker to union simultaneous member polygons before joining time intervals. It alternates a 120 m and 170 m outward buffer between intervals to avoid contacts along a single edge. Both file formats use the same float32 coordinates. Small features and clearances can change. Neighbouring states can overlap, and the files have no built-in print clearance or supports. Review detached components, overhangs, cavities and minimum wall thickness in your slicer.

### Rebuild and test the world viewer

Use the Python environment described under Reproduce and Node.js 22+ from the repository root.

```sh
npm ci --prefix viewer
python viewer/world/prepare.py
python viewer/world/build.py
node viewer/world/test-controls.mjs
node viewer/world/test-projections.mjs
node viewer/world/test-empires.mjs
node viewer/world/test-hierarchy.mjs
node viewer/world/test.mjs
node viewer/world/check-groups.mjs
```

The build produces `build/world-viewer.html` for offline use and `build/site/` for static hosting. Run `python -m http.server 8000 --bind 127.0.0.1 --directory build/site` and open [localhost](http://127.0.0.1:8000/). The hosted version needs HTTP access to the adjacent compressed `.bin` files. To update GitHub Pages, publish the contents of `build/site/`, including `.nojekyll`, at the root of the `gh-pages` branch. Source lives on `main`.

The projection tests check year coverage, affiliations and geometry in all seven maps. For full desktop meshes of just the two combined histories, run `node viewer/world/check-groups.mjs build 0 '^(Rome|China)$'`. The third argument filters group names. Zero disables island bridges.

Use `node viewer/world/test-empires.mjs --full` to check all 13 full-history empire meshes. The shorter test checks representative years.

The first preparation fetches the pinned Cliopatria archive and Natural Earth land layer if needed. Rerun preparation when the data or example endpoint settings change. The bundler reuses one compressed cache per projection for interface changes. Run `python viewer/world/prepare.py pacific` to regenerate just one projection. The offline HTML contains all seven projections and decodes the selected one on demand. To check one name, use `node viewer/world/test.mjs '^Ming Dynasty$'`. The optional `python viewer/world/verify_all.py` requires PyMeshLab and checks the STL files independently for closed shells, winding and self-intersections. Allow about 650 MB of temporary space. To save both formats for the presets, pass an existing output directory to `check-groups.mjs`. An optional second argument sets bridge thickness in millimetres, for example `node viewer/world/check-groups.mjs build 1.2`.

## Rome and Carthage

After [building the comparison](#rebuild-the-comparison), open `build/rome-carthage.html` in a WebGL 2 browser. **Rome is terracotta, Carthage teal and overlapping sections gold.** The viewer aligns the original solids in space and time using their saved global offsets. Both use 30 projected km per mm and 0.1 mm per elapsed year. The first Carthaginian face is 10.3 mm above the start of Rome.

![Rome and Carthage cut at 204 BC](build/rome-carthage-preview.png)

- Start at **204 BC**, the largest annual overlap in the detailed models. Click **Inspect** to zoom to the largest patch on the linked map. In years without overlap it marks the closest pair of points. A separation can include sea or another state's territory.
- Use **Punic Wars** to expand 264–146 BC on the chart and slow playback. Try **218 BC** through **201 BC** to see the transfer of territory. The **Shared years** range covers 650–146 BC. **All years** includes the rest of Rome. These controls set the timeline and camera framing. The 3D slice retains the earlier history below it.
- Select either colour key to hide or show that layer. Select **Full model** to display the complete, aligned solids. A finished state's earlier volume remains below the cut after its final year, while its outline disappears from the map.

| Carthage model | Files | Width × depth × height | Common volume with matching Rome |
|---|---|---|---|
| Detailed | `build/carthage-scale.3mf` · `.stl` · [Checks](build/carthage-scale.checks.json) | 89.1 × 58.4 × 50.4 mm | 2.279 mm³ |
| Smoothed | `build/carthage-smooth.3mf` · `.stl` · [Checks](build/carthage-smooth.checks.json) | 79.1 × 49.0 × 50.4 mm | 0 mm³ |

Both models use all 28 Cliopatria Carthage records. The mapped history starts in 650 BC. I clipped the final record (197–145 BC) at the [destruction of Carthage in 146 BC](https://artistproject.metmuseum.org/toah/ht/04/eust.html). The [Met's Iberian chronology](https://www.metmuseum.org/ko/toah/ht/04/eusi) also supplies the dates for the war labels. No founding outline was extrapolated.

The original atlas polygons have no positive-area overlap for this pair. Independent rasterisation, interpolation and simplification produce small collisions in 16 annual cuts of the detailed models. In the smoothed pair the smallest measured horizontal gap is about 10.3 projected km (0.34 mm) at 206 BC. Smoothing can erase thin features. Neither pair is guaranteed to interlock physically. The standalone print files use local origins. Their JSON sidecars preserve placement. Carthage has detached components just like Rome.

### Rebuild the comparison

Use the Python environment and viewer dependencies below. Generate both Rome variants first, then run from the project root.

```sh
python generate.py carthage --output build/carthage-scale
python generate.py carthage --smooth-years 4 --output build/carthage-smooth
python verify.py build/carthage-scale build/carthage-smooth
python viewer/build.py build/rome-scale build/rome-smooth --compare build/carthage-scale build/carthage-smooth --title "Rome & Carthage" --year -204 --out build/rome-carthage.html
node viewer/check.mjs build/rome-carthage.html
```

The builder pairs each input with the corresponding `--compare` entry. The first model must cover the dates of the second. Use `--names` to change both legend labels for other pairs. [compare.py](viewer/compare.py) checks scales, matches the actual cutting heights, measures slice intersections and distances, then independently intersects the two full solids using Manifold. The viewer preserves the original geometry of both models.

## Interactive viewer

After [building the Roman viewer](#rebuild-the-viewer), open `build/rome-viewer.html` in a modern browser with WebGL 2. The file embeds both meshes, the coastline and the viewer code. It works offline and can be moved on its own.

- Drag to rotate, scroll or pinch to zoom, and right-drag to pan. Use the circular arrow to reset the camera.
- Drag the teal handle on the horizontal plane, the left ruler or the timeline. Click the large date to type a year such as `44 BC`. Arrow keys step one year at a time and skip year zero.
- **Slice** cuts away later territory. **Full model** restores the entire sculpture. The map shows the selected year's section facing north. Its corner button fits the territory, useful for early Rome.
- Use Play or Space to run the timeline. Click the speed multiplier to change pace. The Model menu switches between Smoothed and Detailed at the same year.

The map and cap use loops cut directly from the STL triangles. The area chart uses the signed projection of every face above each annual cut. Areas describe the model, including the widened stem in Smoothed. Annual interpolation cannot resolve uncertainty in the historical record. The first and last cuts sit about 0.006 mm inside the end faces to account for mesh simplification. The map uses [Natural Earth land polygons](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/) for modern coastline context.

### Rebuild the viewer

After generating the two Roman models below, use the same Python environment plus Node.js 22+ and npm. Run from the project root. This downloads a checksum-verified Natural Earth layer on first use.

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

## Inspect the models

Open a 3MF in a slicer to preserve millimetres and the placement of the loose pieces. For STL, select millimetres. The preview colours indicate time only. The files are uncoloured.

| Model | Files | Width × depth × height | Interpretation |
|---|---|---|---|
| Smoothed | `build/rome-smooth.3mf` · `.stl` · [Checks](build/rome-smooth.checks.json) | 170.9 × 120.4 × 122.8 mm | Four-year Gaussian smoothing and a nominal 2.4 mm stem for the very early city |
| More detail | `build/rome-scale.3mf` · `.stl` · [Checks](build/rome-scale.checks.json) | 173.6 × 159.9 × 122.8 mm | Same map and year scales, unreinforced, no extra temporal filter |

The long, narrow stem corresponds to centuries when Rome occupied a tiny part of the final footprint. The western state still held territory at the end, so the surface terminates in a flat section. On the detailed model a short-lived southern projection in the 25–20 BC record adds about 35 mm of depth. The filter suppresses much of it.

**Printing.** Each file contains one continuous full-height body and 42 detached solids. Britain appears in two separate stretches of time. Keep the parts in place when importing. Auto-arranging them or dropping each part to the bed destroys the time relationships. The model is top-heavy with broad overhangs. For filament printing, try a sideways orientation, supports under all islands and a brim. Check the sliced layers for thin ledges and tiny islands. Removing supports will leave detached pieces loose. The widened stem alone cannot support an upright display. No supports, base or connectors are built in. These files passed software checks only.

## Reproduce

Python 3.11+ is required. Tested with Python 3.14 on macOS. The temporary environment can live outside the synced folder. Run from the repository root.

```sh
python3 -m venv "$HOME/.venvs/empire-shapes"
source "$HOME/.venvs/empire-shapes/bin/activate"
python -m pip install -r requirements.txt
python generate.py rome --stem-mm 2.4 --smooth-years 4 --output build/rome-smooth
python generate.py rome --output build/rome-scale
python -m unittest -v
```

The first run downloads the [versioned archive](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/v0.2.2) if missing, verifies its SHA-256 and caches it in `data/`. The archive and generated models are excluded from Git. Each run writes both mesh formats and a JSON sidecar with the source records, dates, settings, bounds and assembly offset. Imports are checked for watertightness, winding, positive total volume and dimensions. To check the actual files for intersecting faces, individual closed shells, component counts and volume agreement, also run

```sh
python -m pip install pymeshlab
python verify.py build/rome-smooth build/rome-scale
```

The verification report distinguishes detached solids from the tiny enclosed voids left by the map transitions. These do not open onto the exterior. Check for trapped material if using liquid resin.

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

A name selects an exact Cliopatria POLITY. A key in [groups.toml](groups.toml) selects an editable list. The group uses the first and last available dates unless overridden. Common years are combined geographically. Missing years are empty. Use `--groups another.toml` for a different interpretation. Groupings are editorial choices. Ming–Qing demonstrates a pair of dynasties, with the dataset's own transition between 1644 and 1645. Add further named members to extend the history. Check the catalog for parallel or competing states before combining them. Disjoint territories or gaps can naturally give multiple solids.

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

## Source choice and dating

* **[Cliopatria v0.2.2](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/v0.2.2)** covers worldwide political entities from 3400 BC to AD 2024. It provides irregularly sampled polygon intervals, Wikidata IDs and partial Seshat IDs. The relationship fields describe specific associations. There is no common civilisation identifier across the four Roman names. The importer excludes RELATION rows to avoid annexing allies. See [Bennett et al., Scientific Data](https://doi.org/10.1038/s41597-025-04516-9) for the historical limitations.
* **[Historical Basemaps](https://github.com/aourednik/historical-basemaps)** provides worldwide GeoJSON snapshots under GPL-3.0. Its PARTOF and SUBJECTO fields help with cultural areas and dependencies. Its widely spaced ancient dates are better suited to broad comparisons.
* **[CShapes 2.0](https://icr.ethz.ch/data/cshapes/)** covers independent states and dependencies worldwide from 1886 to 2019, with earlier European coverage. Its CC BY-NC-SA 4.0 terms restrict commercial use. It is useful for modern history only.

Only Cliopatria supplies the geometry in this project. The catalogue, 124 Roman records and intervals below refer to that pinned release. Treat dates as atlas labels, especially where they differ from conventional historical dates.

| Source label | Wikidata | Source years | Records |
|---|---|---|---:|
| Roman Kingdom | Q201038 | 750–501 BC | 2 |
| Roman Republic | Q17167 | 500–32 BC | 49 |
| Roman Empire | Q2277 | 31 BC–AD 394 | 55 |
| Western Roman Empire | Q42834 | AD 395–475 | 18 |

The example holds the first outline back to 753 BC and the final one through AD 476. After AD 394 it follows the West. The East continues separately and can be included using `rome-both`. The civil calendar goes directly from 1 BC to AD 1. There are 1,229 labelled years and 1,228 elapsed years between the two end planes. Single-year selections get one year of thickness.

## How the mesh is made

[atlas.py](atlas.py) resolves inclusive dates and preserves record IDs. [solid.py](solid.py) projects the geometry, repairs invalid polygons and unions simultaneous territories. It samples each cell at four locations and computes a signed distance to the border. Blending these fields allows islands to appear or vanish without pairing up polygon vertices. The default holds long records steady except near transitions. The optional time filter applies to annual interpolation weights. The extra annual positions are estimates. Narrow channels and small islands may disappear at grid resolution.

Marching cubes extracts a closed surface, with caps at the first and last dates. Manifold simplifies it before [generate.py](generate.py) writes and reloads both formats. The models use the same projected grid. Add each JSON `mesh.global_offset_mm` to its local XYZ coordinates to place it in the common frame, whose Z origin is 1 BC. When comparing builds, keep the projection, grid, horizontal and vertical scales identical.

**Exact physical interlocking is future work.** Independent masks can overlap or leave gaps. A multi-empire build will need a shared assignment of territory at each date, a single interface for each pair of neighbours, and print clearance. The optional widened stem also changes the original footprint.

## Attribution

Historical boundaries, projected archives, models, metadata and previews adapted from **Cliopatria v0.2.2**, Bennett et al., Seshat Global History Databank, [source](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/v0.2.2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes include selection, date extensions, grouping, the early Yuan estimate, reprojection, rasterisation, interpolation, smoothing, mesh simplification and rendering. Retain this attribution with shared outputs. The upstream licence is in [data/LICENSE.md](data/LICENSE.md).
