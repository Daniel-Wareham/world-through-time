import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { date, parseYear } from '../years.js';
import { openingMap, readProjection } from './archives.js';
import { runJob, jobData } from './jobs.js';

for (let year = -3399; year <= 2024; year++) assert.equal(parseYear(date(year)), year);
assert.equal(parseYear('1 BCE'), 0);
assert.equal(parseYear(' -44 '), -43);
assert.equal(parseYear('44 ce'), 44);
for (const bad of ['0', '0 BC', 'AD 44 BC', '-10 AD', 'AD', '123x', '1.5'])
  assert.ok(Number.isNaN(parseYear(bad)), bad);

const elements = {
  atlas: { dataset: { version: '3' } },
  worker: { textContent: '' },
  wasm: { textContent: 'AQID' },
};
globalThis.document = { getElementById: (id) => elements[id] };
function embed(name, version, projection) {
  elements['archive-' + name] = {
    textContent: gzipSync(JSON.stringify({ version, projection })).toString('base64'),
  };
}
embed('earth', 2, 'earth');
embed('north', 3, 'south');
await assert.rejects(readProjection('earth'), /versions/);
await assert.rejects(readProjection('north'), /versions/);
globalThis.fetch = async () => ({ ok: false, status: 404 });
await assert.rejects(readProjection('south'), /404/);
const load = async (name) => {
  if (name !== 'earth') throw new Error('unavailable');
  return name;
};
const fallback = await openingMap('north', load);
assert.equal(fallback.data, 'earth');
assert.match(fallback.warning, /North Pole/);
assert.deepEqual(await openingMap('constructor', load), { data: 'earth' });
await assert.rejects(openingMap('earth'), /versions/);

let worker;
globalThis.Worker = class {
  constructor() {
    worker = this;
  }
  postMessage(payload) {
    if (payload.invalid) throw new Error('cannot clone');
    this.payload = payload;
  }
  terminate() {
    this.stopped = true;
  }
};
const rows = [[1, 2, 3, [0, 2]]];
const job = jobData({ parts: ['a', 'b', 'c'] }, rows);
assert.deepEqual(job, { rows, parts: { 0: 'a', 2: 'c' } });
const events = [];
const start = (payload = job) =>
  runJob(payload, {
    done: (result) => events.push(result),
    progress: (message) => events.push(message),
    fail: (message) => events.push('failed: ' + message),
  });
function stopped() {
  assert.equal(worker.stopped, true);
  assert.equal(worker.onmessage, null);
  assert.equal(worker.onerror, null);
  assert.equal(worker.onmessageerror, null);
}
start();
assert.deepEqual(worker.payload.wasm, new Uint8Array([1, 2, 3]));
worker.onmessage({ data: { progress: 'building' } });
assert.ok(!worker.stopped);
worker.onmessage({ data: { mesh: 1 } });
stopped();
const cancel = start();
cancel();
stopped();
start();
worker.onmessage({ data: { error: 'bad input' } });
stopped();
start();
worker.onerror({ message: 'worker failed' });
stopped();
assert.throws(() => start({ invalid: true }), /cannot clone/);
stopped();
assert.deepEqual(events, ['building', { mesh: 1 }, 'failed: bad input', 'failed: worker failed']);
