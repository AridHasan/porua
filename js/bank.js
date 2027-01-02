// Decides which question a student gets next, and remembers how each one went.
import { state, save, log, award, addCard, getPack, getJSON, testCounts, shiftPages, site, shuffle, L } from './core.js'; import { count } from './count.js';
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
export const lessonKey = c => `${c.src || c.book?.id || c.book}:${c.no}`;
/** All questions of a lesson, each with a steady id so progress survives new question sets. */
export const pool = (pack, meta = {}, quiz = pack.quiz) => quiz.map(q => ({ lv: 2, ...q, id: `${pack.book}:${pack.no}:${hash(q.q)}`, key: `${pack.book}:${pack.no}`, ch: pack.title, ...meta })).filter(q => !site.hideQ.includes(q.id));
/** More questions made from what a lesson already holds: its words, blanks, pairs and orders. Works for every lesson, with no AI. */
export function derive(p) {
  const T = (bn, en) => p.lang === 'en' ? en : bn, out = [], three = (l, i) => [1, 2, 3].map(k => l[(i + k) % l.length]), add = (q, o, why, lv = 1) => { if (new Set(o).size === o.length && o.length > 2) out.push({ q, o, a: 0, why, lv, made: 1 }); }, W = p.words || [], M = p.match || [];
  if (W.length > 3) W.forEach((w, i) => { add(T(`‘${w.w}’ বলতে কী বোঝায়?`, `What does “${w.w}” mean?`), [w.m, ...three(W, i).map(x => x.m)], `${w.w}: ${w.m}`); add(T(`কোন শব্দটির মানে এটি: ${w.m}`, `Which word means this: ${w.m}`), [w.w, ...three(W, i).map(x => x.w)], `${w.w}: ${w.m}`, 2); });
  (p.fill || []).forEach(f => add(T('ফাঁকা জায়গায় কী বসবে? ', 'What goes in the gap? ') + f.t.replace('___', '_____'), [f.o[f.a], ...f.o.filter((_, i) => i !== f.a)], f.t.replace('___', f.o[f.a])));
  if (M.length > 3) M.forEach((m, i) => { add(T(`‘${m[0]}’ কোনটির সঙ্গে মেলে?`, `What goes with “${m[0]}”?`), [m[1], ...three(M, i).map(x => x[1])], `${m[0]}: ${m[1]}`, 2); add(T(`‘${m[1]}’ কোনটির সঙ্গে মেলে?`, `What goes with “${m[1]}”?`), [m[0], ...three(M, i).map(x => x[0])], `${m[0]}: ${m[1]}`, 2); });
  const O = p.order; if (O?.items?.length > 2) { const l = O.items; add(`${O.title}. ${T('সবার আগে কোনটি?', 'Which comes first?')}`, l.slice(0, 4), l.join(', '), 2); add(`${O.title}. ${T('সবার শেষে কোনটি?', 'Which comes last?')}`, l.slice(-4).reverse(), l.join(', '), 2); }
  return out;
}
/** The question sets the robot wrote later for this chapter. */
export async function extraSets(src, c) { const n = (await testCounts())[c.link ? c.of : src]?.[c.link ? c.on : c.no] || 0, base = c.file.split('#')[0].replace('.json', ''); return c.file.startsWith('made:') ? [] : (await Promise.all(Array.from({ length: n }, (_, k) => getJSON(`data/packs/${src}/${base}.t${k + 1}.json`).then(t => c.link ? shiftPages(t, c.by) : t).catch(() => null)))).filter(Boolean); }
export async function poolFor(chapters) { return (await Promise.all(chapters.map(async c => { const p = await getPack(c.src, c.file), more = await extraSets(c.src, c), all = pool(p, { bookId: c.book.id, bookT: c.book.t, sub: c.book.sub, p2: !c.old }, [...p.quiz, ...more.flatMap(x => x.quiz), ...derive(p)]); return [...new Map(all.map(q => [q.id, q])).values()]; }))).flat(); }
/** Picks test questions: never seen before first, then the ones seen longest ago. Every chosen chapter gets a fair share. */
export function fresh(groups, count) {
  const at = q => state.q[q.id]?.[3] || 0, left = groups.map(g => shuffle(g).sort((a, b) => at(a) - at(b) || (a.made ? 1 : 0) - (b.made ? 1 : 0))), out = []; const total = left.reduce((a, g) => a + g.length, 0); let k = 0;
  while (out.length < Math.min(count, total)) { const news = left.some(g => g.length && !at(g[0])), g = left[k++ % left.length]; if (!g.length || (news && at(g[0]))) continue; const want = 1 + out.length % 3, near = g.slice(0, 12).findIndex(q => !at(q) === !at(g[0]) && (!g[0].made === !q.made) && (q.lv || 2) === want && (!at(g[0]) || at(q) === at(g[0]))); out.push(g.splice(Math.max(0, near), 1)[0]); }
  return { qs: out, repeats: out.filter(at).length };
}
/** Shown but skipped questions count as seen too, so they do not come straight back. */
export function sawIt(it) { const r = state.q[it.id] ||= [0, 0, 0, 0]; r[3] = Date.now(); }
const need = it => { const r = state.q[it.id]; return !r || !(r[0] + r[1]) ? 2 : !r[2] ? 3 : r[0] > 2 ? 0 : 1; }; // missed last time, then never seen, then seen
export function next(items, used, lv) {
  const left = items.filter(i => !used.has(i.id)); if (!left.length) return null;
  return left.map(i => [need(i) * 2 - Math.abs((i.lv || 2) - lv) * 1.6 + Math.random(), i]).sort((a, b) => b[0] - a[0])[0][1];
}
export function answered(it, ok, { quiet } = {}) {
  const known = !it.id.startsWith('gen:') && (state.q[it.id]?.[0] || 0) > 2; if (ok) award(known ? 2 : 5 + 5 * (it.lv || 2)); // a question already mastered is worth little
  if (!it.id.startsWith('gen:')) { const r = state.q[it.id] ||= [0, 0, 0, 0]; r[ok ? 0 : 1]++; r[2] = ok ? 1 : 0; r[3] = Date.now(); }
  else { const r = state.q[it.id] ||= [0, 0, 0, 0]; r[ok ? 0 : 1]++; r[2] = ok ? 1 : 0; r[3] = Date.now(); }
  if (!ok && !it.id.startsWith('gen:')) addCard('m:' + it.id, it.q, `${it.o[it.a]}। ${it.why}`, it.bookId || it.key?.split(':')[0] || '');
  if (/^[\w-]{3,60}:\d{1,3}:[\w-]{1,20}$/.test(it.id)) { count('qn:' + it.id); if (!ok) count('qw:' + it.id); } if (!quiet) log('quiz', 1, 0); else save();
}
/** Goes up after two right in a row, down after two wrong in a row. */
export function ladder(key) {
  let run = 0; return { get lv() { return state.lv[key] || 1; }, step(ok) { run = ok ? Math.max(1, run + 1) : Math.min(-1, run - 1); let lv = state.lv[key] || 1; if (run >= 2 && lv < 3) { lv++; run = 0; } else if (run <= -2 && lv > 1) { lv--; run = 0; } state.lv[key] = lv; save(); } };
}
export const lvName = n => [, L('সহজ', 'Easy'), L('মাঝারি', 'Medium'), L('কঠিন', 'Hard')][n];
export function accuracy(key) { let r = 0, w = 0; for (const [id, v] of Object.entries(state.q)) if (id.startsWith(key + ':')) { r += v[0]; w += v[1]; } return r + w ? { n: r + w, pc: Math.round(r / (r + w) * 100) } : null; }
