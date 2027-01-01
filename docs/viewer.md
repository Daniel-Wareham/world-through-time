[World through time](../README.md) · [Open the atlas](https://daniel-wareham.github.io/world-through-time/)

# Exploring the atlas

Open the viewer in a browser with WebGL 2. The website fetches one projection at a time. The standalone build embeds all seven projections and works offline, including mesh exports. The opening slice is AD 1913. **Full history** shows the entire solid while keeping the selected year's map beside it.

A short tour highlights the controls when you first open the atlas in a tab. Choose **Next** or **Back**, or use the arrow keys. **Skip tour** and **Esc** close it. Replay it from **About → Take the quick tour**. On phones, tap the ⓘ button to open **About**.

![World through time at AD 1913](../build/world-preview.png)

[Political groupings](#political-groupings) · [Map projections](#map-projections) · [3D printing](#printing-a-history) · [Coverage and accuracy](#coverage-and-print-geometry)

## Remembering settings

**Remember settings** is off by default. Reloading opens the AD 1913 world slice in Equal Earth, with millimetres, time running up, Auto scale, overlapping collections hidden and all preset groups combined, including Eastern and Western Rome.

To keep your preferences in this browser, turn on **Remember settings** at the top of **Settings** and choose **Apply settings**. This saves both tabs, including custom groups and individual assignments, plus time direction and any manual time scale for the opening world view. Selections, view limits, camera position, the current year and mesh export options last only for the current visit.

Turn the switch off and choose **Apply settings** to remove saved preferences. You can keep working with your current choices until you reload.

## On a phone

Use **Map** and **Search** below the 3D model. In landscape they sit beside it. Tap a territory or search result to open **Details**, where you can isolate, compare or download a history. Tap **Map** to check its borders without losing the selection.

Drag to turn the model or pan the flat map. Pinch to zoom either view. The camera button opens zoom, overhead view and reset controls. Tap the date to enter a year, drag along the timeline to move the slice or open **Years** to change the range.

## Moving through time

**Explore** by dragging the 3D model to orbit, right-dragging to pan and scrolling to zoom. Drag the orange handle, vertical ruler or timeline to move the cut. Click the displayed date to enter a year such as `264 BC`. Use the arrow keys for single years, Shift plus an arrow for decades and Space for playback.

Use the **Time scale** slider below the model or type a height per century. **Settings → Print units** switches between millimetres and inches. For example, 12.7 mm per century equals 0.5 in per century. Changing units preserves the physical scale. **Auto** fits each view, using a nominal map width of 160 mm for the world overview and the desktop print proportions for an isolated history.

**Time ↑** switches to **Time ↓**. Earlier layers then sit above the selected year. The camera moves underneath to expose the cut, so the orientation of the map in 3D changes. The side map keeps its orientation. In the polar views, the compass marks the chosen pole or points towards it when it is off screen.

Changing the selection, comparison, time window, projection or view mode returns the scale to **Auto**. Scrubbing within Slice, orbiting, zooming and converting units preserve a manual scale.

**View limits** lets you draw a rectangle on the current map and enter an inclusive year range. Use either limit independently or both together. Scroll or use **Zoom to selection** and redraw for a more precise crop. **Reset both** followed by **Apply limits** restores the full extent. The timeline menu also trims the visible years. **Full history** respects the limits. Cropping recomputes areas and the downloadable outlines for the selected region. A search for a history outside the date range can take you to another year.

## Finding and comparing histories

**Select** on the model, map or list. Search covers all years, member names and Wikidata IDs. If the history is absent in the current year, selection jumps to the end of its largest recorded interval by area. **Isolate** frames the full history using finer outlines. **World** restores the previous world view's dates.

**Compare** with a second history by selecting its name after clicking Compare. For example, choose Rome, compare with Carthage and enter `204 BC`. The two shapes share one map and time axis. The viewer keeps the chosen year if both have records, otherwise it finds their nearest shared year. Disjoint histories open in Full history mode.

Switch between their names to choose which mesh to download. The default scales and origin match across both files while in comparison mode. Import them as parts of one assembly to preserve alignment. The peer may start above the build plate.

## Political groupings

**Settings → Political groupings** lets you search by group or member, select whole regions or individual records and add custom histories. The panel opens on the selected history when it has a matching preset. **Combine Eastern and Western Rome** starts checked. Open either Roman group to separate them.

### Rome and China

**Rome** runs from 753 BC to AD 1452. Eastern Rome includes the Nicaean Empire, whose records cover the gap between Byzantine outlines in AD 1227–1278. Switch off **Combine Eastern and Western Rome** for the original Roman history ending in AD 476. The [Python example](models.md#generate-rome) keeps that earlier endpoint.

**China** has a layer for every year from 2100 BC through AD 2024. Search for China, choose **Isolate** and try 245 BC, AD 1280 or AD 1918. The [nine editable sections](../viewer/world/china.js) include the state of Qin before unification, rival and successor states during divided periods, and republican and modern records. Use **By period** to make an independent group for each section, or **Separate** to inspect individual dynasties. A combined history represents a choice of territories to display together. Simultaneous states were often rivals.

- For AD 1279–1293, Cliopatria maps the Mongol Empire without a separate Yuan outline. The viewer intersects the Mongol outlines for 1279 and 1285 with the first Yuan outline from 1294. It labels this region as an estimate and leaves the remainder with the Mongol Empire. Removing Yuan from China returns the region to the Mongol Empire.
- The preset includes the earlier Republic of China records through 1949 and both the People's Republic of China and **Republic of China (Taiwan)** from 1950. To view or export Taiwan separately, open **Settings → Political groupings → China → From 1912**, set **Republic of China (Taiwan)** to **Separate** and apply. The earlier records stay grouped.

### European empires and custom groups

The British Empire starts with **Whole empire** selected. Search for **British Raj** or **England and Britain** in the viewer and isolate the combined result. Its 23 identities include the four home states, both colonial empire records, the East India Company, the Raj, African administrations and Gulf affiliations. The full selection spans AD 936–2024 because the preset includes predecessor and successor states. Use **View limits** to narrow the period.

To compare **England and Britain** with **British South Asia** as two independent histories, open **Settings → Political groupings → British Empire**. Choose **Home only**, then select **Own group** on the **South Asia** row. Choose **Apply settings**. Search for either history, select **Compare** and add the other. Both can be downloaded separately.

![England and Britain grouped separately from British South Asia](../build/world-groupings.png)

| Section choice | Result |
| --- | --- |
| **Empire** or **China** | Combines records across all sections using this choice. |
| **Own group** | Gives the section its own colour, search result and mesh. |
| **Separate** | Leaves each record available on its own. |

Choose **By region** to group all eligible sections independently. Expand a section to override individual records. For example, keep the East India Company and the Raj together and change British Ceylon to **Separate**. The labels beneath each heading preview the resulting groups and record counts. Any group left with one member becomes a separate record when you apply settings.

The 13 empire presets cover Britain, France, Spain, Portugal, the Netherlands, Belgium, Germany, Italy, Denmark, Sweden, Russia, Austria and the Ottomans. **Include all empires** applies all available members across these presets. **Group presets** returns to the default member lists while respecting active custom groups. All 13 start in **Whole empire** mode, including Belgium and the Belgian Congo.

**New group** and **Edit** let you choose additional records or rename a history. Each record belongs to at most one active group. Release records from an existing group before assigning them elsewhere. **Save group** returns to the settings draft. Use **Apply settings** to update the viewer, previews and exports.

The [preset definitions](../viewer/world/empires.js) are editable interpretations of Cliopatria records. Each entry shows its first and last years, which can include gaps. One record may contain several territories, and a home state can already contain overseas land. The presets exclude overlapping parenthesised summaries and do not add later independent countries based on former colonial ties. The British preset includes Qatar in 1916–1972 and the Emirate of Kuwait in 1922–1960, following the archive's British membership intervals. Earlier rows remain separate. The exporter unions contemporaneous outlines, while the area chart sums source areas and may count overlapping claims twice.

## Map projections

**Settings → Map projection** shows a preview of each map. Choose one to read how it affects the geography. **Apply settings** updates the world, year map, isolated histories, bridge preview and downloads together. Switching projection clears any rectangular crop because its coordinates belong to the old map. It retains the year limits and selection. For a side-by-side print, use the same projection for both files.

If a map download fails, the current map stays in place. Retry with **Apply settings** or choose another projection. If a saved projection is unavailable when you return, the viewer tries Equal Earth and opens Settings so you can choose again.

**North Pole** and **South Pole** use Lambert azimuthal equal-area projections on the WGS84 ellipsoid. The chosen pole sits at the centre. Land area is preserved across the disc, while shapes stretch around the rim. The map covers the whole world, so you can change projection without losing a selected country.

To compare Arctic territories, choose **North Pole**, apply the settings, select **Russia** and use **Compare** to add **Canada**. Set the year to AD 2024 and choose **View from above**. For just that year's outlines, set both dates in **View limits** to AD 2024. The source record for the Russian Federation ends at 180° longitude and omits the part of Chukotka beyond that meridian. The viewer retains the supplied boundary.

![Settings showing all seven projection previews](../build/world-projections.png)

**Equal Earth** is the default. **Plate Carrée** uses a rectangular longitude and latitude grid. **Pacific-centred Plate Carrée** moves the cut to Greenwich. **Web Mercator** stretches high latitudes and stops at about 85.05° north and south. **Interrupted sinusoidal** uses two northern and four southern lobes. Recorded areas remain unchanged across projections. Cropped areas are estimates in projected square kilometres and can be distorted.

The source polygons already split at the antimeridian. The builder clips them at each additional geographic cut before projecting and simplifying the outlines. Separated pieces retain their identity and dates. They stay detached unless island bridges are enabled. Try Ghana in the Pacific view or Greenland under Denmark in the interrupted view. A bridge across the map edges can span almost the full print width.

## Printing a history

**Download mesh** offers a coloured 3MF or binary STL in millimetres. Choose the whole history, through the selected year, one year or the current timeline range. With limits active the default export uses the cropped map and the years in view. The export direction initially follows the viewer. You can override the time range and direction in the download menu.

The default fits approximately 160 mm across the longer horizontal side and up to 140 mm tall. Adjust the map and time scales independently. The Shared scale button uses 30 projected km/mm and 10 mm per century. A time scale you set on the viewer carries over to downloads. Print dimensions, bridge thickness and map scale follow the unit preference. Geographic distances stay in projected kilometres.

The files always use millimetres, including the unitless STL coordinates. Large histories may take time and memory to combine. Closing the download window cancels the job.

### Connecting detached territory

Select a history, then turn on **Island bridges**. The viewer isolates that history and shows its bridges in gold. In a comparison, use **Switch to** to preview the other history. Move the slice to see the bars reach their endpoints through time. Switching the preview on also checks **Connect islands at acquisition and loss** in **Download mesh**.

![Rome with the island bridges highlighted in gold](../build/rome-bridge-preview.png)

For a custom width, period or print scale, use **Download mesh → Preview in 3D** with connections enabled. Return to **Download mesh** to save the result. The preview and exporter use the same bar positions and dimensions. The preview draws the bars over the atlas outlines. The exported mesh fuses them into the body and simplifies the joints. Gold is a viewing aid only.

The default bar thickness is 1.2 mm. The exporter decomposes the assembled mesh and treats detached positive-volume pieces, including exclaves, as islands. At both ends of each occupation it links the nearest shores of the piece and a larger contemporary piece, ranked by volume. It measures the shorelines in the middle of the first and last recorded years of the export, then unions the bars into the mesh. The connectors represent the transfer of territory symbolically. The dates and routes are inferred from the available shapes, and cropping can introduce new endpoints.

Brief occupations can share one bar. If no larger piece exists at an endpoint there is no bridge there. Time gaps, unsupported spans and fragile connections can remain. Check your slicer's supports and minimum feature size. Bars are a print option and do not appear on the historical map.

The original downward Rome 3MF and STL examples use 125 bars to join 67 pieces into one connected body. Both files passed independent mesh checks.

## Coverage and print geometry

The atlas uses all 12,869 Cliopatria v0.2.2 POLITY records under 1,594 names, from 3400 BC through AD 2024. The source has 508 distinct start dates. Its coverage varies across time and place. Empty space means no displayed record. Parenthesised collections may duplicate their constituents and are hidden by default. Search can still select them. The chart counts displayed identities in the world view. For isolated histories it sums recorded areas, so concurrent claims can count land twice.

Each overview simplifies outlines at 32 projected km and omits fragments under 800 projected km² while keeping at least one per record. The year map, isolation and downloads use 4 km simplification. The world viewer uses the first and last Roman outlines for the extensions to 753 BC and AD 476 and clips Carthage at 146 BC, matching the original examples. The time axis goes directly from 1 BC to AD 1.

The browser holds each boundary through its recorded interval and gives each labelled year one layer of thickness. This produces stepped edges, preserves gaps and keeps short-lived states visible. For smooth interpolation use the [Python generator](models.md). The exporter uses Manifold in a local worker to union simultaneous member polygons before joining time intervals. It alternates a 120 m and 170 m outward buffer between intervals to avoid contacts along a single edge. Both file formats use the same float32 coordinates. Small features and clearances can change. Neighbouring states can overlap, and the files have no built-in print clearance or supports. Review detached components, overhangs, cavities and minimum wall thickness in your slicer.

See [data and attribution](data.md) for source dates, limitations and credit when sharing a model.
