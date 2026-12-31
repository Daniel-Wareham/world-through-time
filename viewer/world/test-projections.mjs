import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import Module from 'manifold-3d';
import { indexAffiliations } from './empires.js';
import {
  defaultSettings,
  restoreSettings,
  catalogue,
  presets,
  startupGroups,
  validate,
} from './groups.js';
import { bounds, desktop, exportRows } from './sizing.js';
import { fuse, check, spans } from './solid.js';
import { bridgeBoxes } from './bridges.js';

const api = await Module();
api.setup();
const legacy = presets
  .filter(
    (g) =>
      ![
        'Spain',
        'Portugal · combined',
        'Netherlands · combined',
        'Belgium',
        'Germany',
        'Denmark · combined',
        'Sweden',
        'Habsburg Austria',
        'Turkey and the Ottomans',
      ].includes(g.preset),
  )
  .map(({ name, members }) => ({ name, members, on: false }));
const restored = startupGroups(legacy, 0);
assert.equal(legacy.length, 19);
assert.deepEqual(
  new Map(restored.map((g) => [g.preset, g])),
  new Map(presets.map((g) => [g.preset, g])),
);
const custom = { name: 'My dynasties', members: ['Ming Dynasty', 'Qing Dynasty'], on: true };
const edited = startupGroups([custom, ...legacy], 0);
assert.ok(edited[0].on);
assert.ok(!edited.find((g) => g.name === 'China').on);

