import { geometry, makeSlicer } from './section.js';
import { colours, drawLayers, translateCut } from './layers.js';
import { createScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const { models, title, year } = JSON.parse($('payload').textContent);
$('payload').remove();
const date = (t) => (t <= 0 ? 1 - t + ' BC' : 'AD ' + t);
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
let model,
  land,
  slicer,
  sections,
  tick = year,
  scene,
  playing = false,
  slicing = true;
let speed = 1,
  lastTime,
  carry,
  zoom = 1,
  center,
  fit = false,
  ready = false,
  request = 0;
const chart = $('chart'),
  map = $('map');
document.title = $('title').textContent = title;
models.forEach((m, i) => $('model').add(new Option(m.label, i)));
$('modelChoice').hidden = models.length < 2;
$('romeNote').hidden = !models[0].frames.some((f) => f[2] === 'Roman Kingdom');

const paired = !!models[0].partner;
let shared = paired,
  warsOnly = false,
  partnerSlicer,
  lo,
  hi,
  size,
  base,
  metric,
  inspecting = false;
const visible = [true, true];

document.body.classList.toggle('paired', paired);
$('singleStats').hidden = paired;
for (const id of ['pairStats', 'range', 'pairNote']) $(id).hidden = !paired;
const punic = paired && models[0].partner.label === 'Carthage' && models[0].name === 'Rome';
$('warSources').hidden = $('carthageNote').hidden = !punic;
if (punic) $('range').add(new Option('Punic Wars', 'wars'), 1);
if (paired) {
  $('primaryName').textContent = models[0].name;
  $('partnerName').textContent = models[0].partner.label;
  $('contact').onclick = () => {
    inspecting = !inspecting;
    fit = false;
    homeMap();
    drawMap();
  };
  for (const [i, id] of ['primarySwitch', 'partnerSwitch'].entries()) {
    $(id).onclick = () => {
      visible[i] = !visible[i];
      if (!visible[i]) visible[1 - i] = true;
      inspecting = false;
      homeMap();
      chartBase();
      show(tick);
    };
  }
}
function context(canvas) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const dpr = Math.min(3, devicePixelRatio);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return [ctx, w, h];
}

function chartBase() {
  const [c, w, h] = context(chart);
  const lines = paired ? [model, model.partner] : [model];
  const peak = Math.max(
    1,
    ...lines.map((m) => Math.max(...m.areas.slice(Math.max(0, lo - m.lo), hi - m.lo + 1))),
  );
  const x = (t) => (w * (t - lo)) / Math.max(1, hi - lo);
  lines.forEach((m, i) => {
    if (!visible[i]) return;
    const line = new Path2D();
    const start = Math.max(lo, m.lo),
      end = Math.min(hi, m.hi);
    for (let t = start; t <= end; t++) line.lineTo(x(t), h - ((h - 4) * m.areas[t - m.lo]) / peak);
    c.strokeStyle = colours[i].stroke;
    c.lineWidth = 1.7;
    c.stroke(line);
    line.lineTo(x(end), h);
    line.lineTo(x(start), h);
    line.closePath();
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, colours[i].fill + '85');
    grad.addColorStop(1, colours[i].fill + '28');
    c.fillStyle = grad;
    c.fill(line);
  });
  if (paired && visible.every(Boolean)) {
    c.fillStyle = '#dc9d16';
    model.comparison.measurements.forEach((m, i) => {
      if (m?.overlap > 0)
        c.fillRect(x(model.partner.lo + i) - 0.5, 0, Math.max(1, w / (hi - lo)), 4);
    });
  }
  const ticks = $('ticks');
  ticks.replaceChildren();
  const step =
    [1, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000].find((s) => s * w >= 95 * (hi - lo)) ||
    5000;
  function add(t) {
    const label = document.createElement('span');
    label.textContent = date(t);
    label.style.left = ((t - lo) * 100) / Math.max(1, hi - lo) + '%';
    label.style.transform = 'translateX(' + (t === lo ? 0 : t === hi ? -100 : -50) + '%)';
    ticks.append(label);
    if (t !== lo && t !== hi) {
      c.fillStyle = '#50443415';
      c.fillRect(((t - lo) * w) / (hi - lo), 0, 1, h);
    }
  }
  add(lo);
  for (let i = Math.ceil((lo - 1) / step) * step; i < hi; i += step) {
    const t = i < 0 ? i + 1 : i === 0 ? 1 : i;
    if ((Math.min(t - lo, hi - t) * w) / (hi - lo) > 85) add(t);
  }
  if (hi > lo) add(hi);
}

