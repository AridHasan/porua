// Language, storage and small helpers shared by every screen.
import { inOrder } from './step.js';
const fresh = () => ({ me: null, lang: 'bn', sound: true, books: {}, days: {}, cards: {}, gone: {}, quiz: {}, learn: {}, q: {}, lv: {}, mocks: [], draft: null, wseen: {}, large: false, my: {}, made: {}, last: null, best: {}, zone: {}, daily: {}, found: {}, course: {}, want: {}, ok: 0, ava: 0, nick: null, auto: false, hush: 0, t: 0 });
const LS = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, del: k => { try { localStorage.removeItem(k); } catch {} } };

// ---- Students on this phone. Each has a separate record. ----
export let users = LS.get('porua.users') || [];
let uid = LS.get('porua.uid');
if (!users.length) { // first run, or a phone that used the earlier version
  const old = LS.get('porua.v1'); uid = 'u1'; users = [{ uid, name: old?.me?.name || '', cls: old?.me?.cls || 0 }];
  if (old) LS.set('porua.s.u1', old); LS.set('porua.users', users); LS.set('porua.uid', uid);
}
if (!users.some(u => u.uid === uid)) uid = users[0].uid;
export const user = () => users.find(u => u.uid === uid);
/** Lessons are silent until the student taps Listen. Records from before that rule had reading aloud switched on for Class 1 and 2. */
const quieter = o => o && !o.hush ? { ...o, auto: false, hush: 1 } : o;
const S = { ...fresh(), hush: 1, ...quieter(LS.get('porua.s.' + uid)) };
export const state = S;
export const saveUsers = () => LS.set('porua.users', users);
let full = false;
export function save(quiet) {
  if (!quiet) S.t = Date.now();
  if (!LS.set('porua.s.' + uid, S) && !full) { full = true; toast(L('ফোনে জায়গা কম, অগ্রগতি রাখা যাচ্ছে না', 'Storage is full, so progress cannot be saved')); }
  const u = user(); if (u && S.me && (u.name !== S.me.name || u.cls !== S.me.cls)) { u.name = S.me.name; u.cls = S.me.cls; saveUsers(); }
  if (!quiet) dispatchEvent(new Event('saved'));
}
function load(o) { for (const k of Object.keys(S)) delete S[k]; Object.assign(S, fresh(), { hush: 1 }, quieter(o)); }
export function switchUser(id) { save(true); uid = id; LS.set('porua.uid', id); load(LS.get('porua.s.' + id) || { lang: S.lang }); }
export function addUser() { const id = 'u' + Date.now().toString(36); users.push({ uid: id, name: '', cls: 0 }); saveUsers(); switchUser(id); return id; }
export function removeUser(id) { users = users.filter(u => u.uid !== id); LS.del('porua.s.' + id); if (!users.length) users = [{ uid: 'u1', name: '', cls: 0 }]; saveUsers(); if (uid === id) { uid = users[0].uid; LS.set('porua.uid', uid); load(LS.get('porua.s.' + uid) || {}); } }
export function replaceState(o) {
  if (!o || typeof o !== 'object' || !('days' in o) || !('books' in o)) throw new Error('bad backup');
  if (S.me && o.me && +o.me.cls !== +S.me.cls) throw new Error('class');
  const base = fresh(); for (const k of Object.keys(base)) if (k in o) base[k] = o[k];
  load(base); save();
}
/** Joins two copies of one student's record, e.g. phone and tablet. Nothing earned on either side is lost. */
export function mergeStates(a, b) {
  const n = (a.t || 0) >= (b.t || 0) ? a : b, o = n === a ? b : a, out = { ...fresh(), ...o, ...n }, keys = k => [...new Set([...Object.keys(a[k] || {}), ...Object.keys(b[k] || {})])], max = (x, y) => Math.max(x || 0, y || 0);
  out.me = n.me || o.me; out.my = { ...o.my, ...n.my };
  out.days = Object.fromEntries(keys('days').map(k => [k, Object.fromEntries(['pages', 'quiz', 'cards', 'pts'].map(f => [f, max(a.days?.[k]?.[f], b.days?.[k]?.[f])]))]));
  for (const f of ['quiz', 'best', 'lv', 'gone', 'zone', 'daily', 'found']) out[f] = Object.fromEntries(keys(f).map(k => [k, max(a[f]?.[k], b[f]?.[k])]));
  out.q = Object.fromEntries(keys('q').map(k => { const x = a.q?.[k], y = b.q?.[k]; return [k, !x ? y : !y ? x : (x[3] || 0) >= (y[3] || 0) ? x : y]; }));
  out.cards = Object.fromEntries(keys('cards').filter(k => !out.gone[k]).map(k => { const x = a.cards?.[k], y = b.cards?.[k]; return [k, !x ? y : !y ? x : (x.u || 0) >= (y.u || 0) ? x : y]; }));
  out.learn = Object.fromEntries(keys('learn').map(k => { const x = a.learn?.[k], y = b.learn?.[k]; return [k, !x ? y : !y ? x : { ...x, step: max(x.step, y.step), stars: max(x.stars, y.stars), done: x.done && y.done ? (x.done < y.done ? x.done : y.done) : x.done || y.done }]; }));
  out.course = Object.fromEntries(keys('course').map(k => { const x = a.course?.[k] || {}, y = b.course?.[k] || {}; return [k, Object.fromEntries([...new Set([...Object.keys(x), ...Object.keys(y)])].map(l => [l, max(x[l], y[l])]))]; }));
  out.books = Object.fromEntries(keys('books').map(k => { const x = n.books?.[k] || {}, y = o.books?.[k] || {}, u = f => [...new Set([...(x[f] || []), ...(y[f] || [])])].sort((p, q) => p - q); return [k, { ...y, ...x, n: max(x.n, y.n), read: u('read'), marks: u('marks'), ink: { ...y.ink, ...x.ink } }]; }));
  out.mocks = [...new Map([...(a.mocks || []), ...(b.mocks || [])].map(m => [m.d, m])).values()].sort((x, y) => x.d - y.d).slice(-200);
  return out;
}
/** The version decides the language: the English version is in English, every other one in Bangla. Before a version is chosen the door may be switched, and the owner's panel has a switch of its own. */
let desk = null; export const speakAt = l => { desk = l; };
export const ui = () => desk || (S.me ? S.me.stream === 'en' ? 'en' : 'bn' : S.lang === 'en' ? 'en' : 'bn');
export const L = (bn, en) => (ui() === 'en' ? en : bn);
export const num = n => (ui() === 'en' ? String(n) : String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]));
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (q, r = document) => r.querySelector(q);
export const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const pad = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---- Today's three stitches: pages, practice, cards ----
export const GOAL = { pages: 3, quiz: 5, cards: 5 };
export function today() { const k = dayKey(); return S.days[k] ||= { pages: 0, quiz: 0, cards: 0 }; }
export const stitches = d => !d ? 0 : ['pages', 'quiz', 'cards'].filter(k => (d[k] || 0) >= GOAL[k]).length;
export const touched = d => !!d && (d.pages || d.quiz || d.cards) > 0;
/** Test users, named by the owner in the admin panel, may look at every class. Their own class stays on record; this only changes what they see. */
export function viewAs(cls, stream) { S.home ||= { ...S.me }; const h = S.home; if (!streamsFor(+cls).includes(stream)) stream = 'bn'; if (+cls === +h.cls && stream === h.stream) goHome(); else { S.me = { ...S.me, cls: +cls, stream }; delete S.me.group; save(true); } }
export function goHome() { if (S.home) { S.me = S.home; delete S.home; save(true); } }
// ---- Points. Only right answers earn them, and harder ones earn more. ----
export const NEED = 1000; // points in one class's games that open the next class
let zoneCls = null; export const setZone = c => { zoneCls = c; }; export const zoneNow = () => zoneCls || S.me?.cls || 1;
/** Own class and every class below are open. Each class above opens with points earned in the one before it. */
export function unlocked(c) { if (S.tester || c <= +S.me.cls) return true; for (let k = +S.me.cls; k < c; k++) if ((S.zone[k] || 0) < NEED) return false; return c <= 12; }
export const points = () => { const y = String(new Date().getFullYear()); return Object.entries(S.days).reduce((a, [k, d]) => a + (k.startsWith(y) ? d.pts || 0 : 0), 0); };
export function award(p) {
  const c = zoneNow(), below = Math.max(0, S.me.cls - c); p = Math.max(1, Math.round(p * Math.max(.2, 1 - .2 * below))); // easier classes pay less
  const was = c < 12 && c >= S.me.cls && !unlocked(c + 1); S.zone[c] = (S.zone[c] || 0) + p; const d = today(); d.pts = (d.pts || 0) + p; save();
  dispatchEvent(new CustomEvent('points', { detail: p })); if (was && unlocked(c + 1)) dispatchEvent(new CustomEvent('opened', { detail: c + 1 }));
}
export function log(kind, n = 1, pts = kind === 'quiz' ? 5 * n : 0) {
  if (pts) award(pts);
  const d = today(), before = stitches(d);
  d[kind] = (d[kind] || 0) + n; save();
  if (stitches(d) > before) dispatchEvent(new CustomEvent('stitch', { detail: { kind, total: stitches(d) } }));
}
export function streak() {
  let n = 0, d = new Date();
  if (!touched(S.days[dayKey(d)])) d = addDays(d, -1);
  while (touched(S.days[dayKey(d)])) { n++; d = addDays(d, -1); }
  return n;
}

