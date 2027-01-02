import fs from 'node:fs'; import { langOf } from '../js/tongue.js';
export const ROOT = new URL(process.env.DATA_DIR ? `file://${process.env.DATA_DIR}/` : '../data/', import.meta.url);
export const read = (p, d) => { try { return JSON.parse(fs.readFileSync(new URL(p, ROOT), 'utf8')); } catch (e) { if (d !== undefined) return d; throw e; } };
export const write = (p, o) => { const u = new URL(p, ROOT); fs.mkdirSync(new URL('./', u), { recursive: true }); fs.writeFileSync(u, JSON.stringify(o, null, 1)); };
export const sleep = ms => new Promise(k => setTimeout(k, ms));
export const dhakaDay = (t = Date.now()) => new Date(t + 6 * 3600e3).toISOString().slice(0, 10);
/** Your choices from the admin panel. Anything missing falls back to the usual. */
export function settings() {
  const base = { year: 'auto', classes: [], streams: [], perRun: 5, pay: true, renew: {}, hours: 3, fast: true, more: false, paused: false, lessonModels: ['gemma-4-31b-it', 'gemma-4-26b-a4b-it'], readModels: ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'], checkModels: ['gemini-decision-2', 'gemini-decision-1'], testModels: ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'], tests: true, testSets: 5, hide: [], redo: {}, checked: [] }, s = { ...base, ...read('settings.json', {}) };
  for (const k of ['lessonModels', 'testModels']) if (!Array.isArray(s[k]) || !s[k].length) s[k] = base[k]; if (!Array.isArray(s.readModels)) s.readModels = base.readModels; if (!Array.isArray(s.checkModels)) s.checkModels = base.checkModels; s.hours = Math.max(1, Math.min(5, +s.hours || 3)); s.perRun = Math.max(1, Math.min(10, s.perRun | 0 || 5)); return s;
}
/** The books that should get lessons: one school year if you chose one, otherwise the newest edition of each. */
export function chosenBooks(set, { cls = 0, stream = '', ids = [] } = {}) {
  const y = +set.year || 0, all = allBooks({ earlier: y > 0 }); if (ids.length) return allBooks({ earlier: true }).filter(b => ids.includes(b.id));
  return all.filter(b => (!y || b.year === y) && (cls ? b.classes.includes(cls) : !set.classes.length || b.classes.some(c => set.classes.includes(c))) && (stream ? b.stream === stream : !set.streams.length || set.streams.includes(b.stream)));
}
/** Every different PDF in the catalogue and in the books you added, newest school year first. */
export function allBooks({ earlier } = {}) {
  const out = new Map(), shelves = [...fill(read('catalog.json').shelves), ...read('extra.json', { shelves: [] }).shelves];
  for (const s of shelves) for (const b of s.books) for (const [k, stream] of [['bn', s.stream === 'general' ? 'bn' : s.stream], ['en', 'en']]) {
    const v = b[k]; if (v && !out.has(v.id)) out.set(v.id, { id: v.id, title: v.t, alt: v.alt, url: v.url, cls: s.classes[0], classes: s.classes, stream, year: b.y || s.year || 0, n: b.n, lang: langOf(v.t, stream), ...(v.prev ? { prev: v.prev } : {}) });
    if (earlier && v?.prev && !out.has(v.prev)) out.set(v.prev, { id: v.prev, title: v.t, cls: s.classes[0], classes: s.classes, stream, year: v.prevY || s.year - 1, n: b.n, lang: langOf(v.t, stream) });
  }
  return [...out.values()].sort((a, b) => b.year - a.year || a.n - b.n || a.cls - b.cls);
}
/** NCTB's own second download links, collected by hand from its pages (tools/known-books.json). They keep working when Google Drive's limit is reached or the crawler cannot read nctb.gov.bd. */
const KNOWN = process.env.DATA_DIR ? new URL('known-books.json', ROOT) : new URL('known-books.json', import.meta.url); let known = null;
export const knownShelves = () => known ||= (() => { try { return JSON.parse(fs.readFileSync(KNOWN, 'utf8')).shelves; } catch { return []; } })();
/** Adds missing links and missing shelves to a list of shelves. Newer school years are left alone. */
export function fill(shelves, more = knownShelves()) {
  const out = structuredClone(shelves); for (const k of more) {
    const s = out.find(x => x.id === k.id); if (!s) { out.push(structuredClone(k)); continue; } if ((s.year || 0) > k.year) continue; if (!s.books.length) { Object.assign(s, structuredClone(k)); continue; }
    const alt = new Map(k.books.flatMap(b => [b.bn, b.en]).filter(v => v?.alt).map(v => [v.id, v.alt])); for (const b of s.books) for (const v of [b.bn, b.en]) if (v && !v.alt && alt.has(v.id)) v.alt = alt.get(v.id);
  } return out.sort((a, b) => a.classes[0] - b.classes[0] || a.stream.localeCompare(b.stream));
}
export const altOf = id => { for (const s of knownShelves()) for (const b of s.books) for (const v of [b.bn, b.en]) if (v?.id === id) return v.alt; };
const isPdf = b => b.length > 1000 && String.fromCharCode(...b.slice(0, 1024)).includes('%PDF');
/** What each server did in this run, for the owner's live view: { host: { ok, bad, why } }. */
export const hosts = {};
const FRIEND = { 'drive.egovcloud.gov.bd': 'Government drive', 'drive.usercontent.google.com': 'Google Drive', 'github.com': 'Our own copy' }, lanes = new Map();
/** At most two downloads at a time from one server, so a busy government server is not flooded. */
async function lane(host, work) { const l = lanes.get(host) || { n: 0, wait: [] }; lanes.set(host, l); if (l.n >= 2) await new Promise(k => l.wait.push(k)); else l.n++; try { return await work(); } finally { const next = l.wait.shift(); if (next) next(); else l.n--; } }
/** After `until` no download starts or goes on. */
export const limits = { until: Infinity };
async function download(u) {
  // A slow server may take its time, a silent one may not: nothing for a minute, or eight minutes in all, and it is given up.
  const stop = new AbortController(), quiet = +(process.env.PDF_QUIET_MS || 60000), end = setTimeout(() => stop.abort(), Math.min(+(process.env.PDF_TIMEOUT || 480000), Math.max(1000, limits.until + 60000 - Date.now()))); let t; const beat = () => { clearTimeout(t); t = setTimeout(() => stop.abort(), quiet); }; let r, d;
  try { beat(); r = await fetch(u, { signal: stop.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Porua/1.0)', Accept: 'application/pdf,*/*' } }); const c = []; if (r.body) for await (const x of r.body) { beat(); c.push(x); } d = new Uint8Array(Buffer.concat(c)); }
  catch (e) { throw Object.assign(new Error(stop.signal.aborted ? 'it stopped answering' : reason(e)), { silent: true, cause: e.cause }); } finally { clearTimeout(t); clearTimeout(end); }
  if (r.ok && isPdf(d)) return d; const page = new TextDecoder().decode(d.slice(0, 6000));
  if (/quota|too many users|limit exceeded/i.test(page)) throw Object.assign(new Error('its download limit for this file is used up for now'), { k: 'drive', final: true });
  throw Object.assign(new Error(r.ok ? 'it answered with a web page instead of the PDF' : `it answered ${r.status}`), { final: r.status < 500 && r.status !== 429 && r.status !== 408 });
}
const reason = e => e.cause?.code || e.cause?.message || (e.name === 'TimeoutError' ? 'it took too long' : e.message);
/** Gets a book: our own copy, then the government drive (NCTB's link 2), then Google Drive (NCTB's link 1). Brief trouble is tried three times. */
export async function getPdf(b, copies = {}) {
  const drive = process.env.DRIVE_BASE || 'https://drive.usercontent.google.com/download', c = copies[b.id], repo = process.env.GITHUB_REPOSITORY, alt = b.alt || altOf(b.id), from = [c?.r && repo && `https://github.com/${repo}/releases/download/${c.r}/${b.id}.pdf`, b.url, alt && alt.replace(/\/+$/, '').replace(/\/download$/, '') + '/download', /^1[\w-]{32}$/.test(b.id) && `${drive}?id=${b.id}&export=download&confirm=t`].filter(Boolean), why = [], kinds = [];
  for (const u of from) {
    const host = new URL(u).host, h = hosts[host] ||= { ok: 0, bad: 0 }; let last; const down = () => (h.row || 0) >= 6 && Date.now() - h.at < +(process.env.HOST_REST_MS || 600000); // six silent tries in a row: leave this server alone for ten minutes
    for (let go = 0; go < 3; go++) try { const d = await lane(host, () => { if (Date.now() > limits.until) throw Object.assign(new Error('the time for this run was up'), { final: true, k: 'net' }); if (down()) throw Object.assign(new Error('it is not answering at the moment'), { final: true }); return download(u); }); h.ok++; h.row = 0; return d; } catch (e) { last = e; if (e.silent) { h.row = (h.row || 0) + 1; h.at = Date.now(); } if (e.final) break; if (go < 2) await sleep(+(process.env.PDF_RETRY_MS || 8000) * (go + 1)); }
    h.bad++; h.why = reason(last); why.push(`${FRIEND[host] || host}: ${h.why}`); kinds.push(last.k || 'pdf');
  }
  throw Object.assign(new Error(why.join('; ') || 'no address'), { k: kinds.length && kinds.every(k => k === 'drive') ? 'drive' : 'pdf' });
}

/** Where the lesson of a chapter lies. A chapter that is the same as last year's has no lesson of its own, it points to last year's: of = that book, on = the chapter there, by = how many pages it has moved. */
export const origin = (id, c) => c.link ? { id: c.of, no: c.on } : { id, no: c.no };
export const pathOf = (id, c) => c.link ? `packs/${c.of}/${String(c.file).split('/').pop().split('#')[0]}` : `packs/${id}/${c.file}`;
