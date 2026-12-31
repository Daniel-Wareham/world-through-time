import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import {
  catalogue,
  defaultSettings,
  restoreSettings,
  storedSettings,
  validate,
  displayGroup,
  colour,
} from './groups.js';
import { branches, destination, partsOf, route, releaseSingles } from './hierarchy.js';
import { indexAffiliations } from './empires.js';
import { exportRows } from './sizing.js';

const data = JSON.parse(gunzipSync(readFileSync('build/world-data.json.gz')));
indexAffiliations(data);
const { names } = data;
const find = (catalog, name) => catalog.byId[names.indexOf(name)];
const settings = defaultSettings();
const british = settings.groups.find((g) => g.preset === 'England and Britain');
const regions = new Map(branches(british));
const asia = regions.get('South Asia');
const home = regions.get('Home states');
const roundtrip = (s) =>
  restoreSettings(JSON.parse(JSON.stringify(storedSettings(s))), names, s.projection);
assert.equal(settings.rememberGroups, false);
const whole = catalogue(data, settings);
assert.equal(find(whole, 'British Raj').name, 'British Empire · combined');
route(british, [...british.members], 'separate');
route(british, home, 'own');
route(british, asia, 'own');
// A hard reload still sees local storage. Both old settings (no switch)
// and an explicit opt-out must ignore any saved grouping choices.
const example = { name: 'My territories', on: true, members: ['Canada', 'Carthage'] };
const changes = {
  ...settings,
  groups: [...settings.groups, example],
  joinRome: false,
  units: 'in',
  down: true,
  aggregate: true,
  projection: 'north',
  century: 10,
};
const legacy = { ...changes };
delete legacy.rememberGroups;
const initial = {
  ...defaultSettings(),
  units: 'in',
  down: true,
  aggregate: true,
  projection: 'north',
};
assert.deepEqual(restoreSettings(legacy, names, 'north'), initial);
assert.deepEqual(restoreSettings(changes, names, 'north'), initial);
assert.deepEqual(roundtrip(changes), initial);
changes.rememberGroups = true;
const remembered = roundtrip(changes);
assert.deepEqual(remembered.groups, changes.groups);
assert.equal(remembered.joinRome, false);
assert.equal(remembered.rememberGroups, true);
assert.equal(remembered.century, null);
remembered.rememberGroups = false;
const stored = storedSettings(remembered);
for (const key of ['groups', 'groupVersion', 'joinRome']) assert.ok(!(key in stored));
assert.deepEqual(roundtrip(remembered), initial);
assert.equal(find(catalogue(data, remembered), 'British Raj').name, 'British South Asia');
assert.equal(find(catalogue(data, remembered), 'Canada').name, example.name);
settings.rememberGroups = true;
const split = catalogue(data, roundtrip(settings));
const england = find(split, 'United Kingdom'),
  india = find(split, 'British Raj');
assert.equal(england.name, 'England and Britain');
assert.equal(india.name, 'British South Asia');
assert.notEqual(england.colour, india.colour);
assert.equal(find(split, 'British East India Company').name, india.name);
assert.equal(find(split, 'British Africa').group, undefined);
assert.deepEqual(new Set(england.aliases), new Set(home));
assert.deepEqual(new Set(india.aliases), new Set(asia));
for (const [entry, members] of [
  [england, home],
  [india, asia],
]) {
  const rows = exportRows(entry, entry.lo, entry.hi);
  assert.ok(rows.length > 0 && rows.every((r) => members.includes(names[r[0]])));
}
assert.equal(destination(british, 'British Ceylon'), 'own');
route(british, ['British Ceylon'], 'separate');
route(british, regions.get('Africa'), 'parent');
const mixed = catalogue(data, roundtrip(settings));
assert.equal(find(mixed, 'British Ceylon').group, undefined);
assert.equal(find(mixed, 'British Raj').aliases.length, 2);
assert.equal(find(mixed, 'British Africa').name, 'British Empire · combined');
assert.equal(find(mixed, 'Kingdom of England').name, 'England and Britain');
route(british, ['British Raj'], 'parent');
releaseSingles(british);
assert.equal(destination(british, 'British East India Company'), 'separate');
assert.equal(destination(british, 'British Raj'), 'parent');
assert.throws(
  () =>
    validate(
      [...settings.groups, { name: 'Overlap', members: ['British Raj', 'Canada'], on: true }],
      names,
    ),
  /already/,
);
route(british, [...british.members], 'separate');
assert.equal(find(catalogue(data, roundtrip(settings)), 'British Raj').group, undefined);

// Splitting every branch must conserve all records, including the early
// Yuan estimate and dated British Gulf affiliations.
const regional = defaultSettings();
regional.rememberGroups = true;
for (const g of regional.groups) {
  const labels = new Set([colour(displayGroup(g))]);
  for (const [, members] of branches(g)) route(g, members, 'own');
  releaseSingles(g);
  for (const part of partsOf(g).filter((p) => p.section)) {
    const c = colour(displayGroup(part));
    assert.ok(!labels.has(c), part.name + ' shares a colour');
    labels.add(c);
  }
}
const cat = catalogue(data, roundtrip(regional));
assert.equal(
  cat.entries.reduce((n, e) => n + e.rows.length, 0),
  data.rows.length,
);
assert.equal(cat.byId[data.yuanId].name, find(cat, 'Yuan Dynasty').name);
assert.equal(find(cat, 'Qin Dynasty').group.section, 'Qin, Han and the Three Kingdoms');
const qatar = (t) =>
  cat.byId[data.rows.find((r) => names[r[0]] === 'Qatar' && r[1] <= t && t <= r[2])[0]];
assert.equal(qatar(1914).name, 'Qatar');
assert.equal(qatar(1916).group.section, 'Gulf affiliations');
console.log(
  'Independent histories, assignment, persistence, date rules and export membership passed.',
);
