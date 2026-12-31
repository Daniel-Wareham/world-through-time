[World through time](../README.md) · [Viewer guide](viewer.md) · [Python models](models.md)

# Data and attribution

## Historical boundaries

* **[Cliopatria v0.2.2](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/v0.2.2)** covers worldwide political entities from 3400 BC to AD 2024. It provides irregularly sampled polygon intervals, Wikidata IDs and partial Seshat IDs. The relationship fields describe specific associations. There is no common civilisation identifier across the four Roman names. The importer excludes RELATION rows to avoid annexing allies. See [Bennett et al., Scientific Data](https://doi.org/10.1038/s41597-025-04516-9) for the historical limitations.

The [world viewer](viewer.md#coverage-and-print-geometry) uses Cliopatria for historical territories and [Natural Earth](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/) for modern coastline context. The viewer holds each outline for its recorded interval. The [Python generator](models.md#how-the-mesh-is-made) can interpolate between outlines.

## Other datasets considered

* **[Historical Basemaps](https://github.com/aourednik/historical-basemaps)** provides worldwide GeoJSON snapshots under GPL-3.0. Its PARTOF and SUBJECTO fields help with cultural areas and dependencies. Its widely spaced ancient dates are better suited to broad comparisons.
* **[CShapes 2.0](https://icr.ethz.ch/data/cshapes/)** covers independent states and dependencies worldwide from 1886 to 2019, with earlier European coverage. Its CC BY-NC-SA 4.0 terms restrict commercial use. It is useful for modern history only.

## Dating the Roman example

The [Roman print example](models.md#generate-rome) uses 124 records from the pinned Cliopatria release. Treat dates as atlas labels, especially where they differ from conventional historical dates.

| Source label | Wikidata | Source years | Records |
|---|---|---|---:|
| Roman Kingdom | Q201038 | 750–501 BC | 2 |
| Roman Republic | Q17167 | 500–32 BC | 49 |
| Roman Empire | Q2277 | 31 BC–AD 394 | 55 |
| Western Roman Empire | Q42834 | AD 395–475 | 18 |

The example holds the first outline back to 753 BC and the final one through AD 476. After AD 394 it follows the West. The East continues separately and can be included using `rome-both`. The civil calendar goes directly from 1 BC to AD 1. There are 1,229 labelled years and 1,228 elapsed years between the two end planes. Single-year selections get one year of thickness.

## Attribution

Historical boundaries, projected archives, models, metadata and previews adapted from **Cliopatria v0.2.2**, Bennett et al., Seshat Global History Databank, [source](https://github.com/Seshat-Global-History-Databank/cliopatria/tree/v0.2.2), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes include selection, date extensions, grouping, the early Yuan estimate, reprojection, rasterisation, interpolation, smoothing, mesh simplification and rendering. Retain this attribution with shared outputs. The upstream licence is in [data/LICENSE.md](../data/LICENSE.md).
