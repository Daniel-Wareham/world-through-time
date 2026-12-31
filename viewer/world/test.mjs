import { indexAffiliations } from './empires.js';
import { bounds, desktop } from './sizing.js';
import Module from 'manifold-3d';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fuse, check, spans } from './solid.js';
import { physical, stl } from './encode.js';
import {
  date,
  parseYear,
  catalogue,
  validate,
  presets,
  first,
  last,
  commonYear,
  contrastingColour,
} from './groups.js';
import assert from 'node:assert/strict';
const api = await Module();
api.setup();
const data = JSON.parse(gunzipSync(readFileSync('build/world-data.json.gz')));
const { names, rows, parts } = data;
assert.equal(names.length, 1594);
assert.equal(rows.length, 12869);
assert.equal(Math.min(...rows.map((r) => r[1])), first);
assert.equal(Math.max(...rows.map((r) => r[2])), last);
for (let i = first; i <= last; i++) assert.equal(parseYear(date(i)), i);
assert.ok(Number.isNaN(parseYear('0')));
// Keep the raw atlas intact for the per-source mesh audit below.
const indexed = { ...data, names: [...names], rows: rows.map((row) => [...row]) };
indexAffiliations(indexed);
validate(presets, indexed.names);
assert.throws(() =>
  validate(
    [...presets, { name: 'Duplicate polity', on: true, members: ['Ming Dynasty', 'Carthage'] }],
    indexed.names,
  ),
);
const grouped = catalogue(indexed, { groups: presets });
const separate = catalogue(indexed, { groups: [] });
const entry = (c, n) => c.byId[names.indexOf(n)];
assert.equal(entry(grouped, 'Ming Dynasty'), entry(grouped, 'Qing Dynasty'));
assert.notEqual(entry(separate, 'Ming Dynasty'), entry(separate, 'Qing Dynasty'));
assert.equal(entry(grouped, 'Roman Republic').label, '753 BC – AD 1452');
assert.equal(entry(grouped, 'Carthage').hi, parseYear('146 BC'));
assert.deepEqual(
  spans([
    [1, -2, 0, [0]],
    [2, 0, 1, [1]],
    [2, 4, 4, [1]],
  ]),
  [
    { a: -2, b: 0, ids: [0] },
    { a: 0, b: 1, ids: [0, 1] },
    { a: 1, b: 2, ids: [1] },
    { a: 4, b: 5, ids: [1] },
  ],
);
const rome = entry(grouped, 'Roman Republic');
const carthage = entry(grouped, 'Carthage');
assert.equal(commonYear(rome, carthage, parseYear('204 BC')), parseYear('204 BC'));
assert.equal(commonYear(rome, carthage, 1913), parseYear('146 BC'));
assert.equal(commonYear(rome, entry(separate, 'Qing Dynasty'), 1), null);
assert.notEqual(contrastingColour(rome.colour, rome.colour), rome.colour);
let checked = 0,
  t = Date.now(),
  fail = 0,
  faces = 0;
for (const [id, name] of names.entries()) {
  if (process.argv[2] && !name.match(new RegExp(process.argv[2], 'i'))) continue;
  try {
    let start = Date.now();
    const records = rows.filter((r) => r[0] === id);
    const result = fuse(api, records, parts);
    check(result);
    const { v } = physical(result, ...desktop(bounds(records, parts)));
    const welded = new Set();
    for (let i = 0; i < v.length; i += 3) welded.add(v[i] + ',' + v[i + 1] + ',' + v[i + 2]);
    assert.equal(welded.size, v.length / 3, 'Coincident vertices at desktop size');
    if (process.env.WORLD_AUDIT) {
      writeFileSync(process.env.WORLD_AUDIT + '/' + id + '.stl', stl({ v, faces: result.faces }));
      console.log('STL ' + id);
    }
    faces += result.faces.length / 3;
    if (Date.now() - start > 200 || process.argv[2])
      console.log(name, result.faces.length / 3, Date.now() - start);
    checked++;
  } catch (e) {
    console.log('FAIL', name, e.message);
    fail++;
  }
  if ((id + 1) % 200 === 0) console.log(id + 1, Date.now() - t);
}
console.log({ checked, fail, faces, ms: Date.now() - t });
if (fail) process.exitCode = 1;
