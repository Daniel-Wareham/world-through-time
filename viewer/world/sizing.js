export function bounds(rows, polys) {
  const out = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const r of rows) {
    out[2] = Math.min(out[2], r[1]);
    out[5] = Math.max(out[5], r[2] + 1);
    for (const id of r[3]) {
      const ring = polys[id][0];
      for (let i = 0; i < ring.length; i += 2) {
        const x = ring[i] * 0.01,
          y = ring[i + 1] * 0.01;
        out[0] = Math.min(out[0], x);
        out[1] = Math.min(out[1], y);
        out[3] = Math.max(out[3], x);
        out[4] = Math.max(out[4], y);
      }
    }
  }
  return out;
}

// Both halves of a comparison use their common box to keep placement.
export function desktop(box) {
  const [x, y, first, east, north, end] = box;
  const years = end - first;
  return [
    +(Math.max(east - x, north - y) / 160).toPrecision(8),
    +(years === 1 ? 2 : Math.min(1, 140 / years)).toPrecision(6),
  ];
}

// Coordinates in the files always use mm. Convert only at the UI boundary.
export const unitSize = (units) => (units === 'in' ? 25.4 : 1);
export function displayLength(mm, units) {
  return +(mm / unitSize(units)).toPrecision(7);
}
export function exportRows(item, a, b) {
  return item.rows
    .filter((r) => r[2] >= a && r[1] <= b)
    .map((r) => [r[0], Math.max(r[1], a), Math.min(r[2], b), r[3]]);
}
export function jobData(data, rows, wasm) {
  const parts = {};
  for (const r of rows) for (const id of r[3]) parts[id] = data.parts[id];
  return { rows, parts, wasm: Uint8Array.from(atob(wasm), (c) => c.charCodeAt(0)) };
}
