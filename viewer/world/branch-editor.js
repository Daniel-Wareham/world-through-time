import { el, icon } from './ui.js';
import { colour, displayGroup, normalize, period } from './groups.js';
import { branchName, destination, route } from './hierarchy.js';

// Render once per section. Updating only the controls and short summary
// keeps scroll position, open branches and keyboard focus while editing.
export function branchEditor(panel, group, section, names, options) {
  const { taken, range, query, refresh, parent, canSplit, open } = options;
  const available = names.filter((name) => !taken.has(name));
  function change(records, value) {
    if (!canSplit) group.extra = [...names];
    route(group, records, value);
    refresh();
  }
  const modes = [
    ['parent', parent],
    ['own', 'Own group'],
    ['separate', 'Separate'],
  ].filter(([mode]) => mode !== 'own' || (canSplit && available.length > 1));
  const block = el('section', '', 'branch');
  const header = el('div', '', 'branchHead');
  const toggle = el('button', '', 'branchTitle');
  toggle.type = 'button';
  toggle.setAttribute('aria-label', section);
  icon(toggle, 'right');
  const title = el('span');
  const summary = el('small');
  title.append(el('b', section), summary);
  toggle.append(title);
  const controls = el('div', '', 'branchModes');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', section);
  const children = el('div', '', 'branchMembers');
  children.id = 'branchMembers' + panel.childElementCount;
  toggle.setAttribute('aria-controls', children.id);
  function expand(value) {
    children.hidden = !value;
    toggle.setAttribute('aria-expanded', value);
  }
  toggle.onclick = () => expand(children.hidden);
  const buttons = new Map(),
    inputs = new Map();
  for (const [value, label] of modes) {
    const button = el('button', label);
    button.type = 'button';
    button.disabled = !available.length;
    button.onclick = () => {
      change(available, value);
    };
    buttons.set(value, button);
    controls.append(button);
  }
  for (const name of names) {
    const row = el('label', '', 'memberRow');
    const text = el(
      'span',
      name === 'Yuan Dynasty' && group.preset === 'China' ? name + ' (1279–1293 estimated)' : name,
    );
    row.append(text);
    if (taken.has(name)) {
      row.classList.add('taken');
      row.append(el('small', 'In ' + taken.get(name)));
    } else {
      const select = el('select');
      select.setAttribute('aria-label', name);
      for (const [value, label] of modes) select.add(new Option(label, value));
      select.onchange = () => {
        change([name], select.value);
      };
      inputs.set(name, select);
      row.append(el('small', period(...range(name))), select);
    }
    if (query && normalize(name).includes(query)) row.classList.add('memberMatch');
    children.append(row);
  }
  const matches = query && normalize(section + ' ' + branchName(group, section)).includes(query);
  if (matches) header.classList.add('memberMatch');
  expand(open || !!matches || !!children.querySelector('.memberMatch'));
  header.append(toggle, controls);
  block.append(header, children);
  panel.append(block);

  return (owners) => {
    const selected = new Set();
    const counts = new Map();
    for (const [name, input] of inputs) {
      input.value = destination(group, name);
      selected.add(input.value);
      const owner = owners.get(name);
      const label = owner ? displayGroup(owner) : 'Separate';
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    for (const [value, button] of buttons)
      button.setAttribute('aria-pressed', selected.size === 1 && selected.has(value));
    summary.replaceChildren();
    for (const [label, count] of counts) {
      const item = el('span');
      if (label !== 'Separate') {
        const dot = el('i');
        dot.style.background = colour(label);
        item.append(dot);
      }
      item.append(label + ' · ' + count);
      summary.append(item);
    }
    const unavailable = names.length - available.length;
    if (unavailable) summary.append(el('span', unavailable + ' assigned elsewhere'));
  };
}
