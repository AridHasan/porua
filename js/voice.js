// Reads aloud. Bangla: Porua's own voice (voice/), made on the phone itself, kept after one download, the same on every phone. English: the voice built into the phone.
import { L, num, site } from './core.js'; import { words, sounds, ids, phrases, learn, whole } from './say.js'; import { spoken } from './tongue.js';
const y = window.speechSynthesis, KEY = 'porua.voice', OWN = typeof WebAssembly === 'object' && typeof Worker === 'function' && !!(window.AudioContext || window.webkitAudioContext); let now = 0;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, opt = { slow: 0, ...read() }, keep = () => { try { localStorage.setItem(KEY, JSON.stringify(opt)); } catch {} };
/** The voices a student can choose from, all men from Bangladesh, the clearest first: number in the voice file (see voice/README.md), natural pace, and how much bass, middle and brightness (dB) bring the voice to the tone of real speech. */
export const WHO = [[2, .86, -3, 0, 5], [1, .76, 0, 0, 4.5], [3, .81, -1.5, 2.5, 6], [5, .8, -3, 3, 6], [4, .84, -1.5, 2.5, 6], [0, .92, -3.5, 2.5, 2.5]], SLOW = 1.35;
if (opt.set !== 6 || !WHO[opt.who]) Object.assign(opt, { who: 0, set: 6 }); // the speakers changed
let W = null, ctx = null, state = '', broken = false, later = null, waiting = new Map(), no = 0, idle = 0, playing = [], bar = null, again = null, refused = false, told = null, pick = false, tone = null;

// ---------- the bar at the bottom while it reads ----------
const stop = () => { quiet(); };
function show(text, pct, plain) {
  if (!bar) { bar = document.createElement('div'); bar.id = 'vbar'; bar.setAttribute('role', 'status'); document.body.append(bar); }
  bar.innerHTML = `<div class="vt"><span>${text}</span>${pct === undefined ? '' : `<i style="--p:${pct}%"></i>`}</div>${plain ? '' : `<button data-w aria-expanded="${pick}">${L('কণ্ঠ', 'Voice')} ${num(opt.who + 1)}</button><button data-s aria-pressed="${!!opt.slow}">${L('ধীরে', 'Slow')}</button>`}<button data-x aria-label="${L('থামাও', 'Stop')}">✕</button>${pick && !plain ? `<div class="vp" role="group" aria-label="${L('কণ্ঠ বাছো', 'Choose a voice')}">${WHO.map((_, i) => `<button data-v="${i}" aria-pressed="${i === opt.who}">${num(i + 1)}</button>`).join('')}</div>` : ''}`; bar.hidden = false;
  bar.querySelector('[data-x]').onclick = stop; if (!plain) bar.querySelector('[data-w]').onclick = () => { pick = !pick; show(text, pct); }; bar.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { opt.who = +b.dataset.v; keep(); again?.(); }); if (!plain) bar.querySelector('[data-s]').onclick = () => { opt.slow = opt.slow ? 0 : 1; keep(); again?.(); };
}
const hide = () => { if (bar) bar.hidden = true; };
/** The voice comes out dull and a little boomy. This brings it to the tone of a person speaking, and evens out loud and soft. */
export function shape(ctx, who, out = ctx.destination) {
  const f = (type, frequency, gain, Q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = frequency; if (gain !== null) b.gain.value = gain; if (Q) b.Q.value = Q; return b; }, [, , low, mid, high] = WHO[who], c = ctx.createDynamicsCompressor(), g = ctx.createGain();
  Object.entries({ threshold: -20, knee: 12, ratio: 2.5, attack: .004, release: .16 }).forEach(([k, v]) => { c[k].value = v; }); g.gain.value = .8; const all = [f('highpass', 70, null, .7), f('lowshelf', 190, low), f('peaking', 3300, mid, .8), f('highshelf', 4300, high), c, g]; all.reduce((a, b) => (a.connect(b), b)); g.connect(out); return all[0];
}
/** Asks once before the voice is fetched, because it costs data. */
function askFirst() {
  return new Promise(k => { const d = document.createElement('dialog'); d.className = 'vask'; d.innerHTML = `<h2>${L('পড়ুয়ার বাংলা কণ্ঠ', 'Porua’s Bangla voice')}</h2><p>${L(`একবার নামাতে হবে, প্রায় ${num(33)} MB। এরপর ইন্টারনেট ছাড়াই পড়ে শোনাবে।`, 'It has to be downloaded once, about 33 MB. After that it reads without internet.')}</p><div class="row wrap"><button class="btn" data-y>${L('নামাও', 'Download')}</button><button class="btn quiet" data-n>${L('এখন না', 'Not now')}</button></div>`;
    document.body.append(d); const end = v => { d.close(); d.remove(); k(v); }; d.querySelector('[data-y]').onclick = () => end(true); d.querySelector('[data-n]').onclick = () => end(false); d.oncancel = e => { e.preventDefault(); end(false); }; d.showModal(); });
}