// ---- Spaced repetition: five boxes, longer gaps each time ----
const GAP = [0, 1, 3, 7, 16, 35];
export const cardId = (book, no, i) => `${book}:${no}:${i}`;
export function addCard(id, q, a, book) { if (!S.cards[id]) { S.cards[id] = { q, a, book, box: 0, due: dayKey(), u: Date.now() }; delete S.gone[id]; save(); return true; } return false; }
export const dueCards = () => { const t = dayKey(); return Object.entries(S.cards).filter(([, c]) => c.due <= t).map(([id, c]) => ({ id, ...c })); };
export function gradeCard(id, ok) {
  const c = S.cards[id]; if (!c) return;
  c.box = ok ? Math.min(5, c.box + 1) : 0;
  c.due = dayKey(addDays(new Date(), ok ? GAP[c.box] : 1)); c.u = Date.now();
  log('cards'); if (ok) award(3);
  const d = today(); if (d.cards < GOAL.cards && !dueCards().length) log('cards', GOAL.cards - d.cards); // nothing left to review counts as done
}

export function dropCard(id) { delete S.cards[id]; S.gone[id] = Date.now(); save(); }
export function editCard(id, q, a) { Object.assign(S.cards[id], { q, a, u: Date.now() }); save(); }

// ---- Data ----
const cache = {};
export const getJSON = url => cache[url] ||= fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete cache[url]; throw e; });
export const catalog = () => Promise.all([getJSON('data/catalog.json'), getJSON('data/extra.json').catch(() => ({ shelves: [] }))]).then(([c, x]) => ({ ...c, shelves: [...c.shelves, ...x.shelves] }));
/** The robot's own films of a chapter on YouTube, one for each part, as soon as everybody may see them. */
export const tubeOf = async keys => { const m = (await getJSON('data/videos.json').catch(() => ({}))).made || {}, one = keys.map(k => m[k]).find(Boolean), v = one?.part ? [] : one?.v || []; /* not before all its parts are up */ return v.length && v.every(x => x.p === 'public') ? v.map(x => x.id) : []; };
export const siteBooks = () => getJSON('data/books.json').catch(() => ({}));
/** The list of lessons is looked up again every ten minutes, so new ones appear without closing the app. */
let idxAt = 0; export const packIndex = () => { if (Date.now() - idxAt > 6e5) { idxAt = Date.now(); const old = cache['data/packs/index.json']; delete cache['data/packs/index.json']; if (old) getJSON('data/packs/index.json').catch(() => cache['data/packs/index.json'] = old); } return getJSON('data/packs/index.json').catch(() => ({})); };
export const testCounts = () => getJSON('data/packs/tests.json').catch(() => ({}));
/** What the owner set in the admin panel. */
export const site = { top: 10, login: true, approval: false, progress: true, ask: {}, courses: {}, hide: [], hideQ: [], checked: [], say: {}, notice: {} };
export const loadSite = () => fetch('data/settings.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).then(s => Object.assign(site, s)).catch(() => site);
/** A chapter that did not change keeps last year's lesson: "../last year's book/02.json#3,2" = that lesson, every page three later, here it is chapter 2. */
export const moved = (p, book, file) => { const m = String(file).match(/#(-?\d+),(\d+)$/); return m ? { ...shiftPages(p, +m[1]), book, no: +m[2] } : p; };
export function shiftPages(o, by) { if (!by || !o || typeof o !== 'object') return o; if (Array.isArray(o)) return o.map(x => shiftPages(x, by)); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ['scenes', 'lab', 'order', 'clock'].includes(k) ? v : ['p', 'from', 'to'].includes(k) && Number.isInteger(v) ? v + by : ['pages', 'again', 'blank', 'unread', 'pagesAdded'].includes(k) && Array.isArray(v) ? v.map(x => Number.isInteger(x) ? x + by : x) : shiftPages(v, by)])); }
const madePacks = {}; export const holdPack = p => { madePacks[p.book + ':' + p.no] = p; };
export const getPack = (book, file) => file.startsWith('made:') ? Promise.resolve(madePacks[file.slice(5)]) : getJSON(`data/packs/${book}/${file.split('#')[0]}`).then(p => moved(p, book, file)).then(p => p.scenes?.length || p.scene ? import('./scenes.js').then(m => m.readyScenes(p)) : p).then(p => site.checked.includes(`${book}:${p.no}`) ? { ...p, reviewed: true } : p);

