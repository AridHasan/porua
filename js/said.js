// Lessons that the robot has given a natural voice (tools/narrate.mjs). A recording is only used while the lesson still says exactly the same.
import { getJSON } from './core.js'; import { config } from './config.js'; import { script, reels, tally } from './film.js';
let last = null;
/** The recordings of a lesson, or null. keys: 'bookId:chapter', also that of the book it shares the lesson with. */
export async function saidFor(keys, p) {
  const m = await getJSON('data/said/index.json').then(j => keys.map(k => j.made?.[k]).find(Boolean), () => null); if (!m) return null; const parts = reels(p), B = parts.map((_, i) => script(p, i)); if (!B.every((b, i) => m.r[i]?.h === tally(b) && m.r[i].t.length === b.length)) return null;
  return { reel: i => m.r[i], /** the pieces that belong to step s: its title, sentences, example, mistake and the line to remember */ step(s) { const i = parts.findIndex(([a, b]) => s >= a && s < b), at = B[i].map((b, n) => b.s === s && ['head', 'say', 'ex', 'slip', 'key'].includes(b.k) ? n : -1).filter(n => n >= 0); return { r: m.r[i], cuts: at.map(n => m.r[i].t[n]) }; } };
}
/** Gets a recording and turns it into sound. The last one stays at hand. */
export const load = r => ctx => { if (last?.f !== r.f) { const p = fetch(r.rel ? `${config.workerUrl.replace(/\/$/, '')}/said/${r.rel}/s.${r.f.replace('/', '.')}` /* most recordings lie in GitHub's releases and come through the Worker */ : 'data/said/' + r.f).then(x => { if (!x.ok) throw new Error(x.status); return x.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)); last = { f: r.f, p }; p.catch(() => { if (last?.p === p) last = null; }); } return last.p; };