// ---------- our own voice ----------
function wake() {
  if (W) return later.p; let ok, bad; later = { p: new Promise((a, b) => { ok = a; bad = b; }) }; later.p.catch(() => {}); state = 'load';
  const book = fetch(new URL('../voice/words.json?v=5', import.meta.url)).then(r => r.json()).then(learn);
  W = new Worker(new URL('./talker.js', import.meta.url), { type: 'module' }); const lost = why => { W?.terminate(); W = null; state = ''; for (const f of waiting.values()) f(null); waiting.clear(); bad(new Error(why)); };
  W.onerror = e => { e.preventDefault?.(); if (state !== 'on') broken = navigator.onLine; lost(e.message || 'worker'); };
  W.onmessage = ({ data: d }) => { if (d.load !== undefined) { later.seen = d.load; later.tell?.(d.load); } else if (d.ready) book.then(() => { state = 'on'; opt.got = 1; keep(); navigator.storage?.persist?.().catch(() => {}); ok(); }, e => lost(String(e))); else if (d.fail) { if (navigator.onLine && !/fetch|network|\b(4|5)\d\d\b|load/i.test(d.fail)) broken = true; lost(d.fail); } else { const f = waiting.get(d.id); waiting.delete(d.id); f?.(d.a || null); } };
  W.postMessage({}); return later.p;
}
/** Gets the voice ready in advance when the student already has it, so a lesson can be heard at once. */
export function warm() { if (OWN && opt.got && !broken && !W && (navigator.deviceMemory || 4) >= 3) wake().catch(() => {}); rest(); }
const rest = () => { clearTimeout(idle); idle = setTimeout(() => { if (playing.length || state === 'load') return rest(); W?.terminate(); W = null; state = ''; }, 300000); }; // gives the memory back after five quiet minutes
const make = (list, key) => new Promise(k => { const id = ++no; waiting.set(id, k); W.postMessage({ id, key, ids: list, who: WHO[opt.who][0], slow: WHO[opt.who][1] * (opt.slow ? SLOW : 1) }); });
export function quiet(silent) { const t = told; told = null; if (silent !== true) t?.(-1); now++; y?.cancel(); W?.postMessage({ stop: now }); for (const s of playing) try { s.onended = null; s.stop(); } catch {} playing = []; again = null; if (later) later.tell = null; hide(); }

