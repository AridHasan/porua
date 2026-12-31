// The voice of the videos: Google's Gemini speech models, with the same free key that writes the lessons. Used only by the robot, never on a student's phone.
// Your own voice, or that of somebody who agreed, can be used too: make it in Google AI Studio (it asks the speaker to say the consent sentence) and write its number, voice_..., in the admin panel.
const env = process.env, BASE = env.GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta', MODELS = (env.VOICE_MODELS || 'gemini-3.8-flash-tts,gemini-3.8-flash-lite-tts').split(','), RATE = 24000, WAIT = +(env.VOICE_WAIT || 20000), sleep = ms => new Promise(k => setTimeout(k, ms)), odd = (m, k) => Object.assign(new Error(m), { k });
const STYLE = { bn: 'a warm, friendly school teacher from Bangladesh explaining something to children, clear and lively, at a calm natural pace', en: 'a warm, friendly school teacher explaining something to children, clear and lively, at a calm natural pace' };
export const canSpeak = () => !!env.GEMINI_API_KEY;
let key = (env.GEMINI_API_KEY || '').trim(); const SPARE = (env.GEMINI_API_KEY_BACKUP || '').trim();
const ask = async (path, body) => { const r = await send(path, body); if ([400, 401, 403].includes(r.status) && SPARE && key !== SPARE && /API[ _]key/i.test(await r.clone().text())) { key = SPARE; return send(path, body); } return r; }; // the backup key takes over only when Google refuses the first one
const send = (path, body) => fetch(`${BASE}/${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-goog-api-key': key || env.GEMINI_API_KEY.trim(), 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(300000) });
/** The voices to use, one book after another. Your choice first, then Google's voices from Bangladesh (a man and a woman), then two of its ordinary ones, which speak every language. */
export async function voices(chosen = [], lang = 'bn') {
  if (chosen.length) return chosen; try { const r = await ask(`voices?language_code=${lang === 'en' ? 'en-US' : 'bn-BD'}&type=prebuilt&page_size=100`); if (r.ok && lang !== 'en') { const all = (await r.json()).voices || [], man = all.find(v => v.gender === 'male'), woman = all.find(v => v.gender === 'female'), two = [man, woman].filter(Boolean).map(v => v.id); if (two.length) return two; } } catch {} return ['Charon', 'Kore'];
}
/** Sound out of the answer, as numbers between -1 and 1. */
function sound(j) { const parts = (j.steps || []).filter(s => s.type === 'model_output').flatMap(s => s.content || []).filter(c => c.type === 'audio' && c.data); if (!parts.length) throw odd('Google sent no sound', 'empty'); let b = Buffer.concat(parts.map(p => { const x = Buffer.from(p.data, 'base64'); if (x.toString('latin1', 0, 4) !== 'RIFF') return x; const at = x.indexOf('data', 12, 'latin1'); return x.subarray(at + 8); })); const a = new Float32Array(b.length >> 1); for (let i = 0; i < a.length; i++) a[i] = b.readInt16LE(i * 2) / 32768; return a; }
/** One request. Waits when Google asks for it, and takes the smaller model when the better one is busy or used up for today. */
async function say(text, voice, lang) {
  let used = 0, last; for (const model of MODELS) for (let go = 1; go <= 3; go++) {
    let r; try { r = await ask('interactions', { model, input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: STYLE[lang] || STYLE.bn }] }] }], response_format: { type: 'audio' }, generation_config: { speech_config: [{ voice }] } }); } catch (e) { last = odd(`Google's voice did not answer: ${e.message}`, 'busy'); await sleep(go * WAIT); continue; }
    if (r.ok) { try { return sound(await r.json()); } catch (e) { last = e; continue; } } const why = await r.text();
    if (r.status === 429) { last = odd('the free share of Google’s voice is used up', 'voice'); if (/PerDay/i.test(why) || go === 3) { used++; break; } await sleep(Math.max(WAIT, 1000 * +(why.match(/"retryDelay":\s*"([\d.]+)s/)?.[1] || 0))); continue; }
    if (r.status >= 500) { last = odd(`Google's voice is overloaded (${r.status})`, 'busy'); await sleep(go * WAIT); continue; }
    last = odd(`Google's voice answered ${r.status}: ${why.replace(/\s+/g, ' ').slice(0, 160)}`, 'refused'); break;
  } throw used ? odd('the free share of Google’s voice is used up', 'voice') : last;
}
/** Cuts one recording into the sentences that were asked for. It looks for the pauses, and of all pauses takes those that fit the length of the texts. */
export function cut(a, texts) {
  const n = texts.length, H = 240, L = Math.floor(a.length / H), e = new Float32Array(L); for (let i = 0; i < L; i++) { let s = 0; for (let k = 0; k < H; k++) s += a[i * H + k] ** 2; e[i] = Math.sqrt(s / H); } const loud = [...e].sort((x, y) => x - y)[Math.floor(L * .9)] || 0, low = loud * .06, gaps = []; let first = 0, end = L; while (first < L && e[first] < low) first++; while (end > first && e[end - 1] < low) end--;
  if (n > 1) { for (let i = first, s = -1; i < end; i++) { if (e[i] < low) { if (s < 0) s = i; } else if (s >= 0) { if (i - s >= 15) gaps.push({ m: (s + i) / 2, d: (i - s) / 100 }); s = -1; } } }
  const size = texts.map(t => t.length + 6), all = size.reduce((x, y) => x + y, 0), want = []; let sum = 0; for (let i = 0; i < n - 1; i++) { sum += size[i]; want.push(first + (end - first) * sum / all); } const C = [...gaps, ...want.map(m => ({ m, d: 0, made: true }))].sort((x, y) => x.m - y.m), cost = (c, w) => Math.abs(c.m - w) / 100 * .35 + (c.made ? 6 : 0) - Math.min(c.d, 1.5) * 4;
  let row = C.map(c => ({ v: n > 1 ? cost(c, want[0]) : 0, p: null, c })); for (let k = 1; k < n - 1; k++) { let best = null; row = C.map((c, i) => { if (i && row[i - 1] && (!best || row[i - 1].v < best.v)) best = row[i - 1]; return best && best.c.m < c.m ? { v: best.v + cost(c, want[k]), p: best, c } : null; }); }
  const at = []; if (n > 1) for (let x = row.filter(Boolean).sort((x, y) => x.v - y.v)[0]; x; x = x.p) at.unshift(Math.round(x.c.m)); const ends = [first, ...at, end];
  return texts.map((_, i) => { let x = ends[i], y = ends[i + 1]; while (x < y && e[x] < low) x++; while (y > x && e[y - 1] < low) y--; return a.slice(Math.max(0, (x - 5) * H), Math.min(a.length, (y + 8) * H)); });
}
/** Says all texts, long stretches at a time so that it sounds like one lesson and few requests are needed. Empty texts stay null. */
export async function speak(texts, { voice, lang = 'bn', most = 1500, tell = () => {} }) {
  const out = texts.map(() => null), groups = []; let g = [], size = 0; texts.forEach((t, i) => { if (!t) { if (size > most * .6) { groups.push(g); g = []; size = 0; } return; } if (size + t.length > most && g.length) { groups.push(g); g = []; size = 0; } g.push(i); size += t.length + 14; }); if (g.length) groups.push(g);
  for (const [k, ids] of groups.entries()) {
    const T = ids.map(i => texts[i].replace(/[<>]/g, ' ')), chars = T.reduce((s, t) => s + t.length, 0); let ok = false; for (let go = 0; go < 2 && !ok; go++) { tell(k + 1, groups.length); const a = await say(T.join('\n<long pause>\n'), voice, lang), parts = cut(a, T), sec = parts.reduce((s, p) => s + p.length, 0) / RATE, pace = chars / sec; ok = pace > 5 && pace < 30 && parts.every(p => p.length > RATE * .15); if (ok) ids.forEach((i, n) => out[i] = parts[n]); } if (!ok) throw odd('Google’s voice left something out twice', 'refused');
  }
  // The same loudness from beginning to end.
  let s = 0, n = 0; for (const p of out) if (p) for (const v of p) if (Math.abs(v) > .01) { s += v * v; n++; } const gain = Math.min(4, .11 / Math.sqrt(s / Math.max(1, n))); for (const p of out) if (p) for (let i = 0; i < p.length; i++) { const v = p[i] * gain; p[i] = Math.abs(v) < .8 ? v : Math.sign(v) * (.8 + .18 * Math.tanh((Math.abs(v) - .8) / .18)); } return out;
}
