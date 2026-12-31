// Decode the original indexed STL. The index is delta-coded to shrink the portable HTML.
export async function geometry(model) {
  const bytes = Uint8Array.from(atob(model.data), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const raw = await new Response(stream).arrayBuffer();
  const n = model.vertices,
    xyz = new Float32Array(3 * n);
  const columns = new Float32Array(raw, 0, 3 * n);
  const faces = new Uint32Array(raw, 12 * n);
  for (let i = 0; i < n; i++) {
    xyz[3 * i] = columns[i];
    xyz[3 * i + 1] = columns[n + i];
    xyz[3 * i + 2] = columns[2 * n + i];
  }
  for (let i = 1; i < faces.length; i++) faces[i] += faces[i - 1];
  return { xyz, faces };
}

export function makeSlicer({ xyz, faces }, height) {
  // Bin by Z once. Dragging never scans the entire model.
  const bins = Array.from({ length: 256 }, () => []);
  const bin = (z) => Math.min(255, Math.max(0, Math.floor((z * 256) / height)));
  for (let i = 0; i < faces.length; i += 3) {
    const a = xyz[3 * faces[i] + 2],
      b = xyz[3 * faces[i + 1] + 2],
      c = xyz[3 * faces[i + 2] + 2];
    const last = bin(Math.max(a, b, c));
    for (let j = bin(Math.min(a, b, c)); j <= last; j++) bins[j].push(i);
  }
  const n = xyz.length / 3;
  return (z) => {
    const links = new Map();
    // Each directed triangle crosses two edges. Match adjacent triangles by
    // vertex IDs so tiny islands and holes survive without a rounding tolerance.
    for (const i of bins[bin(z)]) {
      let from, to, x, y;
      for (let k = 0; k < 3; k++) {
        const a = faces[i + k],
          b = faces[i + ((k + 1) % 3)];
        const za = xyz[a * 3 + 2],
          zb = xyz[b * 3 + 2];
        if (za > z === zb > z) continue;
        const id = Math.min(a, b) * n + Math.max(a, b);
        if (za > z) {
          to = id;
          continue;
        }
        from = id;
        const u = (z - za) / (zb - za);
        x = xyz[a * 3] * (1 - u) + xyz[b * 3] * u;
        y = xyz[a * 3 + 1] * (1 - u) + xyz[b * 3 + 1] * u;
      }
      if (from !== undefined) links.set(from, { x, y, to });
    }
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity;
    const path = new Path2D();
    for (const start of links.keys()) {
      let id = start;
      do {
        const p = links.get(id);
        if (!p) throw new Error('Open mesh contour');
        if (id === start) path.moveTo(p.x, p.y);
        else path.lineTo(p.x, p.y);
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        y0 = Math.min(y0, p.y);
        y1 = Math.max(y1, p.y);
        links.delete(id);
        id = p.to;
      } while (id !== start);
      path.closePath();
    }
    return { path, bounds: [x0, y0, x1, y1] };
  };
}