async function own(sentences, mark, from) {
  const me = now; if (!opt.got && !(await askFirst())) { refused = true; return null; } if (me !== now) return true;
  if (state !== 'on') { const tell = p => { if (me === now) show(opt.got ? L('কণ্ঠ তৈরি হচ্ছে', 'Getting the voice ready') : p > 98 ? L('প্রায় হয়ে গেছে', 'Nearly there') : L(`কণ্ঠ নামছে ${num(p || 0)}%`, `Downloading the voice ${p || 0}%`), opt.got ? undefined : p); }; const p = wake(); tell(later.seen); later.tell = tell; try { await p; } catch { if (me === now) hide(); return broken ? null : 'net'; } if (me !== now) return true; }
  rest(); if (tone?.who !== opt.who || tone.ctx !== ctx) tone = { who: opt.who, ctx, at: shape(ctx, opt.who) }; const items = sentences.flatMap((s, i) => i < from ? [] : spoken(s) === 'en' ? [{ i, en: s }] : phrases(words(s, site.say)).map((p, k) => ({ i, k, ids: ids(sounds(p)) })).filter(x => x.ids.length > 6));
  again = () => { const at = own.at ?? from; quiet(true); told = mark; start(sentences, mark, at); }; own.at = from; const text = () => L('পড়ে শোনাচ্ছি', 'Reading aloud'); let end = 0, heard = false;
  show(L('একটু দাঁড়াও', 'One moment')); const made = items.map(() => null), want = n => { for (let j = n; j < Math.min(items.length, n + 3); j++) if (!items[j].en) made[j] ||= make(items[j].ids, me); };
  (async () => {
    for (let n = 0; n < items.length; n++) {
      const x = items[n]; want(n); if (x.en) { const wait = end - ctx.currentTime; if (wait > 0) await new Promise(k => setTimeout(k, wait * 1000)); if (me !== now) return; mark(x.i); own.at = x.i; await phone([x.en], 'en', () => {}, me); if (me !== now) return; end = 0; continue; }
      const a = await made[n]; made[n] = null; if (me !== now) return; if (!a) continue; if (!heard) { heard = true; show(text()); }
      const b = ctx.createBuffer(1, a.length, 22050); b.copyToChannel(a, 0); const s = ctx.createBufferSource(); s.buffer = b; s.connect(tone.at); const t = Math.max(end + (x.k ? .16 : .34) * (opt.slow ? 1.4 : 1), ctx.currentTime + .03); s.start(t); end = t + b.duration; playing.push(s); s.onended = () => { playing = playing.filter(p => p !== s); };
      if (!x.k) setTimeout(() => { if (me === now) { mark(x.i); own.at = x.i; } }, Math.max(0, t - ctx.currentTime) * 1000);
      while (me === now && end - ctx.currentTime > 14) await new Promise(k => setTimeout(k, 400)); // never far ahead, so nothing is made for no one
    }
    const left = end - ctx.currentTime; if (left > 0) await new Promise(k => setTimeout(k, left * 1000)); if (me === now) { mark(-1); again = null; hide(); }
  })(); return true;
}

