// Talks to Google's free models at the pace they allow. Used only by the nightly robot, never by a student's phone.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { PDFDocument } from 'pdf-lib'; import { sleep } from './lib.mjs'; import { clean } from './clean.mjs';
const env = process.env, trim = k => (k || '').trim(), SPARE = trim(env.GEMINI_API_KEY_BACKUP), BASE = env.GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta', MINUTE = +(env.WINDOW_MS || 60000) * 1.03, RETRY = +(env.RETRY_MS || 60000), HALF = +(env.PAID_AGAIN_MS || 30 * 60000); let KEY = trim(env.GEMINI_API_KEY);
/** A short mark of a key, to remember it by without writing it down. */
export const markOf = k => createHash('sha256').update(k).digest('hex').slice(0, 8);
export const PAID = [...new Set(['', '_2', '_3', '_4'].map(n => trim(env['GEMINI_API_KEY_PAID' + n])).filter(k => k && k !== KEY && k !== SPARE))];
/* The keys, each with its own job:
 *   GEMINI_API_KEY         the free one. It does the work until its share for the day is used up.
 *   GEMINI_API_KEY_BACKUP  takes over only when Google refuses the first one (deleted, blocked, copied wrongly). Never because a limit was reached: free limits belong to the project,
 *                          and collecting several free projects to get round them is against Google's API terms, section 2(d). Google closes projects for it.
 *   GEMINI_API_KEY_PAID, _PAID_2, _PAID_3, _PAID_4   from projects with billing. They all work at the same time, next to the free key, only with the Flash-Lite and Decision models. What they cost is not counted here: each works until Google says its limit or credit is reached.
 *                          Then it drops out, the others go on, and when all are used up the free Gemma writes. Nothing is asked about billing beforehand. Only when Google itself answers that a key is on the free tier is it left out from then on, because it would only be another free share. */
const TAG = i => i ? ` (paid ${i + 1})` : ' (paid)', MARK = / \(paid(?: (\d))?\)$/, real = m => m.replace(MARK, ''), isPaid = m => MARK.test(m), which = m => +(m.match(MARK)[1] || 1) - 1, cheap = m => /flash-lite|^gemini-decision/.test(m);
/** Nothing more can be asked in this run. k says why: quota (used up for today), badkey (Google refuses the key) or model (no such models any more). */
export class Quota extends Error { constructor(m, k = 'quota') { super(m); this.k = k; } }
const odd = (m, k) => Object.assign(new Error(m), { k });
export const isGemma = m => m.startsWith('gemma');
/** Google's Decision models only choose between given answers. They have a large free share of their own. */
export const isJudge = m => /^gemini-decision/.test(m);
/** Requests and input tokens a minute that this job allows itself, a little under Google's free limits (Gemma 30 and 16,000; Decision 200 and 50,000; Flash-Lite 15 and 250,000; Flash 5 and 250,000).
 * Limits belong to the whole Google project so lessons and tests never run at the same time. LITE_RPM sets how much of Flash-Lite's minute to use. */
