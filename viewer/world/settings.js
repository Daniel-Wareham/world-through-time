import { releaseSingles } from './hierarchy.js';
import { grouping } from './group-editor.js';
import {
  defaultSettings,
  restoreSettings,
  storedSettings,
  validate,
  normalize,
  romanGroups,
} from './groups.js';
import { $, el } from './ui.js';
import { projections } from './archives.js';

const key = 'world-through-time-v1';
const projectionNotes = {
  earth: 'Equal Earth preserves relative land area across the world.',
  plate: 'Plate Carrée spaces meridians and parallels evenly. High latitudes appear larger.',
  pacific:
    'Pacific-centred Plate Carrée keeps the Pacific together and splits the map at Greenwich.',
  interrupted: 'Interrupted sinusoidal preserves area in six lobes. Cuts can separate territories.',
  mercator: 'Web Mercator magnifies high latitudes and ends near 85° north and south.',
  north:
    'Lambert azimuthal equal-area centred on the North Pole. Best for the Arctic, Russia and Canada.',
  south:
    'Lambert azimuthal equal-area centred on the South Pole. Best for Antarctica and the southern oceans.',
};
// Read once, before fetching any projection. Older group-only preferences
// do not imply consent to save all settings.
export function readSettings() {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (value?.rememberSettings === true) return value;
  } catch {}
  return null;
}
export function saveSettings(settings, worldScale) {
  try {
    const value = storedSettings(settings, worldScale);
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    // The viewer can still be used when the browser blocks site storage.
  }
}
export function preferences(data, value, apply) {
  const { projection } = data;
  const names = [...new Set(data.names)];
  let saved = { ...defaultSettings(), projection },
    draft,
    index,
    members;
  try {
    saved = restoreSettings(value, names, projection);
  } catch {}
  const choices = $('projection').querySelectorAll('input');
  for (const input of choices) {
    const label = input.parentElement;
    const name = projections[input.value];
    label.title = name;
    label.querySelector('span').textContent =
      { pacific: 'Pacific-centred', interrupted: 'Interrupted' }[input.value] ?? name;
    input.setAttribute('aria-label', name);
  }
  function describeProjection() {
    $('projectionInfo').textContent = projectionNotes[draft.projection];
    $('cropNotice').hidden = !data.region || draft.projection === data.projection;
  }
  $('projection').onchange = (event) => {
    draft.projection = event.target.value;
    describeProjection();
  };
  const err = (msg) => ($('settingsError').textContent = msg);
  const showGroups = grouping(data, openEditor);
  let groupsTab = false,
    selected;
  function switchTab(groups, selectIndex) {
    groupsTab = groups;
    $('settingsContent').hidden = groups;
    $('grouping').hidden = !groups;
    $('mapTab').setAttribute('aria-pressed', !groups);
    $('groupsTab').setAttribute('aria-pressed', groups);
    $('options').classList.toggle('wide', groups);
    if (groups) showGroups(draft, selectIndex, selected);
  }
  $('mapTab').onclick = () => switchTab(false);
  $('groupsTab').onclick = () => switchTab(true);
  function updateMembers() {
    $('members').replaceChildren();
    $('memberCount').textContent = members.size + ' members';
    for (const n of members) {
      const chip = el('button', n + ' ×', 'chip');
      chip.type = 'button';
      chip.onclick = () => {
        members.delete(n);
        updateMembers();
        filter();
      };
      $('members').append(chip);
    }
  }
  function filter() {
    const q = normalize($('filter').value);
    const out = $('candidates');
    const taken = new Map(
      draft.groups
        .filter((g, i) => i !== index && g.on)
        .flatMap((g) => g.members.map((m) => [m, g.name])),
    );
    out.replaceChildren();
    for (const name of names.filter((n) => normalize(n).includes(q))) {
      const label = el('label'),
        c = el('input');
      c.type = 'checkbox';
      c.checked = members.has(name);
      c.onchange = () => {
        if (c.checked) members.add(name);
        else members.delete(name);
        updateMembers();
        err('');
      };
      label.append(c, document.createTextNode(name));
      if (taken.has(name)) {
        label.append(el('small', 'Grouped in ' + taken.get(name)));
        c.disabled = !c.checked && (draft.groups[index]?.on ?? true);
      }
      out.append(label);
    }
  }
  function openEditor(i) {
    index = i;
    const g = draft.groups[i];
    members = new Set(g?.members || []);
    $('groupName').value = g?.name || '';
    $('filter').value = '';
    $('delete').hidden = !g;
    $('settingsTabs').hidden = true;
    $('grouping').hidden = true;
    $('defaults').hidden = true;
    $('editor').hidden = false;
    $('settingsContent').hidden = true;
    $('apply').textContent = 'Save group';
    updateMembers();
    filter();
    err('');
    $('groupName').focus();
  }
  function main(selected) {
    index = null;
    $('settingsTabs').hidden = false;
    $('defaults').hidden = false;
    $('editor').hidden = true;
    $('settingsContent').hidden = false;
    $('delete').hidden = true;
    $('apply').textContent = 'Apply settings';

    $('units').value = draft.units;
    for (const input of choices) input.checked = input.value === draft.projection;
    describeProjection();
    $('aggregate').checked = draft.aggregate;
    $('rememberSettings').checked = draft.rememberSettings;
    switchTab(groupsTab, selected);
    err('');
  }
  $('units').onchange = () => (draft.units = $('units').value);
  $('aggregate').onchange = () => (draft.aggregate = $('aggregate').checked);
  $('rememberSettings').onchange = () => (draft.rememberSettings = $('rememberSettings').checked);
  $('create').onclick = () => openEditor(-1);
  $('filter').oninput = filter;
  $('empty').onclick = () => {
    members.clear();
    filter();
    updateMembers();
  };
  $('defaults').onclick = () => {
    draft = defaultSettings();
    main();
  };
  $('cancel').onclick = () => (index === null ? $('options').close() : main());
  $('delete').onclick = () => {
    draft.groups.splice(index, 1);
    if (!romanGroups(draft.groups).every((g) => g?.on)) draft.joinRome = false;
    main();
  };
  $('settingsForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      if (index !== null) {
        const g = {
          preset: draft.groups[index]?.preset,
          own: draft.groups[index]?.own?.filter((name) => members.has(name)),
          name: $('groupName').value.trim(),
          on: draft.groups[index]?.on ?? true,
          members: [...members],
        };
        const groups = draft.groups.slice();
        if (index < 0) groups.unshift(g);
        else groups[index] = g;
        validate(groups, names);
        draft.groups = groups;
        main(Math.max(0, index));
        return;
      }
      const groups = structuredClone(draft.groups);
      groups.forEach(releaseSingles);
      validate(groups, names);
      const next = { ...draft, groups };
      $('options').close();
      await apply(next);
      saved = next;
    } catch (e) {
      if (!$('options').open) {
        switchTab(false);
        $('options').showModal();
      }
      err(e.message);
    }
  };
  return {
    saved,
    open: (item) => {
      selected = item;
      groupsTab = false;
      draft = structuredClone(saved);
      main();
      $('options').showModal();
      $('settingsContent').scrollTop = 0;
    },
  };
}