export const STREAMS = {
  bn: ['বাংলা ভার্সন', 'Bangla version'], en: ['ইংরেজি ভার্সন', 'English version'],
  madrasa: ['মাদ্রাসা', 'Madrasa'], vocational: ['কারিগরি', 'Vocational'],
};
/** Two years that share their books for one exam. */
export const BANDS = [1, 2, 3, 4, 5, 6, 7, 8, [9, 10], [11, 12]];
export const bandName = b => !Array.isArray(b) ? className(b) : b[0] === 9 ? L('৯ম–১০ম শ্রেণি (SSC)', 'Class 9–10 (SSC)') : L('একাদশ–দ্বাদশ শ্রেণি (HSC)', 'Class 11–12 (HSC)');
export const className = c => L(['', '১ম', '২য়', '৩য়', '৪র্থ', '৫ম', '৬ষ্ঠ', '৭ম', '৮ম', '৯ম', '১০ম', 'একাদশ', 'দ্বাদশ'][c] + ' শ্রেণি', 'Class ' + c);
export function streamsFor(c) { return c > 10 ? ['bn', 'en'] : c > 5 ? ['bn', 'en', 'madrasa', 'vocational'] : ['bn', 'en', 'madrasa']; }
export function shelfFor(cat, cls, stream) {
  const kind = stream === 'bn' || stream === 'en' ? 'general' : stream;
  const list = cat.shelves.filter(s => s.stream === kind && s.classes.includes(+cls));
  const bank = list.flatMap(s => s.books.map(b => {
    const v = stream === 'en' ? b.en : b.bn;
    return v && { ...v, n: b.n, year: b.y || s.year, shelf: s.id, cls: +cls, stream, sub: subjectOf(b.bn.t + ' ' + (b.en?.t || '')) };
  }).filter(Boolean));
  const books = bank.filter((b, i) => bank.findIndex(x => x.id === b.id) === i);
  return { books, page: list[0]?.page || 'https://nctb.gov.bd/', year: list[0]?.year };
}
/** After the admin panel has been opened with its PIN, lessons of every class can be looked at until the page is loaded again. Students stay in their own class. */
let owner = false; export const asOwner = () => { owner = true; };
export function findBook(cat, id) {
  if (S.my[id]) return { id, ...S.my[id], cls: S.my[id].cls || S.me?.cls || 1, stream: S.me?.stream || 'bn', mine: true };
  for (const s of cat.shelves) if (!S.me || owner || s.classes.includes(+S.me.cls)) for (const b of s.books) for (const [k, st] of [['bn', s.stream === 'general' ? 'bn' : s.stream], ['en', 'en']])
    if (b[k]?.id === id) {
      const cls = s.classes.includes(+S.me?.cls) ? +S.me.cls : s.classes[0];
      const stream = k === 'bn' && S.me?.stream === 'en' && b.en?.id === id ? 'en' : st;
      return { ...b[k], alt: b[k].alt, n: b.n, year: b.y || s.year, cls, stream, sub: subjectOf(b.bn.t + ' ' + (b.en?.t || '')) };
    } else if (b[k]?.prev === id) return { id, t: b[k].t, n: b.n, year: b[k].prevY || s.year - 1, cls: +S.me?.cls || s.classes[0], stream: st, sub: subjectOf(b.bn.t + ' ' + (b.en?.t || '')), now: b[k].id, old: true }; // the one earlier edition students may open
  return null;
}
const SUB = [
  ['math', /গণিত|math/i], ['science', /বিজ্ঞান.*science|প্রাথমিক বিজ্ঞান|^বিজ্ঞান|পদার্থ|রসায়ন|জীব|physics|chem|bio/i],
  ['ict', /তথ্য ও যোগ|communication tech/i], ['english', /^english/i], ['arabic', /আরবি|আরাবি|লুগাত/],
  ['faith', /ধর্ম|ইসলাম|কুরআন|আকাইদ|হাদিস|relig|islam/i], ['world', /বিশ্ব|ভূগোল|ইতিহাস|পৌরনীতি|অর্থনীতি|studies|econom/i],
  ['bangla', /বাংলা|পাঠ|চারুপাঠ|সপ্তবর্ণা|কণিকা/], ['business', /হিসাব|ফিন্যান্স|ব্যবসায়/],
];
export function subjectOf(t) {
  if (/গার্হস্থ্য|কৃষি/.test(t)) return 'life';
  if (/শারীরিক|চারু ও|সংগীত|কর্ম|ক্যারিয়ার/.test(t)) return 'arts';
  if (/ধর্ম শিক্ষা|ইসলাম/.test(t)) return 'faith';
  return SUB.find(([, r]) => r.test(t))?.[0] || 'bangla';
}

