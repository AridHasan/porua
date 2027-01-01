// Reads the textbook lists on nctb.gov.bd and refreshes data/catalog.json.
// It takes the newest school year it can find. A class whose new books are not out yet keeps last year's.
//   node tools/build-catalog.mjs
import fs from 'node:fs';
import { pathToFileURL } from 'node:url'; import { fill, settings } from './lib.mjs'; import { near } from './twin.mjs';
const HOME = process.env.NCTB_HOME || 'https://nctb.gov.bd/', OUT = new URL('../data/catalog.json', import.meta.url);
const KNOWN = { 2025: '/pages/static-pages/6922df2c933eb65569e20586', 2026: '/pages/static-pages/695b97ffc4774958d7b70329', 2027: '/pages/static-pages/6b0d1799bdc4549939958e81' };
/** "২০২৬ শিক্ষাবর্ষের সকল স্তরের পাঠ্যপুস্তক", "২০২৭ শিক্ষাবর্ষের পাঠ্যপুস্তকের তালিকা": NCTB names the page a little differently every year. */
export const yearOf = t => +(bn2en(t.normalize('NFC')).match(/(20\d\d)\s*শিক্ষাবর্ষের\s*(?:সকল\s*স্তরের\s*)?(?:নতুন\s*)?পাঠ্যপুস্তক/)?.[1] || 0);
const bn2en = s => s.replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const clean = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&quot;/g, '"').replace(/\u00a0/g, ' ').normalize('NFC').replace(/\s+/g, ' ').trim();
export const unwrap = h => /<table/i.test(h) ? h : h.replace(/\\u003c/gi, '<').replace(/\\u003e/gi, '>').replace(/\\u0026/gi, '&').replace(/\\"/g, '"').replace(/\\n/g, ' ').replace(/\\\//g, '/');
export const links = (h, base) => [...h.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)].map(m => { try { return { url: new URL(m[1].replace(/&amp;/g, '&'), base).href, text: clean(m[2]) }; } catch { return null; } }).filter(Boolean);
/** Tables as grids; a cell that spans rows or columns is placed only once, but holds its space. */
export function tables(h, base) {
  return [...h.matchAll(/<table\b[\s\S]*?<\/table>/gi)].map(t => {
    const grid = [], hold = {};
    [...t[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].forEach((r, y) => {
      const row = []; let x = 0;
      for (const c of r[1].matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)<\/t[dh]>/gi)) {
        while (hold[`${y},${x}`]) x++;
        const span = k => Math.max(1, +(c[1].match(new RegExp(k + '\\s*=\\s*["\']?(\\d+)', 'i'))?.[1] || 1)), rs = span('rowspan'), cs = span('colspan');
        for (let a = 0; a < rs; a++) for (let b = 0; b < cs; b++) hold[`${y + a},${x + b}`] = 1;
        row[x] = { text: clean(c[2]), links: links(c[2], base), cs }; x += cs;
      }
      grid.push(row);
    });
    return grid;
  });
}
const NAMES = { 'প্রথম': 1, 'দ্বিতীয়': 2, 'তৃতীয়': 3, 'চতুর্থ': 4, 'পঞ্চম': 5, 'ষষ্ঠ': 6, 'সপ্তম': 7, 'অষ্টম': 8, 'নবম': 9, 'দশম': 10 };
export function classesOf(text) {
  const t = bn2en(text.normalize('NFC'));
  if (/উচ্চ\s*মাধ্যমিক|একাদশ|দ্বাদশ/.test(t)) return [11, 12]; if (/প্রাক/.test(t)) return [0];
  const n = [...t.replace(/20\d\d/g, '').matchAll(/(\d{1,2})\s*(?:ম|য়|র্থ|ষ্ঠ|শ্রেণি|\s)/g)].map(m => +m[1]).filter(x => x >= 1 && x <= 10);
  if (n.length) return [...new Set(n)];
  return [...new Set(Object.entries(NAMES).filter(([k]) => t.includes(k.normalize('NFC'))).map(([, v]) => v))];
}
export function streamOf(text) {
  if (/নৃ/.test(text)) return 'ethnic'; if (/ইবতেদ|দাখিল|আলিম|মাদ্রাসা/.test(text)) return 'madrasa'; if (/কারিগরি|ভোকেশনাল/.test(text)) return 'vocational';
  return /মাধ্যমিক|প্রাথমিক/.test(text) ? 'general' : null;
}
const driveId = u => /drive\.google\.com/.test(u) ? (u.match(/\/d\/([\w-]{20,})/) || u.match(/[?&]id=([\w-]{20,})/))?.[1] : null;
export function booksIn(html, base) {
  const books = [];
  for (const g of tables(unwrap(html), base)) for (const row of g) {
    const cells = [...row].filter(Boolean), found = []; let odd = null;
    cells.forEach((c, i) => {
      const mine = [...new Set(c.links.map(l => driveId(l.url)).filter(Boolean))], main = mine[0], gov = c.links.map(l => l.url).filter(u => /egovcloud/.test(u)); if (!main) { if (gov.length && found.length === 1 && i > 1) odd = { gov, t: cells[i - 1]?.links.length ? '' : cells[i - 1]?.text }; return; }
      let t = ''; for (let k = i - 1; k >= 0 && !t; k--) if (!cells[k].links.length && !/^[\d০-৯।.\s]*$/.test(cells[k].text)) t = cells[k].text;
      found.push({ t, id: main, alt: gov[0], spare: mine[1] });
    });
    // Sometimes both Google Drive links stand in the Bangla column and both government links in the English one. Then the second of each is the English book.
    if (odd && found.length === 1 && found[0].spare) { found.push({ t: odd.t || found[0].t, id: found[0].spare, alt: odd.gov[1] || odd.gov[0] }); found[0].alt ||= odd.gov.length > 1 ? odd.gov[0] : undefined; } for (const f of found) { delete f.spare; if (!f.alt) delete f.alt; }
    if (!found.length || !found[0].t) continue;
    if (/ইংলিশ ভার্সন|ইংরেজি ভার্সন|english version/i.test(found[0].t) && found.length === 1) { // listed as its own row (HSC)
      const name = found[0].t.replace(/\s*\(.*?\)\s*/g, '').trim(), mate = books.find(b => b.bn.t === name);
      if (mate) { mate.en = { ...found[0], t: name }; continue; }
    }
    const b = { n: books.length + 1, bn: found[0] }; if (found[1]) b.en = { ...found[1], t: found[1].t || found[0].t };
    books.push(b);
  }
  return books;
}
const TILL = Date.now() + (+(process.env.CRAWL_MINUTES || 12)) * 60000;
async function get(url) {
  if (Date.now() > TILL) throw new Error('NCTB answered too slowly, so the search was ended');
  for (let i = 0; ; i++) try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PoruaCatalogue/1.0)' }, signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw new Error(r.status + ' ' + url); return await r.text();
  } catch (e) { if (i >= 2) throw e; await new Promise(k => setTimeout(k, 3000 * (i + 1))); }
}
const isPage = u => /\/pages\/static-pages\//.test(u);

