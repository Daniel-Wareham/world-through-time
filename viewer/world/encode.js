import { zipSync, strToU8 } from 'fflate';
export function physical(mesh, km, rate, origin, down = false) {
  const { xyz, faces } = mesh;
  if (!(km > 0 && rate > 0 && Number.isFinite(km) && Number.isFinite(rate)))
    throw new Error('Invalid print scale');
  // In comparisons, both exports use the same anchor. A standalone mesh
  // always rests on the bed, including when time runs downwards.
  const [x, y, z] = origin ?? [mesh.lo[0], mesh.lo[1], down ? mesh.hi[2] : mesh.lo[2]];
  const dz = down ? -rate : rate;
  const v = new Float32Array(xyz.length);
  for (let i = 0; i < v.length; i += 3) {
    v[i] = (xyz[i] - x) / km;
    v[i + 1] = (xyz[i + 1] - y) / km;
    v[i + 2] = (xyz[i + 2] - z) * dz;
  }
  if (!v.every(Number.isFinite)) throw new Error('Print dimensions out of range');
  if (!down) return { v, faces };
  const flipped = faces.slice();
  for (let i = 0; i < faces.length; i += 3) {
    flipped[i + 1] = faces[i + 2];
    flipped[i + 2] = faces[i + 1];
  }
  return { v, faces: flipped };
}
export function stl({ v, faces }) {
  const out = new ArrayBuffer(84 + (faces.length / 3) * 50),
    d = new DataView(out);
  new Uint8Array(out, 0, 80).set(strToU8('World through time | Cliopatria v0.2.2 CC BY 4.0 | mm'));
  d.setUint32(80, faces.length / 3, true);
  let k = 84;
  function f(x) {
    d.setFloat32(k, x, true);
    k += 4;
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = 3 * faces[i],
      b = 3 * faces[i + 1],
      c = 3 * faces[i + 2];
    const ux = v[b] - v[a],
      uy = v[b + 1] - v[a + 1],
      uz = v[b + 2] - v[a + 2];
    const vx = v[c] - v[a],
      vy = v[c + 1] - v[a + 1],
      vz = v[c + 2] - v[a + 2];
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx;
    const length = Math.hypot(x, y, z) || 1;
    f(x / length);
    f(y / length);
    f(z / length);
    for (const j of [a, b, c]) {
      f(v[j]);
      f(v[j + 1]);
      f(v[j + 2]);
    }
    k += 2;
  }
  return new Uint8Array(out);
}
const escape = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export function threeMF({ v, faces }, title, colour, description) {
  const lines = [
    `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
 <metadata name="Title">${escape(title)}</metadata>
 <metadata name="Description">${escape(description)}</metadata>
 <metadata name="Attribution">Adapted from Cliopatria v0.2.2, Bennett et al., Seshat Global History Databank, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/</metadata>
 <resources><basematerials id="1"><base name="Territory" displaycolor="${colour.toUpperCase()}"/></basematerials>
 <object id="2" type="model" name="${escape(title)}" pid="1" pindex="0"><mesh><vertices>`,
  ];
  for (let i = 0; i < v.length; i += 3)
    lines.push(`<vertex x="${v[i]}" y="${v[i + 1]}" z="${v[i + 2]}"/>`);
  lines.push('</vertices><triangles>');
  for (let i = 0; i < faces.length; i += 3)
    lines.push(`<triangle v1="${faces[i]}" v2="${faces[i + 1]}" v3="${faces[i + 2]}"/>`);
  lines.push('</triangles></mesh></object></resources><build><item objectid="2"/></build></model>');
  return zipSync(
    {
      '[Content_Types].xml': strToU8(
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
      ),
      '_rels/.rels': strToU8(
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>',
      ),
      '3D/3dmodel.model': strToU8(lines.join('')),
    },
    { level: 4 },
  );
}
