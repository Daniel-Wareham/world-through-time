import { releaseSingles } from './hierarchy.js';
import { grouping } from './group-editor.js';
import {
  defaultSettings,
  restoreSettings,
  storedSettings,
  validate,
  period,
  normalize,
  romanGroups,
} from './groups.js';
import { bounds, desktop, unitSize, displayLength, exportRows, jobData } from './sizing.js';
export const $ = (id) => document.getElementById(id);
export function el(tag, txt = '', cls = '') {
  const e = document.createElement(tag);
  e.textContent = txt;
  e.className = cls;
  return e;
}
const icons = {
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  settings: 'M4 6h6m4 0h6M4 12h10m4 0h2M4 18h2m4 0h10M10 4h4v4h-4zM14 10h4v4h-4zM6 16h4v4H6z',
  info: 'M12 11v5m0-8v.1M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  close: 'M6 6l12 12M6 18 18 6',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  fit: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  reset: 'M4 10a8.2 8.2 0 1 1 1 7M4 4v6h6',
  drag: 'M7 9l5-5 5 5M7 15l5 5 5-5',
  cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
  top: 'M3 4h18v16H3zM3 12h18M12 4v16',
  layers: 'm12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  play: 'M7 5v14l12-7z',
  pause: 'M8 5v14M16 5v14',
};
export function icon(e, id) {
  const img = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS(img.namespaceURI, 'path');
  img.setAttribute('viewBox', '0 0 24 24');
  img.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', icons[id]);
  if (id === 'play') path.setAttribute('fill', 'currentColor');
  if (id === 'pause') path.setAttribute('stroke-width', '4');
  img.append(path);
  e.querySelector('svg')?.remove();
  e.prepend(img);
}
export function setup() {
  for (const e of document.querySelectorAll('[data-icon]')) icon(e, e.dataset.icon);
  for (const b of document.querySelectorAll('[data-dismiss]'))
    b.onclick = () => b.closest('dialog').close();
}
const key = 'world-through-time-v1';
export const projections = {
  earth: 'Equal Earth',
  plate: 'Plate Carrée',
  mercator: 'Web Mercator',
  pacific: 'Pacific-centred Plate Carrée',
  interrupted: 'Interrupted sinusoidal',
  north: 'North Pole',
  south: 'South Pole',
};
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
  $('settingsForm').onsubmit = (e) => {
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
      saved = { ...draft, groups };
      $('options').close();
      apply(saved);
    } catch (e) {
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

export function exportsUI(data, preview) {
  let units, mm, context;
  // Preserve the exact physical values if a rounded display field is untouched.
  const originals = {};
  function write(id, physical, shown) {
    $(id).value = shown;
    originals[id] = { physical, shown: $(id).value };
  }
  function read(id, factor) {
    return originals[id]?.shown === $(id).value ? originals[id].physical : +$(id).value * factor;
  }
  function values() {
    return {
      km: read('km', 1 / mm),
      rate: read('rate', mm / 100),
      width: $('bridges').checked ? read('bridgeWidth', mm) : 0,
      down: $('downPrint').checked,
    };
  }
  function setScales(km, rate) {
    write('km', km, +(km * mm).toPrecision(8));
    write('rate', rate, displayLength(rate * 100, units));
    dimensions();
  }
  let item, rows, box, year, lo, hi, worker, link, pairBox;
  const source = URL.createObjectURL(
    new Blob([$('worker').textContent], { type: 'text/javascript' }),
  );
  function fit() {
    if (rows.length) setScales(...desktop(pairBox || box));
  }
  function dimensions() {
    const { km, rate, width } = values();
    const w = (box[3] - box[0]) / km,
      h = (box[4] - box[1]) / km,
      z = (box[5] - box[2]) * rate;
    const valid =
      (!$('bridges').checked || (width >= 0.1 && width <= 10)) &&
      rate <= 100 &&
      rate >= 0.000001 &&
      rows.length &&
      km > 0 &&
      rate > 0 &&
      Math.max(w, h, z) < 1e5 &&
      Math.min(w, h, z) > 0.00001;
    $('dimensions').textContent = !rows.length
      ? 'No mapped territory for this period.'
      : valid
        ? [w, h, z].map((x) => +(x / mm).toPrecision(4)).join(' × ') + ' ' + units + ' (approx.)'
        : 'Check the scales and bridge thickness (' +
          displayLength(0.1, units) +
          '–' +
          displayLength(10, units) +
          ' ' +
          units +
          ').';
    $('previewExport').disabled = !valid || !!worker || !context.canPreview;
    $('save').disabled = !valid || !!worker;
    $('message').textContent = '';
    if (link) {
      URL.revokeObjectURL(link);
      link = null;
    }
  }
  function interval() {
    const mode = $('duration').value;
    const a = mode === 'current' ? year : mode === 'range' ? lo : item.lo;
    const b = mode === 'full' ? item.hi : mode === 'range' ? hi : year;
    return [a, b];
  }
  function refresh() {
    const [a, b] = interval();
    rows = exportRows(item, a, b);
    box = bounds(rows, data.parts);
    $('exportPeriod').textContent = rows.length
      ? period(box[2], box[5] - 1) +
        ' · ' +
        rows.length +
        ' source record' +
        (rows.length === 1 ? '' : 's')
      : '';
    if (rows.length) {
      const [km, rate] = desktop(pairBox || box);
      setScales(context.km ?? km, context.rate ?? rate);
    } else dimensions();
  }
  function stop() {
    worker?.terminate();
    worker = null;
    for (const n of [
      'save',
      'format',
      'duration',
      'km',
      'rate',
      'desktop',
      'standard',
      'downPrint',
      'bridges',
      'bridgeWidth',
      'previewExport',
    ])
      $(n).disabled = false;
  }
  $('export').onclose = () => {
    stop();
    if (link) {
      URL.revokeObjectURL(link);
      link = null;
    }
  };
  $('bridges').onchange = () => {
    $('bridgeSettings').hidden = !$('bridges').checked;
    dimensions();
  };
  $('bridgeWidth').oninput = $('downPrint').onchange = dimensions;
  $('duration').onchange = refresh;
  $('format').onchange = $('km').oninput = $('rate').oninput = dimensions;
  $('standard').onclick = () => {
    setScales(30, 0.1);
  };
  $('desktop').onclick = fit;
  $('previewExport').onclick = () => {
    const params = values();
    const [a, b] = interval();
    $('export').close();
    preview({ ...params, lo: a, hi: b });
  };
  $('save').onclick = () => {
    const { km, rate, down, width } = values(),
      format = $('format').value;
    const title =
      item.name +
      ' ' +
      period(box[2], box[5] - 1) +
      (data.projection === 'earth' ? '' : ' ' + projections[data.projection]) +
      (data.region ? ' cropped' : '') +
      (down ? ' downward' : '') +
      (width ? ' bridged' : '');

    const origin = pairBox
      ? [pairBox[0] - 1, pairBox[1] - 1, down ? pairBox[5] : pairBox[2]]
      : undefined;
    const description =
      'Adapted from https://github.com/Seshat-Global-History-Databank/cliopatria · ' +
      projections[data.projection] +
      ' · ' +
      km +
      ' km/mm · ' +
      rate +
      ' mm/year · time ' +
      (down ? 'down' : 'up') +
      (width ? ' · horizontal bars ' + width + ' mm' : '') +
      (data.region ? ' · crop (km) ' + data.region.join(', ') : '') +
      ' · projected origin (km, km, year index) ' +
      (origin?.join(', ') || 'local') +
      ' · ' +
      item.ids.map((id) => data.names[id]).join(', ');
    const download = () => {
      const a = el('a');
      a.href = link;
      a.download = title.replace(/[^\p{Letter}0-9]+/gu, '-') + '.' + format;
      document.body.append(a);
      a.click();
      a.remove();
    };
    if (link) {
      download();
      return;
    }

    const fail = (err) => {
      stop();
      $('message').textContent = 'Could not build this file. ' + err;
    };
    try {
      worker = new Worker(source);
      for (const n of [
        'save',
        'format',
        'duration',
        'km',
        'rate',
        'desktop',
        'standard',
        'downPrint',
        'bridges',
        'bridgeWidth',
        'previewExport',
      ])
        $(n).disabled = true;
      $('message').textContent = 'Preparing mesh…';
      worker.onerror = (e) => fail(e.message);
      worker.onmessage = ({ data: r }) => {
        if (r.progress) {
          $('message').textContent = r.progress;
          return;
        }
        if (r.error) return fail(r.error);
        stop();
        link = URL.createObjectURL(new Blob([r.bytes], { type: 'application/octet-stream' }));
        $('message').textContent =
          r.triangles.toLocaleString() +
          ' triangles · ' +
          (width ? r.count + ' bars · ' : '') +
          'ready';
        download();
      };
      worker.postMessage({
        ...jobData(data, rows, $('wasm').textContent),
        title,
        origin,
        down,
        width,
        colour: item.colour,
        format,
        km,
        rate,
        description,
      });
    } catch (e) {
      fail(e.message);
    }
  };
  return (selected, t, a, b, pair, down, options) => {
    context = options;
    units = options.units;
    mm = unitSize(units);
    $('rateUnit').textContent = (units === 'in' ? 'Inches' : 'Millimetres') + ' per century';
    $('mapUnit').textContent = 'Projected km per ' + (units === 'in' ? 'inch' : 'mm');
    $('widthUnit').textContent = 'Bridge thickness (' + units + ')';
    $('desktop').textContent = 'Fit ' + +(160 / mm).toPrecision(3) + ' ' + units;
    $('bridges').checked = options.enabled;
    $('bridgeSettings').hidden = !options.enabled;
    $('previewExport').hidden = !options.canPreview;
    write('bridgeWidth', options.width, displayLength(options.width, units));

    $('downPrint').checked = down;
    pairBox = pair ? bounds(pair.rows, data.parts) : null;
    $('pairExport').hidden = !pair;
    item = selected;
    year = t;
    lo = a;
    hi = b;
    $('exportTitle').textContent =
      item.name +
      ' · ' +
      projections[data.projection] +
      (data.region ? ' · cropped to map area' : '');
    $('duration').value = a > selected.lo || b < selected.hi ? 'range' : 'full';
    refresh();
    $('export').showModal();
  };
}