export async function crawlYear(index, year, log = console.log) {
  const top = unwrap(await get(index)), body = tables(top, index).length ? tables(top, index).flat(2).filter(Boolean).flatMap(c => c.links) : links(top, index);
  const groups = [...new Map(body.filter(l => isPage(l.url) && /প্রাথমিক|মাধ্যমিক/.test(l.text) && !/শিক্ষাবর্ষের/.test(l.text)).map(l => [l.url, l])).values()];
  if (!groups.length) groups.push({ url: index });
  const shelves = new Map();
  for (const g of groups) {
    const html = await get(g.url);
    for (const grid of tables(unwrap(html), g.url)) {
      const head = grid[0] || [];
      for (const row of grid) for (const [x, c] of [...row.entries()]) for (const l of c?.links || []) {
        if (!isPage(l.url)) continue;
        let page; try { page = await get(l.url); } catch (e) { log('skip', e.message); continue; }
        const title = clean(page.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1] || page.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || ''), column = [...head].slice(0, x + 1).filter(Boolean).at(-1)?.text || '';
        const classes = classesOf(l.text).length ? classesOf(l.text) : classesOf(title), books = booksIn(page, l.url);
        let stream = [title, column].map(streamOf).find(s => s && s !== 'general') || 'general';
        if (stream === 'general' && books.some(b => /আকাইদ|কুরআন মাজিদ/.test(b.bn.t))) stream = 'madrasa';
        const cl = classes.filter(k => k > 0); if (!cl.length || stream === 'ethnic') { log('ignored', l.text || title); continue; }
        const id = `${cl[0] === cl.at(-1) ? cl[0] : cl[0] + '-' + cl.at(-1)}-${stream}`;
        log(`${year} ${id}: ${books.length} books`);
        const old = shelves.get(id); if (!old || books.length && cl[0] === 11 || books.length > old.books.length) shelves.set(id, { id, stream, classes: cl, year, page: l.url, books });
      }
    }
  }
  return shelves;
}
/** Class 9 and 10 use the same books (SSC), and so do 11 and 12 (HSC). When NCTB lists the two years apart, they become one shelf again, each book once. Only if most books really differ do they stay apart. */
export function pair(fresh, old = { shelves: [] }) {
  const key = t => String(t || '').normalize('NFC').replace(/[\s‘’'",.:;()-]/g, ''), same = (a, b) => ['bn', 'en'].some(k => a[k] && b[k] && (a[k].id === b[k].id || key(a[k].t) === key(b[k].t)));
  for (const [x, y] of [[9, 10], [11, 12]]) for (const stream of ['general', 'madrasa', 'vocational']) {
    const id = `${x}-${y}-${stream}`, a = fresh.get(`${x}-${stream}`), b = fresh.get(`${y}-${stream}`), both = fresh.get(id), list = [both, a, b].filter(s => s?.books.length); if (!list.length || !a && !b) continue;
    const year = Math.max(...list.map(s => s.year)), now = list.filter(s => s.year === year), was = old.shelves.find(s => s.id === id); if (now.length < 2 && !was) continue;
    if (now.length === 2 && a && b && !both) { const n = a.books.filter(p => b.books.some(q => same(p, q))).length; if (n < Math.min(a.books.length, b.books.length) * .6) continue; }
    const books = []; for (const s of now) for (const p of s.books) { const q = books.find(q => same(p, q)); if (q) for (const k of ['bn', 'en']) q[k] ||= p[k]; else books.push({ ...p }); } fresh.set(id, { ...now[0], id, classes: [x, y], year, books }); fresh.delete(`${x}-${stream}`); fresh.delete(`${y}-${stream}`);
  } return fresh;
}
/** A book that is on last year's list but not on this year's may simply not be uploaded yet. It stays, with its own year (y), until its new edition is there or another school year begins. */
function stay(s, f) {
  const key = t => String(t || '').normalize('NFC').replace(/[\s‘’'",.:;()-]/g, ''), newer = f.year > s.year, named = (o, k) => f.books.find(b => b[k] && o[k] && (key(b[k].t) === key(o[k].t) || near(b[k].t, o[k].t)));
  for (const o of s.books) { if (newer ? o.y : !o.y) continue; const b = named(o, 'bn'); if (!b) { f.books.push({ ...o, n: f.books.length + 1, y: o.y || s.year }); continue; } if (!newer) for (const k of ['bn', 'en']) if (b[k] && o[k] && !b[k].prev && b[k].id !== o[k].id) { b[k].prev = o[k].id; b[k].prevY = o.y; } }
  return f;
}
export function merge(old, fresh) {
  const out = old.shelves.map(s => {
    const f = fresh.get(s.id); if (!f?.books.length) return s;
    if (f.year === s.year) for (const b of f.books) for (const k of ['bn', 'en']) { const o = s.books.find(o => o[k]?.id === b[k]?.id); if (o?.[k]?.prev) { b[k].prev = o[k].prev; b[k].prevY = o[k].prevY; } }
    if (f.year === s.year && f.books.length < s.books.filter(b => !b.y).length / 2) return s; // a half-loaded page must not wipe a good shelf
    if (f.year < s.year) { // the year before: kept only as the single earlier edition of the same title
      if (f.year === s.year - 1) for (const b of s.books) for (const k of ['bn', 'en']) { const key = t => t.normalize('NFC').replace(/[\s‘’'",.:;()-]/g, ''), o = b[k] && !b[k].prev && f.books.find(o => o[k] && key(o[k].t) === key(b[k].t)); if (o && o[k].id !== b[k].id) { b[k].prev = o[k].id; b[k].prevY = f.year; } }
      return s;
    }
    if (f.year > s.year) for (const b of f.books) for (const k of ['bn', 'en']) { // remember last year's edition, so its lessons fill in until the new ones are written
      const key = t => t.normalize('NFC').replace(/[\s‘’'",.:;()-]/g, ''), was = b[k] && (s.books.find(o => o[k] && key(o[k].t) === key(b[k].t)) || s.books.find(o => o[k] && near(o[k].t, b[k].t) && !f.books.some(x => x[k] && key(x[k].t) === key(o[k].t)))); if (was && was[k].id !== b[k].id) { b[k].prev = was[k].id; b[k].prevY = s.year; } }
    return stay(s, f);
  });
  for (const [id, f] of fresh) if (f.books.length && !out.some(s => s.id === id)) out.push(f);
  return out.sort((a, b) => a.classes[0] - b.classes[0] || a.stream.localeCompare(b.stream));
}
async function main() {
  // First everything already known about NCTB's books, so the app is complete even when its site cannot be reached. Then the newest lists from the site itself.
  const old = JSON.parse(fs.readFileSync(OUT, 'utf8')), found = { ...Object.fromEntries(Object.entries(KNOWN).map(([y, p]) => [y, new URL(p, HOME).href])) }; let shelves = fill(old.shelves), ok = false, problem = '';
  const save = () => { const out = { updated: old.updated, ...(problem ? { problem } : {}), shelves }; if (JSON.stringify(shelves) !== JSON.stringify(old.shelves)) out.updated = new Date().toISOString().slice(0, 10); if (JSON.stringify(out) === JSON.stringify(old)) return console.log('Nothing new.'); fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); console.log('Saved', shelves.reduce((a, s) => a + s.books.length, 0), 'titles on', shelves.length, 'shelves.'); };
  if (process.argv.includes('--offline')) { problem = old.problem || ''; return save(); }
  const why = e => `${e.message}${e.cause ? ` (${e.cause.code || e.cause.message})` : ''}`;
  try { for (const l of links(unwrap(await get(HOME)), HOME)) { const y = yearOf(l.text); if (y && !/শিক্ষক|ডায়েরি|টকিং/.test(l.text)) found[y] = l.url; } } catch (e) { console.log('Home page not reachable:', problem = why(e)); }
  for (const [y, u] of Object.entries(settings().lists || {})) if (+y && u) found[y] = u; // a page you gave in the admin panel wins
  for (const y of Object.keys(found).map(Number).sort((a, b) => a - b).slice(-2)) try { const got = await crawlYear(found[y], y); if (![...got.values()].some(s => s.books.length)) throw new Error('its pages held no book lists'); shelves = fill(merge({ shelves }, pair(got, { shelves }))); ok = true; } catch (e) { console.log(`Year ${y} failed:`, problem = why(e)); }
  if (ok) problem = ''; save(); if (!ok) { console.error('NCTB could not be read. The books already known are still used.'); process.exitCode = 1; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
