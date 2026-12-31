import { date, parseYear, period } from './groups.js';
import { $ } from './ui.js';
import { size } from './map.js';

export function limitDialog(data, source, apply) {
  const canvas = $('areaMap'),
    dialog = $('limits');
  let rect, view, start, job, limits;
  function point(x, y) {
    return [
      Math.max(
        -data.extent[0],
        Math.min(data.extent[0], Math.round(view.x + (x - canvas.clientWidth / 2) / view.s)),
      ),
      Math.max(
        -data.extent[1],
        Math.min(data.extent[1], Math.round(view.y - (y - canvas.clientHeight / 2) / view.s)),
      ),
    ];
  }
  function draw() {
    const { w, h, c } = size(canvas),
      { s, x, y } = view;
    c.save();
    c.translate(w / 2, h / 2);
    c.scale(s, -s);
    c.translate(-x, -y);
    c.fillStyle = '#dbd8c6';
    c.strokeStyle = '#799a8c';
    c.lineWidth = 0.7 / s;
    c.fill(data.landPath, 'evenodd');
    c.stroke(data.landPath);
    c.strokeStyle = '#32686540';
    c.stroke(data.gridPath);
    if (rect) {
      const [a, b, d, e] = rect;
      c.fillStyle = '#cc6b3538';
      c.strokeStyle = '#ac4c23';
      c.lineWidth = 2 / s;
      c.fillRect(a, b, d - a, e - b);
      c.strokeRect(a, b, d - a, e - b);
    }
    c.restore();
    $('areaValue').textContent = rect
      ? (rect[2] - rect[0]).toLocaleString() +
        ' × ' +
        (rect[3] - rect[1]).toLocaleString() +
        ' projected km'
      : 'Whole map';
    $('areaZoom').disabled = !rect;
  }
  function frame(r) {
    const [a, b, c, d] = r || [-data.extent[0], -data.extent[1], data.extent[0], data.extent[1]];
    view = {
      x: (a + c) / 2,
      y: (b + d) / 2,
      s: (r ? 0.83 : 0.98) * Math.min(canvas.clientWidth / (c - a), canvas.clientHeight / (d - b)),
    };
    draw();
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    start = point(e.offsetX, e.offsetY);
  };
  canvas.onpointermove = (e) => {
    if (!start) return;
    const [a, b] = start,
      [c, d] = point(e.offsetX, e.offsetY);
    if (Math.abs(a - c) < 1 || Math.abs(b - d) < 1) return;
    rect = [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
    $('limitError').textContent = '';
    draw();
  };
  canvas.onlostpointercapture = () => (start = null);
  canvas.onwheel = (e) => {
    e.preventDefault();
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const factor = Math.exp(-Math.sign(e.deltaY) * 0.3);
    const s = Math.min(
      8,
      Math.max(
        Math.min(w / (2 * data.extent[0]), h / (2 * data.extent[1])) * 0.98,
        view.s * factor,
      ),
    );
    if (s <= Math.min(w / (2 * data.extent[0]), h / (2 * data.extent[1])) * 0.98) return frame();
    view.x += (e.offsetX - w / 2) * (1 / view.s - 1 / s);
    view.y -= (e.offsetY - h / 2) * (1 / view.s - 1 / s);
    view.s = s;
    draw();
  };
  $('areaZoom').onclick = () => frame(rect);
  $('areaClear').onclick = () => {
    rect = null;
    frame();
  };
  $('allDates').onclick = () => {
    $('limitFrom').value = date(limits[0]);
    $('limitTo').value = date(limits[1]);
  };
  $('clearLimits').onclick = () => {
    $('areaClear').click();
    $('allDates').click();
  };
  new ResizeObserver(() => {
    if (dialog.open) frame(rect);
  }).observe(canvas);
  function finish() {
    job?.terminate();
    job = null;
    $('limitBody').disabled = false;
    $('limitApply').textContent = 'Apply limits';
  }
  dialog.onclose = finish;
  $('limitsForm').onsubmit = (e) => {
    e.preventDefault();
    const a = parseYear($('limitFrom').value),
      b = parseYear($('limitTo').value);
    const fail = (message) => {
      finish();
      $('limitError').textContent = message;
    };
    if (!(a >= limits[0] && b <= limits[1] && a <= b))
      return fail('Choose years in order within ' + period(...limits) + '.');
    const accept = (result) => {
      if (!result.rows.some((r) => r[1] <= b && r[2] >= a))
        return fail('No mapped territory in that area and period. Try a wider selection.');
      const error = apply(result, a, b);
      if (error) return fail(error);
      dialog.close();
    };
    if (!rect) return accept(source);
    if (rect === data.region) return accept(data);
    $('limitError').textContent = '';
    $('limitApply').textContent = 'Clipping…';
    $('limitBody').disabled = true;
    try {
      const url = URL.createObjectURL(
        new Blob([$('worker').textContent], { type: 'text/javascript' }),
      );
      job = new Worker(url);
      URL.revokeObjectURL(url);
      job.onmessage = (e) => (e.data.error ? fail(e.data.error) : accept(e.data));
      job.onerror = (e) => fail(e.message);
      job.postMessage({
        wasm: Uint8Array.from(atob($('wasm').textContent), (c) => c.charCodeAt(0)),
        region: rect,
        rows: source.rows,
        parts: source.parts,
        coarse: source.coarse,
      });
    } catch (e) {
      fail(e.message);
    }
  };
  return (lo, hi, min, max) => {
    limits = [min, max];
    rect = data.region;
    $('limitFrom').value = date(lo);
    $('limitTo').value = date(hi);
    $('limitError').textContent = '';
    dialog.showModal();
    frame(rect);
  };
}