function homeMap() {
  zoom = 1;
  center = [base[0] + size[0] / 2, base[1] + size[1] / 2];
}
function baseScale() {
  return 0.9 * Math.min(map.clientWidth / size[0], map.clientHeight / size[1]);
}
function drawMap() {
  if (!ready) return;
  const [c, w, h] = context(map);
  if (fit) {
    const bounds = sections.filter(Boolean).map((s) => s.bounds);
    const [a, b, x, y] = [0, 1, 2, 3].map((i) =>
      (i < 2 ? Math.min : Math.max)(...bounds.map((v) => v[i])),
    );
    if (isFinite(a)) {
      center = [(a + x) / 2, (b + y) / 2];
      zoom = clamp((0.75 * Math.min(w / (x - a), h / (y - b))) / baseScale(), 1, 100);
    } else homeMap();
  }
  if (inspecting && metric) {
    const [[ax, ay], [bx, by]] = metric.pair;
    center = [(ax + bx) / 2, (ay + by) / 2];
    const extent = Math.max(metric.overlap > 0 ? 14 : 6, 2.4 * Math.hypot(ax - bx, ay - by));
    zoom = clamp(Math.min(w, h) / extent / baseScale(), 1, 80);
  }
  const k = baseScale() * zoom;
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(k, -k);
  c.translate(-center[0], -center[1]);
  c.fillStyle = '#f2eee0';
  c.fill(land, 'evenodd');
  c.strokeStyle = '#b1bdb2';
  c.lineWidth = 0.75 / k;
  c.lineJoin = 'round';
  c.stroke(land);
  drawLayers(
    c,
    sections.map((s) => s?.path),
    k,
  );
  if (inspecting && metric && !metric.overlap) {
    const [[ax, ay], [bx, by]] = metric.pair;
    c.lineWidth = 2.5 / k;
    c.strokeStyle = '#663d07';
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.stroke();
    for (const [x, y] of metric.pair) {
      c.fillStyle = '#ffcf4d';
      c.beginPath();
      c.arc(x, y, 4 / k, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  }
  $('contact').setAttribute('aria-pressed', inspecting);
  $('inspect').textContent = inspecting ? 'Zoom out' : 'Inspect';
  c.restore();
  $('mapFit').setAttribute('aria-pressed', fit);
  $('mapFit').title = fit ? 'Show full region' : 'Fit territory';
  $('mapOut').disabled = zoom <= 1;
  $('mapIn').disabled = zoom >= 100;
}
function mapZoom(factor, x = map.clientWidth / 2, y = map.clientHeight / 2) {
  inspecting = false;
  fit = false;
  const next = clamp(zoom * factor, 1, 100);
  const delta = (1 / zoom - 1 / next) / baseScale();
  center[0] += (x - map.clientWidth / 2) * delta;
  center[1] -= (y - map.clientHeight / 2) * delta;
  zoom = next;
  if (zoom === 1) homeMap();
  drawMap();
}
map.onwheel = (e) => {
  e.preventDefault();
  mapZoom(Math.exp(-e.deltaY * 0.002), e.offsetX, e.offsetY);
};
map.onpointerdown = (e) => {
  map.setPointerCapture(e.pointerId);
};
map.onpointermove = (e) => {
  if (!map.hasPointerCapture(e.pointerId)) return;
  inspecting = false;
  fit = false;
  const k = baseScale() * zoom;
  center[0] = clamp(center[0] - e.movementX / k, 0, model.dims[0]);
  center[1] = clamp(center[1] + e.movementY / k, 0, model.dims[1]);
  drawMap();
};
$('mapIn').onclick = () => mapZoom(1.6);
$('mapOut').onclick = () => mapZoom(0.625);
$('mapFit').onclick = () => {
  inspecting = false;
  fit = !fit;
  homeMap();
  drawMap();
};

function setDomain() {
  const span = shared ? model.partner : model;
  lo = warsOnly ? -263 : span.lo;
  hi = span.hi;
  base = [0, 0, 0];
  size = model.dims.slice();
  if (shared) {
    const [x0, y0, x1, y1] = model.comparison.bounds;
    base = [x0, y0, 0];
    size = [x1 - x0, y1 - y0, model.heights[hi - model.lo]];
  }
  for (const id of ['timeline', 'vertical']) {
    $(id).min = lo;
    $(id).max = hi;
  }
  $('handle').setAttribute('aria-valuemin', lo);
  $('handle').setAttribute('aria-valuemax', hi);
  $('late').textContent = date(hi);
  $('early').textContent = date(lo);
  $('period').textContent = date(lo) + ' – ' + date(hi);
  $('range').value = warsOnly ? 'wars' : shared ? 'shared' : 'all';
  fit = false;
  inspecting = false;
  homeMap();
}
function rangeChange(focus, wars = false) {
  shared = focus;
  warsOnly = wars;
  setDomain();
  scene?.frameRegion(size, base);
  chartBase();
  show(tick);
}
$('range').onchange = () => {
  play(false);
  mode(true);
  rangeChange($('range').value !== 'all', $('range').value === 'wars');
};
function show(t) {
  if (!ready) return;
  tick = clamp(Math.round(t), lo, hi);
  const i = tick - model.lo;
  const pct = (100 * (tick - lo)) / Math.max(1, hi - lo) + '%';
  const label = date(tick);
  $('date').textContent = $('marker').firstChild.textContent = label;
  $('handle').setAttribute('aria-valuenow', tick);
  $('handle').setAttribute('aria-valuetext', label);
  $('marker').style.bottom = pct;
  $('pin').style.left = pct;
  for (const id of ['timeline', 'vertical']) {
    $(id).value = tick;
    $(id).setAttribute('aria-valuetext', label);
  }
  $('prev').disabled = tick === lo;
  $('next').disabled = tick === hi;
  $('era').textContent =
    model.frames.find((f) => f[0] <= tick && f[1] >= tick)?.[2] || 'No recorded territory';
  $('area').textContent = model.areas[i].toLocaleString('en-GB') + ' km²';
  const z = model.heights[i];
  sections = [visible[0] ? slicer(z) : null];
  if (paired) {
    const j = tick - model.partner.lo;
    const active = j >= 0 && tick <= model.partner.hi;
    if (active && punic) {
      const bc = 1 - tick;
      const war = [
        [264, 241, 'First'],
        [218, 201, 'Second'],
        [149, 146, 'Third'],
      ].find(([from, to]) => bc <= from && bc >= to);
      if (war) $('era').textContent = war[2] + ' Punic War';
    }
    const second =
      visible[1] && active
        ? translateCut(partnerSlicer(model.partner.heights[j]), model.comparison.offset)
        : null;
    sections.push(second);
    $('primaryArea').textContent = $('area').textContent;
    $('partnerArea').textContent = active
      ? model.partner.areas[j].toLocaleString('en-GB') + ' km²'
      : 'Outside dates';
    $('primarySwitch').setAttribute('aria-pressed', visible[0]);
    $('partnerSwitch').setAttribute('aria-pressed', visible[1]);
    metric = visible.every(Boolean) && active ? model.comparison.measurements[j] : null;
    if (!metric && inspecting) {
      inspecting = false;
      homeMap();
    }
    $('contact').disabled = !metric;
    $('inspect').hidden = !metric;
    $('contact').classList.toggle('overlap', !!metric?.overlap);
    $('distance').textContent = !metric
      ? active
        ? 'Show both territories to compare'
        : 'No shared record'
      : metric.overlap
        ? 'Overlap · ' + Math.round(metric.overlap).toLocaleString('en-GB') + ' km²'
        : 'Closest gap · ' + metric.gap.toFixed(1) + ' km';
  }
  scene?.section(
    z,
    sections.map((s) => s?.path),
    visible,
  );
  drawMap();
}
function mode(cut) {
  slicing = cut;
  $('slice').setAttribute('aria-pressed', cut);
  $('whole').setAttribute('aria-pressed', !cut);
  scene?.setMode(cut);
}
$('slice').onclick = () => mode(true);
$('whole').onclick = () => {
  play(false);
  if (shared) rangeChange(false);
  mode(false);
};
$('reset').onclick = () => scene?.reset();
$('zoomIn').onclick = () => scene?.zoom(1.3);
$('zoomOut').onclick = () => scene?.zoom(1 / 1.3);

function advance(time) {
  if (!playing) return;
  carry += Math.min(time - lastTime, 200) * (warsOnly ? 0.007 : 0.035) * speed;
  lastTime = time;
  if (carry >= 1) {
    const n = Math.floor(carry);
    carry -= n;
    show(tick + n);
    if (tick === hi) play(false);
  }
  if (playing) request = requestAnimationFrame(advance);
}
function play(on) {
  cancelAnimationFrame(request);
  playing = on && ready;
  $('toggle').firstChild.firstChild.setAttribute('href', playing ? '#pause' : '#play');
  $('toggle').title = playing ? 'Pause timeline' : 'Play timeline';
  if (playing) {
    if (!slicing) mode(true);
    if (tick === hi) show(lo);
    carry = 0;
    lastTime = performance.now();
    request = requestAnimationFrame(advance);
  }
}
function seek(t) {
  play(false);
  if (!slicing) mode(true);
  show(clamp(t, lo, hi));
}
$('toggle').onclick = () => play(!playing);
$('speed').onclick = () => {
  speed = { 1: 2, 2: 5, 5: 0.25, 0.25: 1 }[speed];
  $('speed').textContent = speed + '×';
};
$('prev').onclick = () => seek(tick - 1);
$('next').onclick = () => seek(tick + 1);
for (const id of ['timeline', 'vertical'])
  $(id).oninput = () => {
    seek(+$(id).value);
  };
let drag;
$('handle').onpointerdown = (e) => {
  if (!ready || !scene) return;
  e.preventDefault();
  play(false);
  drag = { y: e.clientY, tick, step: scene.pixelsPerMillimetre() * model.settings.mm_per_year };
  $('handle').setPointerCapture(e.pointerId);
};
$('handle').onpointermove = (e) => {
  if (drag && $('handle').hasPointerCapture(e.pointerId))
    show(drag.tick + (drag.y - e.clientY) / drag.step);
};
$('handle').onlostpointercapture = () => {
  drag = null;
};
function edit(active) {
  $('date').hidden = active;
  $('jump').hidden = !active;
  if (active) {
    play(false);
    $('year').setCustomValidity('');
    $('year').value = date(tick);
    $('year').focus();
    $('year').select();
  }
}
$('date').onclick = () => edit(true);
$('year').oninput = () => $('year').setCustomValidity('');
$('jump').onsubmit = (e) => {
  e.preventDefault();
  const match = $('year')
    .value.trim()
    .match(/^(AD\s*|CE\s*|-)?(\d{1,5})\s*(BC[E]?|AD|CE)?$/i);
  const n = match && Number(match[2]);
  const t = match && (match[1] === '-' || /^BC/i.test(match[3])) ? 1 - n : n;
  if (!n || t < model.lo || t > model.hi) {
    $('year').setCustomValidity(
      'Enter a year from ' + date(model.lo) + ' to ' + date(model.hi) + ', skipping zero.',
    );
    $('year').reportValidity();
    return;
  }
  edit(false);
  if (shared && (t < lo || t > hi)) rangeChange(t >= model.partner.lo && t <= model.partner.hi);
  seek(t);
};
document.addEventListener('pointerdown', (e) => {
  if (!$('jump').contains(e.target)) edit(false);
});
document.onkeydown = (e) => {
  if (!ready || $('details').open) return;
  if (e.target === $('handle') && (e.key === 'Home' || e.key === 'End')) {
    e.preventDefault();
    seek(e.key === 'Home' ? lo : hi);
    return;
  }
  if (e.key === 'Escape') edit(false);
  if (e.target.matches('select,input[type=text]') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'].includes(e.key)) {
    e.preventDefault();
    seek(tick + (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1));
  } else if (e.code === 'Space' && !e.target.closest('button')) {
    e.preventDefault();
    play(!playing);
  }
};
$('about').onclick = () => {
  play(false);
  $('details').showModal();
};
$('close').onclick = () => $('details').close();
$('details').onclick = (e) => {
  if (e.target === $('details') && e.offsetX < 0) $('details').close();
};

async function load(index) {
  play(false);
  ready = false;
  $('model').disabled = true;
  $('status').hidden = false;
  model = models[index];
  const parts = await Promise.all(
    (paired ? [model, model.partner] : [model]).map(async (m, i) => ({
      geometry: await geometry(m),
      height: m.dims[2],
      offset: i ? model.comparison.offset : [0, 0, 0],
    })),
  );
  slicer = makeSlicer(parts[0].geometry, parts[0].height);
  if (paired) partnerSlicer = makeSlicer(parts[1].geometry, parts[1].height);
  setDomain();
  if (scene) {
    scene.setMesh(parts, size, base);
    $('status').hidden = true;
  }
  land = new Path2D();
  for (const ring of model.land) {
    ring.forEach(([x, y], i) => (i ? land.lineTo(x, y) : land.moveTo(x, y)));
    land.closePath();
  }
  const s = model.settings;
  $('modelInfo').textContent =
    model.label +
    ' · ' +
    s.km_per_mm +
    ' projected km per mm, ' +
    s.mm_per_year +
    ' mm per year. ' +
    (s.smooth_years
      ? 'Temporal smoothing uses a ' + s.smooth_years + '-year standard deviation. '
      : '') +
    (s.stem_mm ? 'Small early outlines are widened to about ' + s.stem_mm + ' mm. ' : '') +
    'The first and final cuts sit just inside the end faces.';
  if (paired) {
    $('modelInfo').textContent +=
      ' Common solid volume is ' + model.comparison.volume.toFixed(3) + ' mm³.';
  }
  ready = true;
  chartBase();
  show(tick);
  $('model').disabled = false;
}
function error(e) {
  $('status').hidden = false;
  $('status').textContent = 'Unable to display this model. ' + e.message;
  console.error(e);
}
try {
  scene = createScene($('space'), $('handle'));
} catch (e) {
  $('status').textContent =
    '3D needs WebGL 2. Open this file in a browser with graphics acceleration enabled. The map and timeline still work.';
}
$('model').onchange = () => load(+$('model').value).catch(error);
load(0).catch(error);
new ResizeObserver(() => {
  if (ready) {
    scene?.resize();
    drawMap();
    chartBase();
  }
}).observe($('stage'));
