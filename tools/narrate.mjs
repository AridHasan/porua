// Gives finished lessons a natural voice (tools/speak.mjs) and keeps it as a small sound file in data/said/. The app plays it in the lesson's video and behind the Listen button, and the YouTube video uses the same recording.
import fs from 'node:fs'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { ROOT, read, write, chosenBooks, allBooks } from './lib.mjs'; import { speak, voices, library, canSpeak, PLAIN } from './speak.mjs'; import { reels, script, tally } from '../js/film.js'; import { readyScenes } from '../js/scenes.js';
const RATE = 24000, GAP = .28, MB = +(process.env.VOICE_MB || 380), LIST = 'said/index.json', at = f => fileURLToPath(new URL('said/' + f, ROOT)), keyOf = (id, no) => `${id}:${no}`;
export const saidList = () => { const N = read(LIST, {}); N.made ||= {}; N.cast ||= {}; N.share ||= {}; return N; };
const keep = N => { N.at = new Date().toISOString(); write(LIST, N); };
/** Puts the sentences one after another into one file. t = where each one begins and how long it lasts, in seconds. */
export function pack(parts, file) {
  let n = 0; const t = parts.map(p => { if (!p) return null; const x = [+(n / RATE).toFixed(2), +(p.length / RATE).toFixed(2)]; n += p.length + Math.round(GAP * RATE); return x; }), all = Buffer.alloc(n * 2); parts.forEach((p, i) => { if (p) { const from = Math.round(t[i][0] * RATE); for (let k = 0; k < p.length && from + k < n; k++) all.writeInt16LE(Math.max(-1, Math.min(1, p[k])) * 32767 | 0, (from + k) * 2); } });
  fs.mkdirSync(file.replace(/[^/\\]*$/, ''), { recursive: true }); const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '32k', '-movflags', '+faststart', file], { input: all }); if (r.status) throw new Error('ffmpeg: ' + String(r.stderr || r.error).slice(-200)); return t;
}
/** The same recording as sound data, one piece for each sentence. */
export function unpack(r) { const x = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', at(r.f), '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-'], { maxBuffer: 3e8 }); if (x.status) throw new Error('ffmpeg could not read ' + r.f); const a = new Float32Array(x.stdout.buffer.slice(x.stdout.byteOffset, x.stdout.byteOffset + (x.stdout.length & ~3))); return r.t.map(q => q && a.slice(Math.round(q[0] * RATE), Math.round((q[0] + q[1]) * RATE))); }
const size = () => { let s = 0; const walk = d => { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) e.isDirectory() ? walk(d + '/' + e.name) : s += fs.statSync(d + '/' + e.name).size; }; walk(at('')); return s / 1e6; };
/** A recording fits a lesson as long as the lesson says the same. */
export const fits = (m, p) => !!m && reels(p).every((_, i) => m.r[i]?.h === tally(script(p, i)));
export async function narrate(set, { end, best = 85, say = console.log } = {}) {
  const N = saidList(), stop = (state, m) => { N.state = state; if (m) N.say = m.slice(0, 240); else delete N.say; keep(N); say(`Voices: ${state}${m ? `. ${m}` : ''}`); return N; }, want = set.tube?.voices || []; if (want[0] === 'own') return stop('own'); if (!canSpeak()) return stop('nokey');
  const idx = read('packs/index.json', {}), mine = chosenBooks(set), books = [...mine, ...allBooks({ earlier: true }).filter(b => !mine.some(x => x.id === b.id))], cast = {}, jobs = [[], [], []]; let turn = Object.keys(N.cast).length, bad = 0;
  const voiceOf = async (b, lang) => { const L = cast[lang] ||= await voices(want, lang); return L.includes(N.cast[b.id]) ? N.cast[b.id] : N.cast[b.id] = L[turn++ % L.length]; };
  for (const [rank, b] of books.entries()) { let have = (idx[b.id]?.chapters || []).filter(c => N.made[keyOf(b.id, c.no)]).length; for (const c of idx[b.id]?.chapters || []) { const k = keyOf(b.id, c.no); if (c.of || set.hide?.includes(k) || (c.score ?? 0) < best) continue; let p; try { p = await readyScenes(read(`packs/${b.id}/${c.file}`)); } catch { continue; } if ((p.at || '') < ([set.renew?.all, set.renew?.[b.id]].filter(Boolean).sort().at(-1) || '')) continue; /* about to be written again: do not spend the voice on the old text */ const m = N.made[k], ok = fits(m, p), old = ok && want.length && !want.includes(m.v); if (ok && !old) continue; jobs[old ? 2 : m ? 1 : 0].push({ b, c, p, k, far: rank < mine.length ? 0 : 1, turn: have++ }); } }
  for (const l of jobs) l.sort((x, y) => x.far - y.far || x.turn - y.turn); const todo = jobs.flat(); N.waiting = todo.length; say(`${todo.length} lessons still need a natural voice.`); let made = 0;
  for (const { b, c, p, k } of todo) {
    if (Date.now() > end) return stop('time'); if (size() > MB) return stop('full', `The recordings have reached ${MB} MB, about as much as the site can hold.`); const lang = p.lang || 'bn', voice = await voiceOf(b, lang), old = N.made[k], r = [];
    try { for (let i = 0; i < reels(p).length; i++) { const B = script(p, i), h = tally(B), parts = await speak(B.map(x => x.say), { voice, lang, share: N.share }), f = `${b.id}/${c.no}-${i + 1}-${h}-${voice.replace(/\W/g, '').slice(-12)}.m4a`; r.push({ f, h, t: pack(parts, at(f)) }); keep(N); } }
    catch (e) { for (const x of r) if (!old?.r.some(o => o.f === x.f)) fs.rmSync(at(x.f), { force: true }); if (e.k === 'voice') return stop('limit', 'Google’s free voice is used up for today. The rest follows on the next days.'); say(`  ${b.title}, chapter ${c.no}: ${e.message}`); if (++bad >= 3) return stop('error', e.message); keep(N); continue; }
    N.made[k] = { v: voice, r }; for (const x of old?.r || []) if (!r.some(o => o.f === x.f)) fs.rmSync(at(x.f), { force: true }); bad = 0; made++; N.waiting--; keep(N); say(`  ${b.title}, chapter ${c.no}: spoken by ${voice}`);
  } return stop('ok');
}
const LINE = 'কেমন আছ? আজ আমরা জানব, দিন আর রাত কেন হয়। পৃথিবী লাটিমের মতো নিজে নিজে ঘোরে। যে পাশে সূর্যের আলো পড়ে, সেখানে দিন, আর উল্টো পাশে রাত। মজার না?';
/** Lets you hear voices before you choose: the same Bangla sentences by up to six of them. */
export async function samples(say = console.log) {
  const N = saidList(), L = [...await library(6), ...PLAIN].slice(0, 6), out = []; for (const v of L) { const old = N.samples?.find(x => x.id === v.id); if (old && fs.existsSync(at(old.f))) { out.push(old); continue; } try { const f = `try/${v.id.replace(/\W/g, '').slice(-24)}.m4a`; pack(await speak([LINE], { voice: v.id, share: N.share }), at(f)); out.push({ ...v, f }); say(`  ${v.name} is ready to be heard`); } catch (e) { say(`  ${v.name}: ${e.message}`); if (e.k === 'voice') { N.state = 'limit'; break; } } }
  if (out.length) N.samples = out; keep(N); return N;
}
