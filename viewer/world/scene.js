import { footprint } from './bridges.js';
import { bounds } from './sizing.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import earcut from 'earcut';
import { first, last } from './groups.js';

function worldBox({ extent: [w, h] }) {
  return [-w, -h, first, w, h, last + 1];
}
// Shared projected polygons are triangulated once. Coalesce matching pieces
// across successive dates before constructing columns for the GPU.
function makeGeometry(rows, parts, column) {
  const pieces = new Map(),
    spans = [];
  for (const r of rows) {
    for (const id of r[column]) {
      const key = id * 2048 + r[0],
        old = pieces.get(key);
      if (old && old.end === r[1]) {
        old.end = r[2] + 1;
        continue;
      }
      const piece = { id, owner: r[0], start: r[1], end: r[2] + 1 };
      spans.push(piece);
      pieces.set(key, piece);
    }
  }
  spans.sort((a, b) => b.start - a.start);
  const cache = new Map();
  let points = 0,
    indices = 0;
  for (const { id } of spans) {
    if (!cache.has(id)) {
      const rings = parts[id],
        xy = rings.flat(),
        holes = [],
        edges = [];
      let off = 0;
      for (const ring of rings) {
        if (off) holes.push(off);
        const n = ring.length / 2;
        for (let j = 0; j < n; j++) edges.push(off + ((j + 1) % n));
        off += n;
      }
      cache.set(id, { xy, edges, cap: earcut(xy, holes) });
    }
    const p = cache.get(id);
    points += p.xy.length;
    indices += p.cap.length * 2 + p.edges.length * 6;
  }
  const xyz = new Float32Array(3 * points),
    attr = new Float32Array(3 * points);
  const idx = new Uint32Array(indices),
    ranges = [];
  let v = 0,
    t = 0,
    prev;
  for (const { id, start, end, owner } of spans) {
    if (start !== prev) {
      ranges.push([start, t]);
      prev = start;
    }
    const { xy, edges, cap } = cache.get(id),
      n = edges.length;
    for (let j = 0; j < n; j++) {
      for (let layer = 0; layer < 2; layer++) {
        const k = v + j + layer * n;
        xyz[3 * k] = xy[j * 2] * 0.01;
        xyz[3 * k + 1] = xy[j * 2 + 1] * 0.01;
        xyz[3 * k + 2] = layer ? end : start;
        attr[3 * k] = owner;
        attr[3 * k + 1] = start;
        attr[3 * k + 2] = end;
      }
      const a = v + j,
        b = v + edges[j];
      idx[t++] = a;
      idx[t++] = b;
      idx[t++] = b + n;
      idx[t++] = a;
      idx[t++] = b + n;
      idx[t++] = a + n;
    }
    for (let j = 0; j < cap.length; j += 3) {
      const a = v + cap[j],
        b = v + cap[j + 1],
        c = v + cap[j + 2];
      idx[t++] = a + n;
      idx[t++] = b + n;
      idx[t++] = c + n;
      idx[t++] = c;
      idx[t++] = b;
      idx[t++] = a;
    }
    v += n * 2;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(xyz, 3));
  geo.setAttribute('info', new T.BufferAttribute(attr, 3));
  geo.setIndex(new T.BufferAttribute(idx, 1));
  geo.userData.ranges = ranges;
  return geo;
}