let original;
for (const projection of [
  'earth',
  'plate',
  'mercator',
  'pacific',
  'interrupted',
  'north',
  'south',
]) {
  const id = projection === 'earth' ? 'data' : projection;
  const data = JSON.parse(gunzipSync(readFileSync('build/world-' + id + '.json.gz')));
  const { names, rows, parts, coarse, extent } = data;
  assert.equal(data.projection, projection);
  assert.equal(rows.length, 12869);
  const records = { names: [...names], rows: rows.map((r) => [...r.slice(0, 3), ...r.slice(5)]) };
  original ??= records;
  assert.deepEqual(records, original);
  for (const r of rows) {
    assert.ok(r[3].length && r[3].every((i) => parts[i]));
    assert.ok(r[4].length && r[4].every((i) => coarse[i]));
  }
  for (const polys of [parts, coarse])
    for (const poly of polys)
      for (const ring of poly) {
        for (let i = 0; i < ring.length; i += 2) {
          assert.ok(
            Math.abs(ring[i]) <= extent[0] * 100 + 1 &&
              Math.abs(ring[i + 1]) <= extent[1] * 100 + 1,
          );
          assert.ok(Math.abs(ring[i] - ring.at(i - 2)) < extent[0] * 100, 'Edge across the map');
        }
      }
  indexAffiliations(data);
  validate(edited, names);
  const settings = defaultSettings();
  assert.equal(settings.joinRome, true);
  const split = { ...settings, rememberSettings: true, joinRome: false };
  assert.equal(restoreSettings({ ...split, groupVersion: 2 }, names, projection).joinRome, true);
  assert.equal(restoreSettings(split, names, projection).joinRome, false);
  const cat = catalogue(data, settings);
  const separate = catalogue(data, split);
  assert.equal(separate.byId[names.indexOf('Roman Republic')].hi, 476);
  const find = (name) => cat.byId[names.indexOf(name)];
  const rome = find('Roman Republic');
  assert.equal(rome, find('Western Roman Empire'));
  assert.equal(rome, find('Byzantine Empire'));
  assert.equal(rome.ids.length, 7);
  assert.equal(rome.label, '753 BC – AD 1452');
  assert.equal(find('Nicaean Empire').name, 'Rome');
  const romanLayers = spans(rome.rows);
  for (let i = 1; i < romanLayers.length; i++) assert.equal(romanLayers[i - 1].b, romanLayers[i].a);
  const china = find('Qin');
  assert.equal(china.name, 'China');
  assert.ok(!china.index.includes('mongol empire'));
  const modified = {
    ...settings,
    rememberSettings: true,
    groupVersion: 2,
    groups: structuredClone(settings.groups),
  };
  const old = modified.groups.find((g) => g.preset === 'China');
  old.preset = old.name = 'Chinese dynasties';
  old.members = ['Ming Dynasty', 'Qing Dynasty'];
  const upgraded = restoreSettings(modified, names, projection);
  assert.deepEqual(upgraded.groups.find((g) => g.name === 'China').members, old.members);
  const withCustom = catalogue(data, { groups: edited });
  assert.equal(withCustom.byId[names.indexOf('Ming Dynasty')].name, custom.name);
  assert.equal(china.label, '2100 BC – AD 2024');
  for (const name of ['Eastern Zhou', 'Qin Dynasty', 'Kuomintang', "People's Republic of China"])
    assert.equal(find(name).name, china.name);
  const layers = spans(china.rows);
  let next = -2099;
  for (const { a, b } of layers) {
    assert.equal(a, next, 'Missing year in China');
    next = b;
  }
  assert.equal(next, 2025);
  const taiwan = rows.find((r) => r[6] === 'Q865' && r[2] === 2024);
  const label = 'Republic of China (Taiwan)';
  assert.equal(names[taiwan[0]], label);
  assert.equal(cat.byId[taiwan[0]].name, 'China');
  assert.ok(china.index.includes('taiwan'));
  const earlier = rows.find((r) => r[6] === 'Q13426199' && r[2] === 1949);
  const detached = defaultSettings();
  detached.rememberSettings = true;
  const group = detached.groups.find((g) => g.preset === 'China');
  group.members = group.members.filter((m) => m !== label);
  const customCat = catalogue(data, restoreSettings(detached, names, projection));
  assert.equal(customCat.byId[earlier[0]].name, 'China');
  assert.equal(customCat.byId[taiwan[0]].name, label);
  assert.equal(customCat.byId[taiwan[0]].lo, 1950);
  assert.ok(exportRows(china, 2024, 2024).some((row) => row[0] === taiwan[0]));
  assert.equal(cat.byId[data.yuanId].name, 'China');
  const ungrouped = catalogue(data, { groups: [] });
  assert.equal(ungrouped.byId[data.yuanId].name, 'Mongol Empire');
  for (const [, inside, small, outside, rest] of data.yuan) {
    for (const ids of [inside, small, outside, rest]) assert.ok(ids.length);
    for (const i of [...inside, ...outside]) assert.ok(parts[i]);
    for (const i of [...small, ...rest]) assert.ok(coarse[i]);
  }
  // Greenwich divides Ghana between opposite edges of the Pacific map.
  // A complete occupation should create two long bars only when requested.
  const ghana = find('Ghana').rows;
  const plain = fuse(api, ghana, parts);
  check(plain);
  if (projection === 'pacific') {
    assert.ok(plain.lo[0] < -20000 && plain.hi[0] > 20000);
    for (let i = 0; i < plain.faces.length; i += 3) {
      const x = plain.xyz[plain.faces[i] * 3];
      assert.ok(Math.abs(x) > 19000);
      for (const v of [1, 2]) assert.ok(x * plain.xyz[plain.faces[i + v] * 3] > 0);
    }
    const [km, rate] = desktop(bounds(ghana, parts));
    const options = { km, rate, width: 1.2 };
    const preview = fuse(api, ghana, parts, undefined, { preview: true });
    const linked = fuse(api, ghana, parts, undefined, options);
    check(linked);
    assert.deepEqual(linked.events, bridgeBoxes(preview.paths, options));
    assert.deepEqual(
      linked.events.filter((e) => e.length > 38000 * 100).map((e) => e.lost),
      [false, true],
    );
    assert.ok(linked.volume > plain.volume);
  } else assert.ok(plain.hi[0] - plain.lo[0] < 1000);
  if (projection === 'north' || projection === 'south') {
    // A single annual layer has volume equal to projected area, plus
    // the small export buffer. Verify the local scale and the hemisphere.
    const cases =
      projection === 'north' ? ['Russian Federation', 'Canada'] : ['New Zealand', 'South Africa'];
    for (const name of cases) {
      const current = exportRows(find(name), 2024, 2024);
      const body = fuse(api, current, parts);
      check(body);
      const area = find(name)
        .rows.filter((row) => row[2] === 2024)
        .reduce((sum, row) => sum + row[5], 0);
      assert.ok(Math.abs(body.volume / area - 1) < 0.02, name + ' area');
      for (let i = 0; i < body.xyz.length; i += 3)
        assert.ok(
          Math.hypot(body.xyz[i], body.xyz[i + 1]) < 9000,
          name + ' should be inside the equator',
        );
    }
    // All longitudes converge at the centre, with a finite outer rim.
    const radii = data.grid.flatMap((line) =>
      line.filter((_, i) => i % 2 === 0).map((x, i) => Math.hypot(x, line[2 * i + 1])),
    );
    assert.equal(Math.min(...radii), 0);
    assert.ok(Math.abs(Math.max(...radii) - 12742) < 0.2);
  }
  if (projection === 'interrupted') {
    // Greenland (recorded with Denmark) straddles the northern cut.
    const greenland = exportRows(find('Denmark'), 2024, 2024);
    const fragments = greenland
      .flatMap((r) => r[3].map((i) => parts[i][0]))
      .filter((r) => Math.max(...r.filter((_, i) => i % 2)) > 7500 * 100);
    assert.ok(fragments.some((r) => r[0] < 0) && fragments.some((r) => r[0] > 0));
    check(fuse(api, greenland, parts));
  }
  console.log(projection, rows.length, 'records, grouped histories and mesh checks passed');
}
