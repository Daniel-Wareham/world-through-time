// Run the browser's slicer on every year without WebGL. Check the stitched loops
// against an independent integral of projected surface area from build.py.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { geometry, makeSlicer } from './section.js';

globalThis.Path2D = class {
  doubleArea = 0;
  loops = 0;
  moveTo(x, y) {
    this.x = this.x0 = x;
    this.y = this.y0 = y;
  }
  lineTo(x, y) {
    this.doubleArea += this.x * y - this.y * x;
    this.x = x;
    this.y = y;
  }
  closePath() {
    this.lineTo(this.x0, this.y0);
    this.loops++;
  }
};
const html = readFileSync(
  process.argv[2] || new URL('../build/rome-viewer.html', import.meta.url),
  'utf8',
);
const { models } = JSON.parse(html.split('id="payload">')[1].split('</script>')[0]);
for (const { origin, lo, heights, partner, comparison } of models) {
  if (!partner) continue;
  assert.equal(comparison.measurements.length, partner.heights.length);
  comparison.offset.forEach((d, i) =>
    assert.ok(Math.abs(origin[i] + d - partner.origin[i]) < 1e-8),
  );
  for (const [i, z] of partner.heights.entries()) {
    assert.ok(Math.abs(z + comparison.offset[2] - heights[partner.lo - lo + i]) < 1e-8);
    const test = comparison.measurements[i];
    if (test) assert.ok(test.gap >= 0 && test.overlap >= 0 && test.gap * test.overlap === 0);
  }
}
for (const m of models.flatMap((m) => (m.partner ? [m, m.partner] : [m]))) {
  const slice = makeSlicer(await geometry(m), m.dims[2]);
  assert.equal(m.heights.length, m.hi - m.lo + 1);
  let count = 0;
  for (const [i, z] of m.heights.entries()) {
    const { path } = slice(z);
    count += path.loops;
    const area = (Math.abs(path.doubleArea) * m.settings.km_per_mm ** 2) / 2;
    assert.ok(Math.abs(area - m.areas[i]) < 1, 'Area discrepancy at tick ' + (i + m.lo));
  }
  console.log(m.label + ' passed: ' + m.heights.length + ' years, ' + count + ' contours');
}
