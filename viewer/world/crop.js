// Clip whole polygon sets (including holes) in the same projected coordinates
// used by the mesh builder. A crop may split a concave polygon into islands.
export function crop(api, source, region) {
  const [x0, y0, x1, y1] = region.map((v) => Math.round(v * 100));
  const clip = new api.CrossSection([
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ],
  ]);
  function cut(parts) {
    const result = [],
      cache = [],
      areas = [];
    function add(poly) {
      const id = result.push(poly) - 1;
      let area = 0;
      for (const ring of poly) {
        for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2)
          area += ring[j] * ring[i + 1] - ring[i] * ring[j + 1];
      }
      areas.push(Math.abs(area) / 20000);
      return id;
    }
    function fragment(id) {
      if (cache[id]) return cache[id];
      const poly = parts[id],
        outer = poly[0];
      let a = Infinity,
        b = Infinity,
        c = -Infinity,
        d = -Infinity;
      for (let i = 0; i < outer.length; i += 2) {
        a = Math.min(a, outer[i]);
        b = Math.min(b, outer[i + 1]);
        c = Math.max(c, outer[i]);
        d = Math.max(d, outer[i + 1]);
      }
      if (a >= x1 || c <= x0 || b >= y1 || d <= y0) return (cache[id] = []);
      if (a >= x0 && c <= x1 && b >= y0 && d <= y1) return (cache[id] = [add(poly)]);
      const original = new api.CrossSection(
        poly.map((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1]])),
      );
      const inside = clip.intersect(original);
      const ids = [];
      for (const part of inside.decompose()) {
        const rings = part.toPolygons();
        if (rings.length && part.area() > 0) ids.push(add(rings.map((r) => r.flat())));
        part.delete();
      }
      inside.delete();
      original.delete();
      return (cache[id] = ids);
    }
    return { result, fragment, areas };
  }
  try {
    const fine = cut(source.parts),
      far = cut(source.coarse);
    const rows = [];
    for (const row of source.rows) {
      const ids = row[3].flatMap(fine.fragment);
      if (!ids.length) continue;
      let overview = row[4].flatMap(far.fragment);
      if (!overview.length) overview = ids.map((i) => far.result.push(fine.result[i]) - 1);
      rows.push([
        row[0],
        row[1],
        row[2],
        ids,
        overview,
        Math.round(ids.reduce((s, i) => s + fine.areas[i], 0)),
        row[6],
      ]);
    }
    return { region, rows, parts: fine.result, coarse: far.result };
  } finally {
    clip.delete();
  }
}
