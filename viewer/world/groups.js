import { partsOf } from './hierarchy.js';
import { chinaMembers, migrateChina, taiwan } from './china.js';
import { empires, empireMembers } from './empires.js';
// Editable editorial selections. Parallel and rival regimes are included only
// where explicitly named. No implied historical continuity across missing years.
export const presets = [
  ['Rome', 'Roman Kingdom|Roman Republic|Roman Empire|Western Roman Empire'],
  ['Eastern Rome', 'Eastern Roman Empire|Byzantine Empire|Nicaean Empire'],
  ['China', chinaMembers.join('|')],
  [
    'Egyptian kingdoms',
    'Early Dynastic Period of Egypt|Old Kingdom of Egypt|Lower Egypt|Upper Egypt|Middle Kingdom of Egypt|Fifteenth Dynasty of Egypt|Sixteenth Dynasty of Egypt|Seventeenth Dynasty of Egypt|New Kingdom of Egypt|Twenty-first Dynasty of Egypt|Twenty-second Dynasty of Egypt|Twenty-third Dynasty of Egypt|Twenty-sixth Dynasty of Egypt|Thirtieth Dynasty of Egypt',
  ],
  [
    'Japan · combined',
    'Asuka Japan|Nara Japan|Heian Japan|Kamakura Shogunate|Kenmu Restoration|Ashikaga Shogunate|Warring States Japan|Tokugawa Shogunate|Empire of Japan|Japan',
  ],
  ['Korean kingdoms', 'Gojoseon|Goguryeo|Baekje|Silla|Unified Silla|Goryeo|Joseon|Korean Empire'],
  [
    'Persian empires',
    'Achaemenid Empire|Parthian Empire|Sasanian Empire|Safavid Dynasty|Afsharid Iran|Zand Dynasty|Qajar Dynasty|Pahlavi Dynasty',
  ],
  [
    'Caliphates',
    'Rashidun Caliphate|Umayyad Caliphate|Abbasid Caliphate|Abbasid Caliphate/Buyid Dynasty',
  ],
  [
    'Mexico · combined',
    'First Mexican Empire|Federated Republic of Mexico|Centralist Republic of Mexico|Second Federal Republic of Mexico|Second Mexican Empire|Mexico',
  ],
  ['Brazil', 'Empire of Brazil|Brazilian Republic|Federated Republic of Brazil|Republic of Brazil'],
  ['Maya city-states', 'Mayan City-States|Later Mayan City-States|Itza Mayans'],
  ['Ethiopia · combined', 'Ethiopian Empire|Ethiopia'],
  ['Mongolia · combined', "Great Mongol State|Mongolian People's Republic|Mongolia"],
  ['Assyria · combined', 'Assyria|Neo-Assyrian Empire'],
  ['Babylonia · combined', 'Babylonia|Neo-Babylonian Empire'],
].map(([name, list]) => ({ preset: name, name, on: true, members: list.split('|') }));

for (const [name, family] of Object.entries(empires)) {
  presets.push({ preset: name, name, on: true, members: empireMembers(family) });
}

const groupVersion = 5;

// Upgrade the previous defaults once. Leave hand-picked subsets alone and
// never take records that have been assigned to another active group.
function expandOldDefaults(groups) {
  const taken = new Set(groups.filter((g) => g.on).flatMap((g) => g.members));
  for (const group of groups) {
    const family = empires[group.preset];
    if (
      group.preset === 'China' &&
      group.members.includes('Republic of China') &&
      !group.members.includes(taiwan) &&
      !taken.has(taiwan)
    ) {
      group.members.push(taiwan);
    }
    if (!family) continue;
    const oldHome =
      group.members.length === family.home.length &&
      family.home.every((name) => group.members.includes(name));
    const oldBelgium = group.preset === 'Belgium' && !group.on;
    if (!oldHome && !oldBelgium) continue;
    const available = empireMembers(family).filter(
      (name) => (group.on && group.members.includes(name)) || !taken.has(name),
    );
    if (available.length >= 2) {
      group.members = available;
      group.on = true;
    }
  }
}

export function displayGroup(g) {
  const family = empires[g.preset];
  if (g.section) return g.name;
  if (
    family &&
    (g.own?.some((m) => family.home.includes(m)) ||
      (g.name === g.preset && g.members.some((m) => !family.home.includes(m))))
  )
    return family.title + ' · combined';
  return g.name;
}

export function romanGroups(groups) {
  return ['Rome', 'Eastern Rome'].map((label) => groups.find((g) => g.preset === label));
}