/** From Class 9 students of the general versions also choose a group. Compulsory books belong to everyone. */
export const GROUPS = { science: ['বিজ্ঞান', 'Science'], arts: ['মানবিক', 'Humanities'], business: ['ব্যবসায় শিক্ষা', 'Business studies'] };
export const hasGroup = me => +me?.cls >= 9 && (me.stream === 'bn' || me.stream === 'en');
const ONLY = [['science', /পদার্থ|রসায়ন|জীববি|জীব বি|উচ্চতর গণিত|physics|chemistry|biology|higher math/i], ['business', /হিসাব|ফিন্যান্স|ব্যবসায়|account|finance|business|entrepre/i], ['arts', /ভূগোল|ইতিহাস|পৌরনীতি|অর্থনীতি|geograph|history|civics|econom/i]];
export const groupOf = t => ONLY.find(([, r]) => r.test(t))?.[0] || '';
export const forMe = b => !hasGroup(S.me) || !S.me.group || !groupOf(b.t) || groupOf(b.t) === S.me.group;

// ---- PDF copies kept on the phone ----
const db = () => new Promise((ok, no) => { const r = indexedDB.open('porua', 1); r.onupgradeneeded = () => r.result.createObjectStore('pdf'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const r = fn(d.transaction('pdf', mode).objectStore('pdf')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); };
export const pdfGet = id => tx('readonly', s => s.get(id)).catch(() => null);
export const pdfPut = (id, blob) => tx('readwrite', s => s.put(blob, id));
export const pdfDel = id => tx('readwrite', s => s.delete(id));
/** Every ready chapter for a book. Chapters still missing for a new edition are borrowed from last year's. */
export function chaptersOf(idx, book) {
  const show = (src, l) => (l || []).filter(c => !site.hide.includes(`${src}:${c.no}`));
  const now = show(book.id, idx[book.id]?.chapters).map(c => { if (c.link && S.learn && !S.learn[`${book.id}:${c.no}`]) for (const k of [`${book.prev}:${c.on}`, `${c.of}:${c.on}`]) if (S.learn[k]) { S.learn[`${book.id}:${c.no}`] = { ...S.learn[k] }; break; } /* done in last year's book, and the lesson is the same */ return { ...c, book, src: book.id }; }), key = t => t.replace(/[\s‘’'",.:;()-]/g, '');
  const old = show(book.prev, idx[book.prev]?.chapters).filter(c => !now.some(n => key(n.title) === key(c.title) || n.link && n.of === (c.of || book.prev) && n.on === (c.on || c.no))).map(c => ({ ...c, book, src: book.prev, old: true }));
  return [...now, ...old].sort(inOrder);
}
export async function lessons(cls = S.me.cls, stream = S.me.stream) {
  const [cat, idx] = await Promise.all([catalog(), packIndex()]);
  return shelfFor(cat, cls, stream).books.flatMap(b => chaptersOf(idx, b));
}
export const pdfKeys = () => tx('readonly', s => s.getAllKeys()).catch(() => []);

export const hush = () => $('#toast').classList.remove('on');
export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600);
}
