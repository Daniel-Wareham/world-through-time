// The internal index is consecutive across 1 BC (0) and AD 1 (1).
export const date = (t) => (t <= 0 ? 1 - t + ' BC' : 'AD ' + t);
export const period = (a, b) => (a === b ? date(a) : date(a) + ' – ' + date(b));

export function parseYear(input) {
  const m = input.trim().match(/^(?:(AD|CE|-)\s*)?(\d{1,5})\s*(BC|BCE|AD|CE)?$/i);
  if (!m || +m[2] === 0) return NaN;
  const bc = m[1] === '-' || /^bc/i.test(m[3]);
  if (m[1] && m[3] && (m[1] === '-') !== /^bc/i.test(m[3])) return NaN;
  return bc ? 1 - Number(m[2]) : Number(m[2]);
}
