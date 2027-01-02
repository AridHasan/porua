// A new school year: which of last year's lessons still fit the new book? compare.mjs looks at the pages; where only little differs, a model says whether it matters for the lesson.
import { partOf } from './split.mjs'; import { inOrder } from '../js/step.js'; import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import { PDFDocument } from 'pdf-lib'; import { S, I, A, B, O, E } from './ai.mjs'; import { near } from './twin.mjs';
const run = promisify(execFile), TOOL = new URL('./compare.mjs', import.meta.url).pathname; let turn = 0;
/** At most three comparisons at a time, one for each processor that the robot can spare. */
let busy = 0; const line = [];
async function side(dir, task) { if (busy >= 3) await new Promise(k => line.push(k)); else busy++; const f = path.join(dir, `cmp-${++turn}`); fs.writeFileSync(f + '.in', JSON.stringify(task)); try { await run(process.execPath, ['--max-old-space-size=3000', TOOL, f + '.in', f + '.out'], { timeout: 30 * 60000, maxBuffer: 1 << 24 }); return JSON.parse(fs.readFileSync(f + '.out', 'utf8')); } finally { fs.rmSync(f + '.in', { force: true }); fs.rmSync(f + '.out', { force: true }); const next = line.shift(); if (next) next(); else busy--; } }
const ANSWER = O({ places: A(O({ no: I, before: S, now: S, kind: E('none', 'spelling', 'small', 'content') })) });
/** The places that differ, last year's on the left, this year's on the right, each with its number. */
export async function sheet(cuts) {
  const d = await PDFDocument.create(), W = 1120, H = 1500; let p = null, y = 0; for (const [i, c] of cuts.entries()) { const k = Math.min(1, 530 / c.w, (H - 60) / c.h), w = c.w * k, h = c.h * k; if (!p || y - h - 30 < 0) { p = d.addPage([W, H]); y = H - 10; } const [a, b] = await Promise.all([c.was, c.now].map(x => d.embedPng(Buffer.from(x, 'base64')))); p.drawText(`No. ${i}   left: last year   right: this year`, { x: 10, y: y - 14, size: 13 }); p.drawImage(a, { x: 10, y: y - h - 20, width: w, height: h }); p.drawImage(b, { x: 575, y: y - h - 20, width: w, height: h }); y -= h + 34; }
  return d.save();
}
export const question = (job, c, n) => `The textbook "${job.title}" (Class ${job.cls}, Bangladesh) has a new edition. In the chapter "${c.title}" ${n} places look different. Each numbered pair shows the same place: on the left last year's book, on the right this year's. A lesson was written from last year's book. Does it still fit?
For every pair give no, before and now (the words that differ, at most 12 words each, as printed), and kind:
none = nothing differs in what is printed: spacing, line breaks, page number, year, thickness of the letters, a stain, a picture that is only clearer or moved.
spelling = only spelling or punctuation was corrected.
small = some words or one exercise were put differently, but everything a lesson from last year's book says stays right and complete.
content = something a student learns is different: another fact, number, date, name, rule, definition or answer, or a sentence, example, exercise or picture that was added or taken away.
Judge only what you can see.`;
/** NCTB often sets a whole book again: other letters, frames, colours and page breaks, but the same text. Then no two pages look alike, and the content itself has to be compared. */
export const askContent = (job, c, a, b, part = '') => `The textbook "${job.title}" (Class ${job.cls}, Bangladesh) has a new edition. Here is the chapter "${c.title}"${part}: pages 1 to ${a} are last year's book, pages ${a + 1} to ${a + b} are this year's. A lesson was written from last year's pages. Is the same still taught this year?
The new edition may simply be set again. None of this is a difference: fonts, colours, frames, decoration, page breaks, numbering of exercises or pages, the year, the place of something on the page, a picture that was drawn again or shows other objects for the same idea.
Go through both years passage by passage. In differences give only what really differs in the words or the content, each with before and now (at most 15 words each, copied as printed, empty if it is missing there) and kind:
spelling = only spelling or punctuation.
small = other wording or another example or exercise of the same sort; everything a lesson from last year's book says stays right and complete.
content = another fact, number, date, name, rule, definition or answer, or a passage, topic, poem, or kind of exercise that was added or taken away.
same = how much of last year's content is still taught, 0 to 100. Text that is cut off at the first or last page given here does not count as missing. An empty list is a good answer when nothing really differs.`;
const DIFF = O({ same: I, differences: A(O({ before: S, now: S, kind: E('spelling', 'small', 'content') })) }), SURE = O({ checked: A(O({ no: I, really: B })) });
export const askSure = (c, a, b, list) => `Pages 1 to ${a} are the chapter "${c.title}" in last year's textbook, pages ${a + 1} to ${a + b} the same chapter in this year's. Another reader says that these passages have changed. Look each one up in both years. really = true only if what a student learns is truly different: another fact, number, date, name, rule or answer, or a passage that exists in only one of the two years. false if both years say the same, if the reader misread it, or if only the wording, the look or the place differs.\n${list.map((d, i) => `${i}. last year: "${d.before || '(nothing)'}" / this year: "${d.now || '(nothing)'}"`).join('\n')}`;
/** Pages of both years in one PDF. */
async function both(was, now, [a1, a2], [b1, b2]) { const out = await PDFDocument.create(); for (const [d, x, y] of [[was, a1, a2], [now, b1, b2]]) (await out.copyPages(d, Array.from({ length: y - x + 1 }, (_, i) => x - 1 + i))).forEach(p => out.addPage(p)); return out.save(); }
export async function content(job, c, was, now, ask, most = 24) {
  const A = c.was.to - c.was.from + 1, N = c.to - c.from + 1; if (N > A * 2.2 + 2 || A > N * 2.2 + 2) return { fits: false, what: [], why: 'pages' }; const k = Math.ceil(Math.max(A, N) / most), what = []; let same = 0;
  for (let i = 0; i < k; i++) { const r = (from, n, m) => [from + Math.max(0, Math.floor(n * i / k) - m), from + Math.min(n, Math.ceil(n * (i + 1) / k) + m) - 1], x = r(c.was.from, A, k > 1 ? 1 : 0), y = r(c.from, N, 0), a = x[1] - x[0] + 1, b = y[1] - y[0] + 1, pdf = await both(was, now, x, y), o = { temperature: 0, pdf, pages: a + b };
    const q = await ask(askContent(job, c, a, b, k > 1 ? `, part ${i + 1} of ${k}` : ''), { ...o, schema: DIFF }), L = (q.data.differences || []).filter(d => (d.before || d.now) && String(d.before).trim() !== String(d.now).trim()), big = L.filter(d => d.kind === 'content').slice(0, 12); same += Math.max(0, Math.min(100, q.data.same ?? 0)) / k;
    if (big.length) { const s = (await ask(askSure(c, a, b, big), { ...o, schema: SURE, not: q.model })).data.checked || []; big.forEach((d, n) => { if (s.find(z => z.no === n)?.really === false) d.kind = 'small'; }); } what.push(...L); if (what.some(d => d.kind === 'content')) { same = same * k / (i + 1); break; } }
  return { fits: same >= 80 && !what.some(d => d.kind === 'content'), what, same: Math.round(same) };
}
/** Returns the contents of the new book if they can be taken over, and link(toc), which gives every unchanged chapter last year's lesson. */
export async function lastYear({ job, e, old, index, keep, dir, now, fetch, ask, say = () => {} }) {
  const was = path.join(dir, `was-${++turn}.pdf`); fs.writeFileSync(was, await fetch()); const wipe = () => fs.rmSync(was, { force: true }); let m;
  try { m = await side(dir, { now, old: was, ...(e.toc && e.tv ? {} : { toc: old.toc, pages: old.pages }) }); } catch (x) { wipe(); throw x; }
  return { toc: m.toc, pages: m.map.length, async link(toc) { try {
    // Which old chapter is which new one? First by the pages, then by the title, then by its number when both books have as many chapters.
    let already = 0, gone = keep.length; const pairs = [], used = new Set(), take = (c, t, seen) => { const have = t && keep.find(k => k.no === t.no); if (!have || used.has(t.no) || pairs.some(p => p.no === c.no)) return; used.add(t.no); const has = e.chapters.find(x => x.no === c.no); if (has) { if (has.link) already++; else gone--; return; } pairs.push({ ...c, was: { from: have.from, to: have.to }, have, seen }); };
    for (const c of toc) { const o = m.map[c.from - 1]; if (o) take(c, old.toc.find(t => t.from === o), true); } for (const c of toc) take(c, old.toc.find(t => near(t.title, c.title)), false); if (toc.length === old.toc.length) for (const c of toc) take(c, old.toc.find(t => t.no === c.no), false);
    const look = pairs.filter(p => p.seen), list = [], r = look.length ? (await side(dir, { now, old: was, map: m.map, list: look.map(({ no, from, to, was }) => ({ no, from, to, was })) })).list : []; let same = 0, fresh = 0, docs = null;
    for (const c of pairs) { const x = r.find(r => r.no === c.no) || { is: 'new' }; let fits = x.is === 'same', what = [], why = '', read = false;
      if (x.is === 'few') { const { data } = await ask(question(job, c, x.cuts.length), { schema: ANSWER, temperature: 0, pdf: await sheet(x.cuts) }); what = (data.places || []).filter(p => p.kind !== 'none'); fits = !what.some(p => p.kind === 'content') && (data.places || []).length > 0; }
      if (!fits) { docs ||= await Promise.all([was, now].map(f => PDFDocument.load(fs.readFileSync(f), { ignoreEncryption: true }))); const z = await content(job, c, docs[0], docs[1], ask); fits = z.fits; what = z.what; why = z.why || ''; read = true; }
      if (x.is !== 'same') list.push({ no: c.no, t: c.title, kept: fits ? 1 : 0, n: x.n || 0, ...(read ? { read: 1 } : {}), ...(why ? { why } : {}), ...(what.length ? { what: what.sort((a, b) => (b.kind === 'content') - (a.kind === 'content')).slice(0, 4).map(p => [String(p.before).replace(/\s+/g, ' ').slice(0, 90), String(p.now).replace(/\s+/g, ' ').slice(0, 90)]) } : {}) });
      if (!fits) { fresh++; say(`  ${c.title}: what is taught has changed, so it gets a new lesson`); continue; }
      const h = c.have, root = h.of ? index[h.of]?.chapters.find(k => k.no === (h.on || h.no)) : null, of = root ? h.of : job.prev, from = root || h, by = c.from - from.from; same++; // a lesson that was itself shared points to where it was first written
      const { cn, ct, pt, ps, lb, lead, stop, ...rest } = h; e.chapters.push({ ...rest, no: c.no, title: c.title, ...partOf(c), from: c.from, to: c.to, of, on: from.no, by, link: 1, file: `../${of}/${from.file.split('/').pop().split('#')[0]}#${by},${c.no}` }); }
    e.chapters.sort(inOrder); e.skip = e.skip?.filter(n => !e.chapters.some(c => c.no === n)); gone -= pairs.length + already; /* chapters that are no longer there, or not in any recognisable form */ return { same: same + already, new: fresh + Math.max(0, gone), list: list.slice(0, 30) }; } finally { wipe(); } } };
}
