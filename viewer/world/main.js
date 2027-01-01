import { phonePanels } from './mobile.js';
import { home } from './hierarchy.js';
import { indexAffiliations } from './empires.js';
import { bridgePreview } from './preview.js';
import { bounds, desktop, exportRows, displayLength, unitSize } from './sizing.js';
import { limitDialog } from './limits.js';
import { gunzipSync, strFromU8 } from 'fflate';
import {
  first,
  last,
  date,
  period,
  parseYear,
  normalize,
  catalogue,
  commonYear,
  contrastingColour,
} from './groups.js';
import {
  $,
  el,
  icon,
  setup,
  readSettings,
  saveSettings,
  projections,
  preferences,
  exportsUI,
} from './ui.js';
import { createWorld } from './scene.js';
import { atlasMap, mapPaths, size } from './map.js';

// The offline build embeds the same gzip payloads the website fetches on demand.
async function readProjection(name) {
  const raw = $('archive-' + name)?.textContent;
  let bytes;
  if (raw) {
    bytes = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(raw)
      : Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
  } else {
    const response = await fetch('./' + name + '.bin');
    if (!response.ok)
      throw new Error('Map download failed (' + response.status + '). Please reload.');
    bytes = new Uint8Array(await response.arrayBuffer());
  }
  const data = JSON.parse(strFromU8(gunzipSync(bytes)));
  indexAffiliations(data);
  data.region = null;
  return data;
}
function uncropped({ parts, coarse, rows }) {
  return { parts, coarse, rows, region: null };
}
async function start() {
  setup();
  const initial = readSettings();
  const data = await readProjection(
    Object.hasOwn(projections, initial?.projection) ? initial.projection : 'earth',
  );
  const source = uncropped(data);
  let selected = null,
    isolated = false,
    all = false,
    t = 1913,
    lo = first,
    hi = last,
    cut = true;
  let previous,
    active,
    curve,
    frame,
    speed = 1,
    scene,
    peer = null,
    comparing = false;
  const prefs = preferences(data, initial, (s) => {
    // Opting out takes effect even if a new projection is still downloading.
    if (!s.rememberSettings) saveSettings(s);
    if (s.projection === data.projection) return applySettings(s);
    // Let the browser paint feedback before decoding and triangulating.
    $('progress').textContent = 'Drawing ' + projections[s.projection] + '…';
    $('loading').hidden = false;
    requestAnimationFrame(() =>
      setTimeout(async () => {
        try {
          applySettings(s, await readProjection(s.projection));
          $('loading').hidden = true;
        } catch (error) {
          $('progress').textContent = 'Could not change projection. ' + error.message;
          console.error(error);
        }
      }, 0),
    );
  });
  function persist() {
    if (!settings.rememberSettings) return;
    const worldScale = cut && !selected && !isolated && !data.region && lo === first && hi === last;
    saveSettings(settings, worldScale);
  }
  function applySettings(s, next) {
    const switched = s.projection !== data.projection;
    const regroup =
      s.joinRome !== settings.joinRome ||
      JSON.stringify(s.groups) !== JSON.stringify(settings.groups);
    const preserveScale = s.aggregate === settings.aggregate;
    settings = s;
    persist();
    if (!switched && !regroup) {
      focus(preserveScale);
      return;
    }
    if (switched) {
      Object.assign(data, next);
      Object.assign(source, uncropped(data));
      mapPaths(data);
    }
    cat = catalogue(data, s);
    // Keep the same group in view when a member is removed. Otherwise
    // the first active colony can take over from the home history.
    function rebind(item) {
      const preset = item.group?.preset;
      const siblings = preset ? cat.entries.filter((e) => e.group?.preset === preset) : [];
      const retained =
        siblings.find((e) => e.group.section === item.group.section) ||
        (!item.group?.section && siblings.find((e) => e.group.section === home));
      return retained || cat.byId[item.rows.find((r) => r[1] <= t && t <= r[2])?.[0] ?? item.key];
    }
    if (selected) selected = rebind(selected);
    if (selected && !selected.rows.length) {
      restore();
      selected = null;
    }
    if (isolated) {
      if (peer) peer = rebind(peer);
      if (peer === selected || !peer?.rows.length) peer = null;
      isolate(peer);
    }
    focus();
  }
  let settings = prefs.saved,
    cat = catalogue(data, settings);
  // Most consecutive years share their catalogue and map. Only refresh
  // those panels when crossing a recorded start or end.
  const changes = new Uint32Array(last - first + 2);
  for (const row of data.rows) {
    changes[row[1] - first]++;
    changes[row[2] + 1 - first]++;
  }
  for (let i = 1; i < changes.length; i++) changes[i] += changes[i - 1];
  let drawnAt;
  const panels = phonePanels();
  const map = atlasMap(data, select);
  const updateBridges = bridgePreview(data);
  let reference,
    customKm = null,
    bridgeWidth = 1.2,
    scales;
  const save = exportsUI(data, (options) => {
    if (!isolated) isolate();
    setRange(options.lo, options.hi);
    settings.century = options.rate * 100;
    settings.down = options.down;
    bridgeWidth = options.width;
    customKm = options.km;
    $('showBridges').checked = true;
    cut = false;
    t = hi;
    persist();
    focus(true);
  });
  // The overview retains the original world proportions at a nominal
  // 160 mm map width. Isolation uses the same fit and bounds as Download.
  function referenceScale() {
    if (isolated) {
      const rows = peer ? isolated.rows : exportRows(selected, lo, hi);
      const box = bounds(rows.length ? rows : isolated.rows, data.parts);
      return desktop(box);
    }
    const region = data.region;
    const span = region
      ? Math.max(region[2] - region[0], region[3] - region[1])
      : 2 * data.extent[0];
    return [span / 160, Math.min(2, (region ? 83.2 : 51.2) / (hi - lo + 1))];
  }
  function axisLabels() {
    const units = settings.units;
    const century = settings.century ?? reference[1] * 100;
    scales = { km: customKm ?? reference[0], rate: century / 100 };
    const slider = $('height');
    slider.min = displayLength(Math.min(century, reference[1] * 5), units);
    slider.max = displayLength(Math.min(10000, Math.max(century, reference[1] * 400)), units);
    slider.value = displayLength(century, units);
    slider.setAttribute('aria-valuetext', slider.value + ' ' + units + ' per century');
    $('factor').value =
      settings.century == null
        ? +Number(slider.value).toPrecision(5)
        : displayLength(century, units);
    $('factor').title = 'Height per century. Auto fits the model to this view.';
    $('timeUnit').textContent = units + ' / century';
    $('autoScale').setAttribute('aria-pressed', settings.century == null && customKm === null);
    $('reverse').textContent = settings.down ? 'Time ↓' : 'Time ↑';
    $('reverse').setAttribute('aria-pressed', !!settings.down);
    $('vertical').classList.toggle('down', !!settings.down);
  }
  function syncBridges() {
    $('bridgePanel').hidden = !scene;
    updateBridges(
      scene,
      isolated && $('showBridges').checked
        ? { ...scales, item: selected, lo, hi, width: bridgeWidth, units: settings.units }
        : null,
    );
  }
  function changeAxis() {
    axisLabels();
    persist();
    scene?.axis(scales.km * scales.rate, !!settings.down);
    syncBridges();
    render(false, true);
  }
  $('height').oninput = () => {
    settings.century = Math.min(10000, +$('height').value * unitSize(settings.units));
    changeAxis();
  };
  $('factor').onchange = () => {
    const value = +$('factor').value * unitSize(settings.units);
    if (!(value >= 0.0001 && value <= 10000)) {
      const unit = settings.units;
      $('factor').setCustomValidity(
        'Choose a height between ' +
          displayLength(0.0001, unit) +
          ' and ' +
          displayLength(10000, unit) +
          ' ' +
          unit +
          '.',
      );
      $('factor').reportValidity();
      axisLabels();
      return;
    }
    settings.century = value;
    changeAxis();
  };
  $('factor').oninput = () => $('factor').setCustomValidity('');
  $('factor').onkeydown = (e) => {
    if (e.key === 'Enter') e.target.blur();
  };
  function resetScale() {
    if (settings.century == null && customKm === null) return;
    settings.century = null;
    customKm = null;
    changeAxis();
  }
  $('autoScale').onclick = resetScale;
  $('reverse').onclick = () => {
    settings.down = !settings.down;
    changeAxis();
  };
  $('showBridges').onchange = () => {
    if ($('showBridges').checked && !isolated) {
      stop();
      isolate();
      t = hi;
      cut = false;
      focus();
    } else syncBridges();
  };
  const openLimits = limitDialog(data, source, (result, a, b) => {
    if (isolated && !isolated.rows.some((r) => r[1] <= b && r[2] >= a) && result.rows === data.rows)
      return 'No selected territory is recorded in those years.';
    if (result.rows !== data.rows) {
      // Rebind active identities by source ID after clipping. Empty rows
      // must never produce a selectable or exportable empty mesh.
      const subset = { ...data, ...result };
      const next = catalogue(subset, settings);
      const chosen = selected && next.byId[selected.key];
      const other = peer && next.byId[peer.key];
      const visibleHere = (e) => e.rows.some((r) => r[1] <= b && r[2] >= a);
      if (
        isolated &&
        (!chosen.rows.length ||
          (other && !other.rows.length) ||
          (!visibleHere(chosen) && (!other || !visibleHere(other))))
      )
        return 'The selected histories have no territory here. Widen the area or return to World.';
      resetColour();
      Object.assign(data, result);
      cat = next;
      selected = chosen && (isolated || visibleHere(chosen)) ? chosen : null;
      if (isolated) {
        isolate(other);
        a = Math.max(a, isolated.lo);
        b = Math.min(b, isolated.hi);
      }
    }
    setRange(a, b);
    focus();
  });
  $('limitButton').onclick = () => {
    stop();
    openLimits(lo, hi, isolated ? isolated.lo : first, isolated ? isolated.hi : last);
  };
  try {
    scene = createWorld($('space'), $('handle'), data, (id) => select(cat.byId[id]));
  } catch (err) {
    console.warn(err);
    $('fallback').hidden = false;
  }
  const visible = (e) => !e.aggregate || settings.aggregate || selected === e || peer === e;
  function current() {
    const items = new Map();
    for (const row of isolated ? isolated.rows : data.rows) {
      if (row[1] > t || row[2] < t) continue;
      const e = cat.byId[row[0]];
      if (!visible(e)) continue;
      if (!items.has(e)) items.set(e, { rows: [], area: 0 });
      const item = items.get(e);
      item.rows.push(row);
      item.area += row[5];
    }
    return new Map(
      [...items].sort(([a, x], [b, y]) =>
        a === selected ? 1 : b === selected ? -1 : y.area - x.area,
      ),
    );
  }
  function list() {
    const q = normalize($('search').value),
      out = $('results');
    $('search').placeholder = comparing ? 'Find a second history' : 'Empire or nation';
    const entries =
      q || all
        ? cat.entries.filter((e) => (!comparing || e !== selected) && (!q || e.index.includes(q)))
        : Array.from(active.keys());
    if (q || all) {
      const rank = (e) =>
        !q
          ? 0
          : e.group && normalize(e.name.replace(' · combined', '')) === q
            ? 5
            : normalize(e.name) === q
              ? 4
              : e.aliases.some((name) => normalize(name) === q)
                ? 3
                : normalize(e.name).startsWith(q)
                  ? 2
                  : e.aliases.some((name) => normalize(name).startsWith(q))
                    ? 1
                    : 0;
      entries.sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name));
    }
    $('count').textContent =
      entries.length.toLocaleString() + (q ? ' matches' : all ? ' histories' : ' mapped');
    $('all').textContent = q || all ? 'This year' : 'All years';
    const scroll = out.scrollTop;
    out.replaceChildren();
    function page(offset) {
      const frag = document.createDocumentFragment();
      for (const e of entries.slice(offset, offset + 70)) {
        const b = el('button', '', 'result');
        b.setAttribute('aria-pressed', e === selected);
        const dot = el('i');
        dot.style.background = e.colour;
        const title = el('span', e.name);
        b.title = e.name + ' · ' + e.label;
        const match =
          q && !normalize(e.name).includes(q) && e.aliases.find((n) => normalize(n).includes(q));
        if (match) title.append(el('small', match));
        b.append(
          dot,
          title,
          el(
            'small',
            q || all
              ? e.label
              : active.get(e).area.toLocaleString() + (data.region ? ' projected km²' : ' km²'),
          ),
        );
        b.onclick = () => select(e);
        frag.append(b);
      }
      if (entries.length > offset + 70) {
        const more = el('button', 'Show more', 'more');
        more.onclick = () => {
          more.remove();
          page(offset + 70);
        };
        frag.append(more);
      }
      out.append(frag);
    }
    page(0);
    if (!entries.length)
      out.append(
        el('p', q ? 'No matches. Try a different spelling.' : 'No recorded territory this year.'),
      );
    if (frame) out.scrollTop = scroll;
  }
  function chart() {
    const diff = new Float64Array(last - first + 2);
    for (const e of isolated ? [selected, peer].filter(Boolean) : cat.entries) {
      if (!visible(e)) continue;
      let end = first - 1;
      for (const row of e.rows.slice().sort((a, b) => a[1] - b[1])) {
        const start = isolated ? row[1] : Math.max(row[1], end + 1);
        if (start > row[2]) continue;
        const value = isolated ? row[5] : 1;
        diff[start - first] += value;
        diff[row[2] + 1 - first] -= value;
        end = row[2];
      }
    }
    for (let i = 1; i < diff.length; i++) diff[i] += diff[i - 1];
    curve = diff;
    $('measure').textContent = isolated
      ? data.region
        ? 'Area in view · projected km²'
        : 'Recorded area · km²'
      : 'Mapped polities over time';
    plot();
  }
  function plot() {
    const { w, h, c } = size($('curve'));
    if (!w || !h) return;
    const count = hi - lo + 1,
      max = Math.max(1, ...curve.subarray(lo - first, hi - first + 1));
    c.beginPath();
    c.moveTo(0, h);
    for (let j = 0; j < count; j++) {
      const y = h - 1 - (curve[lo - first + j] / max) * (h - 6);
      c.lineTo((j * w) / count, y);
      c.lineTo(((j + 1) * w) / count, y);
    }
    c.lineTo(w, h);
    c.strokeStyle = '#598983';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = '#b6d0c8';
    c.fill();
    const labelCount = Math.max(2, Math.floor(w / 88));
    const step =
      [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find(
        (x) => x * labelCount >= count,
      ) || 5000;
    const ticks = $('ticks');
    ticks.replaceChildren();
    function tick(year, align) {
      const node = el('span', date(year));
      node.style.left = (100 * (year - lo)) / Math.max(hi - lo, 1) + '%';
      node.style.transform = 'translateX(' + align + '%)';
      ticks.append(node);
    }
    tick(lo, 0);
    if (hi > lo) tick(hi, -100);
    const gap = ((hi - lo) * 80) / w;
    for (let civil = -Math.ceil(-lo / step) * step; civil <= hi; civil += step) {
      const year = civil <= 0 ? civil + 1 : civil;
      if (year - lo >= gap && hi - year >= gap) tick(year, -50);
    }
  }
  function render(reset = false, yearOnly = false) {
    t = Math.max(lo, Math.min(hi, t));
    const refresh = !yearOnly || drawnAt !== changes[t - first];
    if (refresh) active = current();
    drawnAt = changes[t - first];
    $('prev').disabled = t === lo;
    $('next').disabled = t === hi;
    $('date').textContent = date(t);
    for (const id of ['timeline', 'vertical']) {
      $(id).min = lo;
      $(id).max = hi;
      $(id).value = t;
      $(id).setAttribute('aria-valuetext', date(t));
    }
    for (const [k, v] of Object.entries({ min: lo, max: hi, now: t, text: date(t) }))
      $('handle').setAttribute('aria-value' + k, v);
    $('first').textContent = date(settings.down ? hi : lo);
    $('last').textContent = date(settings.down ? lo : hi);
    $('limitButton').setAttribute(
      'aria-pressed',
      !!data.region ||
        lo !== (isolated ? isolated.lo : first) ||
        hi !== (isolated ? isolated.hi : last),
    );
    const fraction = (t - lo) / Math.max(1, hi - lo);
    $('mark').style.bottom = (settings.down ? 1 - fraction : fraction) * 100 + '%';
    $('mark').firstChild.textContent = date(t);
    $('pin').style.left = fraction * 100 + '%';
    $('whole').setAttribute('aria-pressed', !cut);
    $('cut').setAttribute('aria-pressed', cut);
    $('selection').hidden = !selected;
    panels.update(selected, comparing);
    if (selected) {
      $('chosen').textContent = selected.name;
      $('selection').querySelector('i').style.background = selected.colour;
      const names = active
        .get(selected)
        ?.rows.map((r) =>
          r[0] === data.yuanId && selected.group?.preset === 'China'
            ? 'Early Yuan (estimate)'
            : data.names[r[0]],
        );
      const detail = names
        ? selected.group
          ? [...new Set(names)].join(', ')
          : active.get(selected).area.toLocaleString() + (data.region ? ' projected km²' : ' km²')
        : 'No record in ' + date(t);
      $('description').textContent = selected.label + ' · ' + detail;
      $('description').title = detail;
      $('isolate').lastChild.textContent = isolated ? 'World' : 'Isolate';
    }
    $('scope').hidden = !isolated;
    $('scope').firstChild.textContent = isolated ? isolated.name : '';
    $('compare').textContent = comparing ? 'Cancel' : 'Compare';
    $('compare').hidden = !!peer;
    $('pair').hidden = !peer;
    if (peer) {
      $('swap').querySelector('span').textContent = 'Switch to ' + peer.name;
      $('swap').querySelector('i').style.background = peer.colour;
    }
    scene?.show(t, cut);
    if (refresh) {
      map.update(active, selected, reset, peer && isolated);
      list();
    }
  }
  function focus(preserveScale = false) {
    stop();
    if (!preserveScale) {
      customKm = null;
      if (settings.century != null) {
        settings.century = null;
        persist();
      }
    }
    $('projectionName').textContent = projections[data.projection];
    reference = referenceScale();
    axisLabels();
    scene?.focus(
      selected,
      isolated,
      cat,
      settings.aggregate,
      scales.km * scales.rate,
      lo,
      hi,
      !!settings.down,
    );
    syncBridges();
    chart();
    render(true);
  }
  const ranges = {
    all: [first, last],
    ancient: [first, 500],
    middle: [500, 1500],
    recent: [1500, last],
    modern: [1800, last],
  };
  function setRange(a, b) {
    lo = a;
    hi = b;
    $('range').querySelector('option[value=custom]').textContent = 'Custom dates…';
    let key = Object.keys(ranges).find((k) => ranges[k][0] === a && ranges[k][1] === b);
    let specific = $('range').querySelector('[value=specific]');
    specific?.remove();
    if (!key) {
      specific = new Option(period(a, b), 'specific');
      $('range').add(specific, 0);
      key = 'specific';
    }
    $('range').value = key;
    for (const o of $('range').options) {
      const r = ranges[o.value];
      o.disabled = !!(r && isolated && (r[1] < isolated.lo || r[0] > isolated.hi));
    }
    t = Math.max(a, Math.min(b, t));
  }
  let recoloured = null;
  function resetColour() {
    if (recoloured) recoloured.item.colour = recoloured.colour;
    recoloured = null;
  }
  function isolate(other = null) {
    resetColour();
    if (other) {
      recoloured = { item: other, colour: other.colour };
      other.colour = contrastingColour(selected.colour, other.colour);
    }
    const limited = isolated && (lo !== isolated.lo || hi !== isolated.hi);
    if (!isolated) previous = [lo, hi, t, cut];
    peer = other;
    isolated = other
      ? {
          name: selected.name + ' + ' + other.name,
          lo: Math.min(selected.lo, other.lo),
          hi: Math.max(selected.hi, other.hi),
          rows: [...selected.rows, ...other.rows].sort((a, b) => a[1] - b[1]),
        }
      : selected;
    const a = Math.max(limited ? lo : previous[0], isolated.lo),
      b = Math.min(limited ? hi : previous[1], isolated.hi);
    if (a <= b && isolated.rows.some((r) => r[1] <= b && r[2] >= a)) setRange(a, b);
    else setRange(isolated.lo, isolated.hi);
  }
  function restore() {
    customKm = null;
    $('showBridges').checked = false;
    resetColour();
    peer = null;
    comparing = false;
    if (!isolated) return;
    isolated = false;
    [lo, hi, t, cut] = previous;
    setRange(lo, hi);
  }
  function select(item) {
    if (item) panels.show('details');
    if (comparing && item && item !== selected) {
      comparing = false;
      all = false;
      $('search').value = '';
      const year = commonYear(selected, item, t);
      isolate(item);
      if (year === null) cut = false;
      t = year ?? isolated.hi;
      focus();
      return;
    }
    if (!item && isolated) return;
    if (peer && item === peer) {
      $('swap').click();
      return;
    }
    if (item !== selected) restore();
    else comparing = false;
    selected = item || null;
    if (item && !item.rows.some((r) => r[1] <= t && r[2] >= t)) {
      const inView = item.rows.filter((r) => r[1] <= hi && r[2] >= lo);
      const peak = (inView.length ? inView : item.rows).reduce((a, b) => (a[5] > b[5] ? a : b));
      if (!inView.length) setRange(isolated ? isolated.lo : first, isolated ? isolated.hi : last);
      t = Math.min(hi, peak[2]);
      cut = true;
    }
    $('search').value = '';
    all = false;
    focus();
  }
  $('clear').onclick = () => {
    restore();
    select(null);
  };
  $('isolate').onclick = () => {
    if (isolated) restore();
    else {
      isolate();
      t = hi;
      cut = false;
    }
    focus();
  };
  $('unfocus').onclick = $('isolate').onclick;
  $('compare').onclick = () => {
    stop();
    comparing = !comparing;
    all = comparing;
    $('search').value = '';
    render();
  };
  $('cancelCompare').onclick = () => $('compare').click();
  $('swap').onclick = () => {
    [selected, peer] = [peer, selected];
    resetScale();
    syncBridges();
    render();
  };
  $('removePeer').onclick = () => {
    isolate();
    focus();
  };
  $('download').onclick = () => {
    stop();
    save(selected, t, lo, hi, peer && isolated, !!settings.down, {
      units: settings.units,
      canPreview: !!scene,
      enabled: $('showBridges').checked,
      km: customKm,
      rate: settings.century == null ? null : settings.century / 100,
      width: bridgeWidth,
    });
  };
  $('settings').onclick = () => {
    stop();
    prefs.open(selected);
  };
  $('help').onclick = () => {
    stop();
    $('about').showModal();
  };
  $('search').oninput = () => {
    stop();
    list();
  };
  $('search').addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && comparing) $('compare').click();
  });
  $('search').onkeydown = (e) => {
    if (e.key === 'Enter') $('results').querySelector('button')?.click();
  };
  $('all').onclick = () => {
    all = !all && !$('search').value;
    $('search').value = '';
    list();
  };
  $('zin').onclick = () => scene?.zoom(1.4);
  $('zout').onclick = () => scene?.zoom(1 / 1.4);
  $('top').onclick = () => {
    resetScale();
    scene?.reset(true);
  };
  $('reset').onclick = () => {
    resetScale();
    scene?.reset();
  };
  function jump(year) {
    stop();
    if (!cut) resetScale();
    cut = true;
    t = year;
    render(false, true);
  }
  $('cut').onclick = () => jump(t);
  $('whole').onclick = () => {
    stop();
    if (cut) resetScale();
    cut = false;
    render();
  };
  $('prev').onclick = () => jump(t - 1);
  $('next').onclick = () => jump(t + 1);
  $('timeline').oninput = $('vertical').oninput = (e) => jump(+e.target.value);
  $('date').onclick = () => {
    stop();
    $('date').hidden = true;
    $('jump').hidden = false;
    $('year').setCustomValidity('');
    $('year').value = date(t);
    $('year').focus();
    $('year').select();
  };
  function closeJump() {
    $('date').hidden = false;
    $('jump').hidden = true;
  }
  $('year').oninput = () => $('year').setCustomValidity('');
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#jump,#date')) closeJump();
  });
  $('year').onkeydown = (e) => {
    if (e.key === 'Escape') closeJump();
  };
  $('jump').onsubmit = (e) => {
    e.preventDefault();
    const y = parseYear($('year').value);
    if (!(y >= first && y <= last)) {
      $('year').setCustomValidity('Enter a date from 3400 BC to AD 2024.');
      $('year').reportValidity();
      return;
    }
    closeJump();
    if (y < lo || y > hi) {
      if (isolated && (y < isolated.lo || y > isolated.hi)) {
        restore();
        selected = null;
      }
      setRange(isolated ? isolated.lo : first, isolated ? isolated.hi : last);
      focus();
    }
    jump(y);
  };
  $('range').onchange = (e) => {
    stop();
    if (e.target.value === 'custom') {
      setRange(lo, hi);
      $('from').value = date(lo);
      $('to').value = date(hi);
      $('dateError').textContent = '';
      $('interval').showModal();
    } else if (ranges[e.target.value]) changeRange(...ranges[e.target.value]);
  };
  function changeRange(a, b) {
    if (isolated) {
      a = Math.max(a, isolated.lo);
      b = Math.min(b, isolated.hi);
      if (a > b) {
        a = isolated.lo;
        b = isolated.hi;
      }
    }
    setRange(a, b);
    focus();
  }
  $('datesForm').onsubmit = (e) => {
    e.preventDefault();
    const a = parseYear($('from').value),
      b = parseYear($('to').value);
    if (!(
      a >= (isolated ? isolated.lo : first) &&
      b <= (isolated ? isolated.hi : last) &&
      a <= b
    )) {
      $('dateError').textContent =
        'Use dates in order within ' +
        period(isolated ? isolated.lo : first, isolated ? isolated.hi : last) +
        '.';
      return;
    }
    $('interval').close();
    changeRange(a, b);
  };
  let drag;
  $('handle').onpointerdown = (e) => {
    stop();
    e.target.setPointerCapture(e.pointerId);
    drag = [e.clientY, t, scene.step()];
  };
  $('handle').onpointermove = (e) => {
    if (drag) jump(drag[1] + Math.round((drag[0] - e.clientY) / drag[2]));
  };
  $('handle').onlostpointercapture = () => (drag = null);
  function stop() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = null;
    icon($('play'), 'play');
    $('play').title = 'Play timeline';
  }
  $('speed').onclick = () => {
    speed = speed === 4 ? 0.25 : speed * 2;
    $('speed').textContent = speed + '×';
  };
  $('play').onclick = () => {
    if (frame) return stop();
    if (!cut) resetScale();
    if (t === hi) t = lo;
    let then = performance.now(),
      year = t;
    cut = true;
    render();
    icon($('play'), 'pause');
    $('play').title = 'Pause';
    function advance(now) {
      year += (Math.min(250, now - then) / 1000) * speed * Math.max(1, (hi - lo) / 65);
      then = now;
      if (Math.floor(year) !== t) {
        t = Math.floor(year);
        render(false, true);
      }
      if (t === hi) stop();
      else frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
  };
  document.addEventListener('keydown', (e) => {
    if (
      document.querySelector('dialog[open]') ||
      e.target.matches('input,select,textarea') ||
      e.ctrlKey ||
      e.metaKey
    )
      return;
    if (e.key === 'Escape') {
      if (comparing) $('compare').click();
      else if (isolated) $('unfocus').click();
      else select(null);
    } else if (e.code === 'Space' && !e.target.closest('button')) {
      e.preventDefault();
      $('play').click();
    } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      jump(
        t +
          (['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1) *
            (settings.down && ['ArrowUp', 'ArrowDown'].includes(e.key) ? -1 : 1) *
            (e.shiftKey ? 10 : 1),
      );
    }
  });
  focus(true);
  const observer = new ResizeObserver(() => {
    scene?.resize();
    map.fit();
    plot();
  });
  for (const id of ['stage', 'mapBox', 'plot']) observer.observe($(id));
  $('loading').hidden = true;
}
requestAnimationFrame(() =>
  setTimeout(async () => {
    try {
      await start();
    } catch (e) {
      $('progress').textContent = 'Could not open the atlas. ' + e.message;
      console.error(e);
    }
  }, 0),
);
