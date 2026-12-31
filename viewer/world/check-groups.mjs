import { bounds, desktop } from './sizing.js';
import Module from 'manifold-3d';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fuse, check } from './solid.js';
import { physical, stl, threeMF } from './encode.js';
import { indexAffiliations } from './empires.js';
import { catalogue, presets, validate } from './groups.js';
const api = await Module();
api.setup();
const data = JSON.parse(gunzipSync(readFileSync('build/world-data.json.gz')));
indexAffiliations(data);
const { names, parts } = data;
const groups = presets.map((g) => ({ ...g, on: true }));
validate(groups, names);
const { entries } = catalogue(data, { groups });
for (const { name, rows: records, group, colour } of entries) {
  if (!group || (process.argv[4] && !new RegExp(process.argv[4]).test(name))) continue;
  const start = Date.now();
  const [km, rate] = desktop(bounds(records, parts));
  const width = Number(process.argv[3]);
  const r = fuse(api, records, parts, undefined, width ? { km, rate, width } : null);
  check(r);
  const m = physical(r, km, rate);
  if (process.argv[2]) {
    writeFileSync(process.argv[2] + '/' + name + '.stl', stl(m));
    writeFileSync(process.argv[2] + '/' + name + '.3mf', threeMF(m, name, colour, 'offline check'));
  }
  console.log(name, r.faces.length / 3, r.events.length, Date.now() - start);
}
