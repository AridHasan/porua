// Talks to Google's free models at the pace they allow. Used only by the nightly robot, never by a student's phone.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { sleep } from './lib.mjs';
const env = process.env, KEY = env.GEMINI_API_KEY, BASE = env.GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta', MINUTE = +(env.WINDOW_MS || 60000), RETRY = +(env.RETRY_MS || 62000);
/** Nothing more can be asked in this run. k says why: quota (used up for today), badkey (Google refuses the key) or model (no such models any more). */
export class Quota extends Error { constructor(m, k = 'quota') { super(m); this.k = k; } }
const odd = (m, k) => Object.assign(new Error(m), { k });
export const isGemma = m => m.startsWith('gemma');
/** Requests and input tokens a minute, a little under what free keys report. Gemma: many requests a day, few tokens a minute. */
const pace = m => { const r = isGemma(m) ? [28, 15000] : /flash-lite/.test(m) ? [14, 230000] : [5, 230000]; return { rpm: +(env.RPM || r[0]), tpm: +(env.TPM || r[1]) }; };
/** Google documents picture input for Gemma, not PDF, so its pages are drawn as JPEGs. */
export function pictures(pdf, side = 1500, quality = 74) { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-')); try { fs.writeFileSync(d + '/a.pdf', pdf); execFileSync('pdftoppm', ['-jpeg', '-scale-to', String(side), '-jpegopt', `quality=${quality}`, d + '/a.pdf', d + '/p'], { maxBuffer: 1e8, stdio: ['ignore', 'ignore', 'pipe'] }); const files = fs.readdirSync(d).filter(f => f.endsWith('.jpg')).sort(), size = files.reduce((a, f) => a + fs.statSync(path.join(d, f)).size, 0); if (size > 13e6 && side > 800) return pictures(pdf, Math.round(side * .8), Math.max(50, quality - 8)); return files.map(f => ({ inline_data: { mime_type: 'image/jpeg', data: fs.readFileSync(path.join(d, f)).toString('base64') } })); } finally { fs.rmSync(d, { recursive: true, force: true }); } }
const guess = t => { const wide = (t.match(/[^\x00-\x7f]/g) || []).length; return Math.ceil(wide / 2.2 + (t.length - wide) / 3.6); };
/** watch(event) hears about every request: what was asked, of which model, how long it took and what came back. */
export function ai(models, watch = () => {}) {
  let count = 0;
  const chain = [...models], out = new Set(), gone = new Set(), used = new Map(), plain = new Set(), coarse = new Set(), stats = {};
  /** Waits until this model has room in the current minute. */
  async function room(m, tokens) { const { rpm, tpm } = pace(m), w = used.get(m) || used.set(m, []).get(m); for (;;) { const t = Date.now(); while (w.length && w[0].t <= t - MINUTE) w.shift(); if (!w.length || (w.length < rpm && w.reduce((a, x) => a + x.n, 0) + tokens <= tpm)) { const x = { t, n: tokens }; w.push(x); return x; } await sleep(Math.max(5, w[0].t + MINUTE - t + 5)); } }
  const free = (m, n) => { const w = (used.get(m) || []).filter(x => x.t > Date.now() - MINUTE); return pace(m).tpm - w.reduce((a, x) => a + x.n, 0) >= n; };
  async function newer() { if (!chain.some(m => !isGemma(m))) return null; const r = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': KEY } }); if (!r.ok) return null; const ver = n => (n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0; return ((await r.json()).models || []).filter(m => m.supportedGenerationMethods?.includes('generateContent')).map(m => m.name.replace('models/', '')).filter(n => /^gemini-[\d.]+-flash(-lite)?$/.test(n) && !chain.includes(n)).sort((a, b) => ver(b) - ver(a))[0] || null; }
  /** ask(prompt, {pdf, schema, temperature, not, any}). `not` keeps the checker different from the writer; `any` takes whichever model has room now. Returns {data, model}. */
  async function ask(prompt, o = {}) {
    const id = ++count, tell = e => { try { watch({ id, ...o.tag, ...e }); } catch {} };
    try { return await request(prompt, o, tell); } catch (e) { tell({ state: 'bad', why: e.message }); throw e; }
  }
  async function request(prompt, { pdf, schema, temperature = .3, not = '', any = false }, tell) {
    tell({ state: 'wait', prompt, schema }); const drawn = m => isGemma(m) || pdf?.length > 13e6; let last, asked = false, pics;
    for (;;) {
      const ok = chain.filter(m => !out.has(m)), pages = pdf ? (pics?.length || 8) : 0, size = m => guess(prompt) + pages * (drawn(m) ? 1120 : 600); let model = ok.filter(m => m !== not); if (any) model = [...model.filter(m => free(m, size(m))), ...model]; model = model[0] || ok[0];
      if (!model) { if (!asked) { asked = true; const m = await newer().catch(() => null); if (m) { console.log(`  trying a newer model: ${m}`); chain.push(m); continue; } } throw gone.size === chain.length ? new Quota('Google does not offer any of these models', 'model') : new Quota('every free model has used up its share for today'); }
      for (let i = 0, wait = 0; i < 5; i++) {
        let parts = []; if (pdf) { if (drawn(model)) { try { parts = pics ||= pictures(pdf); } catch { throw odd('the pages could not be drawn', 'pdf'); } } else parts = [{ inline_data: { mime_type: 'application/pdf', data: Buffer.from(pdf).toString('base64') } }]; }
        tell({ state: 'wait', model, pics: pdf ? (drawn(model) ? parts.length : 'pdf') : 0 }); const slot = await room(model, size(model)); tell({ state: 'sent', model, try: i + 1 }); const t0 = Date.now(), cfg = { temperature, ...(pdf && isGemma(model) && !coarse.has(model) ? { mediaResolution: 'MEDIA_RESOLUTION_HIGH' } : {}), ...(plain.has(model) ? {} : { responseMimeType: 'application/json', responseSchema: schema }) }, text = plain.has(model) ? `${prompt}\nReply with JSON only, in exactly this shape (OpenAPI schema): ${JSON.stringify(schema)}` : prompt;
        const r = await fetch(`${BASE}/models/${model}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY }, signal: AbortSignal.timeout(600000), body: JSON.stringify({ contents: [{ parts: [...parts, { text }] }], generationConfig: cfg }) }).catch(e => ({ ok: false, status: 599, text: async () => e.message })), s = stats[model] ||= { calls: 0, tokens: 0 };
        if (r.ok) { const j = await r.json().catch(() => ({})), n = j.usageMetadata?.promptTokenCount; if (n) slot.n = n; s.calls++; s.tokens += n || size(model); const t = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim().replace(/^```(?:json)?\s*|\s*```$/g, ''); try { const data = JSON.parse(t); tell({ state: 'ok', ms: Date.now() - t0, in: n || 0, out: j.usageMetadata?.candidatesTokenCount || 0, reply: t }); return { data, model }; } catch { tell({ state: 'again', why: 'The reply was not complete JSON', reply: t }); last = odd(`${model} did not return valid JSON`, 'answer'); if (i >= 2) throw last; continue; } }
        const why = (await r.text()).slice(0, 2000); if (r.status === 401 || /API[ _]key/i.test(why) && [400, 403].includes(r.status)) throw new Quota(`Google refused the key: ${(why.match(/"message":\s*"([^"]+)/) || [, 'API key'])[1]}`, 'badkey');
        if (r.status === 429) { tell({ state: 'limit', why: /PerDay/i.test(why) ? `${model}: today’s free share is used up` : `${model}: too many requests this minute, waiting` }); if (/PerMinute/i.test(why) && !/PerDay/i.test(why) && wait++ < 12) { i--; await sleep(RETRY * (.7 + Math.random() * .8)); continue; } if (/PerDay/i.test(why) || i >= 2) { console.log(`  ${model} has no free quota left today`); out.add(model); break; } await sleep(RETRY); continue; }
        if (r.status === 404 || r.status === 403) { console.log(`  ${model} is not available`); out.add(model); gone.add(model); break; }
        if (r.status === 400 && !coarse.has(model) && cfg.mediaResolution) { coarse.add(model); continue; } if (r.status === 400 && !plain.has(model)) { plain.add(model); continue; } // some models refuse these options
        if (r.status >= 500) { tell({ state: 'again', why: `${model} answered ${r.status}, trying again` }); last = odd(`${model} ${r.status}`, r.status === 599 ? 'net' : 'busy'); if (i >= 3) throw last; await sleep(RETRY / 6 * (i + 1)); continue; } throw new Error(`${model} ${r.status}: ${why.slice(0, 200)}`);
      }
    }
  }
  return { ask, stats, spent: () => chain.filter(m => out.has(m)), left: () => chain.some(m => !out.has(m)) };
}
export const S = { type: 'STRING' }, I = { type: 'INTEGER' }, N = { type: 'NUMBER' }, B = { type: 'BOOLEAN' }, A = items => ({ type: 'ARRAY', items }), O = (properties, skip = []) => ({ type: 'OBJECT', properties, required: Object.keys(properties).filter(k => !skip.includes(k)) }), E = (...e) => ({ type: 'STRING', enum: e });
/** Commits what is ready and asks GitHub to publish it now. Does nothing on your own computer. */
export function goLive(message, ...files) { if (env.LIVE !== '1') return; try { execFileSync('sh', ['tools/save.sh', message, ...files], { stdio: 'inherit' }); execFileSync('gh', ['workflow', 'run', 'deploy.yml'], { stdio: 'inherit' }); } catch (e) { console.log('  could not publish just now:', e.message.split('\n')[0]); } }
