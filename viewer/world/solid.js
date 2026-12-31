import { connect, routes } from './bridges.js';
// All rings are projected and oriented at build time. Union contemporaries
// in XY first so a polity never double-counts overlapping member records.
export function spans(rows) {
  const bounds = [...new Set(rows.flatMap((r) => [r[1], r[2] + 1]))].sort((a, b) => a - b);
  const out = [];
  for (let i = 1; i < bounds.length; i++) {
    const a = bounds[i - 1],
      b = bounds[i];
    const ids = [...new Set(rows.filter((r) => r[1] <= a && r[2] >= a).flatMap((r) => r[3]))].sort(
      (x, y) => x - y,
    );
    if (!ids.length) continue;
    const last = out.at(-1);
    if (last && last.b === a && last.ids.join() === ids.join()) last.b = b;
    else out.push({ a, b, ids });
  }
  return out;
}

export function fuse(api, rows, parts, progress = () => {}, bridges = null) {
  const slabs = spans(rows);
  if (!slabs.length) throw new Error('No records in this selection');
  const solids = [];
  let union;
  try {
    for (const [i, slab] of slabs.entries()) {
      const loops = [];
      for (const id of slab.ids)
        for (const ring of parts[id]) {
          const points = [];
          for (let j = 0; j < ring.length; j += 2) points.push([ring[j], ring[j + 1]]);
          loops.push(points);
        }
      const initial = new api.CrossSection(loops);
      // A sub-resolution margin avoids edge-only contacts in adjacent
      // extrusions, which otherwise create four-face edges in welded STL.
      const inflated = initial.offset(12 + (i % 2) * 5, 'Miter', 2);
      const shape = inflated.simplify(2);
      initial.delete();
      inflated.delete();
      // Work in hundredths of a kilometre for booleans. The 100
      // makes one year the same numerical size as one projected kilometre.
      const prism = shape.extrude((slab.b - slab.a) * 100);
      const placed = prism.translate([0, 0, slab.a * 100]);
      prism.delete();
      shape.delete();
      solids.push(placed);
      if (i % 10 === 0) progress(i, slabs.length);
    }
    union = api.Manifold.union(solids);
    if (union.status() !== 'NoError' || union.isEmpty() || !(union.volume() > 0))
      throw new Error('Geometry union failed');
    if (bridges?.preview) return { paths: routes(union, (i, n) => progress(i, n, 'bridges')) };
    let events = [];
    if (bridges) {
      const linked = connect(api, union, bridges, (i, n) => progress(i, n, 'bridges'));
      union.delete();
      union = linked.result;
      events = linked.events;
    }
    const mesh = union.getMesh64();
    const xyz = mesh.vertProperties,
      faces = mesh.triVerts;
    if (mesh.numProp !== 3 || mesh.mergeFromVert.length)
      throw new Error('Unexpected mesh attributes');
    const lo = [Infinity, Infinity, Infinity],
      hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < xyz.length; i++) {
      xyz[i] /= 100;
      lo[i % 3] = Math.min(lo[i % 3], xyz[i]);
      hi[i % 3] = Math.max(hi[i % 3], xyz[i]);
    }
    return { xyz, faces, lo, hi, events, volume: union.volume() / 1e6 };
  } finally {
    union?.delete();
    for (const s of solids) s.delete();
  }
}

// Check the directed index edges of the assembled surface, including cavities.
export function check({ xyz, faces }) {
  const edges = new Map(),
    n = xyz.length / 3;
  if (!faces.length || !xyz.every(Number.isFinite)) throw new Error('Empty or invalid surface');
  for (let i = 0; i < faces.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = faces[i + j],
        b = faces[i + ((j + 1) % 3)];
      if (a === b || a >= n || b >= n) throw new Error('Invalid triangle');
      if (!edges.delete(b * n + a)) {
        if (edges.has(a * n + b)) throw new Error('Non-manifold edge');
        edges.set(a * n + b, 1);
      }
    }
  }
  if (edges.size) throw new Error('Open surface');
}
