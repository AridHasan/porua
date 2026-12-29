// Writes interactive lessons with Gemma 4: story steps, questions, games, 3D scenes, activities and buttons for the book pages.
// Every book gets a new chapter every day until it is finished, whether or not anybody opened the app.
// Runs in GitHub Actions or on your computer, never in a student's browser.
import { PDFDocument } from 'pdf-lib'; import { getPdf, read, write, settings, chosenBooks, dhakaDay } from './lib.mjs'; import { ai, Quota, goLive, S, I, N, B, A, O, E } from './ai.mjs'; import { tracker, kindOf } from './live.mjs'; import { cleanActs } from '../js/expr.js';
const env = process.env, set = settings(), CLASS = +env.CLASS || 0, STREAM = env.STREAM || '', BOOKS = (env.BOOKS || '').split(',').map(s => s.trim()).filter(Boolean), EXTRA = env.EXTRA === 'true' || BOOKS.length > 0, STOP = Date.now() + (+(env.MAX_MINUTES || 300)) * 60000, MAX = +(env.MAX_CHAPTERS || 1000), HANDS = +(env.HANDS || 6), LIVE_MS = +(env.LIVE_MINUTES || 30) * 60000;
let now = () => ({}); const T = tracker('lessons', () => now());
if (!env.GEMINI_API_KEY) { console.log('No GEMINI_API_KEY secret, so no lessons were written.'); await T.end('error', 'nokey'); process.exit(0); } if (set.paused && !EXTRA) { console.log('Lesson writing is paused in the admin panel.'); await T.end('paused'); process.exit(0); }
const bot = ai(set.lessonModels), index = read('packs/index.json', {}), copies = read('books.json', {}), jobs = chosenBooks(set, { cls: CLASS, stream: STREAM, ids: BOOKS }), day = dhakaDay(); T.set({ day }); if (!jobs.length) { console.log('No books match the plan.'); await T.end('error', 'nobooks'); process.exit(0); }
async function slice(doc, from, to) { const o = await PDFDocument.create(), n = doc.getPageCount(), ps = await o.copyPages(doc, Array.from({ length: Math.min(to, n) - from + 1 }, (_, i) => from - 1 + i)); ps.forEach(p => o.addPage(p)); return o.save(); }
const TOC = O({ firstPagePdf: I, chapters: A(O({ no: I, title: S, from: I, to: I })) });
const SHAPES = ['sphere', 'ellipsoid', 'box', 'cylinder', 'cone', 'torus', 'ring', 'capsule', 'tube', 'dome', 'rock', 'arrow', 'earth'], LABS = ['none', 'states', 'molecule', 'fraction', 'line', 'namta', 'trace', 'friction'];
const READ = O({ pages: A(O({ p: I, facts: S, pics: A(O({ what: S, x: I, y: I })) })) });
const CORE = O({ hook: S, goal: S, summary: A(O({ h: S, t: S, p: I })), words: A(O({ w: S, m: S })), cards: A(O({ q: S, a: S })), fill: A(O({ t: S, right: S, wrong: A(S), s: I })), think: A(S), lab: E(...LABS) });
const QUIZ = O({ quiz: A(O({ q: S, o: A(S), a: I, why: S, p: I, lv: I, s: I })), match: A(O({ left: S, right: S })), bins: A(S), items: A(O({ t: S, bin: I })), orderTitle: S, order: A(S), written: A(O({ stem: S, parts: A(O({ q: S, m: I, a: S })) })) });
const MAKE = O({ scenes: A(O({ title: S, at: I, pic: I, parts: A(O({ n: S, d: S, s: E(...SHAPES), p: A(N), r: A(N), z: A(N), c: S, o: N })) })), acts: A(O({ k: E('story', 'pickall', 'tune', 'guess'), at: I, title: S, text: S, options: A(O({ t: S, ok: B, say: S })), vars: A(O({ n: S, id: S, min: N, max: N, step: N, start: N, unit: S })), out: O({ n: S, f: S, unit: S }), min: N, max: N, answer: N, unit: S }, ['options', 'vars', 'out', 'min', 'max', 'answer', 'unit'])) });
const CHECK = O({ answers: A(I) });

