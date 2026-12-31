import { chinaSections } from './china.js';
import { $, el } from './ui.js';
import { presets, normalize, period, displayGroup, romanGroups } from './groups.js';
import { affiliations, empires, empireMembers } from './empires.js';

const originals = new Map(presets.map((g) => [g.preset, g]));
const title = (g) => (g.name === g.preset && empires[g.preset] ? empires[g.preset].title : g.name);
const same = (a, b) => a.size === b.length && b.every((m) => a.has(m));
const included = (g) => new Set(g.on ? g.members : []);

// Keep the list of available records stable while the selection changes.
// Extra members added in Edit also remain available after unticking them.
function sections(g) {
  const family = empires[g.preset];
  const rows =
    g.preset === 'China'
      ? [...chinaSections]
      : family
        ? [['Home states', family.home], ...family.sections]
        : [['Political identities', originals.get(g.preset)?.members || []]];
  const known = new Set(rows.flatMap(([, ms]) => ms));
  const extra = [...new Set([...(g.extra || []), ...g.members])].filter((m) => !known.has(m));
  if (extra.length) rows.push([g.preset ? 'Added records' : 'Political identities', extra]);
  return rows.filter(([, ms]) => ms.length);
}
const pool = (g) => sections(g).flatMap(([, ms]) => ms);

