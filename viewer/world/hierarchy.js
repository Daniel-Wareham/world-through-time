import { chinaSections } from './china.js';
import { empires } from './empires.js';

export const home = 'Home states';

export function branches(group) {
  const family = empires[group.preset];
  if (family) return [[home, family.home], ...family.sections];
  // Editors append draft-only sections to the returned list.
  return group.preset === 'China' ? [...chinaSections] : [];
}

export function branchName(group, section) {
  if (section === home) return group.name;
  if (group.preset === 'England and Britain' && section === 'South Asia')
    return 'British South Asia';
  return (empires[group.preset]?.title || group.name) + ' · ' + section;
}

// The member list still owns the records for conflict checking and older
// saves. Only members directed to their own section need extra state.
export function destination(group, name) {
  if (!group.on || !group.members.includes(name)) return 'separate';
  return group.own?.includes(name) ? 'own' : 'parent';
}

export function route(group, names, target) {
  const members = new Set(group.on ? group.members : []);
  const own = new Set(group.on ? group.own : []);
  for (const name of names) {
    if (target === 'separate') members.delete(name);
    else members.add(name);
    if (target === 'own') own.add(name);
    else own.delete(name);
  }
  if (own.size) group.own = [...own];
  else delete group.own;
  group.on = members.size > 0;
  // Keep the last list available to the editor while switched off.
  if (group.on) group.members = [...members];
}

// Each resolved part becomes an independent catalogue entry. Keep the
// preset ID for date-limited affiliations and the section ID for selection.
export function partsOf(group) {
  if (!group.on) return [];
  if (!group.own?.length) return [group];
  const own = new Set(group.own);
  const children = [];
  const remaining = new Set(group.members);
  for (const [section, names] of branches(group)) {
    const members = names.filter((name) => own.has(name) && remaining.delete(name));
    if (members.length)
      children.push({
        preset: group.preset,
        section,
        name: branchName(group, section),
        members,
        on: true,
      });
  }
  if (remaining.size) children.unshift({ ...group, members: [...remaining] });
  return children;
}

// A single member needs no artificial history. Release it on Apply, after
// the user has finished moving records between sections.
export function releaseSingles(group) {
  if (!branches(group).length) return;
  for (const part of partsOf(group)) {
    if (part.members.length === 1) route(group, part.members, 'separate');
  }
  if (!group.on && group.members.length < 2)
    group.members = branches(group).flatMap(([, names]) => names);
}
