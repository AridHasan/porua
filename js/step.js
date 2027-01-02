// One step of a lesson: heading, explanation, example, common mistake, line to remember and one picture made of words.
// Shared by the app and the robot, so whatever the robot keeps can always be drawn.
/** Which way of teaching a lesson was written in. Raise it when the instructions in tools/teach.mjs get better: every lesson with a lower number is written again, a few in each run. */
export const TEACH = 2;
/** Marks a lesson needs. Below this it is written again another day. */
export const PASS = 75;
/** Marks the robot aims for. A lesson below it, or with things left out, is written again up to twice, and the better version stays. */
export const GOAL = 85, TRIES = 2, FEW = 3;
/** Good enough for good: it reached the goal, or it was tried often enough and passes. Only such a lesson gets a video and moves on to next year's book. */
export const settled = (c, goal = GOAL) => !!c && (c.score ?? 0) >= PASS && ((c.score ?? 0) >= goal && (c.miss || 0) <= FEW || (c.again || 0) >= TRIES);
const str = s => typeof s === 'string' && s.trim().length > 0, tidy = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n), num = s => { const m = String(s).replace(/[০-৯]/g, d => d.charCodeAt(0) - 0x9e6).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/); return m ? +m[0] : NaN; };
/** kind → [least and most rows, which columns are needed, longest text in each column] */
export const SHOWS = { flow: [3, 6, 'a', [44, 90, 0]], cycle: [3, 6, 'a', [40, 80, 0]], compare: [2, 6, 'abc', [36, 90, 90]], tree: [2, 6, 'a', [40, 110, 0]], time: [2, 7, 'ab', [30, 110, 0]], sum: [2, 9, 'a', [90, 90, 0]], bars: [2, 7, 'ab', [36, 30, 0]], formula: [2, 6, 'ab', [16, 70, 30]], parts: [2, 9, 'ab', [44, 60, 0]] };
/** Keeps a picture only when it is complete. Returns null otherwise. */
export function cleanShow(x) {
  const k = SHOWS[x?.k]; if (!k || !str(x.title)) return null; const [lo, hi, need, max] = k, A = (x.a || []).map(s => tidy(s, 200)), B = (x.b || []).map(s => tidy(s, 200)), C = (x.c || []).map(s => tidy(s, 200)), col = { a: A, b: B, c: C }; let rows = A.map((_, i) => [A[i], B[i] || '', C[i] || '']).filter(r => r[0]);
  if (rows.some(r => ['a', 'b', 'c'].some((c, i) => need.includes(c) && !r[i]))) rows = rows.filter(r => ['a', 'b', 'c'].every((c, i) => !need.includes(c) || r[i])); if (rows.length < lo) return null; rows = rows.slice(0, hi); if (rows.some(r => r.some((s, i) => max[i] && s.length > max[i] * 1.6))) return null;
  const title = tidy(x.title, 120), o = { k: x.k, title, a: rows.map(r => r[0]) }; if (rows.some(r => r[1])) o.b = rows.map(r => r[1]); if (rows.some(r => r[2]) && max[2]) o.c = rows.map(r => r[2]);
  if (x.k === 'compare') { const t = title.split('|').map(s => s.trim()); if (t.length !== 2 || !t.every(Boolean)) return null; } if (x.k === 'bars' && (rows.some(r => !(num(r[1]) >= 0)) || !rows.some(r => num(r[1]) > 0))) return null; if (new Set(o.a).size < o.a.length && x.k !== 'sum' && x.k !== 'parts' && x.k !== 'time') return null; return o;
}
export const value = num;
/** The extras of a step that are good enough to show. */
export function extras(s) {
  const o = {}, show = cleanShow(s.show), t = tidy(s.t, 4000); if (str(s.ex) && s.ex.trim().length > 12 && !t.includes(tidy(s.ex, 400))) o.ex = s.ex.trim(); if (str(s.slip) && s.slip.trim().length > 12) o.slip = s.slip.trim(); if (str(s.key) && s.key.trim().length > 5 && s.key.trim().length < 170) o.key = s.key.trim(); if (show) o.show = show; return o;
}
/** Everything a step says, for reading aloud and for the tutor. */
export const words = (s, lang = 'bn') => { const T = (b, e) => lang === 'en' ? e : b; return [s.t, s.show && `${s.show.title.replace('|', T(' ও ', ' and '))}: ${s.show.a.map((a, i) => [a, s.show.b?.[i], s.show.c?.[i]].filter(Boolean).join(', ')).join('; ')}`, s.ex && `${T('উদাহরণ', 'Example')}: ${s.ex}`, s.slip && `${T('ভুল হয়', 'Common mistake')}: ${s.slip}`, s.key && `${T('মনে রেখো', 'Remember')}: ${s.key}`].filter(Boolean).join('\n'); };
/** The number of a lesson as people see it: 3, or 3.2 for the second lesson of a long chapter. */
export const noOf = c => c.lb || c.no;
/** Lessons in the order of the book. */
export const inOrder = (a, b) => (a.cn || a.no) - (b.cn || b.no) || (a.pt || 0) - (b.pt || 0);
/** Under its number 3.2 a lesson needs only its topic, not the chapter's name as well. */
export const shortOf = c => { const t = c.ct && c.title.startsWith(c.ct + ': ') ? c.title.slice(c.ct.length + 2) : ''; return t && !/^(পর্ব|Part) /.test(t) ? t : c.title; };
