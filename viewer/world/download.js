import { $, el } from './ui.js';
import { projections } from './archives.js';
import { period } from './groups.js';
import { bounds, desktop, unitSize, displayLength, exportRows } from './sizing.js';
import { jobData, runJob } from './jobs.js';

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
  let item, rows, box, year, lo, hi, cancelJob, link, pairBox;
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
    $('previewExport').disabled = !valid || !!cancelJob || !context.canPreview;
    $('save').disabled = !valid || !!cancelJob;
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
  function busy(value) {
    for (const control of $('export').querySelectorAll('input, select, button:not([data-dismiss])'))
      control.disabled = value;
    if (!value) {
      $('previewExport').disabled = !context.canPreview;
      cancelJob = null;
    }
  }
  $('export').onclose = () => {
    cancelJob?.();
    busy(false);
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
      busy(false);
      $('message').textContent = 'Could not build this file. ' + err;
    };
    try {
      busy(true);
      $('message').textContent = 'Preparing mesh…';
      cancelJob = runJob(
        {
          ...jobData(data, rows),
          title,
          origin,
          down,
          width,
          colour: item.colour,
          format,
          km,
          rate,
          description,
        },
        {
          fail,
          progress: (text) => ($('message').textContent = text),
          done(r) {
            busy(false);
            link = URL.createObjectURL(new Blob([r.bytes], { type: 'application/octet-stream' }));
            $('message').textContent =
              r.triangles.toLocaleString() +
              ' triangles · ' +
              (width ? r.count + ' bars · ' : '') +
              'ready';
            download();
          },
        },
      );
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
