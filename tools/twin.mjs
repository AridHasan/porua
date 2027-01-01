// The same book is often listed twice: Class 9 and 10 share their books for the SSC, 11 and 12 for the HSC, and many Madrasa books are the General ones with another cover.
// Two books with the same title are compared by their tables of contents. Only when these match is a lesson written once and given to both.
const plain = t => String(t || '').normalize('NFC').toLowerCase().replace(/[\s‘’'"“”.,।:;()\-–—]/g, '');
/** Classes that sit one exam together. */
export const BANDS = [[9, 10], [11, 12]];
export const band = classes => BANDS.find(b => classes.some(c => b.includes(c))) || classes.slice(0, 1);
/** Book id → the book that stands for it: same title, same exam classes, same language, same year. */
export function mates(jobs) {
  const first = new Map(), out = new Map(); // General books come first, because most of the others are taken from them
  for (const j of [...jobs].sort((a, b) => (a.stream === 'bn' ? 0 : 1) - (b.stream === 'bn' ? 0 : 1) || a.cls - b.cls)) { const k = [band(j.classes || [j.cls]).join('-'), j.lang, j.year, plain(j.title)].join('|'); if (first.has(k)) out.set(j.id, first.get(k)); else first.set(k, j); }
  return out;
}
export const near = (a, b) => { a = plain(a); b = plain(b); if (a === b) return true; if (a.length < 4 || b.length < 4) return false; const g = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) m.set(s.slice(i, i + 2), (m.get(s.slice(i, i + 2)) || 0) + 1); return m; }, x = g(a), y = g(b); let same = 0; for (const [k, n] of x) same += Math.min(n, y.get(k) || 0); return 2 * same / (a.length + b.length - 2) > .75; };
/** Do two tables of contents belong to the same book? Every chapter must be as long in both, and nearly every title the same. Returns how many pages the second book lies behind the first, or null. */
export function alike(a, b) {
  if (!a?.length || a.length !== b?.length) return null; const off = b[0].from - a[0].from; if (Math.abs(off) > 12) return null;
  if (a.some((c, i) => Math.abs(b[i].from - c.from - off) > 0 || i < a.length - 1 && Math.abs(b[i].to - c.to - off) > 0)) return null;
  if (a.length < 3 && a.every(c => /^(part|অংশ)/i.test(c.title))) return null; return a.filter((c, i) => near(c.title, b[i].title)).length >= a.length * .9 ? off : null;
}
const NUM = ['p', 'from', 'to'], LIST = ['pages', 'again', 'blank', 'unread', 'pagesAdded'];
/** The same lesson with its page numbers moved to where the pages are in the other book. */
export function shift(o, by) {
  if (!by || !o || typeof o !== 'object') return o; if (Array.isArray(o)) return o.map(x => shift(x, by));
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ['scenes', 'lab', 'order', 'clock'].includes(k) ? v : NUM.includes(k) && Number.isInteger(v) ? v + by : LIST.includes(k) && Array.isArray(v) ? v.map(x => Number.isInteger(x) ? x + by : x) : shift(v, by)]));
}
