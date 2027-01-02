// The natural voice of the videos: Google's Gemini speech models, with the same free key that writes the lessons. Used only by the robot, never on a student's phone.
// The speech model sounds best, but its free share is small (people report 10 requests a day for each of the two models, 3 a minute), so a whole video is spoken in ONE request and then cut into its sentences.
// When that share is used up, the Live model (tools/live-voice.mjs) goes on with the same voices.
// Your paid keys speak too, each as a voice of its own next to the free key, so several lessons are recorded at the same time.
import { speakLive } from './live-voice.mjs'; import { PAID, markOf } from './ai.mjs';
const env = process.env, BASE = () => env.GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta', MODELS = (env.VOICE_MODELS || 'gemini-3.8-flash-tts,gemini-3.8-flash-lite-tts').split(','), RATE = 24000, SPACE = +(env.VOICE_WAIT || 21000), sleep = ms => new Promise(k => setTimeout(k, ms)), odd = (m, k) => Object.assign(new Error(m), { k });
/** How the teacher speaks, by class: playful with the little ones, calm and exact with the big ones. */
const style = (lang, cls) => `${cls <= 3 ? 'a gentle, cheerful primary school teacher talking to small children, playful and encouraging, slowly and very clearly' : cls <= 5 ? 'a warm, cheerful school teacher talking to children, lively and encouraging, clearly and at a calm pace' : cls <= 8 ? 'a friendly, lively school teacher talking to her or his class, curious and clear, at a natural pace' : 'a respected, friendly teacher of older students, calm, clear and confident, at a natural pace'}, really teaching and not reading aloud, stressing the important words, with the voice rising at questions${lang === 'en' ? '' : ', in the standard Bangla spoken in Dhaka'}`;
export const canSpeak = () => !!env.GEMINI_API_KEY;
/** Google counts a day from midnight in California. */
export const googleDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
/** Everybody who can speak: the free key first, then each paid key. never = marks of keys that Google called free. */
const MAIN = { n: 0, last: 0 }; export const mouths = (pay, never = []) => [MAIN, ...(pay ? PAID : []).map((k, i) => ({ n: i + 1, key: k, mark: markOf(k), last: 0, share: {} })).filter(m => !never.includes(m.mark))];
let key = ''; const SPARE = (env.GEMINI_API_KEY_BACKUP || '').trim();
const send = (path, body, m = MAIN) => fetch(`${BASE()}/${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-goog-api-key': m.key || (key ||= env.GEMINI_API_KEY.trim()), 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(+(env.VOICE_TIMEOUT || 280000)) });
const ask = async (path, body, m = MAIN) => { const r = await send(path, body, m); if (!m.key && [400, 401, 403].includes(r.status) && SPARE && key !== SPARE && /API[ _]key/i.test(await r.clone().text())) { key = SPARE; return send(path, body); } return r; }; // the backup key takes over only when Google refuses the first one
/** Google's own voices from Bangladesh, men and women in turn. Empty when it has none. Costs nothing of the daily share. */
export async function library(n = 6) { try { const r = await ask('voices?language_code=bn-BD&type=prebuilt&page_size=200'); if (!r.ok) return []; const all = (await r.json()).voices || [], of = g => all.filter(v => v.gender === g), m = of('male'), w = of('female'), out = []; for (let i = 0; out.length < n && (m[i] || w[i]); i++) out.push(...[m[i], w[i]].filter(Boolean)); return out.slice(0, n).map(v => ({ id: v.id, name: v.display_name || v.id })); } catch { return []; } }
/** Ordinary Gemini voices that suit a teacher (Google calls them friendly, warm, informative, gentle, clear, knowledgeable). They speak every language. */
export const PLAIN = ['Sulafat', 'Achird', 'Charon', 'Vindemiatrix', 'Iapetus', 'Sadaltager'].map(id => ({ id, name: id }));
/** The voices to use, one book after another: yours, else the one that got the best marks, else Sulafat. */
export async function voices(chosen = [], lang = 'bn', best = []) { if (chosen.length) return chosen; return [best[0] || PLAIN[0].id]; }
/** Sound out of the answer, as numbers between -1 and 1. */
function sound(j) { const parts = (j.steps || []).filter(s => s.type === 'model_output').flatMap(s => s.content || []).filter(c => c.type === 'audio' && c.data); if (!parts.length) throw odd('Google sent no sound', 'empty'); const b = Buffer.concat(parts.map(p => { const x = Buffer.from(p.data, 'base64'); return x.toString('latin1', 0, 4) !== 'RIFF' ? x : x.subarray(x.indexOf('data', 12, 'latin1') + 8); })), a = new Float32Array(b.length >> 1); for (let i = 0; i < a.length; i++) a[i] = b.readInt16LE(i * 2) / 32768; return a; }
/** One request, counted in `share` = { d, n: { model: requests today }, out: { model: 1 } }. The better model first, then the smaller one. */
async function say(text, voice, lang, share, cls, m = MAIN) { const space = m.key ? +(env.VOICE_PAID_WAIT || 7000) : SPACE;
  if (share.d !== googleDay()) Object.assign(share, { d: googleDay(), n: {}, out: {} }); let why;
  for (const model of MODELS) for (let go = 1; go <= 2 && !share.out[model]; go++) {
    const wait = m.last + space - Date.now(); if (wait > 0) await sleep(wait); m.last = Date.now(); share.n[model] = (share.n[model] || 0) + 1; let r, t;
    try { r = await ask('interactions', { model, input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: style(lang, cls) }] }] }], response_format: { type: 'audio' }, generation_config: { speech_config: [{ voice }] } }, m); if (r.ok) return sound(await r.json()); t = await r.text(); }
    catch (e) { why = e.k ? e : odd(`Google's voice did not answer: ${e.message}`, 'busy'); if (!e.k && !m.key && share.n[model] > 10) share.out[model] = 1; continue; } // past its free share this model is known to stay silent instead of saying so
    if (m.key && /FreeTier/i.test(t)) throw odd('Google says this key is on the free tier', 'free'); if (r.status === 402) throw odd('the credit of this key is used up', 'voice');
    if (r.status === 429) { why = odd('the free share of Google’s voice is used up', 'voice'); if (/PerDay/i.test(t) || go === 2) share.out[model] = 1; else await sleep(space * 2); continue; }
    if (r.status >= 500) { why = odd(`Google's voice is overloaded (${r.status})`, 'busy'); continue; }
    why = odd(`Google's voice answered ${r.status}: ${t.replace(/\s+/g, ' ').slice(0, 160)}`, 'refused'); break;
  } throw MODELS.every(m => share.out[m]) ? odd('the free share of Google’s voice is used up', 'voice') : why;
}
/** Cuts one recording into the sentences that were asked for. It looks for the pauses, and of all pauses takes those that fit the length of the texts. */
export function cut(a, texts) {
  const n = texts.length, H = 240, L = Math.floor(a.length / H), e = new Float32Array(L); for (let i = 0; i < L; i++) { let s = 0; for (let k = 0; k < H; k++) s += a[i * H + k] ** 2; e[i] = Math.sqrt(s / H); } const loud = [...e].sort((x, y) => x - y)[Math.floor(L * .9)] || 0, low = loud * .06, gaps = []; let first = 0, end = L; while (first < L && e[first] < low) first++; while (end > first && e[end - 1] < low) end--;
  if (n > 1) { for (let i = first, s = -1; i < end; i++) { if (e[i] < low) { if (s < 0) s = i; } else if (s >= 0) { if (i - s >= 15) gaps.push({ m: (s + i) / 2, d: (i - s) / 100 }); s = -1; } } }
  // Where each sentence should end is reckoned from the speaking time only, because the pauses between sentences are not all equally long.
  const size = texts.map(t => t.length + 6), all = size.reduce((x, y) => x + y, 0), want = []; let sum = 0; for (let i = 0; i < n - 1; i++) { sum += size[i]; want.push(first + (end - first) * sum / all); } const C = [...gaps, ...want.map(m => ({ m, d: 0, made: true }))].sort((x, y) => x.m - y.m), cost = c => (c.made ? 6 : 0) - Math.min(c.d, 1.5) * 4, per = (end - first) / all, step = (from, c, k) => cost(c) + Math.abs(c.m - from - size[k] * per) / (size[k] * per + 40) * 1.6;
  // The best way through: every sentence gets a stretch of about its own length, cut at the longest pauses.
  let row = C.map((c, i) => n > 1 ? { v: step(first, c, 0), p: null, c, i } : null); const W = 260; for (let k = 1; k < n - 1; k++) { const old = row; row = C.map((c, i) => { let b = null; for (let j = i - 1; j >= Math.max(0, i - W); j--) { const o = old[j]; if (!o || o.c.m >= c.m - 8) continue; const v = o.v + step(o.c.m, c, k); if (!b || v < b.v) b = { v, p: o, c, i }; } return b; }); }
  const at = []; if (n > 1) for (let x = row.filter(Boolean).map(x => ({ x, v: x.v + Math.abs(end - x.c.m - size[n - 1] * per) / (size[n - 1] * per + 40) * 1.6 })).sort((x, y) => x.v - y.v)[0]?.x; x; x = x.p) at.unshift(Math.round(x.c.m)); const ends = [first, ...at, end];
  return texts.map((_, i) => { let x = ends[i], y = ends[i + 1]; while (x < y && e[x] < low) x++; while (y > x && e[y - 1] < low) y--; return a.slice(Math.max(0, (x - 5) * H), Math.min(a.length, (y + 8) * H)); });
}
const smooth = out => { // the same loudness from beginning to end
  let s = 0, n = 0; for (const p of out) if (p) for (const v of p) if (Math.abs(v) > .01) { s += v * v; n++; } const gain = Math.min(4, .11 / Math.sqrt(s / Math.max(1, n))); for (const p of out) if (p) for (let i = 0; i < p.length; i++) { const v = p[i] * gain; p[i] = Math.abs(v) < .8 ? v : Math.sign(v) * (.8 + .18 * Math.tanh((Math.abs(v) - .8) / .18)); } return out; };
