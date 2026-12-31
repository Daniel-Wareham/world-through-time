// The fused solid knows which pieces actually float through time, including
// separate occupations of the same place. An enclosed void isn't an island.
function sections(part, z) {
  if (!part.sections.has(z)) {
    const cut = part.body.slice(z);
    try {
      part.sections.set(z, cut.toPolygons());
    } finally {
      cut.delete();
    }
  }
  return part.sections.get(z);
}

// Nearest points of disjoint polygon boundaries occur at a vertex of at
// least one ring. Project in both directions, including onto long edges.
function closest(a, b, best) {
  function project(points, ring, swap) {
    for (const [x, y] of points) {
      let [u, v] = ring.at(-1);
      for (let j = 0; j < ring.length; j++) {
        const [s, t] = ring[j],
          dx = s - u,
          dy = t - v;
        const f = Math.max(
          0,
          Math.min(1, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1)),
        );
        const px = u + dx * f,
          py = v + dy * f;
        const d = (px - x) ** 2 + (py - y) ** 2;
        if (!best || d < best.d)
          best = swap ? { d, x: px, y: py, px: x, py: y } : { d, x, y, px, py };
        u = s;
        v = t;
      }
    }
  }
  for (const p of a)
    for (const q of b) {
      project(p, q, false);
      project(q, p, true);
    }
  return best;
}

function distance(a, b) {
  let d = 0;
  for (let i = 0; i < 2; i++) d += Math.max(0, a.min[i] - b.max[i], b.min[i] - a.max[i]) ** 2;
  return d;
}

// Routing depends only on the selected geometry. Cache the shores so a
// change of print scale or thickness can redraw all bars immediately.
export function routes(solid, progress) {
  const pieces = solid.decompose();
  const parts = pieces
    .map((body) => ({ body, volume: body.volume(), ...body.boundingBox(), sections: new Map() }))
    .filter((p) => p.volume > 0)
    .sort((a, b) => b.volume - a.volume);
  const paths = [];
  try {
    for (let i = 1; i < parts.length; i++) {
      if (i % 8 === 1) progress(i, parts.length - 1);
      const island = parts[i],
        bottom = island.min[2],
        top = island.max[2];
      for (const lost of [false, true]) {
        const z = lost ? top - 50 : bottom + 50;
        const section = sections(island, z);
        const candidates = parts
          .slice(0, i)
          .filter((p) => p.min[2] < z && p.max[2] > z)
          .map((p) => ({ p, d: distance(island, p) }))
          .sort((a, b) => a.d - b.d);
        let path;
        for (const { p, d } of candidates) {
          if (path && d >= path.d) break;
          path = closest(section, sections(p, z), path);
        }
        if (!path) continue;
        paths.push({ i, lost, year: (z - 50) / 100, bottom, top, ...path });
      }
    }
    return paths;
  } finally {
    for (const piece of pieces) piece.delete();
  }
}

// Canonical dimensions in hundredths of a projected km and hundredths
// of a year. Both the WebGL geometry and Manifold use these same boxes.
export function bridgeBoxes(paths, { km, rate, width }) {
  const W = width * km * 100,
    H = (width / rate) * 100;
  const events = [];
  for (const path of paths) {
    const { i, lost, bottom, top, x, y, px, py } = path;
    const h = Math.min(H, top - bottom);
    const base = lost ? top - h : bottom;
    const previous = events.at(-1);
    if (
      lost &&
      previous?.i === i &&
      base === bottom &&
      previous.x === x &&
      previous.y === y &&
      previous.px === px &&
      previous.py === py
    )
      continue;
    events.push({
      ...path,
      base,
      h,
      W,
      length: Math.sqrt(path.d) + W,
      angle: Math.atan2(py - y, px - x),
      cx: (x + px) / 2,
      cy: (y + py) / 2,
    });
  }
  return events;
}
export function footprint({ cx, cy, length, W, angle }) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].flatMap(([u, v]) => [
    cx + (u * length * c - v * W * s) / 2,
    cy + (u * length * s + v * W * c) / 2,
  ]);
}
export function connect(api, solid, options, progress) {
  const events = bridgeBoxes(routes(solid, progress), options);
  const bars = [];
  try {
    for (const { length, W, h, angle, cx, cy, base } of events) {
      const block = api.Manifold.cube([length, W, h], true);
      const turned = block.rotate([0, 0, (angle * 180) / Math.PI]);
      bars.push(turned.translate([cx, cy, base + h / 2]));
      block.delete();
      turned.delete();
    }
    // Remove thin seams from the new junctions before float32 export.
    // Skip simplification when there were no connections to make.
    const joined = api.Manifold.union([solid, ...bars]);
    const result = bars.length ? joined.simplify(0.5) : joined;
    if (result !== joined) joined.delete();
    if (result.status() !== 'NoError' || !(result.volume() > 0)) {
      result.delete();
      throw new Error('Bridge union failed. Try another width.');
    }
    return { result, events };
  } finally {
    for (const item of bars) item.delete();
  }
}
