import { taiwan } from './china.js';
// Named Cliopatria records, never the overlapping parenthesised summaries.
// Home is the existing succession of states. The other sets are optional
// editorial suggestions and can be changed one record at a time.
function empire(title, home, sections) {
  return {
    title,
    home: home.split('|'),
    sections: Object.entries(sections).map(([label, names]) => [label, names.split('|')]),
  };
}
export const empires = {
  'England and Britain': empire(
    'British Empire',
    'Kingdom of England|Commonwealth of England|Kingdom of Great Britain|United Kingdom',
    {
      'Overseas territories':
        'English Colonial Empire|British Colonial Empire|British Empire|British Overseas Territories',
      'South Asia': 'British East India Company|British Raj|British Ceylon',
      Africa:
        'British Africa|British Cape Colony|British Gold Coast|Freetown Colony|Colony of Natal|East Africa Protectorate',
      'North America': 'North West Company',
      'Gulf affiliations': 'Trucial States|Bahrain|House of Khalifa|Qatar|Emirate of Kuwait',
    },
  ),
  France: empire(
    'French Empire',
    'West Franks|Kingdom of France|French First Republic|French Directory|French Consulate|First French Empire|Bourbon Kingdom of France|French Second Republic|Second French Empire|French Third Republic|Vichy France|Free French|French Fourth Republic|French Fifth Republic',
    {
      'Early colonies and the Americas':
        'First French colonial empire|New France|France Antarctique|French Louisiana|French Colony of Guiana',
      Africa: 'French Algeria|French Africa',
      'Asia and the Pacific':
        'French India|French Indochina|French Mandate for Syria and Lebanon|New Caledonia',
    },
  ),
  Spain: empire(
    'Spanish Empire',
    'Kingdom of Spain|First Spanish Republic|Second Spanish Republic|Francoist Spain',
    {
      'Imperial territories': 'Spanish Empire|Iberian Union',
    },
  ),
  'Portugal · combined': empire(
    'Portuguese Empire',
    'Kingdom of Portugal|Portuguese Republic|Estado Novo|Portugal',
    {
      'Overseas territories':
        'Portuguese Empire|Portuguese Colonies|Portuguese Africa|Portuguese Ceylon',
    },
  ),
  'Netherlands · combined': empire(
    'Dutch Empire',
    'Dutch Republic|Batavian Republic|Sovereign Principality of the United Netherlands|Netherlands',
    {
      Asia: 'Dutch East India Company|Dutch East Indies|Dutch Ceylon',
      Africa: 'Dutch Cape Colony|Napoleonic Batavia Republic|Dutch Gold Coast',
      Americas: 'New Netherland|Netherlands Antilles',
    },
  ),
  Belgium: empire('Belgian Empire', 'Kingdom of Belgium', { Africa: 'Belgian Congo' }),
  Germany: empire(
    'German Empire',
    'North German Confederation|German Empire|Weimar Republic|Nazi Germany|Federal Republic of Germany|German Democratic Republic|Federated Republic of Germany',
    {
      Africa: 'German Africa',
    },
  ),
  Italy: empire('Italian Empire', 'Kingdom of Italy|Republic of Italy', {
    Africa: 'Italian Africa',
  }),
  'Denmark · combined': empire('Danish Empire', 'Kingdom of Denmark|Denmark-Norway|Denmark', {
    'Africa and Asia': 'Danish Gold Coast|Danish India',
  }),
  Sweden: empire(
    'Swedish Empire',
    'Kingdom of Sweden|Swedish Empire|United Kingdoms of Sweden and Norway',
    {
      'North America': 'New Sweden',
    },
  ),
  Russia: empire(
    'Russian Empire',
    'Grand Principality of Moscow|Tsardom of Russia|Russian Empire|Russian Republic|Russian State|Union of Soviet Socialist Republics|Russian Federation',
    {
      'Soviet constituent records': 'Republics of the Soviet Union',
    },
  ),
  'Habsburg Austria': empire(
    'Austrian Empire',
    'Habsburg Monarchy|Austrian Empire|Austria-Hungary',
    {
      'Other Habsburg records': 'House of Habsburg',
    },
  ),
  'Turkey and the Ottomans': empire('Ottoman Empire', 'Ottoman Empire|Republic of Turkey', {
    'North Africa': 'Ottoman Tripolitania',
  }),
};

export function empireMembers(family) {
  return [...family.home, ...family.sections.flatMap(([, members]) => members)];
}

// These names have both independent and affiliated rows. The intervals are
// the exact v0.2.2 MemberOf = (British Empire) record boundaries, inclusive.
// Give earlier rows separate picking IDs so regrouping is a palette change
// even while a crop or an isolated mesh is active.
export const affiliations = { Qatar: [1916, 1972], 'Emirate of Kuwait': [1922, 1960] };
// Index the dated records once, before the renderer builds its picking
// table. Only the affected preset uses the split. The other views still
// group both sides of an interval under the source name.
export function indexAffiliations(data) {
  if (data.outsidePreset) return;
  data.outsidePreset = new Map();
  // Cliopatria uses the same name for two distinct Wikidata IDs.
  // Expose the later record separately in search and the membership editor.
  const taiwanId = data.names.push(taiwan) - 1;
  for (const row of data.rows) if (row[6] === 'Q865') row[0] = taiwanId;
  for (const [name, [start, end]] of Object.entries(affiliations)) {
    const id = data.names.indexOf(name);
    const outside = data.names.push(name) - 1;
    data.outsidePreset.set(outside, 'England and Britain');
    for (const row of data.rows)
      if (row[0] === id && (row[2] < start || row[1] > end)) row[0] = outside;
  }
  // Inside and outside portions sum to the original Mongol source area.
  data.yuanId = data.names.push('Mongol Empire') - 1;
  for (const [i, inside, near, outside, far, area] of data.yuan) {
    const r = data.rows[i];
    data.rows.push([data.yuanId, r[1], r[2], inside, near, area, r[6]]);
    r[3] = outside;
    r[4] = far;
    r[5] -= area;
  }
  data.rows.sort((a, b) => a[1] - b[1]);
}
