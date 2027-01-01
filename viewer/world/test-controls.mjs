import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import { crop } from './crop.js';
import { fuse, check } from './solid.js';
import { physical, stl, threeMF } from './encode.js';
import { bounds, displayLength, unitSize, exportRows } from './sizing.js';
import { bridgeBoxes, footprint } from './bridges.js';
import { unzipSync, strFromU8 } from 'fflate';

// Matching reverse edges in pairs alone would accept a duplicated shell.
const tetra = {
  xyz: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
  faces: [0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2],
};
check(tetra);
for (const faces of [
  tetra.faces.concat(tetra.faces),
  tetra.faces.slice(3),
  [0, 2, 1, ...tetra.faces.slice(3)],
  [0, 0, 2],
  [-1, 1, 2],
  [1.5, 1, 2],
  [0, 1, 4],
  [0, 1],
])
  assert.throws(() => check({ ...tetra, faces }));
assert.throws(() => check({ ...tetra, xyz: [Infinity, ...tetra.xyz.slice(1)] }));
assert.throws(() => physical(tetra, Infinity, 1));
assert.throws(() => physical(tetra, 1, 0));
const shared = [-10, -10, 20];
const earlier = physical(tetra, 2, 0.5, shared, true);
const later = physical(
  { ...tetra, xyz: tetra.xyz.map((v, i) => (i % 3 === 2 ? v + 8 : v)) },
  2,
  0.5,
  shared,
  true,
);
assert.deepEqual([...earlier.v.slice(0, 3)], [5, 5, 10]);
assert.deepEqual([...later.v.slice(0, 3)], [5, 5, 6]);
assert.deepEqual(earlier.faces.slice(0, 3), [0, 2, 1]);

const api = await Module();
api.setup();
const rectangle = (a, b, c, d) => [[a, b, c, b, c, d, a, d]];
const parts = [rectangle(0, 0, 2000, 2000), rectangle(3000, 300, 3400, 700)];
// Multiple occupations of one island, followed by a true gap in the record.
const rows = [
  [0, -9, 20, [0], [0], 400],
  [0, -7, 0, [1], [1], 16],
  [0, 5, 15, [1], [1], 16],
  [0, 30, 31, [1], [1], 16],
];
const source = { parts, coarse: parts, rows };
const area = crop(api, source, [10, 1, 32, 10]);
assert.deepEqual(bounds(area.rows, area.parts), [10, 1, -9, 32, 10, 32]);
assert.deepEqual(
  area.rows.map((r) => r[5]),
  [90, 8, 8, 8],
);
assert.equal(crop(api, source, [21, 0, 29, 20]).rows.length, 0);
assert.deepEqual(bounds(rows, parts), [0, 0, -9, 34, 20, 32]);
const donut = [...parts[0], [100, 100, 100, 300, 300, 300, 300, 100]];
const hole = crop(
  api,
  { ...source, parts: [donut], coarse: [donut], rows: [rows[0]] },
  [0, 0, 10, 10],
);
assert.equal(hole.rows[0][5], 96);
assert.equal(hole.parts[0].length, 2);
const plain = fuse(api, rows, parts);
const linked = fuse(api, rows, parts, undefined, { width: 1.2, km: 1, rate: 1 });
check(plain);
check(linked);
assert.ok(linked.volume > plain.volume);
assert.deepEqual(
  linked.events.map((e) => e.year).sort((a, b) => a - b),
  [-7, 0, 5, 15],
);
assert.equal(linked.events.filter((e) => e.lost).length, 2);
for (const { lost, base, h, year } of linked.events) {
  assert.equal(lost ? base + h : base, (year + Number(lost)) * 100);
  assert.equal(h, 120);
}
const a = physical(linked, 1, 1),
  b = physical(linked, 1, 1, undefined, true);
for (let i = 0; i < a.v.length; i += 3) {
  assert.equal(a.v[i], b.v[i]);
  assert.equal(a.v[i + 1], b.v[i + 1]);
  assert.ok(Math.abs(a.v[i + 2] + b.v[i + 2] - 41) < 0.00001);
}
for (let i = 0; i < a.faces.length; i += 3) assert.equal(a.faces[i + 1], b.faces[i + 2]);
assert.equal(new DataView(stl(b).buffer).getUint32(80, true), linked.faces.length / 3);
const model = strFromU8(unzipSync(threeMF(b, 'test', '#FFFFFF', 'test'))['3D/3dmodel.model']);
assert.equal(model.match(/<triangle /g).length, linked.faces.length / 3);
console.log(
  'Crop, holes, repeated acquisitions, gaps, downward time and both file formats passed.',
);

const preview = fuse(api, rows, parts, undefined, { preview: true });
assert.equal(displayLength(12.7, 'in'), 0.5);
assert.equal(displayLength(0.5 * unitSize('in'), 'mm'), 12.7);
assert.equal(displayLength(25.4, 'in'), 1);
assert.deepEqual(
  exportRows({ rows }, -3, 0).map((r) => r.slice(1, 3)),
  [
    [-3, 0],
    [-3, 0],
  ],
);
for (const scale of [
  { width: 1.2, rate: 1, km: 1 },
  { width: 0.06 * 25.4, rate: 0.127, km: 3 },
]) {
  const boxes = bridgeBoxes(preview.paths, scale);
  const mesh = fuse(api, rows, parts, undefined, scale);
  assert.deepEqual(boxes, mesh.events);
  for (const box of boxes) {
    const [ax, ay, bx, by, cx, cy] = footprint(box);
    assert.ok(Math.abs(Math.hypot(bx - ax, by - ay) - box.length) < 1e-6);
    assert.ok(Math.abs(Math.hypot(cx - bx, cy - by) / 100 / scale.km - scale.width) < 1e-6);
  }
}
console.log(
  'Metric/imperial conversion, clipped intervals and preview/export bridge geometry match.',
);