/** With the speech model, all texts in one go: it sounds like one lesson and needs one request. */
async function speakStudio(texts, { voice, lang, most, share, cls, mouth }) {
  const out = texts.map(() => null), groups = []; let g = [], size = 0; texts.forEach((t, i) => { if (!t) return; if (size + t.length > most && g.length) { groups.push(g); g = []; size = 0; } g.push(i); size += t.length; }); if (g.length) groups.push(g);
  for (const ids of groups) {
    const T = ids.map(i => texts[i].replace(/[<>]/g, ' ')), chars = T.reduce((s, t) => s + t.length, 0), parts = cut(await say(T.join('\n<long pause>\n'), voice, lang, share, cls, mouth), T), sec = parts.reduce((s, p) => s + p.length, 0) / RATE, pace = chars / sec, off = parts.filter((p, n) => { const x = p.length / RATE / ((T[n].length + 4) / pace); return x < .35 || x > 3; }).length;
    if (!(pace > 5 && pace < 30 && off <= Math.max(1, T.length * .08))) throw odd('Google’s voice left something out', 'unclear'); ids.forEach((i, n) => out[i] = parts[n]); } return out;
}
/** Says all texts naturally: with the speech model while its small daily share lasts, otherwise with the Live model, which has the same voices. Empty texts stay null. `how` hears which one it was. */
export async function speak(texts, { voice, lang = 'bn', most = 6800, share = {}, cls = 6, how = () => {}, mouth = MAIN }) { if (mouth.key) share = mouth.share;
  let first; try { const out = await speakStudio(texts, { voice, lang, most, share, cls, mouth }); how('studio'); return smooth(out); } catch (e) { first = e; }
  if (first.k === 'free') throw first; if (env.LIVE_VOICE === '0' || /^voice/.test(voice)) throw first; // voices made in AI Studio exist only for the speech model
  try { const out = await speakLive(texts, { voice, style: style(lang, cls), key: mouth.key || (key ||= env.GEMINI_API_KEY.trim()), cut }); how('live'); return smooth(out); } catch (e) { throw e.k === 'voice' && first.k !== 'voice' ? first : e; }
}
/** Sound as a WAV file. */
const wav = a => { const b = Buffer.alloc(44 + a.length * 2); b.write('RIFF'); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40); for (let i = 0; i < a.length; i++) b.writeInt16LE(Math.max(-1, Math.min(1, a[i])) * 32767 | 0, 44 + i * 2); return b; };
/** One model listens to all candidates side by side and gives marks. Returns [{ no, natural, accent, clear, teacher, all }] with the marks out of 10, or null. */
export async function listen(sounds, text, models) {
  const I = { type: 'INTEGER' }, parts = sounds.flatMap((a, i) => [{ text: `Recording ${i}` }, { inline_data: { mime_type: 'audio/wav', data: wav(a).toString('base64') } }]), prompt = `These ${sounds.length} recordings are candidates for the voice of a teacher in lesson videos for school children in Bangladesh. All read the same text:\n${text}\nListen to each and give strict marks from 0 to 10, using the whole range so that the best stands out. natural: does it sound like a living person talking, not a machine or a flat reading? accent: 10 = standard Bangla as spoken in Bangladesh (Dhaka), low marks for a Kolkata / West Bengal or a foreign accent. clear: is every word pronounced correctly and easy to follow for a child? teacher: warm, lively, holds attention, stresses the right words. no = the number of the recording.`;
  for (const model of models.filter(m => m.startsWith('gemini') && !/decision/.test(m))) try { const r = await ask(`models/${model}:generateContent`, { contents: [{ parts: [...parts, { text: prompt }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: { type: 'ARRAY', items: { type: 'OBJECT', properties: { no: I, natural: I, accent: I, clear: I, teacher: I }, required: ['no', 'natural', 'accent', 'clear', 'teacher'] } } } }); if (!r.ok) continue; const j = await r.json(), l = JSON.parse(j.candidates[0].content.parts.filter(p => !p.thought).map(p => p.text || '').join('')).filter(x => sounds[x.no]); if (new Set(l.map(x => x.no)).size < sounds.length) continue; return l.map(x => ({ ...x, all: Math.round((x.natural * 3 + x.accent * 3 + x.clear * 2 + x.teacher * 2) * 1) })); } catch {} return null;
}
