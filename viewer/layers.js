// A path is always in the primary model's millimetres, in both the cap and map.
export const colours = [
  { fill: '#c45d36', stroke: '#9b4123', cap: '#df7950', edge: '#ffdfb1' },
  { fill: '#177a89', stroke: '#09525f', cap: '#3499a6', edge: '#acf1f0' },
];

export function drawLayers(ctx, paths, scale, cap = false) {
  ctx.lineJoin = 'round';
  paths.forEach((path, i) => {
    if (!path) return;
    const colour = colours[i];
    ctx.fillStyle = cap ? colour.cap : colour.fill;
    ctx.fill(path, 'evenodd');
    ctx.lineWidth = (cap ? 2.5 : 0.85) / scale;
    ctx.strokeStyle = cap ? colour.edge : colour.stroke;
    ctx.stroke(path);
  });
  if (paths[0] && paths[1]) {
    ctx.save();
    ctx.clip(paths[0], 'evenodd');
    ctx.fillStyle = '#ffce44';
    ctx.fill(paths[1], 'evenodd');
    ctx.restore();
  }
}

export function translateCut(section, offset) {
  const path = new Path2D();
  const [dx, dy] = offset;
  path.addPath(section.path, new DOMMatrix().translate(dx, dy));
  return { path, bounds: section.bounds.map((v, i) => v + (i % 2 ? dy : dx)) };
}
