import { gestures } from './gestures.js';
import { bounds } from './sizing.js';
import { $ } from './ui.js';

function trace(path, points, closed = true) {
  const k = closed ? 0.01 : 1;
  path.moveTo(points[0] * k, points[1] * k);
  for (let j = 2; j < points.length; j += 2) path.lineTo(points[j] * k, points[j + 1] * k);
  if (closed) path.closePath();
}
export function size(canvas) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    r = Math.min(2, devicePixelRatio);
  if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) {
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(h * r);
  }
  const c = canvas.getContext('2d');
  c.setTransform(r, 0, 0, r, 0, 0);
  c.clearRect(0, 0, w, h);
  return { w, h, c };
}
export function mapPaths(data) {
  data.landPath = new Path2D();
  data.gridPath = new Path2D();
  for (const poly of data.land) for (const points of poly) trace(data.landPath, points);
  for (const line of data.grid) trace(data.gridPath, line, false);
}
export function atlasMap(data, select) {
  const canvas = $('map'),
    cache = [],
    tip = $('tooltip');
  mapPaths(data);
  function path(id) {
    if (!cache[id]) {
      const p = new Path2D();
      for (const ring of data.parts[id]) trace(p, ring);
      cache[id] = p;
    }
    return cache[id];
  }
  let cachedParts = data.parts;
  let center = [0, 0],
    scale = 1,
    drawn = [],
    selected,
    active,
    pair;
  function fit() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    if (selected || pair) {
      const current =
        pair && active.size === 2 ? [...active.values()].flatMap((v) => v.rows) : null;
      const b = bounds(
        current || pair?.rows || active.get(selected)?.rows || selected.rows,
        data.parts,
      );
      center = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2];
      scale =
        0.78 * Math.min(canvas.clientWidth / (b[3] - b[0]), canvas.clientHeight / (b[4] - b[1]));
    } else if (data.region) {
      const [x, y, u, v] = data.region;
      center = [(x + u) / 2, (y + v) / 2];
      scale = 0.96 * Math.min(canvas.clientWidth / (u - x), canvas.clientHeight / (v - y));
    } else {
      center = [0, 0];
      scale =
        0.965 *
        Math.min(
          canvas.clientWidth / (2 * data.extent[0]),
          canvas.clientHeight / (2 * data.extent[1]),
        );
    }
    draw();
  }
  function draw() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const { w, h, c } = size(canvas);
    c.save();
    c.translate(w / 2, h / 2);
    c.scale(scale, -scale);
    c.translate(-center[0], -center[1]);
    c.fillStyle = '#e3dece';
    c.strokeStyle = '#afa994';
    c.lineWidth = 0.5 / scale;
    c.fill(data.landPath, 'evenodd');
    c.stroke(data.landPath);
    c.strokeStyle = '#4c797832';
    c.stroke(data.gridPath);
    if (data.region) {
      const [a, b, d, e] = data.region;
      c.lineWidth = 1 / scale;
      c.strokeStyle = '#a45138';
      c.strokeRect(a, b, d - a, e - b);
    }
    drawn = [];
    for (const [entry, { rows }] of active) {
      c.fillStyle = entry.colour;
      c.globalAlpha = selected && entry !== selected ? 0.36 : 1;
      c.strokeStyle = selected === entry ? '#162f2d' : '#fff9ea';
      c.lineWidth = (entry === selected ? 1.25 : 0.42) / scale;
      for (const row of rows)
        for (const id of row[3]) {
          const p = path(id);
          c.fill(p, 'evenodd');
          c.stroke(p);
          drawn.push([entry, p]);
        }
    }
    c.restore();
    // North is radial in polar views. Mark the pole in map coordinates
    // or point toward it from the centre when zoomed past it.
    const polar = data.projection === 'north' || data.projection === 'south';
    const compass = $('north');
    const arrow = compass.querySelector('svg');
    const x = w / 2 - center[0] * scale,
      y = h / 2 + center[1] * scale;
    const visible = polar && x >= 10 && x <= w - 10 && y >= 10 && y <= h - 10;
    compass.firstChild.textContent = data.projection === 'south' ? 'S' : 'N';
    compass.classList.toggle('pole', visible);
    compass.style.left = visible ? x + 'px' : '';
    compass.style.top = visible ? y + 'px' : '';
    arrow.style.display = visible ? 'none' : '';
    arrow.style.transform = polar ? 'rotate(' + Math.atan2(-center[0], -center[1]) + 'rad)' : '';
  }
  function hit(x, y) {
    const c = canvas.getContext('2d');
    const a = (x - canvas.clientWidth / 2) / scale + center[0],
      b = (canvas.clientHeight / 2 - y) / scale + center[1];
    c.save();
    c.resetTransform();
    const picked = drawn.findLast(([, p]) => c.isPointInPath(p, a, b, 'evenodd'))?.[0];
    c.restore();
    return picked;
  }
  function zoom(f, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
    const minScale = Math.min(
      canvas.clientWidth / (4 * data.extent[0]),
      canvas.clientHeight / (4 * data.extent[1]),
    );
    const s = Math.min(5000, Math.max(minScale, scale * f));
    center[0] += (x - canvas.clientWidth / 2) * (1 / scale - 1 / s);
    center[1] -= (y - canvas.clientHeight / 2) * (1 / scale - 1 / s);
    scale = s;
    draw();
  }
  $('mapPlus').onclick = () => zoom(1.65);
  $('mapMinus').onclick = () => zoom(1 / 1.65);
  $('mapFit').onclick = fit;
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-Math.sign(e.deltaY) * 0.2), e.offsetX, e.offsetY);
  };
  gestures(
    canvas,
    (e) => select(hit(e.offsetX, e.offsetY)),
    (from, to) => {
      center[0] -= (to.x - from.x) / scale;
      center[1] += (to.y - from.y) / scale;
      zoom(to.distance / from.distance, to.x, to.y);
    },
  );
  canvas.onpointerdown = canvas.onpointerleave = () => (tip.hidden = true);
  canvas.onpointermove = (e) => {
    if (e.buttons || e.pointerType === 'touch') return;
    const p = hit(e.offsetX, e.offsetY);
    canvas.style.cursor = p ? 'pointer' : 'grab';
    tip.hidden = !p;
    if (p) {
      tip.textContent = p.name;
      tip.style.left = Math.min(innerWidth - 220, e.clientX + 10) + 'px';
      tip.style.top = e.clientY + 13 + 'px';
    }
  };
  return {
    fit,
    update(items, chosen, reset, comparison) {
      if (cachedParts !== data.parts) {
        cache.length = 0;
        cachedParts = data.parts;
      }
      active = items;
      pair = comparison;
      selected = pair ? null : chosen;
      if (reset) fit();
      else draw();
    },
  };
}
