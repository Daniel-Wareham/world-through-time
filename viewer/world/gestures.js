// A drag or a second finger cancels the tap, even if it ends where it began.
// OrbitControls handles movement in 3D. The flat map supplies its own transform.
export function gestures(canvas, pick, transform) {
  const points = new Map();
  let tap;
  const moved = (e) =>
    Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) >
    (e.pointerType === 'touch' ? 8 : 5);
  // Read offsets during dispatch, while they are relative to the canvas.
  const point = (e) => ({ x: e.offsetX, y: e.offsetY });
  function pose() {
    const [a, b] = points.values();
    if (!b) return { x: a.x, y: a.y, distance: 1 };
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
  canvas.addEventListener('pointerdown', (e) => {
    points.set(e.pointerId, point(e));
    tap = points.size === 1 && e.isPrimary && e.button === 0 ? e : null;
    if (transform) canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!points.has(e.pointerId)) return;
    if (tap && moved(e)) tap = null;
    if (!transform) return;
    const from = pose();
    points.set(e.pointerId, point(e));
    transform(from, pose());
  });
  function finish(e) {
    if (!points.delete(e.pointerId)) return;
    const select = tap && e.type === 'pointerup' && !moved(e);
    tap = null;
    if (select) pick(e);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(type, finish);
}