// Custom groups have priority over a conflicting default. Preserve edited
// names and membership, including groups saved before preset IDs existed.
export function startupGroups(groups, version = groupVersion) {
  const restored = structuredClone(groups);
  if (version < 3) migrateChina(restored);
  const east = restored.find((g) => (g.preset || g.name) === 'Eastern Rome');
  if (
    version < 3 &&
    east?.members.join('|') === 'Eastern Roman Empire|Byzantine Empire' &&
    !restored.some((g) => g.on && g.members.includes('Nicaean Empire'))
  ) {
    east.members.push('Nicaean Empire');
  }
  // A custom group saved before the expansion may already be called
  // Spain, Germany, etc. Don't silently turn it into a new preset.
  const added = (name) =>
    empires[name] && !['England and Britain', 'France', 'Italy', 'Russia'].includes(name);
  if (!version)
    for (const g of restored)
      if (!g.preset && !added(g.name) && presets.some((p) => p.name === g.name)) g.preset = g.name;
  if (!version)
    for (const p of presets) {
      if (
        added(p.preset) &&
        !restored.some((g) => g.preset === p.preset || normalize(g.name) === normalize(p.name))
      )
        restored.push(structuredClone(p));
    }
  if (version < 4) expandOldDefaults(restored);
  // An explicit Separate choice is part of the saved hierarchy.
  if (version >= 5) return restored;
  const assigned = new Set(restored.filter((g) => !g.preset && g.on).flatMap((g) => g.members));
  const defaults = restored.filter((g) => g.preset).sort((a, b) => Number(b.on) - Number(a.on));
  for (const g of defaults) {
    if (!g.on && empires[g.preset]?.home.length === 1) continue;
    g.on = !g.members.some((n) => assigned.has(n));
    if (g.on) for (const n of g.members) assigned.add(n);
  }
  return restored;
}

export function defaultSettings() {
  return {
    groupVersion,
    rememberGroups: false,
    projection: 'earth',
    joinRome: true,
    century: null,
    units: 'mm',
    aggregate: false,
    groups: structuredClone(presets),
  };
}
// All preference writes, including time-axis changes, use this same filter.
export function storedSettings(settings) {
  const { projection, units, down, aggregate, rememberGroups } = settings;
  const stored = { projection, units, down, aggregate, rememberGroups };
  if (rememberGroups) {
    stored.groupVersion = groupVersion;
    stored.groups = settings.groups;
    stored.joinRome = settings.joinRome;
  }
  return stored;
}

export function restoreSettings(value, names, projection) {
  const settings = { ...defaultSettings(), projection };
  if (!value) return settings;
  settings.units = value.units === 'in' ? 'in' : 'mm';
  settings.down = !!value.down;
  settings.aggregate = !!value.aggregate;
  // Older releases always saved the groups. Only an explicit opt-in restores them.
  if (value.rememberGroups !== true) return settings;
  const groups = startupGroups(value.groups, value.groupVersion ?? 0);
  validate(groups, names);
  const joinRome =
    romanGroups(groups).every((g) => g?.on) &&
    ((value.groupVersion ?? 0) < 3 || value.joinRome !== false);
  return { ...settings, rememberGroups: true, groups, joinRome };
}

export const first = -3399,
  last = 2024;
export const date = (t) => (t <= 0 ? 1 - t + ' BC' : 'AD ' + t);
export const period = (a, b) => (a === b ? date(a) : date(a) + ' – ' + date(b));
export const normalize = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0080-\uffff]+/g, ' ')
    .trim();
