import { crop } from './crop.js';
import Module from 'manifold-3d';
import { fuse, check } from './solid.js';
import { physical, stl, threeMF } from './encode.js';
self.onmessage = async ({ data }) => {
  try {
    const { wasm, rows, parts, km, rate, format, title, colour, description } = data;
    const api = await Module({ wasmBinary: wasm, locateFile: (name) => name });
    api.setup();
    if (data.region) {
      self.postMessage(crop(api, data, data.region));
      return;
    }
    const mesh = fuse(
      api,
      rows,
      parts,
      (i, n, stage) =>
        self.postMessage({
          progress: stage
            ? 'Connecting island ' + i + ' of ' + n + '…'
            : 'Building interval ' + (i + 1) + ' of ' + n + '…',
        }),
      data.preview ? { preview: true } : data.width ? { km, rate, width: data.width } : null,
    );
    if (data.preview) {
      self.postMessage(mesh);
      return;
    }
    self.postMessage({ progress: 'Checking surface…' });
    check(mesh);
    const scaled = physical(mesh, km, rate, data.origin, data.down);
    const bytes = format === 'stl' ? stl(scaled) : threeMF(scaled, title, colour, description);
    self.postMessage({ bytes, count: mesh.events.length, triangles: mesh.faces.length / 3 }, [
      bytes.buffer,
    ]);
  } catch (e) {
    self.postMessage({ error: e.message || String(e) });
  }
};
