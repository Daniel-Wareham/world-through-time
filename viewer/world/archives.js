import { gunzipSync, strFromU8 } from 'fflate';
import { indexAffiliations } from './empires.js';
import { decode } from './jobs.js';
import { $ } from './ui.js';

export const projections = {
  earth: 'Equal Earth',
  plate: 'Plate Carrée',
  mercator: 'Web Mercator',
  pacific: 'Pacific-centred Plate Carrée',
  interrupted: 'Interrupted sinusoidal',
  north: 'North Pole',
  south: 'South Pole',
};

// Standalone HTML and the hosted site use identical gzip payloads.
export async function readProjection(name) {
  const raw = $('archive-' + name)?.textContent;
  let bytes;
  if (raw) bytes = decode(raw);
  else {
    const response = await fetch('./' + name + '.bin');
    if (!response.ok) throw new Error('Map download failed (' + response.status + ').');
    bytes = new Uint8Array(await response.arrayBuffer());
  }
  const data = JSON.parse(strFromU8(gunzipSync(bytes)));
  if (data.version !== Number($('atlas').dataset.version) || data.projection !== name)
    throw new Error('Map and viewer versions do not match. Reload the page.');
  indexAffiliations(data);
  data.region = null;
  return data;
}

export async function openingMap(preferred, load = readProjection) {
  const name = Object.hasOwn(projections, preferred) ? preferred : 'earth';
  try {
    return { data: await load(name) };
  } catch (error) {
    if (name === 'earth') throw error;
    return {
      data: await load('earth'),
      warning:
        'Could not open the saved ' +
        projections[name] +
        ' map. Using Equal Earth. Choose a projection to try again.',
    };
  }
}
