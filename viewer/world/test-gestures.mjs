import assert from 'node:assert/strict';
import { gestures } from './gestures.js';

// Exercise the handlers shared by OrbitControls' canvas and the flat map.
for (const flat of [true, false]) {
  const canvas = new EventTarget();
  canvas.setPointerCapture = () => {};
  const picks = [],
    movements = [];
  gestures(canvas, (e) => picks.push(e.pointerId), flat ? (a, b) => movements.push([a, b]) : null);
  function send(type, id, x, y, button = 0) {
    canvas.dispatchEvent(
      Object.assign(new Event(type), {
        pointerId: id,
        button,
        isPrimary: id === 1,
        pointerType: 'touch',
        offsetX: x,
        offsetY: y,
        clientX: x + 20,
        clientY: y + 100,
      }),
    );
  }
  send('pointerdown', 1, 30, 50);
  send('pointerdown', 2, 70, 50);
  send('pointermove', 2, 110, 50);
  send('pointerup', 2, 110, 50);
  send('pointermove', 1, 30, 52);
  send('pointerup', 1, 30, 52);
  if (flat) {
    assert.deepEqual(movements[0], [
      { x: 50, y: 50, distance: 40 },
      { x: 70, y: 50, distance: 80 },
    ]);
    assert.deepEqual(movements[1], [
      { x: 30, y: 50, distance: 1 },
      { x: 30, y: 52, distance: 1 },
    ]);
  }
  // A drag that returns to its origin, cancellation and right-click cannot pick.
  send('pointerdown', 1, 8, 9);
  send('pointermove', 1, 80, 90);
  send('pointerup', 1, 8, 9);
  for (const cancel of ['pointercancel', 'lostpointercapture']) {
    send('pointerdown', 1, 8, 9);
    send(cancel, 1, 8, 9);
    send('pointerup', 1, 8, 9);
  }
  send('pointerdown', 1, 8, 9, 2);
  send('pointerup', 1, 8, 9, 2);
  assert.deepEqual(picks, []);
  send('pointerdown', 1, 8, 9);
  send('pointerup', 1, 11, 10);
  assert.deepEqual(picks, [1]);
}
console.log('Tap, pinch, pan, drag and cancellation checks passed.');
