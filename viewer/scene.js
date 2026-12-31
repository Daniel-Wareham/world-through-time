import { drawLayers } from './layers.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createScene(canvas, handle) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 5000);
  camera.up.set(0, 0, 1);
  camera.position.set(0, -500, 300);
  const controls = new OrbitControls(camera, canvas);
  controls.minZoom = 0.3;
  controls.maxZoom = 30;
  controls.screenSpacePanning = true;
  controls.zoomToCursor = true;
  const group = new T.Group();
  scene.add(group);
  const surface = new T.ShaderMaterial({
    uniforms: {
      level: { value: 0 },
      size: { value: 1 },
      offsetZ: { value: 0 },
      sea: { value: false },
    },
    vertexShader: `
      varying vec3 normalEye;
      varying float height;
      void main(){
        normalEye=normalMatrix*normal;
        height=position.z;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 normalEye;
      varying float height;
      uniform float level, size, offsetZ;
      uniform bool sea;
      void main(){
        if(height+offsetZ>level) discard;
        vec3 n=normalize(normalEye);
        vec3 sun=normalize(vec3(-.55,.78,.43));
        vec3 clay=mix(vec3(.44,.165,.085),vec3(.925,.555,.34),height/size);
        if(sea)clay=mix(vec3(.035,.23,.29),vec3(.21,.655,.69),height/size);
        float d=max(dot(n,sun),0.);
        float sky=clamp(.5+.5*n.y,0.,1.);
        vec3 bounce=vec3(.062,.031,.019)*max(0.,n.x);
        vec3 col=clay*(.50+.33*sky+.45*d)+bounce;
        col+=vec3(.1,.071,.054)*pow(max(0.,dot(n,normalize(sun+vec3(0.,0.,1.)))),12.);
        col+=vec3(.12,.105,.08)*pow(1.-max(0.,n.z),3.);
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const sheet = document.createElement('canvas');
  sheet.width = 1536;
  const texture = new T.CanvasTexture(sheet);
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const planeMat = new T.MeshBasicMaterial({
    map: texture,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  });
  texture.colorSpace = T.SRGBColorSpace;
  const bodies = [];
  const origin = new T.Vector3();
  let plane,
    dims,
    cut,
    mode = true,
    frame,
    span;
  // Attach the control to the right edge of the section plane, even
  // when the model is turned over. Keep the ruler usable at every zoom.
  function placeHandle() {
    handle.hidden = !mode || !plane;
    if (handle.hidden) return;
    const p = 0.045 * span;
    const x = dims[0] / 2 + p,
      y = dims[1] / 2 + p,
      z = cut - origin.z - dims[2] / 2;
    const anchors =
      bodies.length > 1
        ? [
            [x, 0],
            [-x, 0],
            [0, y],
            [0, -y],
          ]
        : [
            [x, y],
            [x, -y],
            [-x, y],
            [-x, -y],
          ];
    const corners = anchors.map(([a, b]) => new T.Vector3(a, b, z).project(camera));
    const corner = corners.reduce((best, v) => (v.x > best.x ? v : best));
    const left = ((corner.x + 1) * canvas.clientWidth) / 2,
      top = ((1 - corner.y) * canvas.clientHeight) / 2;
    handle.style.left = left + 'px';
    handle.style.top = top + 'px';
    handle.hidden =
      left < 12 || left > canvas.clientWidth - 12 || top < 14 || top > canvas.clientHeight - 14;
  }
  function pixelsPerMillimetre() {
    const up = new T.Vector3(0, 0, 1).project(camera);
    const base = new T.Vector3().project(camera);
    return Math.max(
      ((up.y - base.y) * canvas.clientHeight) / 2,
      canvas.clientHeight / (4 * dims[2]),
    );
  }
  function draw() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        renderer.render(scene, camera);
        placeHandle();
        frame = null;
      });
  }
  controls.addEventListener('change', draw);
  function resize() {
    if (!dims) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    const [x, y, z] = dims;
    const mobile = w < 550;
    const focus = bodies.length > 1 && dims[2] < bodies[0].material.uniforms.size.value;
    const padding = mobile ? 1.35 : focus ? 1.37 : 1.18;
    const width = Math.max(
      (x + 0.2 * y) * padding,
      ((0.89 * z + 0.53 * y + 0.09 * x) * (focus ? 1.21 : 1.08) * w) / h,
    );
    camera.left = -width * 0.54;
    camera.right = width * 0.46;
    const shift = mobile ? 22 : focus ? 0.062 * h : 0;
    camera.top = (width * (h / 2 + shift)) / w;
    camera.bottom = (width * (-h / 2 + shift)) / w;
    camera.updateProjectionMatrix();
    draw();
  }
  function reset() {
    controls.target.set(0, 0, 0);
    camera.position.set(0.33 * span, -1.65 * span, 0.95 * span);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.update();
    draw();
  }
  function setMesh(parts, size, base) {
    const first = bodies.length === 0;
    for (const b of bodies) {
      b.geometry.dispose();
      b.material.dispose();
    }
    bodies.length = 0;
    group.clear();
    parts.forEach(({ geometry, offset, height }, i) => {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(geometry.xyz, 3));
      geo.setIndex(new T.BufferAttribute(geometry.faces, 1));
      geo.computeVertexNormals();
      const material = surface.clone();
      material.uniforms.offsetZ.value = offset[2];
      material.uniforms.size.value = height;
      material.uniforms.sea.value = i === 1;
      const b = new T.Mesh(geo, material);
      b.position.fromArray(offset);
      bodies.push(b);
      group.add(b);
    });
    frameRegion(size, base, first);
  }
  function frameRegion(size, base, restore = true) {
    dims = size;
    origin.fromArray(base);
    const [x, y, z] = size;
    span = Math.max(...size);
    camera.far = span * 40;
    group.position.set(-x / 2, -y / 2, -z / 2).sub(origin);
    const pad = 0.045 * span;
    sheet.height = Math.round((sheet.width * (y + 2 * pad)) / (x + 2 * pad));
    texture.dispose();
    if (plane) {
      plane.geometry.dispose();
      group.remove(plane);
    }
    plane = new T.Mesh(new T.PlaneGeometry(x + 2 * pad, y + 2 * pad), planeMat);
    plane.position.set(origin.x + x / 2, origin.y + y / 2, 0);
    group.add(plane);
    resize();
    if (restore) reset();
  }
  function setMode(slicing) {
    mode = slicing;
    if (!plane) return;
    plane.visible = mode;
    for (const b of bodies) b.material.uniforms.level.value = mode ? cut : 1e9;
    draw();
  }
  function section(z, paths, visible) {
    cut = z;
    const pad = 0.045 * span;
    const c = sheet.getContext('2d');
    const w = sheet.width,
      h = sheet.height;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(103,164,156,.115)';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(44,116,112,.62)';
    c.lineWidth = 3;
    c.strokeRect(1.5, 1.5, w - 3, h - 3);
    c.strokeStyle = 'rgba(44,116,112,.21)';
    c.lineWidth = 1.4;
    c.beginPath();
    for (let i = 1; i < 16; i++) {
      c.moveTo((w * i) / 16, 0);
      c.lineTo((w * i) / 16, h);
    }
    for (let i = 1; i < 12; i++) {
      c.moveTo(0, (h * i) / 12);
      c.lineTo(w, (h * i) / 12);
    }
    c.stroke();
    const sx = w / (dims[0] + 2 * pad),
      sy = h / (dims[1] + 2 * pad);
    c.setTransform(sx, 0, 0, -sy, (pad - origin.x) * sx, h - (pad - origin.y) * sy);
    bodies.forEach((b, i) => {
      b.visible = visible[i];
    });
    drawLayers(c, paths, sx, true);
    texture.needsUpdate = true;
    plane.position.z = z;
    setMode(mode);
  }
  function zoom(factor) {
    camera.zoom = T.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom);
    camera.updateProjectionMatrix();
    controls.update();
    draw();
  }
  return { resize, reset, setMesh, frameRegion, section, setMode, zoom, pixelsPerMillimetre };
}