export const parseYear = (s) => {
  const m = s.trim().match(/^(AD\s*|CE\s*|-)?(\d{1,5})\s*(BC[E]?|AD|CE)?$/i);
  if (!m || +m[2] === 0) return NaN;
  return m[1] === '-' || /^bc/i.test(m[3]) ? 1 - Number(m[2]) : Number(m[2]);
};
const swatches = [
  'b85732',
  '337e94',
  '987053',
  '698556',
  'b88838',
  '9b6076',
  '467755',
  '7668a0',
  'c87747',
  '398b81',
  '9e584d',
  'a59450',
  '5e799d',
  'a26b46',
  '896689',
  '608878',
  'ba6663',
  '558796',
  '977548',
  '7a8860',
  'ad5849',
  '4e7497',
  'c08b56',
  '90749b',
];
const assigned = {
  Rome: 'b85632',
  'Roman Empire': 'b85632',
  'Roman Republic': 'c16842',
  Carthage: '167883',
  China: 'b94735',
  'China · Northern and Southern dynasties': '487f7c',
  'China · From 1912': '80699c',
  'British Empire · Gulf affiliations': '926392',
  'Dutch Empire · Africa': '408273',
  'Qing Dynasty': 'c24b39',
  'Mongol Empire': '815888',
  'United States of America': '3b7c92',
  'Russian Empire': '588269',
  'Union of Soviet Socialist Republics': '9c5b48',
  'Russian Federation': '467b73',
  'British Colonial Empire': 'b84d51',
  'British Empire': 'ae5754',
  'British Raj': 'ce894b',
  'French Africa': '57789d',
  'Republic of India': 'ca8434',
  'German Empire': '736886',
  Canada: 'ba6643',
  'Ottoman Empire': '93744b',
};
export function colour(name) {
  let n = 37;
  for (const ch of name) n = (Math.imul(n, 31) + ch.charCodeAt(0)) >>> 0;
  return '#' + (assigned[name] || swatches[n % swatches.length]);
}
export function validate(groups, names) {
  const chosen = new Set(),
    labels = new Set(names.map(normalize));
  for (const g of groups) {
    if (!g.name?.trim() || labels.has(normalize(g.name)) || !normalize(g.name))
      throw new Error('Give each group a distinct name. Check “' + g.name + '”.');
    labels.add(normalize(g.name));
    if (!Array.isArray(g.members) || g.members.length < 2)
      throw new Error('Select at least two members for ' + g.name + ' or choose Separate.');
    const used = new Set();
    for (const part of partsOf(g)) {
      const label = normalize(displayGroup(part));
      if (used.has(label) || (label !== normalize(g.name) && labels.has(label)))
        throw new Error('Choose a different group name for ' + displayGroup(part) + '.');
      labels.add(label);
      used.add(label);
    }
    for (const m of g.members) {
      if (!names.includes(m)) throw new Error('Unknown polity: ' + m);
      if (g.on && chosen.has(m))
        throw new Error(m + ' is already in an enabled group. Disable one or edit its members.');
      if (g.on) chosen.add(m);
    }
  }
}
export function catalogue(data, settings) {
  const { names, rows } = data,
    byId = [],
    entries = [],
    defs = new Map();
  for (const g of settings.groups)
    for (const part of partsOf(g))
      if (part.members.length >= 2) for (const member of part.members) defs.set(member, part);
  const [west, east] = romanGroups(settings.groups);
  const joined = (settings.joinRome ?? true) && west?.on && east?.on;
  if (joined) for (const member of east.members) defs.set(member, west);
  const table = new Map();
  names.forEach((name, id) => {
    let def = defs.get(name);
    if (def?.preset && data.outsidePreset?.get(id) === def.preset) def = undefined;
    if (id === data.yuanId && defs.get('Yuan Dynasty')?.preset === 'China')
      def = defs.get('Yuan Dynasty');
    const label = def ? displayGroup(def) : name;
    if (!table.has(label)) {
      const item = {
        name: label,
        group: def,
        colour: colour(label),
        ids: [],
        rows: [],
        lo: Infinity,
        hi: -Infinity,
        aggregate: !def && label.startsWith('('),
      };
      table.set(label, item);
      entries.push(item);
    }
    const item = table.get(label);
    item.ids.push(id);
    byId.push(item);
  });
  for (const row of rows) {
    const item = byId[row[0]];
    item.rows.push(row);
    item.lo = Math.min(item.lo, row[1]);
    item.hi = Math.max(item.hi, row[2]);
  }
  for (const e of entries) {
    // The early Yuan region has a synthetic picking ID. Searching by
    // Mongol name or Wikidata ID should still return the parent history.
    e.aliases = e.ids.filter((i) => i !== data.yuanId).map((i) => names[i]);
    e.index = normalize(
      [
        e.name,
        e.group?.name,
        e.group?.preset === 'China' ? 'Chinese dynasties' : '',
        joined && e.name === west.name ? east.name : '',
        ...e.aliases,
        ...new Set(e.rows.filter((r) => r[0] !== data.yuanId).map((r) => r[6])),
      ].join(' '),
    );
    e.key = e.ids[0];
    e.label = period(e.lo, e.hi);
  }
  return { byId, entries: entries.filter((e) => e.rows.length) };
}

// Use the selected year if possible. Otherwise find the closest year with
// actual records on both sides, respecting gaps inside either history.
export function commonYear(a, b, t) {
  const marks = new Uint8Array(last - first + 1);
  for (const row of a.rows) marks.fill(1, row[1] - first, row[2] - first + 1);
  let result = null;
  for (const row of b.rows) {
    for (let y = row[1]; y <= row[2]; y++) {
      if (!marks[y - first]) continue;
      if (y === t) return t;
      if (result === null || Math.abs(y - t) < Math.abs(result - t)) result = y;
    }
  }
  return result;
}

export function contrastingColour(lead, other) {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const a = rgb(lead),
    b = rgb(other);
  if (Math.hypot(...a.map((x, i) => x - b[i])) >= 80) return other;
  return a[0] > a[2] ? '#116e89' : '#c15126';
}
