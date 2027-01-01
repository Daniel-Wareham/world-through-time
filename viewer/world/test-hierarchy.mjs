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
import { readSettings, saveSettings } from './settings.js';
import { exportRows } from './sizing.js';

const data = JSON.parse(gunzipSync(readFileSync('build/world-data.json.gz')));
indexAffiliations(data);
const { names } = data;
const find = (catalog, name) => catalog.byId[names.indexOf(name)];
const settings = defaultSettings();
const china = settings.groups.find((g) => g.preset === 'China');
const before = branches(china);
branches(china).push(['Added records', ['Canada']]);
assert.deepEqual(branches(china), before);
assert.ok(!branches(china).some(([name]) => name === 'Added records'));
assert.match(colour('constructor'), /^#[0-9a-f]{6}$/);
const british = settings.groups.find((g) => g.preset === 'England and Britain');
const regions = new Map(branches(british));
const asia = regions.get('South Asia');
const home = regions.get('Home states');
const roundtrip = (s) =>
  restoreSettings(JSON.parse(JSON.stringify(storedSettings(s))), names, s.projection);
assert.equal(settings.rememberSettings, false);
const whole = catalogue(data, settings);
assert.equal(find(whole, 'British Raj').name, 'British Empire · combined');
route(british, [...british.members], 'separate');
route(british, home, 'own');
route(british, asia, 'own');
// A hard reload still sees local storage. Ignore all pre-opt-in preferences.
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
const legacy = { ...changes, rememberGroups: true };
delete legacy.rememberSettings;
const initial = defaultSettings();
assert.deepEqual(restoreSettings(legacy, names, 'north'), initial);
assert.deepEqual(restoreSettings(changes, names, 'north'), initial);
assert.equal(storedSettings(changes), null);
assert.deepEqual(roundtrip(changes), initial);
changes.rememberSettings = true;
const remembered = roundtrip(changes);
assert.deepEqual(remembered, { ...changes, century: null });
assert.equal(restoreSettings({ ...changes, century: -1 }, names, 'north').century, null);

// Exercise the same storage read that determines which projection loads first.
const key = 'world-through-time-v1';
const storage = new Map([
  [key, JSON.stringify(legacy)],
  ['unrelated', 'keep'],
]);
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k),
  },
});
assert.equal(readSettings(), null);
saveSettings(changes, true);
assert.deepEqual(restoreSettings(readSettings(), names, readSettings().projection), changes);
saveSettings(changes, false);
assert.equal(readSettings().century, null);
remembered.rememberSettings = false;
saveSettings(remembered, true);
assert.equal(readSettings(), null);
assert.deepEqual([...storage], [['unrelated', 'keep']]);
assert.deepEqual(roundtrip(remembered), initial);
storage.set(key, 'invalid JSON');
assert.equal(readSettings(), null);
Object.defineProperty(globalThis, 'localStorage', {
  get() {
    throw new Error('blocked');
  },
});
assert.equal(readSettings(), null);
assert.doesNotThrow(() => saveSettings(changes, true));
assert.doesNotThrow(() => saveSettings(remembered, false));
delete globalThis.localStorage;
assert.equal(find(catalogue(data, remembered), 'British Raj').name, 'British South Asia');
assert.equal(find(catalogue(data, remembered), 'Canada').name, example.name);
settings.rememberSettings = true;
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
regional.rememberSettings = true;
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
