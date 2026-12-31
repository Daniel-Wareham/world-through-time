// The dates and names follow the pinned atlas. The sections are editing
// shortcuts, not exclusive historical periods or claims about sovereignty.
export const taiwan = 'Republic of China (Taiwan)';
export const chinaSections = [
  ['Early dynasties', 'Xia Dynasty|Shang Dynasty|Zhou Dynasty|Eastern Zhou'],
  [
    'Spring and Autumn · Warring States',
    'Qin|Chu|Qi|Yan|Han|Zhao|Wei|Jin|Lu|Song|Wu|Yue|Cai|Cao|Chen|Teng|Wey|Xu|Zheng|Zhongshan|Zhu',
  ],
  [
    'Qin, Han and the Three Kingdoms',
    'Qin Dynasty|Western Chu|Han Dynasty|Xin Dynasty|Cao Wei|Shu Han|Eastern Wu',
  ],
  [
    'Jin and the divided kingdoms',
    'Western Jin|Cheng Han|Former Zhao|Later Zhao|Former Qin|Later Qin|Western Qin|Former Liang|Later Liang|Northern Liang|Southern Liang|Western Liang|Former Yan|Later Yan|Northern Yan|Southern Yan|Western Yan|Xia',
  ],
  [
    'Northern and Southern dynasties',
    'Northern Wei|Eastern Wei|Western Wei|Northern Qi|Northern Zhou|Liu Song Dynasty|Southern Qi|Liang Dynasty|Later Western Liang|Chen Dynasty',
  ],
  [
    'Sui, Tang and successor states',
    'Sui Dynasty|Tang Dynasty|Later Liang Dynasty|Later Tang|Later Jin|Later Han|Later Zhou|Former Shu|Later Shu|Southern Wu|Southern Tang|Southern Han|Northern Han|Southern Chu|Min|Jingnan|Wuyue',
  ],
  [
    'Song, Liao, Jin and Yuan',
    'Northern Song|Southern Song|Liao Dynasty|Western Xia|Great Jin|Yuan Dynasty',
  ],
  ['Ming and Qing', 'Ming Dynasty|Shun Dynasty|Southern Ming|Later Jin Dynasty|Qing Dynasty'],
  [
    'From 1912',
    "Republic of China|Empire of China|Kuomintang|Chinese Communists|Anti-Kuomintang Coalition|Communist Party of China|People's Republic of China|" +
      taiwan,
  ],
].map(([label, list]) => [label, list.split('|')]);

export const chinaMembers = chinaSections.flatMap(([, members]) => members);

// The v2 preset predated the period editor. Expand only an unmodified list.
const previous =
  'Xia Dynasty|Shang Dynasty|Zhou Dynasty|Eastern Zhou|Qin Dynasty|Han Dynasty|Xin Dynasty|Cao Wei|Shu Han|Eastern Wu|Western Jin|Northern Wei|Eastern Wei|Western Wei|Northern Qi|Northern Zhou|Liu Song Dynasty|Southern Qi|Liang Dynasty|Chen Dynasty|Sui Dynasty|Tang Dynasty|Later Liang Dynasty|Later Tang|Later Jin|Later Han|Later Zhou|Northern Song|Southern Song|Liao Dynasty|Western Xia|Great Jin|Yuan Dynasty|Ming Dynasty|Qing Dynasty';

export function migrateChina(groups) {
  const old = groups.find((g) => (g.preset || g.name) === 'Chinese dynasties');
  if (!old) return;
  old.preset = 'China';
  if (
    old.name === 'Chinese dynasties' &&
    !groups.some((g) => g.name.trim().toLowerCase() === 'china')
  )
    old.name = 'China';
  if (old.members.join('|') === previous) {
    const taken = new Set(groups.filter((g) => g !== old && g.on).flatMap((g) => g.members));
    old.members = chinaMembers.filter((name) => !taken.has(name));
  }
}
