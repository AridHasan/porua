import fs from 'node:fs';
export const ROOT = new URL(process.env.DATA_DIR ? `file://${process.env.DATA_DIR}/` : '../data/', import.meta.url);
export const read = (p, d) => { try { return JSON.parse(fs.readFileSync(new URL(p, ROOT), 'utf8')); } catch (e) { if (d !== undefined) return d; throw e; } };
export const write = (p, o) => { const u = new URL(p, ROOT); fs.mkdirSync(new URL('./', u), { recursive: true }); fs.writeFileSync(u, JSON.stringify(o, null, 1)); };
export const sleep = ms => new Promise(k => setTimeout(k, ms));
export const dhakaDay = (t = Date.now()) => new Date(t + 6 * 3600e3).toISOString().slice(0, 10);
/** Your choices from the admin panel. Anything missing falls back to the usual. */
export function settings() {
  const base = { year: 'auto', classes: [], streams: [], perBook: 1, more: false, paused: false, lessonModels: ['gemma-4-31b-it', 'gemma-4-26b-a4b-it'], testModels: ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'], tests: true, testSets: 5, hide: [], redo: {}, checked: [] }, s = { ...base, ...read('settings.json', {}) };
  for (const k of ['lessonModels', 'testModels']) if (!Array.isArray(s[k]) || !s[k].length) s[k] = base[k]; s.perBook = Math.max(1, Math.min(5, s.perBook | 0 || 1)); return s;
}
/** The books that should get lessons: one school year if you chose one, otherwise the newest edition of each. */
export function chosenBooks(set, { cls = 0, stream = '', ids = [] } = {}) {
  const y = +set.year || 0, all = allBooks({ earlier: y > 0 }); if (ids.length) return allBooks({ earlier: true }).filter(b => ids.includes(b.id));
  return all.filter(b => (!y || b.year === y) && (cls ? b.classes.includes(cls) : !set.classes.length || b.classes.some(c => set.classes.includes(c))) && (stream ? b.stream === stream : !set.streams.length || set.streams.includes(b.stream)));
}
/** Every different PDF in the catalogue and in the books you added, newest school year first. */
export function allBooks({ earlier } = {}) {
  const out = new Map(), shelves = [...read('catalog.json').shelves, ...read('extra.json', { shelves: [] }).shelves];
  for (const s of shelves) for (const b of s.books) for (const [k, stream] of [['bn', s.stream === 'general' ? 'bn' : s.stream], ['en', 'en']]) {
    const v = b[k]; if (v && !out.has(v.id)) out.set(v.id, { id: v.id, title: v.t, alt: v.alt, url: v.url, cls: s.classes[0], classes: s.classes, stream, year: s.year || 0, n: b.n, lang: stream === 'en' || /^English/.test(v.t) ? 'en' : 'bn' });
    if (earlier && v?.prev && !out.has(v.prev)) out.set(v.prev, { id: v.prev, title: v.t, cls: s.classes[0], classes: s.classes, stream, year: v.prevY || s.year - 1, n: b.n, lang: stream === 'en' || /^English/.test(v.t) ? 'en' : 'bn' });
  }
  return [...out.values()].sort((a, b) => b.year - a.year || a.n - b.n || a.cls - b.cls);
}
const isPdf = b => b.length > 1000 && String.fromCharCode(...b.slice(0, 1024)).includes('%PDF');
export async function getPdf(b, copies = {}) {
  const drive = process.env.DRIVE_BASE || 'https://drive.usercontent.google.com/download', c = copies[b.id], repo = process.env.GITHUB_REPOSITORY, from = [c?.r && repo && `https://github.com/${repo}/releases/download/${c.r}/${b.id}.pdf`, b.url, /^1[\w-]{32}$/.test(b.id) && `${drive}?id=${b.id}&export=download&confirm=t`, b.alt && b.alt.replace(/\/+$/, '') + '/download'].filter(Boolean); let why = 'no address';
  for (const u of from) try { const r = await fetch(u, { signal: AbortSignal.timeout(300000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Porua/1.0)' } }), d = new Uint8Array(await r.arrayBuffer()); if (r.ok && isPdf(d)) return d; why = `${new URL(u).host} did not return a PDF`; } catch (e) { why = `${new URL(u).host}: ${e.message}`; }
  throw Object.assign(new Error(why), { k: 'pdf' });
}
