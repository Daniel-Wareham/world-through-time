import { bridgeBoxes } from './bridges.js';
import { exportRows, displayLength } from './sizing.js';
import { jobData, runJob } from './jobs.js';
import { $ } from './ui.js';

// Keep one routing job per selection and date window. A slider change
// needs only new bar dimensions, never another full solid union.
export function bridgePreview(data) {
  let cancelJob, cache, world, current;
  const status = $('bridgeStatus');
  function clear() {
    cancelJob?.();
    cancelJob = null;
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
      if (cancelJob) clear();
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
      status.textContent = 'Finding bridges…';
      cancelJob = runJob(
        { ...jobData(data, rows), preview: true },
        {
          fail,
          progress: (text) => (status.textContent = text),
          done({ paths }) {
            cancelJob = null;
            cache.paths = paths;
            paint();
          },
        },
      );
    } catch (e) {
      fail(e.message);
    }
  }
  return update;
}
