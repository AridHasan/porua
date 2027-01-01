// A new school year: which of last year's lessons still fit the new book? compare.mjs looks at the pages; where only little differs, a model says whether it matters for the lesson.
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import { PDFDocument } from 'pdf-lib'; import { S, I, A, O, E } from './ai.mjs';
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
/** Returns the contents of the new book if they can be taken over, and link(toc), which gives every unchanged chapter last year's lesson. */
export async function lastYear({ job, e, old, index, keep, dir, now, fetch, ask, say = () => {} }) {
  const was = path.join(dir, `was-${++turn}.pdf`); fs.writeFileSync(was, await fetch()); const wipe = () => fs.rmSync(was, { force: true }); let m;
  try { m = await side(dir, { now, old: was, ...(e.toc ? {} : { toc: old.toc }) }); } catch (x) { wipe(); throw x; }
  return { toc: m.toc, pages: m.map.length, async link(toc) { try {
    const pairs = []; for (const c of toc) { const o = m.map[c.from - 1], t = old.toc.find(t => t.from === o) || (toc.length === old.toc.length && old.toc.find(t => t.no === c.no && Math.abs(t.from - (o || 1e4)) < 2)), have = t && keep.find(k => k.no === t.no); if (have && !e.chapters.some(x => x.no === c.no)) pairs.push({ ...c, was: { from: have.from, to: have.to }, have }); }
    const list = [], r = pairs.length ? (await side(dir, { now, old: was, map: m.map, list: pairs.map(({ no, from, to, was }) => ({ no, from, to, was })) })).list : []; let same = 0, fresh = 0;
    for (const x of r) { const c = pairs.find(p => p.no === x.no); let fits = x.is === 'same', what = []; if (x.is === 'few') { const { data } = await ask(question(job, c, x.cuts.length), { schema: ANSWER, temperature: 0, pdf: await sheet(x.cuts) }); what = (data.places || []).filter(p => p.kind !== 'none'); fits = !what.some(p => p.kind === 'content') && (data.places || []).length >= Math.min(x.cuts.length, 1); }
      if (x.is !== 'same') list.push({ no: c.no, t: c.title, kept: fits ? 1 : 0, n: x.n || 0, ...(x.why ? { why: x.why } : {}), ...(what.length ? { what: what.sort((a, b) => (b.kind === 'content') - (a.kind === 'content')).slice(0, 4).map(p => [String(p.before).slice(0, 90), String(p.now).slice(0, 90)]) } : {}) });
      if (!fits) { fresh++; say(`  ${c.title}: changed (${{ page: 'a page is new', pages: 'it has another number of pages', order: 'its pages are arranged differently' }[x.why] || (x.n > 80 ? 'many places' : `${x.n} places`)}), gets a new lesson`); continue; }
      const h = c.have, root = h.of ? index[h.of]?.chapters.find(k => k.no === (h.on || h.no)) : null, of = root ? h.of : job.prev, from = root || h, by = c.from - from.from; same++; // a lesson that was itself shared points to where it was first written
      e.chapters.push({ ...h, no: c.no, title: c.title, from: c.from, to: c.to, of, on: from.no, by, link: 1, file: `../${of}/${from.file.split('/').pop().split('#')[0]}#${by},${c.no}` }); }
    e.chapters.sort((a, b) => a.no - b.no); e.skip = e.skip?.filter(n => !e.chapters.some(c => c.no === n)); const gone = keep.length - pairs.length; /* chapters that are no longer there, or not in any recognisable form */ return { same, new: fresh + Math.max(0, gone), list: list.slice(0, 30) }; } finally { wipe(); } } };
}