// ---------- the phone's voice ----------
const voices = () => new Promise(k => { if (!y) return k([]); const v = y.getVoices(); if (v.length) return k(v); const t = setTimeout(() => k(y.getVoices()), 1200); y.addEventListener?.('voiceschanged', () => { clearTimeout(t); k(y.getVoices()); }, { once: true }); });
/** Of several voices the better-sounding ones first. */
export const best = (all, code) => { const at = v => v.lang.toLowerCase().replace('_', '-'), worth = v => (/natural|neural|wavenet|premium|enhanced|network/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/-bd|-gb/.test(at(v)) ? 1 : 0) - (/espeak|compact/i.test(v.name) ? 5 : 0); return all.filter(v => at(v).startsWith(code)).sort((a, b) => worth(b) - worth(a))[0]; };
async function phone(sentences, code, mark, me) {
  const all = await voices(); if (!y || me !== now) return !!y; const v = best(all, code); if (!v && all.length) return false;
  return new Promise(done => { let i = 0; done.on = false; const next = () => { if (me !== now) { mark(-1); return done(true); } if (i >= sentences.length) { mark(-1); return done(true); } mark(i); const u = new SpeechSynthesisUtterance(code === 'bn' ? words(sentences[i], site.say) : sentences[i]); u.lang = v?.lang || (code === 'en' ? 'en-GB' : 'bn-BD'); if (v) u.voice = v; u.rate = opt.slow && code === 'bn' ? .7 : .9; u.onend = () => { i++; next(); }; u.onerror = () => { mark(-1); done(true); }; y.speak(u); }; next(); });
}
async function start(sentences, mark, from) {
  const me = now, r = await own(sentences, mark, from); if (r === true || me !== now) return true; if (r === 'net') { refused = false; return 'net'; }
  const all = await voices(); if (!best(all, 'bn') && (all.length || !y)) return false; phone(sentences.slice(from), 'bn', i => mark(i < 0 ? i : i + from), me); return true;
}
/** Plays pieces of a recording. load(ctx) brings the sound, cuts = [[from, seconds], …] in order, mark(i) as below. False when it cannot be played. Must be called in the tap itself. */
export async function playTrack(load, cuts, { mark = () => {}, silent = false } = {}) {
  quiet(); told = mark; const me = now; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (navigator.audioSession) navigator.audioSession.type = 'playback'; if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch { return false; }
  if (!silent) show(L('একটু দাঁড়াও', 'One moment'), undefined, true); let buf; try { buf = await load(ctx); } catch { if (me === now) { told = null; hide(); } return me !== now; } if (me !== now) return true; if (!silent) show(L('পড়ে শোনাচ্ছি', 'Reading aloud'), undefined, true);
  // Pieces that follow each other are played in one go. What lies between two pieces but was not asked for is left out.
  const runs = []; cuts.forEach(([a, d], n) => { const r = runs.at(-1); if (r && a - r.to < .7 && a >= r.to - .05) { r.to = a + d; r.n.push([n, a]); } else runs.push({ from: a, to: a + d, n: [[n, a]] }); });
  const marks = [], t0 = ctx.currentTime + .05; let t = 0; for (const r of runs) { const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.start(t0 + t, Math.max(0, r.from - .03), r.to - r.from + .15); playing.push(s); for (const [n, a] of r.n) marks.push([n, t + a - r.from]); t += r.to - r.from + .4; } let i = -1;
  const tick = () => { if (me !== now) return; const at = ctx.currentTime - t0; while (i + 1 < marks.length && at >= marks[i + 1][1] - .05) mark(marks[++i][0]); if (at >= t - .2) { playing = []; told = null; hide(); return mark(-1); } setTimeout(tick, 40); }; tick(); return true;
}
/** Reads sentences one after another. mark(i) says which one is being read, -1 when finished. Resolves false when nothing here can read the language. */
export async function readAloud(sentences, { lang = 'bn', mark = () => {} } = {}) {
  quiet(); told = mark; const me = now, code = lang === 'en' ? 'en' : 'bn';
  if (code === 'bn' && OWN) try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (navigator.audioSession) navigator.audioSession.type = 'playback'; if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch { broken = true; } // must happen in the tap itself
  if (code === 'bn' && OWN && !broken && !refused) { const r = await start(sentences, mark, 0); if (r !== 'net') return r; mark(-1); noVoice.net = true; return false; }
  const all = await voices(); if (me !== now) return true; if (!y || !best(all, code) && all.length) return false; phone(sentences, code, mark, me); return true;
}
export const noVoice = L => { if (noVoice.net) { noVoice.net = false; return L('কণ্ঠ নামানো গেল না। ইন্টারনেট দেখে আবার চাপো।', 'The voice could not be downloaded. Check the internet and tap again.'); } return L('এই ফোনে পড়ে শোনানোর কণ্ঠ নেই। ব্রাউজারটা হালনাগাদ করে দেখো।', 'This phone cannot read this aloud. Try updating the browser.'); };

/** The same voice as sound data, for recording a film: one Float32Array (22,050 Hz) for each text, null when it is not Bangla or cannot be read. */
export async function voiced(texts, who = 0, tell = () => {}) {
  opt.who = who; await wake(); const key = ++now, out = []; for (const [n, t] of texts.entries()) { clearTimeout(idle); tell(n); const ps = t && spoken(t) !== 'en' ? phrases(words(t, site.say)).map(p => ids(sounds(p))).filter(x => x.length > 6) : [], made = []; for (const p of ps) { const a = await make(p, key); if (a) made.push(a); } if (!made.length) { out.push(null); continue; } const gap = 3500, a = new Float32Array(made.reduce((s, x) => s + x.length + gap, -gap)); let at = 0; for (const x of made) { a.set(x, at); at += x.length + gap; } out.push(a); } return out;
}
