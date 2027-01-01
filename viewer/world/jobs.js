import { $ } from './ui.js';

export const decode = (raw) =>
  Uint8Array.fromBase64
    ? Uint8Array.fromBase64(raw)
    : Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));

let url, wasm;
// One worker per operation. Closing a dialog or changing the selection
// cancels the work and prevents late messages from updating a newer job.
export function runJob(payload, { done, fail, progress }) {
  url ??= URL.createObjectURL(new Blob([$('worker').textContent], { type: 'text/javascript' }));
  wasm ??= decode($('wasm').textContent);
  const worker = new Worker(url);
  function cancel() {
    worker.onmessage = worker.onerror = worker.onmessageerror = null;
    worker.terminate();
  }
  function error(message) {
    cancel();
    fail(message);
  }
  worker.onerror = (e) => error(e.message || 'Geometry worker stopped.');
  worker.onmessageerror = () => error('Could not read the geometry result.');
  worker.onmessage = ({ data }) => {
    if (data.progress) return progress?.(data.progress);
    if (data.error) return error(data.error);
    cancel();
    done(data);
  };
  try {
    worker.postMessage({ ...payload, wasm });
  } catch (e) {
    cancel();
    throw e;
  }
  return cancel;
}

// Send only the polygon rings referenced by this particular print job.
export function jobData(data, rows) {
  const parts = {};
  for (const r of rows) for (const id of r[3]) parts[id] = data.parts[id];
  return { rows, parts };
}