const pace = m => { const r = isPaid(m) && !isJudge(m) ? [60, 900000] : isGemma(m) ? [26, 14400] : isJudge(m) ? [170, 44000] : /flash-lite/.test(m) ? [+(env.LITE_RPM || 7), 200000] : [4, 110000]; return { rpm: +(env.RPM || r[0]), tpm: +(env.TPM || r[1]) }; };
/** Google documents picture input for Gemma, not PDF, so its pages are drawn as JPEGs. */
export function pictures(pdf, side = 1500, quality = 74) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-')); try { fs.writeFileSync(d + '/a.pdf', pdf); execFileSync('pdftoppm', ['-jpeg', '-scale-to', String(side), '-jpegopt', `quality=${quality}`, d + '/a.pdf', d + '/p'], { maxBuffer: 1e8, stdio: ['ignore', 'ignore', 'pipe'] }); const files = fs.readdirSync(d).filter(f => f.endsWith('.jpg')).sort(), size = files.reduce((a, f) => a + fs.statSync(path.join(d, f)).size, 0); if (size > 13e6 && side > 800) return pictures(pdf, Math.round(side * .8), Math.max(50, quality - 8)); return files.map(f => ({ inline_data: { mime_type: 'image/jpeg', data: fs.readFileSync(path.join(d, f)).toString('base64') } })); } finally { fs.rmSync(d, { recursive: true, force: true }); } }
export const letters = t => { const wide = (t.match(/[^\x00-\x7f]/g) || []).length; return [wide, t.length - wide]; };
/** About how many tokens a text costs. */
export const guess = t => { const [w, a] = letters(t); return Math.ceil(w / 2 + a / 3.6); };
/** Reads an answer that arrives piece by piece (or in one piece) and joins it. */
async function listen(r, beat) {
  const d = new TextDecoder(); let b = ''; for await (const c of r.body) { beat(); b += d.decode(c, { stream: true }); } b += d.decode();
  const all = /^\s*data:/m.test(b) && !/^\s*[[{]/.test(b) ? b.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => { try { return JSON.parse(l.slice(5)); } catch { return {}; } }) : [].concat(JSON.parse(b)), bad = all.find(x => x.error)?.error;
  return { bad, text: all.flatMap(x => x.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim().replace(/^```(?:json)?\s*|\s*```$/g, ''), use: all.map(x => x.usageMetadata).filter(Boolean).at(-1) || {}, end: all.map(x => x.candidates?.[0]?.finishReason).filter(Boolean).at(-1) };
}
/** What Google says when it refuses for too many requests: which limit, how high it is and how long to wait. */
function refusal(why) { let d = []; try { d = [].concat(JSON.parse(why))[0].error.details || []; } catch {} const v = d.flatMap(x => x.violations || []), t = v.find(x => /Token/i.test(x.quotaId + x.quotaMetric)); return { day: /PerDay/i.test(why), minute: /PerMinute/i.test(why), tokens: +t?.quotaValue || 0, wait: parseFloat(d.find(x => x.retryDelay)?.retryDelay) * 1000 || 0 }; }
/** All requests of a job go through one queue, so its hands never send more together than Google allows.
 * watch(event) hears about every request: what was asked, of which model, how long it took and what came back. */
export function ai(models, watch = () => {}, { pay: use = false, until = 0, never = [] } = {}) {
  // The paid keys: how many requests each has answered and is answering now, and why it stopped.
  const purses = PAID.map((key, i) => { const free = never.includes(markOf(key)); return { key, i, on: use && !free, calls: 0, out: 0, why: free ? 'free' : '' }; });
  let count = 0, timer, resting = false; const chain = [...models], found = [], out = new Set(), gone = new Set(), stats = {}, due = p => p.calls + p.out, /** a limit may end or credit may be added while the robot is at work, so a key or model that stopped is tried again every half hour */ later = f => setTimeout(() => { f(); pump(); }, HALF).unref(), pay = m => !cheap(m) || isPaid(m) || gone.has(m) ? [] : purses.filter(p => p.on && !out.has(m + TAG(p.i))).sort((a, b) => due(a) - due(b)).map(p => m + TAG(p.i)), /** who can answer as this model: the free key while it has a share, and every paid key that still works, the least used first */ lanes = m => [...(out.has(m) ? [] : [m]), ...pay(m)], lane = m => lanes(m)[0] || null, state = new Map(), queue = [], less = new Map();
  /** per model: w = what was sent in the last minute, hold = Google asked to wait until then, cut = how much of the limit we dare to use, bn = tokens for one Bangla letter, pages = real tokens for each guessed one on pictures. Both are learned from the answers.
   * row = how often in a row the model was overloaded (503), rest = it is left alone until then, trial = one single request is finding out whether it is back */
  const st = m => state.get(m) || state.set(m, { w: [], hold: 0, cut: 1, at: 0, cap: Infinity, pages: 1, row: 0, rest: 0, trial: false }).get(m), top = m => Math.min(pace(m).tpm, st(m).cap);
  /** 0 when this model can take n more tokens now, otherwise when to look again. */
  function when(m, n, t) {
    const s = st(m), { rpm } = pace(m), lim = top(m) * s.cut; while (s.w.length && s.w[0].t <= t - MINUTE) s.w.shift(); if (t < s.hold) return s.hold; if (t < s.rest) return s.rest; if (s.row && s.trial) return t + RETRY / 20; if (!s.w.length) return 0;
    const gap = s.w.at(-1).t + MINUTE / rpm * .8; if (t < gap) return gap; if (s.w.length >= rpm) return s.w[s.w.length - rpm].t + MINUTE;
    let sum = s.w.reduce((a, x) => a + x.n, 0); if (sum + n <= lim) return 0; for (const x of s.w) { sum -= x.n; if (sum + n <= lim) return x.t + MINUTE; } return s.w.at(-1).t + MINUTE;
  }
  /** Lets requests go in order: work that finishes a lesson first, then whoever waited longest. A model that an earlier request is waiting for is kept for it. */
  function pump() {
    clearTimeout(timer); const t = Date.now(), kept = new Set(); let next = Infinity; queue.sort((a, b) => b.pr - a.pr || a.no - b.no);
    for (const q of [...queue]) { const ms = q.models(); let go = !ms.length ? null : undefined, slot; for (const m of ms) { if (kept.has(m)) continue; const n = q.size(m), at = when(m, n, t); if (!at) { go = m; st(m).w.push(slot = { t, n }); if (st(m).row) st(m).trial = true; break; } next = Math.min(next, at); } if (go === undefined) { ms.forEach(m => kept.add(m)); continue; } queue.splice(queue.indexOf(q), 1); q.ok({ model: go, slot }); }
    if (queue.length && next < Infinity) timer = setTimeout(pump, Math.max(3, next - t + 3));
  }
  const bn = { gemma: .55, gemini: .55 }, fam = m => isGemma(m) ? 'gemma' : 'gemini'; // models of one family count alike
  const room = (models, size, pr) => new Promise(ok => { queue.push({ models, size, pr, ok, no: ++count }); pump(); });
  async function newer() { if (!chain.some(m => !isGemma(m))) return null; const r = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': KEY } }); if (!r.ok) return null; const ver = n => (n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0; return ((await r.json()).models || []).filter(m => m.supportedGenerationMethods?.includes('generateContent')).map(m => m.name.replace('models/', '')).filter(n => /^gemini-[\d.]+-flash(-lite)?$/.test(n) && !chain.includes(n)).sort((a, b) => ver(b) - ver(a))[0] || null; }
  /** ask(prompt, {pdf, schema, temperature, models, not, pr, think}). `models` in order of preference (a later one is used when the earlier ones are busy), or a function that gives them, `not` keeps the checker different from the writer, `pr` = higher goes first, `only` = no search for other models, clock(ms, wait) hears how long Google took and how long the request stood in line. Returns {data, model}. */
  async function ask(prompt, o = {}) {
    const id = ++count, tell = e => { try { watch({ id, ...o.tag, ...e }); } catch {} };
    try { return await request(prompt, o, tell); } catch (e) { tell({ state: 'bad', why: e.message }); throw e; }
  }
  /** How many requests are waiting in line for any of these models. */
  const line = ms => queue.filter(q => q.models().some(m => ms.includes(m))).length;
  async function request(prompt, { pdf, schema, temperature = .3, not = '', models: mine, pr = 0, think = false, pages: many, sharp = true, questions, only = false, clock }, tell) {
    tell({ state: 'wait', prompt, schema }); const list = () => (typeof mine === 'function' ? mine() : mine) || chain; const drawn = m => isGemma(m) || pdf?.length > 13e6, each = m => !drawn(m) ? 600 : isGemma(m) && !sharp ? 560 : 1120, pages = many || pdf ? many || await PDFDocument.load(pdf, { ignoreEncryption: true }).then(d => d.getPageCount(), () => 8) : 0; let asked = false, pics, from = Date.now(), bad = 0, limits = 0, loops = 0, try1 = 0, since = 0;
    const [wide, plain] = letters(questions ? prompt + JSON.stringify(questions) : prompt), words = m => wide * bn[fam(m)] + plain / 3.6 + 400, size = m => Math.ceil(words(m) + pages * each(m) * st(m).pages), left = () => [...list(), ...found].flatMap(lanes).filter((m, i, a) => a.indexOf(m) === i);
    const pick = () => { const ok = left().filter(m => size(m) <= top(m)), other = ok.filter(m => real(m) !== real(not)); return other.length ? other : ok; };
    for (;;) {
      if (only && !left().length) throw odd('no share left', 'gone');
      if (!left().length) { if (!asked) { asked = true; const m = !questions && list().some(m => !isGemma(m)) && await newer().catch(() => null); if (m) { console.log(`  trying a newer model: ${m}`); chain.push(m); found.push(m); continue; } } /* every share is used up: this job does not end, it waits for the next try as long as it has time */ if (!list().every(m => gone.has(m)) && until - Date.now() > HALF) { if (!resting) { resting = true; console.log('  every model has reached its limit. Waiting, and trying again every half hour.'); } tell({ state: 'limit', why: 'Every model has reached its limit. It is tried again every half hour' }); await sleep(HALF / 10); continue; } throw list().every(m => gone.has(m)) ? new Quota('Google does not offer any of these models', 'model') : new Quota('every free model has used up its share for today'); }
      resting = false; if (!pick().length) throw odd('this is too much for one request', 'big');
      const { model, slot } = await room(pick, size, pr); if (!model) continue; const s = stats[model] ||= { calls: 0, tokens: 0, refused: 0, ms: 0, wait: 0 }, z = st(model), L = less.get(model) || less.set(model, new Set()).get(model);
      let parts = []; if (pdf) { if (drawn(model)) { try { parts = pics ||= pictures(pdf); } catch { throw odd('the pages could not be drawn', 'pdf'); } } else parts = [{ inline_data: { mime_type: 'application/pdf', data: Buffer.from(pdf).toString('base64') } }]; }
      // Gemma 4 thinks for minutes before it answers unless it is told not to.
      const cfg = { temperature, ...(isGemma(model) ? { maxOutputTokens: 16384 } : {}), ...(isGemma(model) && !L.has('think') ? { thinkingConfig: think ? { thinkingLevel: 'high', includeThoughts: true } : { thinkingLevel: 'minimal' } } : {}), ...(pdf && isGemma(model) && !L.has('fine') ? { mediaResolution: sharp ? 'MEDIA_RESOLUTION_HIGH' : 'MEDIA_RESOLUTION_MEDIUM' } : {}), ...(L.has('schema') ? {} : { responseMimeType: 'application/json', responseSchema: schema }) }, purse = isPaid(model) ? purses[which(model)] : null, key = purse ? purse.key : KEY, text = L.has('schema') ? `${prompt}\nReply with JSON only, in exactly this shape (OpenAPI schema): ${JSON.stringify(schema)}` : prompt;
      tell({ state: 'sent', model, try: ++try1, pics: pdf ? (drawn(model) ? parts.length : 'pdf') : 0 }); const t0 = slot.t = Date.now(), stop = new AbortController(); let quiet, dead = setTimeout(() => stop.abort(), 9 * 60000); const beat = (ms = +(env.QUIET_MS || 90000)) => { clearTimeout(quiet); quiet = setTimeout(() => stop.abort(), ms); };
      let status = 599, why = '', a; if (purse) purse.out++; try {
        beat(+(env.FIRST_MS || 240000)); const r = await fetch(questions ? `${BASE}/decisions` : `${BASE}/models/${real(model)}:streamGenerateContent?alt=sse`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: stop.signal, body: JSON.stringify(questions ? { model: real(model), input: prompt, questions } : { contents: [{ parts: [...parts, { text }] }], generationConfig: cfg }) });
        status = r.status; if (r.ok) { status = 599; a = questions ? await r.json().then(j => ({ text: JSON.stringify(j.answers || null), use: { promptTokenCount: j.usage?.total_input_tokens } })) : await listen(r, () => beat()); status = a.bad ? a.bad.code || 500 : 200; why = a.bad ? JSON.stringify({ error: a.bad }) : ''; } else why = await r.text();
      } catch (e) { why = stop.signal.aborted ? 'no answer for a long time' : e.cause?.code || e.message; } finally { clearTimeout(quiet); clearTimeout(dead); if (purse) purse.out--; } if (z.trial) { z.trial = false; setTimeout(pump, 0); }
      if (status === 200) {
        const n = a.use.promptTokenCount; if (z.row) { if (z.row > 2) console.log(`  ${model} is answering again`); z.row = 0; z.rest = 0; } delete s.rest; if (n) { const f = fam(model); if (!pdf) { if (wide > 1500) bn[f] = Math.min(2, Math.max(.2, bn[f] * .5 + (n - plain / 3.6 - 400) / wide * .5)); } else z.pages = Math.min(3, Math.max(.2, z.pages * .7 + Math.max(0, n - words(model)) / (pages * each(model)) * .3)); slot.n = n; } z.cut = Math.min(1, z.cut + .02); s.calls++; if (purse) purse.calls++; s.tokens += n || slot.n; const ms = Date.now() - t0, wait = t0 - from; s.ms += ms; s.wait += wait; if (clock) clock(ms, wait, model);
        try { let data = JSON.parse(a.text); if (!questions) { const c = clean(data); data = c.data; if (c.lost && ++loops < 3) { console.log(`  ${model} got stuck repeating itself, asked again`); from = Date.now(); tell({ state: 'again', why: 'The reply repeated itself over and over', reply: a.text }); continue; } } tell({ state: 'ok', ms: Date.now() - t0, in: n || 0, out: a.use.candidatesTokenCount || 0, reply: a.text }); return { data, model }; } catch { from = Date.now(); tell({ state: 'again', why: a.end === 'MAX_TOKENS' ? 'The reply was too long and was cut off' : 'The reply was not complete JSON', reply: a.text }); if (++bad >= 3) throw odd(`${model} did not return valid JSON`, 'answer'); continue; }
      }
      const said = (why.match(/"message":\s*"([^"]+)/) || [, why])[1].slice(0, 200); if (status === 401 || /API[ _]key/i.test(why) && [400, 403].includes(status) || isPaid(model) && status === 402) {
        if (isPaid(model)) { if (purse.on) { purse.on = false; purse.why = status === 402 ? 'empty' : 'badkey'; if (status === 402) later(() => { purse.on = true; purse.why = ''; }); console.log(`  paid key ${purse.i + 1} is not used any more: ${said}`); } pump(); continue; }
        if (key !== KEY) continue; if (SPARE && KEY !== SPARE) { console.log(`  Google refused the first key (${said}). The backup key takes over.`); KEY = SPARE; continue; }
        throw new Quota(`Google refused the key: ${said || 'API key'}`, 'badkey');
      }
      if (status === 429) {
        const q = refusal(why), now = Date.now(); if (purse && /FreeTier/i.test(why)) { purse.on = false; purse.why = 'free'; console.log(`  Google says paid key ${purse.i + 1} is on the free tier, so it is not used any more`); pump(); continue; } s.refused++; tell({ state: 'limit', why: q.day ? `${model}: today’s free share is used up` : `${model}: too many requests this minute, waiting` });
        if (q.day || !q.minute && (purse || limits >= 3)) { out.add(model); if (purse || until) later(() => out.delete(model)); console.log(purse ? `  ${model} has reached its limit at Google` : `  ${model} has no free quota left today${pay(model).length ? ', the paid keys go on' : ''}`); pump(); continue; } if (++limits > 12) throw odd(`${model} kept refusing: too many requests`, 'busy');
        if (q.tokens) z.cap = q.tokens * .9; if (slot.t > z.at) { z.at = now; z.cut = Math.max(.4, z.cut * .85); } z.hold = Math.max(z.hold, now + Math.min(q.wait || RETRY / 2, MINUTE * 1.5) + Math.random() * RETRY / 20); pump(); continue; // everybody waits, not only this request
      }
      if (status === 404 || status === 403) { console.log(`  ${model} is not available`); out.add(model); if (!isPaid(model)) gone.add(model); pump(); continue; }
      if (status === 400 && !questions) { const k = cfg.thinkingConfig && /think/i.test(why) ? 'think' : cfg.mediaResolution ? 'fine' : cfg.thinkingConfig ? 'think' : !L.has('schema') ? 'schema' : ''; if (k) { L.add(k); continue; } } // some models refuse these options
      // Overloaded. Asking again at once only adds to the crowd, so the model rests: 20 seconds, then twice as long each time, at most 10 minutes. Then one single request tries it.
      // Meanwhile this request goes to the next model on its list. Only when none of them answers for a long time is it given up.
      if (status >= 500) {
        const now = Date.now(); since ||= now; s.down = (s.down || 0) + 1; if (slot.t >= z.since || !z.since) { z.since = now; z.row++; const ms = Math.min(RETRY * 10, RETRY / 3 * 2 ** (z.row - 1)); z.rest = now + ms * (.9 + Math.random() * .2); s.rest = new Date(z.rest).toISOString(); if (z.row === 3) console.log(`  ${model} is overloaded at Google (${status}). Others take over, it is tried again now and then.`); }
        tell({ state: 'again', why: status === 599 ? `${model}: ${why}. Another model takes over` : `${model} is overloaded (${status}). Another model takes over` }); if (now - since > RETRY * (only ? 3 : 12)) throw odd(status === 599 ? `${model}: ${why}` : `${model} ${status}`, status === 599 ? 'net' : 'busy'); pump(); continue;
      }
      throw new Error(`${model} ${status}: ${said}`);
    }
  }
  /** Closed questions for a Decision model: questions = { name: { type, instructions, criteria } }. Returns the answers by name. */
  const judge = async (input, questions, o) => { const all = Object.entries(questions), out = {}; for (let i = 0; i < all.length; i += 150) Object.assign(out, (await ask(input, { ...o, questions: Object.fromEntries(all.slice(i, i + 150)) })).data); return out; };
  return { ask, judge, stats, line, spent: () => chain.filter(m => !lane(m)), left: () => chain.some(lane), /** how the paid keys are doing */ paid: () => { const all = purses.map(p => { const full = p.on && chain.filter(cheap).length > 0 && chain.filter(cheap).every(m => out.has(m + TAG(p.i))); return { on: p.on && !full, calls: p.calls, ...(p.why || full ? { why: p.why || 'limit' } : {}) }; }); const no = purses.filter(p => p.why === 'free').map(p => markOf(p.key)); return { on: all.some(p => p.on), keys: all, ...(no.length ? { no } : {}), ...(all.some(p => p.on) ? {} : { why: !purses.length ? 'nokey' : !use ? 'off' : all.find(p => p.why)?.why || 'off' }) }; }, /** how many paid keys can work now */ payers: () => purses.filter(p => p.on).length, /** true while a model that takes many pages at once is still free */ wide: ms => ms.some(m => !isGemma(m) && lane(m)), any: ms => ms.some(lane), /** true while at least one of them has a share left and is not overloaded */ up: ms => ms.some(m => lanes(m).some(x => st(x).row < 2)) };
}
export const S = { type: 'STRING' }, I = { type: 'INTEGER' }, N = { type: 'NUMBER' }, B = { type: 'BOOLEAN' }, A = items => ({ type: 'ARRAY', items }), O = (properties, skip = []) => ({ type: 'OBJECT', properties, required: Object.keys(properties).filter(k => !skip.includes(k)) }), E = (...e) => ({ type: 'STRING', enum: e });
/** Commits what is ready and asks GitHub to publish it now. Does nothing on your own computer. */
export function goLive(message, ...files) { if (env.LIVE !== '1') return; try { execFileSync('sh', ['tools/save.sh', message, ...files], { stdio: 'inherit', timeout: 300000 }); execFileSync('gh', ['workflow', 'run', 'deploy.yml'], { stdio: 'inherit', timeout: 60000 }); } catch (e) { console.log('  could not publish just now:', e.message.split('\n')[0]); } }