export function grouping(data, edit) {
  const dates = new Map();
  // Get full record dates before the viewer can crop the map.
  for (const [id, a, b] of data.rows) {
    const name = data.names[id];
    const [lo, hi] = dates.get(name) || [Infinity, -Infinity];
    dates.set(name, [Math.min(a, lo), Math.max(b, hi)]);
  }
  let draft, current;
  const range = (name) =>
    (current.preset === 'England and Britain' && affiliations[name]) ||
    (current.preset === 'China' && name === 'Republic of China' && [1912, 1949]) ||
    (current.preset === 'China' && name === 'Yuan Dynasty' && [1279, dates.get(name)[1]]) ||
    dates.get(name);
  const otherGroups = (g) =>
    new Map(
      draft.groups.filter((x) => x !== g && x.on).flatMap((x) => x.members.map((n) => [n, x.name])),
    );
  function assign(g, selection) {
    const family = empires[g.preset];
    const defaults = family ? empireMembers(family) : originals.get(g.preset)?.members || [];
    const all = pool(g);
    const extra = all.filter((n) => !defaults.includes(n));
    if (extra.length) g.extra = extra;
    g.on = selection.size > 0;
    if (g.on) g.members = all.filter((m) => selection.has(m));
    else if (g.members.length < 2) g.members = defaults.length >= 2 ? defaults : all;
    if (!romanGroups(draft.groups).every((group) => group?.on)) draft.joinRome = false;
  }
  function update(selection) {
    assign(current, selection);
    refresh();
  }
  function refresh() {
    $('settingsError').textContent = '';
    for (const button of $('groups').querySelectorAll('button')) {
      const g = draft.groups[+button.dataset.index];
      button.setAttribute('aria-pressed', g === current);
      button.querySelector('small').textContent = g.on
        ? g.members.length + ' / ' + pool(g).length
        : 'Off';
    }
    if (!current) return;
    const selection = included(current),
      family = empires[current.preset];
    const counts = selection.size + ' of ' + pool(current).length;
    const assigned = otherGroups(current);
    const skipped = pool(current).filter((m) => assigned.has(m)).length;
    $('groupHint').textContent = skipped
      ? skipped === 1
        ? 'One record belongs to another group. Uncheck it there to make it available here.'
        : skipped +
          ' records belong to other groups. Uncheck them there to make them available here.'
      : 'Checked records share one colour and mesh. Unchecked records stay separate.';
    let summary = 'Separate records';
    if (selection.size === 1) summary = 'Select at least one more record to combine';
    if (selection.size >= 2) {
      const years = [...selection].map(range);
      const custom = !same(selection, pool(current)) && !(family && same(selection, family.home));
      summary =
        (custom ? 'Custom · ' : '') +
        counts +
        ' grouped · ' +
        period(Math.min(...years.map((r) => r[0])), Math.max(...years.map((r) => r[1])));
    }
    $('groupSummary').textContent = summary;
    $('groupSummary').title = selection.size >= 2 ? displayGroup(current) : '';
    $('groupOff').setAttribute('aria-pressed', !selection.size);
    $('groupHome').hidden = !family || family.home.length === 1;
    $('groupHome').setAttribute('aria-pressed', !!family && same(selection, family.home));
    $('groupAll').textContent = family ? 'Whole empire' : 'Group all';
    $('groupAll').setAttribute('aria-pressed', same(selection, pool(current)));
    $('joinRome').checked = !!draft.joinRome;
    for (const input of $('groupSections').querySelectorAll('input')) {
      const members = input.choices;
      const count = members.filter((n) => selection.has(n)).length;
      input.checked = !!count && count === members.length;
      input.indeterminate = count > 0 && count < members.length;
      if (input.counter) input.counter.textContent = count + ' / ' + members.length;
    }
  }
  function detail() {
    const panel = $('groupSections');
    panel.replaceChildren();
    $('groupDetail').hidden = !current;
    if (!current) return;
    $('groupTitle').textContent = title(current);
    const roman = romanGroups(draft.groups);
    $('romeOption').hidden = !roman.includes(current);
    $('joinRome').disabled = !roman.every(Boolean);
    const query = normalize($('groupSearch').value);
    const taken = otherGroups(current);
    const available = (names) => names.filter((n) => !taken.has(n)).length >= 2;
    $('groupAll').disabled = !available(pool(current));
    $('groupHome').disabled = !available(empires[current.preset]?.home || []);
    const box = (members) => {
      const input = el('input');
      input.type = 'checkbox';
      input.choices = members.filter((n) => !taken.has(n));
      input.disabled = !input.choices.length;
      input.onchange = () => {
        const next = included(current);
        for (const name of input.choices)
          if (input.checked) next.add(name);
          else next.delete(name);
        update(next);
      };
      return input;
    };
    for (const [label, names] of sections(current)) {
      const block = el('section'),
        heading = el('label', '', 'sectionHead');
      const toggle = box(names);
      toggle.counter = el('small');
      const core = label === 'Home states' ? ' · ' + current.name.replace(' · combined', '') : '';
      heading.append(toggle, el('b', label + core), toggle.counter);
      block.append(heading);
      for (const name of names) {
        const row = el('label', '', 'memberRow');
        const input = box([name]);
        const note = taken.get(name);
        row.append(
          input,
          el(
            'span',
            current.preset === 'China' && name === 'Yuan Dynasty'
              ? 'Yuan Dynasty (1279–1293 estimated)'
              : name,
          ),
          el('small', note ? 'In ' + note : period(...range(name))),
        );
        if (note) row.classList.add('taken');
        if (query && normalize(name).includes(query)) row.classList.add('memberMatch');
        block.append(row);
      }
      panel.append(block);
    }
    panel.scrollTop = 0;
    const match = panel.querySelector('.memberMatch');
    if (match) panel.scrollTop = Math.max(0, match.offsetTop - panel.clientHeight / 3);
    refresh();
  }
  function list() {
    const q = normalize($('groupSearch').value);
    const out = $('groups');
    out.replaceChildren();
    const matches = [];
    const families = Object.keys(empires);
    const empireIndex = (g) => families.indexOf(g.preset);
    for (const [section, groups] of [
      ['Your groups', draft.groups.filter((g) => !g.preset)],
      [
        'European empires',
        draft.groups
          .filter((g) => empires[g.preset])
          .sort((a, b) => empireIndex(a) - empireIndex(b)),
      ],
      ['Other histories', draft.groups.filter((g) => g.preset && !empires[g.preset])],
    ]) {
      let heading = false;
      for (const g of groups) {
        const records = pool(g);
        const match = q && records.find((n) => normalize(n).includes(q));
        if (
          q &&
          !match &&
          !normalize([title(g), g.name, ...sections(g).map(([k]) => k)].join(' ')).includes(q)
        )
          continue;
        if (!heading) out.append(el('div', section, 'category'));
        heading = true;
        const b = el('button');
        b.type = 'button';
        b.dataset.index = draft.groups.indexOf(g);
        const name = el('span', title(g));
        if (match && !normalize(title(g)).includes(q)) name.append(el('em', match));
        b.append(name, el('small'));
        b.onclick = () => {
          current = g;
          detail();
        };
        out.append(b);
        matches.push(g);
      }
    }
    if (!matches.length) out.append(el('p', 'No matching groups.'));
    if (!matches.includes(current)) current = matches[0];
    detail();
    out.scrollTop = 0;
    out.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  }
  $('groupSearch').oninput = list;
  $('groupSearch').onkeydown = (e) => {
    if (e.key === 'Enter') e.preventDefault();
  };
  $('editGroup').onclick = () => edit(draft.groups.indexOf(current));
  $('groupOff').onclick = () => update(new Set());
  function selectAvailable(g, members) {
    const taken = otherGroups(g);
    const available = members.filter((m) => !taken.has(m));
    if (available.length >= 2) assign(g, new Set(available));
  }
  $('groupHome').onclick = () => {
    selectAvailable(current, empires[current.preset].home);
    refresh();
  };
  $('groupAll').onclick = () => {
    selectAvailable(current, pool(current));
    refresh();
  };
  $('joinRome').onchange = () => {
    draft.joinRome = $('joinRome').checked;
    if (draft.joinRome) for (const g of romanGroups(draft.groups)) g.on = true;
    detail();
  };
  $('split').onclick = () => {
    for (const g of draft.groups) assign(g, new Set());
    draft.joinRome = false;
    detail();
  };
  $('combine').onclick = () => {
    for (const g of draft.groups) if (g.preset) assign(g, new Set());
    for (const g of draft.groups) {
      const original = originals.get(g.preset);
      if (original?.on) selectAvailable(g, original.members);
    }
    draft.joinRome = romanGroups(draft.groups).every((g) => g?.on);
    detail();
  };
  $('expandEmpires').onclick = () => {
    for (const g of draft.groups) {
      if (empires[g.preset]) selectAvailable(g, pool(g));
    }
    detail();
  };
  return (settings, index, selected) => {
    const reset = draft !== settings;
    draft = settings;
    if (reset || index != null) $('groupSearch').value = '';
    if (reset) {
      current =
        draft.groups.find((g) => g.name === selected?.group?.name) ??
        draft.groups.find((g) => selected && pool(g).includes(selected.name)) ??
        draft.groups.find((g) => selected && normalize(title(g)) === normalize(selected.name)) ??
        draft.groups.find((g) => g.preset === 'England and Britain');
    }
    if (index != null) current = draft.groups[index];
    list();
  };
}
