import { bridgeBoxes } from './bridges.js';
import { exportRows, jobData, displayLength } from './sizing.js';
import { $ } from './ui.js';

// Keep one routing job per selection and date window. A slider change
// needs only new bar dimensions, never another full solid union.
export function bridgePreview(data) {
  let worker, cache, world, current, url;
  const status = $('bridgeStatus');
  function clear() {
    worker?.terminate();
    worker = null;
    cache = null;
    world?.bridges([]);
    status.textContent = '';
  }
  function paint() {
    if (!cache?.paths || !current) return;
    const events = bridgeBoxes(cache.paths, current);
    world.bridges(events, current.item.key);
    status.textContent = events.length
      ? events.length +
        ' ' +
        (events.length === 1 ? 'bar' : 'bars') +
        ' · ' +
        +displayLength(current.width, current.units).toPrecision(4) +
        ' ' +
        current.units
      : 'No bridges for this period';
  }
  function update(scene, options) {
    current = options;
    world = scene;
    if (!options || !scene) {
      if (worker) clear();
      else {
        world?.bridges([]);
        status.textContent = '';
      }
      return;
    }
    const { item, lo, hi } = options;
    if (cache?.item === item && cache.lo === lo && cache.hi === hi) {
      paint();
      return;
    }
    clear();
    const rows = exportRows(item, lo, hi);
    if (!rows.length) {
      status.textContent = 'No territory in view';
      return;
    }
    cache = { item, lo, hi };
    const fail = (message) => {
      clear();
      status.textContent = 'Preview failed. ' + message;
    };
    try {
      url ??= URL.createObjectURL(new Blob([$('worker').textContent], { type: 'text/javascript' }));
      const job = new Worker(url);
      worker = job;
      status.textContent = 'Finding bridges…';
      job.onerror = (e) => {
        if (worker === job) fail(e.message);
      };
      job.onmessage = ({ data: r }) => {
        if (worker !== job) return;
        if (r.error) return fail(r.error);
        if (r.progress) {
          status.textContent = r.progress;
          return;
        }
        job.terminate();
        worker = null;
        cache.paths = r.paths;
        paint();
      };
      job.postMessage({ ...jobData(data, rows, $('wasm').textContent), preview: true });
    } catch (e) {
      fail(e.message);
    }
  }
  return update;
}
