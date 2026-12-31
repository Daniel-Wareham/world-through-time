import { branches, branchName, partsOf, route } from './hierarchy.js';
import { branchEditor } from './branch-editor.js';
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
  const rows = branches(g);
  if (!rows.length) rows.push(['Political identities', originals.get(g.preset)?.members || []]);
  const known = new Set(rows.flatMap(([, ms]) => ms));
  const extra = [...new Set([...(g.extra || []), ...g.members])].filter((m) => !known.has(m));
  if (extra.length) rows.push([g.preset ? 'Added records' : 'Political identities', extra]);
  return rows.filter(([, ms]) => ms.length);
}
const pool = (g) => sections(g).flatMap(([, ms]) => ms);

function independentSections(group, taken) {
  return branches(group)
    .map(([, names]) => names.filter((n) => !taken.has(n)))
    .filter((names) => names.length >= 2);
}

export function grouping(data, edit) {
  const dates = new Map();
  // Get full record dates before the viewer can crop the map.
  for (const [id, a, b] of data.rows) {
    const name = data.names[id];
    const [lo, hi] = dates.get(name) || [Infinity, -Infinity];
    dates.set(name, [Math.min(a, lo), Math.max(b, hi)]);
  }
  let draft, current, selectedSection;
  const redraw = [];
  const range = (name) =>
    (current.preset === 'England and Britain' && affiliations[name]) ||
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
    delete g.own;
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
      const count = partsOf(g).filter((p) => p.members.length >= 2).length;
      button.querySelector('small').textContent =
        count > 1 ? count + ' groups' : g.on ? g.members.length + ' / ' + pool(g).length : 'Off';
    }
    if (!current) {
      $('groupHint').textContent = 'Try another group, region or member name.';
      return;
    }
    const selection = included(current),
      family = empires[current.preset];
    const tree = branches(current);
    const parent = family ? 'Empire' : 'China';
    const parts = partsOf(current).filter((p) => p.members.length >= 2);
    const owners = new Map(parts.flatMap((p) => p.members.map((name) => [name, p])));
    const assigned = otherGroups(current);
    const available = pool(current).filter((n) => !assigned.has(n));
    const regionalMembers = independentSections(current, assigned).flat();
    const split =
      selection.size && current.own?.length === selection.size && same(selection, regionalMembers);
    const hint = $('groupHint');
    if (tree.length) {
      hint.replaceChildren(
        el('b', parent),
        ' joins sections in one mesh. ',
        el('b', 'Own group'),
        ' makes a section its own mesh. ',
        el('b', 'Separate'),
        ' keeps records individual. Expand a section to change a record. Groups need two members.',
      );
    } else {
      hint.textContent =
        'Checked records share a colour and mesh. Uncheck a record to show it separately or move it to another group.';
    }
    for (const render of redraw) render(owners);
    const years = [...owners.keys()].map(range);
    let summary = tree.length
      ? parts.length +
        ' group' +
        (parts.length === 1 ? '' : 's') +
        ' · ' +
        (available.length - owners.size) +
        ' separate'
      : selection.size === 1
        ? 'Select at least one more record to combine'
        : selection.size
          ? selection.size + ' of ' + pool(current).length + ' grouped'
          : 'Separate records';
    if (years.length)
      summary +=
        ' · ' + period(Math.min(...years.map((r) => r[0])), Math.max(...years.map((r) => r[1])));
    $('groupSummary').textContent = summary;
    $('groupSummary').title = parts.map(displayGroup).join(' · ');
    $('groupOff').setAttribute('aria-pressed', !selection.size);
    $('groupBranches').hidden = !tree.length;
    $('groupBranches').textContent = family ? 'By region' : 'By period';
    $('groupBranches').setAttribute('aria-pressed', !!split);
    $('groupHome').hidden = !family || family.home.length === 1;
    $('groupHome').setAttribute(
      'aria-pressed',
      !!family && !current.own?.length && same(selection, family.home),
    );
    $('groupAll').textContent = family ? 'Whole empire' : 'Group all';
    $('groupAll').setAttribute('aria-pressed', !current.own?.length && same(selection, available));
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
    redraw.length = 0;
    $('groupDetail').hidden = !current;
    if (!current) return;
    $('groupTitle').textContent = title(current);
    const roman = romanGroups(draft.groups);
    $('romeOption').hidden = !roman.includes(current);
    $('joinRome').disabled = !roman.every(Boolean);
    const search = normalize($('groupSearch').value);
    const query = [normalize(title(current)), normalize(current.name)].includes(search)
      ? ''
      : search;
    const taken = otherGroups(current);
    const available = (names) => names.filter((n) => !taken.has(n)).length >= 2;
    $('groupAll').disabled = !available(pool(current));
    $('groupHome').disabled = !available(empires[current.preset]?.home || []);
    const tree = branches(current);
    $('groupBranches').disabled = !tree.some(([, names]) => available(names));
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
      if (tree.length) {
        redraw.push(
          branchEditor(panel, current, label, names, {
            taken,
            range,
            query,
            refresh,
            parent: empires[current.preset] ? 'Empire' : 'China',
            canSplit: tree.some(([section]) => section === label),
            open: selectedSection === label,
          }),
        );
        continue;
      }
      const block = el('section'),
        heading = el('label', '', 'sectionHead');
      const toggle = box(names);
      toggle.counter = el('small');
      heading.append(toggle, el('b', label), toggle.counter);
      block.append(heading);
      for (const name of names) {
        const row = el('label', '', 'memberRow');
        const input = box([name]);
        const note = taken.get(name);
        row.append(
          input,
          el('span', name),
          el('small', note ? 'In ' + note : period(...range(name))),
        );
        if (note) row.classList.add('taken');
        if (query && normalize(name).includes(query)) row.classList.add('memberMatch');
        block.append(row);
      }
      panel.append(block);
    }
    panel.scrollTop = 0;
    const match =
      panel.querySelector('.memberRow.memberMatch') ||
      panel.querySelector('.memberMatch') ||
      panel.querySelector('[aria-expanded=true]');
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
          !normalize(
            [title(g), g.name, ...sections(g).map(([k]) => k + ' ' + branchName(g, k))].join(' '),
          ).includes(q)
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
          selectedSection = null;
          detail();
        };
        out.append(b);
        matches.push(g);
      }
    }
    if (!matches.length) out.append(el('p', 'No matching groups.'));
    const exact =
      q && matches.find((g) => [title(g), g.name].some((label) => normalize(label) === q));
    if (exact || !matches.includes(current)) {
      current = exact || matches[0];
      selectedSection = null;
    }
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
  $('groupBranches').onclick = () => {
    const taken = otherGroups(current);
    assign(current, new Set());
    for (const members of independentSections(current, taken)) route(current, members, 'own');
    refresh();
  };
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
      selectedSection = selected?.group?.section;
      current =
        draft.groups.find((g) => g.preset && g.preset === selected?.group?.preset) ??
        draft.groups.find((g) => g.name === selected?.group?.name) ??
        draft.groups.find((g) => selected && pool(g).includes(selected.name)) ??
        draft.groups.find((g) => selected && normalize(title(g)) === normalize(selected.name)) ??
        draft.groups.find((g) => g.preset === 'England and Britain');
    }
    if (index != null) current = draft.groups[index];
    list();
  };
}