export function createWorld(canvas, handle, data, onPick) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 300000);
  camera.up.set(0, 0, 1);
  camera.position.set(10, -60000, 50000);
  const controls = new OrbitControls(camera, canvas);
  controls.minZoom = 0.18;
  controls.maxZoom = 2000;
  controls.zoomToCursor = true;
  controls.screenSpacePanning = true;
  const pixels = new Uint8Array(2048 * 4);
  const lookup = new T.DataTexture(pixels, 2048, 1);
  lookup.needsUpdate = true;
  const uniforms = {
    colours: { value: lookup },
    cut: { value: last + 1 },
    pick: { value: false },
    bottom: { value: first },
    stretch: { value: 1 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    side: T.FrontSide,
    vertexShader: `
    attribute vec3 info;
    uniform sampler2D colours;
    uniform float cut, bottom, stretch;
    varying vec3 eye;
    varying vec4 paint;
    varying float id;
    varying float cap;
    void main(){
      // Negative owner IDs mark printable bridges. Return the ordinary
      // polity ID in the picking pass.
      id=info.x<0.?-info.x:info.x+1.;
      paint=info.x<0.?vec4(1.,.8,.08,2.):texture2D(colours,vec2((info.x+.5)/2048.,.5));
      float years=clamp(position.z,bottom,cut);cap=step(cut,position.z);
      vec3 p=vec3(position.xy,(years-bottom)*stretch);
      eye=(modelViewMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*vec4(eye,1.);
      if(paint.a<.01||info.y>=cut||info.z<=bottom)gl_Position=vec4(2.,2.,2.,1.);
    }`,
    fragmentShader: `
    varying vec3 eye;
    varying vec4 paint;
    varying float id;
    varying float cap;
    uniform bool pick;
    uniform float cut;
    void main(){
      if(pick){
        float key=floor(id+.5);
        gl_FragColor=vec4(mod(key,256.)/255.,floor(key/256.)/255.,0.,1.);
        return;
      }
      vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
      float sun=max(dot(n,normalize(vec3(-.5,.85,.38))),0.);
      float light=.56+.43*sun+.13*n.y;
      vec3 col=paint.rgb*light;
      if(cap>.98)col=paint.rgb*1.055+.017;
      if(paint.a<.6)col=mix(col,vec3(.92,.9,.84),.7);
      if(paint.a>1.5)col=paint.rgb*(.82+.26*sun);
      gl_FragColor=vec4(col,1.);
    }`,
  });
  let zero = worldBox(data),
    projection = data.projection;
  let atlas = makeGeometry(data.rows, data.coarse, 4);
  const body = new T.Mesh(atlas, mat);
  body.frustumCulled = false;
  scene.add(body);
  let bars;
  function bridges(events, owner) {
    if (bars) {
      body.remove(bars);
      bars.geometry.dispose();
      bars = null;
    }
    if (events.length) {
      const polygons = events.map((e) => [footprint(e)]);
      const layers = events.map(({ base, h }, i) => [
        -owner - 1,
        base / 100,
        (base + h) / 100 - 1,
        [i],
      ]);
      bars = new T.Mesh(makeGeometry(layers, polygons, 3), mat);
      bars.frustumCulled = false;
      body.add(bars);
    }
    draw();
  }
  const pickTarget = new T.WebGLRenderTarget(1, 1);
  const surface = document.createElement('canvas');
  surface.width = 2400;
  surface.height = 1200;
  const paper = new T.CanvasTexture(surface);
  paper.colorSpace = T.SRGBColorSpace;
  paper.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const sheet = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: paper,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  sheet.renderOrder = 1;
  scene.add(sheet);
  let box = zero,
    reversed = false,
    region = null,
    span = 2 * data.extent[0],
    stretch = 1,
    scale = 1,
    rows = null,
    year,
    frame = 0,
    cut = true;
  function positionHandle() {
    if (!cut) {
      handle.hidden = true;
      return;
    }
    const p = new T.Vector3(),
      q = new T.Vector3();
    let max = -Infinity,
      mark;
    for (const [dx, dy] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ]) {
      p.copy(sheet.position);
      p.x += dx * sheet.scale.x;
      p.y += dy * sheet.scale.y;
      q.copy(p).project(camera);
      if (q.x > max) {
        max = q.x;
        mark = q.clone();
      }
    }
    const x = ((max + 1) * canvas.clientWidth) / 2,
      y = ((1 - mark.y) * canvas.clientHeight) / 2;
    handle.hidden = x < 16 || x > canvas.clientWidth - 16 || y < 18 || y > canvas.clientHeight - 18;
    handle.style.left = x + 'px';
    handle.style.top = y + 'px';
  }
  function draw() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        sheet.material.depthTest = camera.position.z < controls.target.z !== reversed;
        renderer.render(scene, camera);
        positionHandle();
        frame = 0;
      });
  }
  controls.addEventListener('change', draw);
  function drawPaper() {
    const c = surface.getContext('2d'),
      w = surface.width,
      h = surface.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    const sx = w / sheet.scale.x,
      sy = h / sheet.scale.y;
    c.setTransform(sx, 0, 0, -sy, w / 2 - sheet.position.x * sx, h / 2 + sheet.position.y * sy);
    c.fillStyle = 'rgba(115,164,168,.085)';
    c.fillRect(box[0] - span, box[1] - span, span * 4, span * 4);
    c.fillStyle = 'rgba(155,151,124,.24)';
    c.fill(data.landPath, 'evenodd');
    c.lineWidth = 1.4 / sx;
    c.strokeStyle = 'rgba(43,86,83,.38)';
    c.stroke(data.landPath);
    c.lineWidth = 1 / sx;
    c.strokeStyle = 'rgba(43,86,83,.21)';
    c.stroke(data.gridPath);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(43,86,83,.5)';
    c.strokeRect(1.5, 1.5, w - 3, h - 3);
    paper.needsUpdate = true;
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    const mobile = w < 600,
      dx = box[3] - box[0],
      dy = box[4] - box[1],
      dz = stretch * (box[5] - box[2]);
    const width = Math.max(
      (dx + 0.15 * dy) * (mobile ? 1.28 : 1.18),
      ((0.67 * dy + 0.8 * dz + 0.06 * dx) * (mobile ? 1.46 : 1.29) * w) / h,
    );
    const shift = rows || region ? 0 : (reversed ? -1 : 1) * Math.min(26, h * 0.04);
    camera.left = -width * 0.535;
    camera.right = width * 0.465;
    camera.top = (width * (h / 2 + shift)) / w;
    camera.bottom = (width * (-h / 2 + shift)) / w;
    camera.updateProjectionMatrix();
    draw();
  }
  function reset(top = false) {
    const dz = stretch * (box[5] - box[2]);
    controls.target.set((box[0] + box[3]) / 2, (box[1] + box[4]) / 2, dz * 0.5);
    camera.position
      .copy(controls.target)
      .add(
        top
          ? new T.Vector3(0, -0.001, 2 * span)
          : new T.Vector3(0.19 * span, -1.9 * span, (reversed ? -1 : 1) * 1.65 * span),
      );
    camera.position
      .sub(controls.target)
      .setLength(Math.max(span * 2.5, dz * 1.5))
      .add(controls.target);
    camera.near = span * 0.0001;
    camera.far = Math.max(span * 20, dz * 4);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.update();
    draw();
  }
  function axis(height, down) {
    const oldHeight = stretch * (box[5] - box[2]);
    scale = height;
    stretch = scale; // Projected km/mm times mm/year.
    const dz = stretch * (box[5] - box[2]);
    uniforms.stretch.value = stretch;
    body.scale.z = down ? -1 : 1;
    body.position.z = down ? dz : 0;
    // Keep the orbit centre relative to the middle of the time span.
    const shift = (dz - oldHeight) * 0.5;
    controls.target.z += shift;
    camera.position.z += shift;
    if (down !== reversed) camera.position.z = 2 * controls.target.z - camera.position.z;
    reversed = down;
    const distance = Math.max(span * 2.5, dz * 1.5);
    camera.position.sub(controls.target).setLength(distance).add(controls.target);
    camera.far = Math.max(span * 20, dz * 4);
    resize();
    controls.update();
    show(year, cut);
  }
  function layout() {
    const dx = box[3] - box[0],
      dy = box[4] - box[1];
    span = Math.max(dx, dy);
    axis(scale, reversed);
    uniforms.bottom.value = box[2];
    sheet.scale.set(dx + 0.04 * span, dy + 0.04 * span, 1);
    sheet.position.set((box[0] + box[3]) / 2, (box[1] + box[4]) / 2, 0);
    drawPaper();
    resize();
    reset();
  }
  function show(t, isSlice) {
    year = t;
    cut = isSlice;
    const end = cut ? Math.max(box[2], Math.min(box[5], t + 1)) : box[5];
    const next = body.geometry.userData.ranges.find(([begin]) => begin < end);
    body.geometry.setDrawRange(next ? next[1] : 0, next ? Infinity : 0);
    sheet.position.z = (reversed ? box[5] - end : end - box[2]) * stretch;
    uniforms.cut.value = end;
    sheet.visible = cut;
    draw();
  }
  function focus(selected, isolated, catalog, aggregates, height, lo, hi, down) {
    const next = isolated ? isolated.rows : null;
    const switched = projection !== data.projection;
    const rebuild = switched || next !== rows || region !== data.region;
    if (rebuild) {
      if (body.geometry !== atlas) body.geometry.dispose();
      if (switched) {
        atlas.dispose();
        projection = data.projection;
        zero = worldBox(data);
        atlas = makeGeometry(data.rows, data.coarse, 4);
      }
      rows = next;
      region = data.region;
      const fine = rows || (region && region[2] - region[0] < 11000);
      body.geometry =
        rows || region
          ? makeGeometry(rows || data.rows, fine ? data.parts : data.coarse, fine ? 3 : 4)
          : atlas;
    }
    if (rebuild || box[2] !== lo || box[5] !== hi + 1) {
      const visibleRows = rows?.filter((r) => r[1] <= hi && r[2] >= lo);
      box = rows
        ? bounds(visibleRows.length ? visibleRows : rows, data.parts)
        : region
          ? [region[0], region[1], lo, region[2], region[3], hi + 1]
          : zero.slice();
      box[2] = lo;
      box[5] = hi + 1;
      scale = height;
      reversed = down;
      layout();
    } else if (scale !== height || down !== reversed) axis(height, down);
    catalog.byId.forEach((e, i) => {
      const colour = parseInt(e.colour.slice(1), 16);
      pixels.set(
        [
          colour >> 16,
          (colour >> 8) & 255,
          colour & 255,
          e.aggregate && !aggregates && selected !== e && !isolated
            ? 0
            : selected && selected !== e && !isolated
              ? 90
              : 255,
        ],
        i * 4,
      );
    });
    lookup.needsUpdate = true;
    show(year, cut);
  }
  function zoom(z) {
    camera.zoom = T.MathUtils.clamp(camera.zoom * z, controls.minZoom, controls.maxZoom);
    camera.updateProjectionMatrix();
    controls.update();
    draw();
  }
  let down;
  canvas.addEventListener('pointerdown', (e) => {
    down = e.button === 0 ? [e.clientX, e.clientY] : null;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const d = renderer.getPixelRatio(),
      pixel = new Uint8Array(4);
    const old = sheet.visible;
    sheet.visible = false;
    uniforms.pick.value = true;
    camera.setViewOffset(
      canvas.width,
      canvas.height,
      Math.floor(e.offsetX * d),
      Math.floor(e.offsetY * d),
      1,
      1,
    );
    renderer.setRenderTarget(pickTarget);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(pickTarget, 0, 0, 1, 1, pixel);
    renderer.setRenderTarget(null);
    camera.clearViewOffset();
    uniforms.pick.value = false;
    sheet.visible = old;
    onPick(pixel[0] + 256 * pixel[1] - 1);
  });
  function step() {
    const a = new T.Vector3(0, 0, stretch).project(camera),
      b = new T.Vector3().project(camera);
    return (
      (reversed ? -1 : 1) *
      Math.max(
        ((a.y - b.y) * canvas.clientHeight) / 2,
        canvas.clientHeight / (5 * (box[5] - box[2])),
      )
    );
  }
  year = last;
  scale = (2 * data.extent[0] * 0.32) / (last + 1 - first);
  layout();
  return { focus, zoom, reset, resize, show, step, axis, bridges };
}
