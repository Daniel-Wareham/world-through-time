import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import Module from 'manifold-3d';
import { catalogue, validate, presets, startupGroups } from './groups.js';
import { fuse, check } from './solid.js';
import { exportRows } from './sizing.js';
import { empires, indexAffiliations, empireMembers } from './empires.js';
const data = JSON.parse(gunzipSync(readFileSync('build/world-data.json.gz')));
indexAffiliations(data);
const { names, rows, parts } = data;
const at = (cat, name, year) => {
  const r = rows.find((r) => names[r[0]] === name && r[1] <= year && r[2] >= year);
  assert.ok(r, name + ' ' + year);
  return cat.byId[r[0]];
};
const groups = presets;
const families = groups.filter((g) => empires[g.preset]);
assert.equal(families.length, 13);
for (const g of families) {
  assert.equal(g.on, true);
  assert.deepEqual(g.members, empireMembers(empires[g.preset]));
}
const legacy = structuredClone(groups);
for (const g of legacy) {
  const family = empires[g.preset];
  if (family?.home.length === 1) g.on = false;
  else if (family) g.members = [...family.home];
  if (g.preset === 'China') g.members = g.members.filter((n) => n !== 'Republic of China (Taiwan)');
}
assert.deepEqual(startupGroups(legacy, 3), groups);
const custom = { name: 'My history', on: true, members: ['British Raj', 'Canada'] };
const upgradedBritish = startupGroups([...legacy, custom], 3).find(
  (g) => g.preset === 'England and Britain',
);
assert.ok(upgradedBritish.on && !upgradedBritish.members.includes('British Raj'));
assert.ok(upgradedBritish.members.includes('British Africa'));
const homeOnly = structuredClone(groups);
homeOnly.find((g) => g.preset === 'France').members = [...empires.France.home];
assert.deepEqual(startupGroups(homeOnly), homeOnly);
validate(groups, names);
assert.deepEqual(startupGroups(groups), groups);
const all = catalogue(data, { groups });
const british = at(all, 'United Kingdom', 1913);
assert.notEqual(at(all, 'Qatar', 1914), at(all, 'Qatar', 1920));
assert.equal(at(all, 'Kingdom of Belgium', 1913), at(all, 'Belgian Congo', 1913));
for (const name of ['British Raj', 'British Colonial Empire', 'British Africa', 'British Empire'])
  assert.equal(at(all, name, 1913), british);
assert.equal(at(all, 'Kingdom of England', 1550), british);
assert.equal(at(all, 'Emirate of Kuwait', 1922), british);
assert.notEqual(at(all, 'Emirate of Kuwait', 1921), british);
assert.notEqual(at(all, 'Qatar', 1914), british);
assert.equal(at(all, 'Qatar', 1916), british);
assert.notEqual(at(all, 'State of Qatar', 2000), british);
assert.notEqual(at(all, 'Canada', 2024), british);
assert.equal(british.label, 'AD 936 – AD 2024');
assert.equal(at(all, 'French Indochina', 1913), at(all, 'French Third Republic', 1913));
assert.equal(at(all, 'Dutch East Indies', 1913), at(all, 'Netherlands', 1913));
assert.equal(at(all, 'Spanish Empire', 1740), at(all, 'Kingdom of Spain', 1740));
assert.equal(at(all, 'British Colonial Empire', 1913).ids.length, 23);
const partial = structuredClone(groups);
const england = partial.find((g) => g.preset === 'England and Britain');
england.members = england.members.filter((m) => m !== 'British Raj');
const mixed = catalogue(data, { groups: partial });
assert.notEqual(at(mixed, 'British Raj', 1913), at(mixed, 'United Kingdom', 1913));
assert.equal(at(mixed, 'British Colonial Empire', 1913), at(mixed, 'United Kingdom', 1913));
const namedCustom = { name: 'Spain', members: ['Carthage', 'Canada'], on: true };
const upgraded = startupGroups([namedCustom], 0);
validate(upgraded, names);
assert.equal(upgraded.filter((g) => g.name === 'Spain').length, 1);
assert.deepEqual(upgraded[0], namedCustom);
const api = await Module();
api.setup();
for (const item of all.entries.filter((e) => empires[e.group?.preset])) {
  assert.ok(!item.rows.some((r) => names[r[0]].startsWith('(')));
  const year = item.rows.reduce((a, b) => (a[5] > b[5] ? a : b))[2];
  const selected = process.argv.includes('--full') ? item.rows : exportRows(item, year, year);
  const body = fuse(api, selected, parts);
  check(body);
  console.log(item.name, selected.length, 'records', body.faces.length / 3, 'triangles');
}