/** Checks that a 3D model makes sense: enough named parts, and every part touching or near another one, so nothing floats alone. */
export function solid(x, steps = 99) {
  const str = s => typeof s === 'string' && s.trim().length > 0, num = (v, d, m) => Number.isFinite(+v) ? Math.max(-m, Math.min(m, +v)) : d;
  const parts = (x?.parts || []).filter(p => str(p.n) && SHAPES.includes(p.s) && p.p?.length === 3 && p.z?.length).slice(0, 30).map(p => ({ n: p.n, d: str(p.d) ? p.d : '', s: p.s, p: p.p.map(v => num(v, 0, 5)), ...(p.r?.some(v => +v) ? { r: p.r.slice(0, 3).map(v => num(v, 0, 360)) } : {}), z: p.z.slice(0, 3).map(v => Math.max(.04, num(Math.abs(v), 1, 6))), c: /^#[0-9a-f]{6}$/i.test(p.c) ? p.c : '#8890a8', ...(p.o > 0 && p.o < 1 ? { o: Math.max(.15, +p.o) } : {}) }));
  if (parts.length < 3 || new Set(parts.map(p => p.n)).size < 3 || !str(x.title)) return null; const reach = p => p.s === 'box' ? Math.hypot(...[0, 1, 2].map(i => (p.z[i] ?? p.z[0]) / 2)) : Math.max(...p.z), near = (a, b) => Math.hypot(...a.p.map((v, i) => v - b.p[i])) <= (reach(a) + reach(b)) * 1.15 + .3, seen = new Set([0]), todo = [0]; while (todo.length) { const i = todo.pop(); parts.forEach((p, j) => { if (!seen.has(j) && near(parts[i], p)) { seen.add(j); todo.push(j); } }); }
  if (seen.size < parts.length * .8) return null; return { title: x.title, ...(x.at >= 0 && x.at < steps ? { at: x.at } : {}), parts };
}
/** Keeps only what is complete and safe to show. Throws when too little is left. */
export function tidy(r, c, agree) {
  const str = s => typeof s === 'string' && s.trim().length > 0, page = p => Number.isInteger(p) && p >= 1 && p <= c.to - c.from + 1 ? c.from + p - 1 : undefined, num = (v, d, m) => Number.isFinite(+v) ? Math.max(-m, Math.min(m, +v)) : d;
  const summary = (r.summary || []).filter(s => str(s.h) && str(s.t)).map(s => ({ h: s.h, t: s.t, p: page(s.p) })), cards = (r.cards || []).filter(x => str(x.q) && str(x.a)).map(x => ({ q: x.q, a: x.a })), words = (r.words || []).filter(w => str(w.w) && str(w.m)), map = {}, texts = new Set();
  const quiz = []; (r.quiz || []).forEach((q, i) => { if (!str(q.q) || !str(q.why) || texts.has(q.q.trim()) || q.o?.length !== 4 || !q.o.every(str) || new Set(q.o.map(x => x.trim())).size !== 4 || !(q.a >= 0 && q.a < 4) || (agree && agree[i] !== q.a)) return; texts.add(q.q.trim()); map[i] = quiz.length; quiz.push({ q: q.q, o: q.o, a: q.a, why: q.why, p: page(q.p), lv: Math.max(1, Math.min(3, q.lv | 0 || 2)), s: q.s >= 0 && q.s < summary.length ? q.s : 0 }); });
  if (quiz.length < 5 || summary.length < 2 || cards.length < 2) throw new Error(`too little usable content (${quiz.length} questions)`);
  const fill = (r.fill || []).filter(f => str(f.t) && f.t.split('___').length === 2 && str(f.right) && f.wrong?.filter(str).length >= 2 && !f.wrong.includes(f.right)).map(f => ({ t: f.t, o: [f.right, ...f.wrong.filter(str).slice(0, 2)], a: 0, s: f.s >= 0 && f.s < summary.length ? f.s : 0 }));
  const match = (r.match || []).filter(m => str(m.left) && str(m.right)).map(m => [m.left, m.right]), uniq = k => new Set(match.map(m => m[k])).size === match.length, items = (r.items || []).filter(i => str(i.t) && (i.bin === 0 || i.bin === 1)).map(i => [i.t, i.bin]), order = (r.order || []).filter(str);
  const scenes = (r.scenes || []).map(x => { const y = solid(x, summary.length); return y && { ...y, pic: Number.isInteger(x.pic) ? x.pic : -1 }; }).filter(Boolean).slice(0, 4), lab = r.lab && r.lab !== 'none' && LABS.includes(r.lab) ? r.lab : undefined;
  // Buttons sit on the pictures that were found while reading the pages: a 3D model where one shows the same thing, otherwise a question about that page.
  const spots = [], usedQ = new Set(), usedS = new Set(); for (const [k, x] of (r.pics || []).entries()) { const p = page(x.p), X = x.x / 1000, Y = x.y / 1000; if (!p || !(X > .03 && X < .97 && Y > .03 && Y < .97) || spots.filter(t => t.p === p).length >= 3 || spots.some(t => t.p === p && Math.hypot(t.x - X, t.y - Y) < .09)) continue; const s = scenes.findIndex((z, n) => z.pic === k && !usedS.has(n)), q = quiz.findIndex((z, n) => z.p === p && !usedQ.has(n)); if (s >= 0) usedS.add(s); else if (q >= 0) usedQ.add(q); else continue; spots.push({ p, x: +X.toFixed(3), y: +Y.toFixed(3), k: s >= 0 ? '3d' : 'q', i: s >= 0 ? s : q }); } scenes.forEach(z => delete z.pic); const acts = cleanActs(r.acts, summary.length);
  const written = (r.written || []).map(w => ({ ...(str(w.stem) ? { stem: w.stem } : {}), parts: (w.parts || []).filter(p => str(p.q) && str(p.a) && p.m > 0 && p.m <= 10).map(p => ({ q: p.q, m: p.m, a: p.a })) })).filter(w => w.parts.length);
  return { hook: str(r.hook) ? r.hook : undefined, goal: str(r.goal) ? r.goal : c.title, summary, words, cards, quiz, fill, match: match.length > 2 && uniq(0) && uniq(1) ? match.slice(0, 6) : [], ...(r.bins?.length === 2 && r.bins.every(str) && items.length > 3 && new Set(items.map(i => i[1])).size === 2 ? { sort: { bins: r.bins, items } } : {}), ...(order.length > 2 && new Set(order).size === order.length && str(r.orderTitle) ? { order: { title: r.orderTitle, items: order.slice(0, 7) } } : {}), written, think: (r.think || []).filter(str), lab, scenes, acts, spots };
}
const about = (job, c) => `the chapter "${c.title}" of the Class ${job.cls} textbook "${job.title}" used in Bangladesh`, tongue = job => job.lang === 'en' ? 'clear, simple English' : 'সহজ চলিত বাংলা (simple Bangla), addressing the student as তুমি';
const askRead = (job, c, L) => `These pages are part of ${about(job, c)}. Read them carefully, including text inside pictures and tables. For every page return p (1 = the first page given here) and facts: everything a student should learn from that page, in short plain sentences in ${L}, in your own words, at most 90 words: definitions, reasons, numbers, names, dates, steps, worked examples, what the exercises ask. For a story or poem say what happens and what it means, never copy its lines. For religious books state only what the page says, respectfully.
pics: up to 3 pictures or diagrams on that page: what = what it shows, x and y = its centre from 0 to 1000 (left to right, top to bottom). Empty when there are none. Write only what is really on the page.`;
const askCore = (job, c, L, notes) => `Below are notes from ${about(job, c)}. Turn them into an interactive lesson for a Class ${job.cls} student. Write in ${L}. Use only facts from the notes. p = the page number shown in the notes. Indexes count from 0.
hook: one curious question that makes a child want to know the answer. goal: what the student will be able to do.
summary: 4 to 7 steps in learning order; h = short heading, t = 2 to 4 short sentences, each with one idea, friendly tone${job.cls > 8 ? ' for a teenager' : ''}. words: 4 to 8 key terms exactly as they appear in your summary, with plain meanings.
cards: 6 to 10 short question and answer flashcards. fill: one per summary step where possible: t = sentence with one blank written as ___, right, two wrong, s = index of the step.
think: 2 open questions linked to the student's own home, school or village.
lab: "states" for states of matter, "molecule" for atoms and molecules, "friction" for friction, "fraction", "line" for straight-line graphs, "namta" for multiplication, "trace" for learning letters, else "none".
Maths as plain text with Unicode signs, no LaTeX.
NOTES
${notes}`;
const steps = r => (r.summary || []).map((s, i) => `${i}. ${s.h}: ${s.t}`).join('\n');
const askQuiz = (job, c, L, notes, r) => `Below are notes from ${about(job, c)} and the steps of its lesson. Write in ${L}, for a Class ${job.cls} student, using only the notes. Indexes count from 0.
quiz: 24 to 30 varied questions covering the whole chapter. 4 different options, exactly one correct, wrong options that a student might really believe. a = index of the correct option, why = one sentence, p = page number from the notes. lv: 1 recall, 2 understand, 3 apply to a new situation; about a third each. s = index of the step it belongs to. No "all of the above", no two questions the same. Work out every answer before writing it.
match: 4 to 6 pairs, each left fits one right only. bins and items: two categories and 6 to 8 things. orderTitle and order: 3 to 6 things in their one correct order (time, size, steps). Leave any of these empty when the chapter does not suit it.
written: ${job.cls > 5 ? '2 creative questions in the Bangladeshi style: a short original stem from daily life, then four parts worth 1, 2, 3 and 4 marks' : '3 short written questions, stem may be empty'}, each part with marks m and a model answer a.
Maths as plain text with Unicode signs, no LaTeX.
STEPS
${steps(r)}
NOTES
${notes}`;
const askMake = (job, c, L, pics, r) => `Below are the steps of an interactive lesson on ${about(job, c)}. Make things a Class ${job.cls} student can touch, turn and try. Write in ${L}. at = index of the step it belongs to, from 0.
scenes: THE HEART OF THE LESSON. 1 to 4 three-dimensional models. Whenever an idea can be shown as an object or a layout in space, make a model of it. By subject: science: organs, cells, plants, molecules, machines, forces with arrows, sky objects, circuits. maths: solids, blocks for counting, place value, volume or fractions, angles, shapes cut open, graphs as bars. geography and history: landforms, soil layers, a river system, a house, boat, tool or building. language and stories: the place or main objects of the story, as a small stage. ICT: the inside of a computer, a network. farming and home science: a field, tools, a balanced plate. religion: only neutral places and objects, never a prophet, deity or holy person. arts: instruments, colour solids. Empty list only if truly nothing fits.
Each model: 5 to 20 simple parts that together are recognisable and touch each other as in real life. Plan where each part sits before writing numbers. s = shape, p = [x,y,z] centre with y up, everything within -3 to 3, r = rotation in degrees, z = size: sphere [radius], ellipsoid [rx,ry,rz], box [width,height,depth], cylinder [top radius,bottom radius,height], cone [radius,height], torus or ring [radius,tube], capsule [radius,length], arrow [length]. c = #rrggbb natural colour, o = opacity (below 1 for outer layers that hide inner parts). n = part name in the lesson's language, at least 3 different names. d = one sentence on what it does or why it matters. pic = number of the book picture that shows the same thing, or -1.
acts: 2 to 4 activities, different kinds:
"story": text = a short everyday situation that needs this chapter, title = what do you do?, options = 2 or 3 choices, ok = true for the good one, say = what happens next for each choice.
"pickall": title = "tap everything that ...", options = 5 to 7 things, ok = true for 2 to 5 of them, say = why.
"tune": only when a real formula or rule connects numbers. vars = 1 to 3 sliders (id = one Latin letter, n = name, min, max, step, start, unit), out = the result (n = name, f = formula using only those ids, numbers, + - * / ^ ( ) and sqrt, unit), title = what to try, text = what to notice.
"guess": a number from the chapter worth being surprised by: title = the question, min, max, answer, unit, text = one sentence about the real answer.
BOOK PICTURES
${pics.map((x, i) => `${i}. page ${x.p}: ${x.what}`).join('\n') || '(none)'}
STEPS
${steps(r)}`;
const askCheck = (qs, notes) => `Answer these multiple-choice questions using the notes. Think each one through; if none or more than one option is correct, answer -1. Return the option index (0 to 3) for every question, in order.
${qs.map((q, i) => `${i}. ${q.q}\n${(q.o || []).map((o, k) => `   ${k}) ${o}`).join('\n')}`).join('\n')}
NOTES
${notes}`;

let made = 0, failed = 0, live = 0; const docs = new Map(), say = (job, o) => T.now(job.id, { b: job.id, t: job.title, c: job.cls, ...o });
const doc = job => { if (!docs.has(job.id)) docs.set(job.id, getPdf(job, copies).then(d => PDFDocument.load(d, { ignoreEncryption: true }).catch(e => { throw Object.assign(e, { k: 'pdf' }); }))); return docs.get(job.id); };
const open = (e, c) => !e.chapters.some(x => x.no === c.no) && !e.skip?.includes(c.no), finished = e => !!e?.toc && !e.toc.some(c => open(e, c)), today = e => e?.day?.d === day ? e.day.n : 0;
/** Reads a chapter a few pages at a time, so each request stays inside the free token limit. */
async function study(job, c, d, L) {
  const per = +(env.PAGES || 8), end = Math.min(c.to, c.from + 39), notes = [], pics = [], parts = Math.ceil((end - c.from + 1) / per), step = (st, i) => say(job, { ch: c.title, no: c.no, st, i, n: parts + 4 });
  for (let a = c.from; a <= end; a += per) { step('read', (a - c.from) / per); const b = Math.min(end, a + per - 1), { data } = await bot.ask(askRead(job, c, L), { pdf: await slice(d, a, b), schema: READ, temperature: .1, any: true }); for (const g of data.pages || []) { const p = a - c.from + g.p; if (!(g.p >= 1 && g.p <= b - a + 1) || !String(g.facts || '').trim()) continue; notes.push(`[page ${p}] ${g.facts.trim()}`); (g.pics || []).slice(0, 3).forEach(x => pics.push({ ...x, p })); } }
  if (!notes.length) throw Object.assign(new Error('nothing readable on these pages'), { k: 'pages' }); const cap = Math.floor(18000 / notes.length); return { notes: notes.map(n => n.slice(0, Math.max(300, cap))).join('\n'), pics: pics.slice(0, 40), step: (st, i) => step(st, parts + i) };
}
async function chapter(job, e, c) {
  const d = await doc(job), L = tongue(job), { notes, pics, step } = await study(job, c, d, L), core = (step('write', 0), await bot.ask(askCore(job, c, L, notes), { schema: CORE, temperature: .5 })), r = { ...core.data, pics }, q = (step('quiz', 1), await bot.ask(askQuiz(job, c, L, notes, r), { schema: QUIZ, temperature: .5 })); Object.assign(r, q.data);
  step('3d', 2); const make = askMake(job, c, L, pics, r), m = await bot.ask(make, { schema: MAKE, temperature: .4 }); Object.assign(r, m.data);
  if (!(r.scenes || []).some(x => solid(x))) try { r.scenes = (await bot.ask(make + '\nNow return ONLY the scenes and leave acts empty. Make sure neighbouring parts touch.', { schema: MAKE, temperature: .3 })).data.scenes; } catch (x) { if (x instanceof Quota) throw x; }
  step('check', 3); const v = await bot.ask(askCheck(r.quiz || [], notes), { schema: CHECK, temperature: 0, not: q.model }), p = tidy(r, { ...c, to: Math.min(c.to, c.from + 39) }, v.data.answers || []), file = String(c.no).padStart(2, '0') + '.json';
  write(`packs/${job.id}/${file}`, JSON.parse(JSON.stringify({ book: job.id, no: c.no, title: c.title, lang: job.lang, from: c.from, to: c.to, by: q.model, checkedBy: v.model, made: day, at: new Date().toISOString(), checked: true, reviewed: false, ...p }).normalize('NFC')));
  e.chapters = e.chapters.filter(x => x.no !== c.no); e.chapters.push({ no: c.no, title: c.title, from: c.from, to: c.to, file, d: day }); e.chapters.sort((a, b) => a.no - b.no); made++; T.done({ b: job.id, t: job.title, c: job.cls, ch: c.title, no: c.no, q: p.quiz.length, d3: p.scenes.length });
  console.log(`+ Class ${job.cls} ${job.title}: ${c.title} (${p.quiz.length} questions kept of ${r.quiz.length}, ${p.scenes.length} in 3D, ${p.acts.length} activities, ${p.spots.length} page buttons)`);
}
/** Problems that are nobody's fault and pass by themselves. They never count against a chapter. */
const AWAY = ['pdf', 'net', 'busy'];
/** One new chapter for one book. A chapter that fails is put aside and the next one is tried, so the book still gets its chapter today. */
async function one(job) {
  const e = index[job.id] ||= { class: job.cls, chapters: [] };
  if (!e.toc) { say(job, { st: 'toc', i: 0, n: 9 });
    const d = await doc(job), n = d.getPageCount(), read1 = Math.min(+(env.PAGES || 8) + 2, n); e.pages = n; let t;
    for (const [a, b] of [[1, read1], [read1 + 1, Math.min(read1 * 2, n)]]) { if (a > n) break; t = (await bot.ask(`These are pages ${a} to ${b} of a school textbook PDF with ${n} pages, "${job.title}", Class ${job.cls}. Find the table of contents. Return every chapter, lesson or unit with its title exactly as printed and its first and last PRINTED page numbers as ordinary digits. If only first pages are printed, end each chapter one page before the next one starts and the last at the end of the book. Leave out glossaries and prefaces. If there is no table of contents on these pages, return an empty list. firstPagePdf = position in the whole PDF (the first page shown here is ${a}) of the page whose printed number is 1; if it is not shown, work it out from the page numbers you can see.`, { pdf: await slice(d, a, b), schema: TOC, temperature: 0, any: true })).data; if (t.chapters?.length) break; }
    const off = (t.firstPagePdf || 1) - 1, toc = (t.chapters || []).map((c, i) => ({ no: i + 1, title: String(c.title).normalize('NFC'), from: c.from + off, to: Math.min(n, c.to + off) })).filter(c => c.from >= 1 && c.to >= c.from && c.from <= n);
    e.toc = toc.length ? toc : Array.from({ length: Math.ceil(n / 12) }, (_, i) => ({ no: i + 1, title: job.lang === 'en' ? `Part ${i + 1}` : `অংশ ${String(i + 1).replace(/\d/g, x => '০১২৩৪৫৬৭৮৯'[x])}`, from: i * 12 + 1, to: Math.min(n, i * 12 + 12) })); write('packs/index.json', index);
  }
  for (let go = 0; go < 3; go++) { const c = e.toc.find(c => open(e, c)); if (!c) return false;
    try { await chapter(job, e, c); e.day = { d: day, n: today(e) + 1 }; write('packs/index.json', index); return true; }
    catch (x) { if (x instanceof Quota || AWAY.includes(kindOf(x))) throw x; failed++; T.error(x, { b: job.id, t: job.title, c: job.cls, ch: c.title }); e.tries = { ...e.tries, [c.no]: (e.tries?.[c.no] || 0) + 1 }; if (e.tries[c.no] >= 2) (e.skip ||= []).push(c.no); console.log(`- ${job.title}: ${c.title}: ${x.message}`); write('packs/index.json', index); } }
  return false;
}
const report = running => { const old = read('status.json', {}), all = chosenBooks(set), done = all.filter(b => today(index[b.id])).length, whole = all.filter(b => finished(index[b.id])).length, models = { ...(old.day === day ? old.models : {}) }; for (const [m, s] of Object.entries(bot.stats)) { const base = seen[m] || { calls: 0, tokens: 0 }; models[m] = { calls: base.calls + s.calls, tokens: base.tokens + s.tokens }; }
  const chapters = all.reduce((a, b) => a + (index[b.id]?.chapters.filter(c => c.d === day).length || 0), 0), log = [...(old.log || []).filter(x => x.d !== day), { d: day, books: done, of: all.length - whole, chapters }].slice(-30);
  write('status.json', { day, at: new Date().toISOString(), running, books: all.length, done, whole, waiting: all.filter(b => !today(index[b.id]) && !finished(index[b.id])).map(b => b.id), chapters, problems: failed, models, log }); };
const before = read('status.json', {}), seen = before.day === day ? structuredClone(before.models || {}) : {};
const publish = (running, force) => { if (!force && (!made || Date.now() - live < LIVE_MS)) return; live = Date.now(); report(running); goLive(`Lessons: ${made} new`, 'data/packs', 'data/status.json'); };

// Chapters you asked to have written again come first, then every book without a chapter today, the emptiest books before the rest.
const again = Object.entries(set.redo || {}).flatMap(([k, at]) => { const [id, no] = k.split(':'), job = chosenBooks(set, { ids: [id] })[0], e = index[id], c = e?.toc?.find(c => c.no === +no) || e?.chapters.find(c => c.no === +no), old = c && read(`packs/${id}/${String(c.no).padStart(2, '0')}.json`, {}); return job && c && !(old.at >= at) ? [() => chapter(job, e, c)] : []; });
let todo = [], rounds = 0; const refill = () => { const need = EXTRA ? (rounds ? [] : jobs) : jobs.filter(j => today(index[j.id]) < set.perBook || set.more); rounds++; todo = need.filter(j => !finished(index[j.id]) && !stuck.has(j.id)).sort((a, b) => today(index[a.id]) - today(index[b.id]) || (index[a.id]?.chapters.length || 0) - (index[b.id]?.chapters.length || 0) || a.cls - b.cls); return todo.length; }, stuck = new Set(); let halt = null, busy = 0;
now = () => { const mine = jobs.filter(j => !finished(index[j.id])); return { of: mine.length, got: mine.filter(j => today(index[j.id])).length, books: jobs.length, whole: jobs.length - mine.length, queue: todo.map(j => j.id).slice(0, 400), models: bot.stats, spent: bot.spent() }; };
async function hand() { for (;;) { if (halt || made >= MAX || Date.now() > STOP) return; const f = again.shift(); let job; if (!f) { job = todo.shift(); if (!job) { if (busy) { await new Promise(k => setTimeout(k, 50)); continue; } if (!refill()) return; continue; } } busy++;
  try { if (f) { await f(); write('packs/index.json', index); } else if (!await one(job)) stuck.add(job.id); } catch (x) { if (x instanceof Quota) halt = x; else { failed++; T.error(x, job ? { b: job.id, t: job.title, c: job.cls } : {}); if (job) { stuck.add(job.id); if (!index[job.id]?.chapters.length && !index[job.id]?.toc) delete index[job.id]; } console.log(`- ${job?.title || 'redo'}: ${x.message}`); } } finally { busy--; if (job) T.clear(job.id); if (job && !todo.some(t => t.id === job.id)) docs.delete(job.id); } publish(true); } }
refill(); T.send(); await Promise.all(Array.from({ length: HANDS }, hand)); write('packs/index.json', index); report(false); if (halt) console.log('Stopped:', halt.message, '- it carries on from here next time.');
await T.end(!halt ? Date.now() > STOP && todo.length ? 'time' : 'done' : halt.k === 'quota' ? 'quota' : 'error', halt?.k); if (halt && halt.k !== 'quota') process.exitCode = 1;
const st = read('status.json'); console.log(`${made} lessons written, ${failed} problems. ${st.done} of ${st.books - st.whole} unfinished books have a new chapter today.`); if (!made && failed > 3) process.exitCode = 1;
