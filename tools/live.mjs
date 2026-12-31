// Tells the site what the robot is doing right now: what is being written, what is waiting, what is finished and what went wrong.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
const env = process.env, EVERY = +(env.LIVE_SECONDS || 30) * 1000, OLD = 10;
/** The kind of a problem. js/status.js explains each kind to people and says what to do about it. */
export const kindOf = e => e?.k || (/API key|API_KEY/i.test(e?.message) ? 'badkey' : /did not return a PDF|no address|No PDF header|Failed to parse|could not be drawn|encrypted/i.test(e?.message) ? 'pdf' : /nothing readable/.test(e?.message) ? 'pages' : /fetch failed|ECONN|ETIMEDOUT|ENOTFOUND|aborted|timeout| 599/i.test(e?.message) ? 'net' : /valid JSON|too few|too little/i.test(e?.message) ? 'answer' : 'other');
/** Never lets anything that looks like a key into a public file. */
const hide = s => String(s ?? '').replace(/(AIza|AQ\.|gh[pousr]_|github_pat_)[\w.-]{8,}/g, '(hidden)'), clean = s => hide(s).replace(/\s+/g, ' ').slice(0, 220), cut = (s, n) => { s = hide(s); return s.length > n ? s.slice(0, n) + `\n… (${s.length - n} more characters)` : s; };
/** Waits for the work, but never longer than `at`. True when time ran out. A minute later the program ends itself, whatever is still going on. */
export async function until(work, at) { let t; const late = await Promise.race([work.then(() => false), new Promise(k => { t = setTimeout(() => k(true), Math.max(0, at - Date.now())); })]); clearTimeout(t); if (late) setTimeout(() => { console.log('Ended by the clock.'); process.exit(process.exitCode || 0); }, +(env.LAST_MS || 240000)).unref(); return late; }
export function tracker(job, more = () => ({})) {
  const S = { job, state: 'running', run: +env.GITHUB_RUN_ID || 0, started: new Date().toISOString(), made: 0, failed: 0 }, now = new Map(), last = [], errors = [], counts = {}, open = new Map(), asked = []; let busy = null, sent = 0, over = false, took = 0, n = 0;
  const prompts = () => JSON.stringify({ at: new Date().toISOString(), asks: [...open.values(), ...asked] });
  const report = () => ({ ...S, ...more(), at: new Date().toISOString(), now: [...now.values()], last, errors, counts });
  async function send() {
    if (busy) return busy; sent = Date.now(); const text = JSON.stringify(report()); if (env.LIVE_DIR) fs.writeFileSync(path.join(env.LIVE_DIR, `live-${job}.json`), text); if (env.LIVE_DIR) fs.writeFileSync(path.join(env.LIVE_DIR, `prompts-${job}.json`), prompts()); if (env.LIVE !== '1') return;
    const file = path.join(os.tmpdir(), `prompts-${job}.json`); fs.writeFileSync(file, prompts()); busy = new Promise(done => { const p = spawn('sh', ['tools/live.sh', job, file], { stdio: ['pipe', 'ignore', 'pipe'] }); let why = ''; const slow = setTimeout(() => { console.log('  the progress report took too long and was given up'); p.stderr.destroy(); p.kill('SIGKILL'); p.unref(); done(); }, +(env.SEND_MS || 90000)); slow.unref(); p.stderr.on('data', d => why += d); p.on('error', () => done()); p.on('close', c => { clearTimeout(slow); if (c) console.log('  the progress report could not be sent:', clean(why)); done(); }); p.stdin.on('error', () => {}); p.stdin.end(text); }).finally(() => busy = null); return busy;
  }
  const timer = setInterval(() => { if (!over) send(); }, EVERY); timer.unref();
  return {
    set: o => Object.assign(S, o), send, tick: () => Date.now() - sent > EVERY ? send() : undefined,
    /** One piece of work in progress: b book, t title, c class, ch chapter, st stage, i of n steps. */
    now(id, o) { const old = now.get(id), t = new Date().toISOString(), same = old && old.ch === o.ch; now.set(id, { ...old, ...o, since: same || old && !old.ch ? old.since : t, at: t }); }, clear: id => now.delete(id),
    /** Average seconds one piece of work takes from start to finish. */
    took: () => n ? Math.round(took / n) : 0,
    /** Every request to the AI, so the owner can read exactly what was sent. The last ten finished ones are kept. */
    ask(e) { const t = new Date().toISOString(), a = { ...open.get(e.id), ...e, at: t }; a.since ||= t; if (e.state === 'sent') a.sent = t; if (e.prompt !== undefined) a.prompt = cut(e.prompt, 20000); if (e.reply !== undefined) a.reply = cut(e.reply, 4000); if (e.schema) a.schema = JSON.stringify(e.schema); if (e.why) a.why = clean(e.why); else if (e.state === 'ok') delete a.why; if (['ok', 'bad'].includes(e.state)) { open.delete(e.id); asked.unshift(a); asked.length = Math.min(asked.length, OLD); } else open.set(e.id, a); },
    done(o, id = o.b) { const w = now.get(id); if (w?.since) { took += (Date.now() - Date.parse(w.since)) / 1000; n++; } S.made++; last.unshift({ ...o, at: new Date().toISOString() }); last.length = Math.min(last.length, 12); },
    error(e, o = {}) { const k = kindOf(e); S.failed++; counts[k] = (counts[k] || 0) + 1; errors.unshift({ k, m: clean(e.message), ...o, at: new Date().toISOString() }); errors.length = Math.min(errors.length, 20); return k; },
    /** The last word of a run. `state`: done, quota, error, paused or time. */
    async end(state, k) { over = true; clearInterval(timer); now.clear(); Object.assign(S, { state, ...(k ? { k } : {}), ended: new Date().toISOString() }); if (state === 'error') console.log(`::error title=Porua::${HELP[k] || 'The robot stopped. See the log.'}`); await busy; await send(); await busy; if (env.GITHUB_STEP_SUMMARY) try { fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `### ${job}: ${state}\n${S.made} made, ${S.failed} problems.${k && HELP[k] ? ' ' + HELP[k] : ''}\n`); } catch {} },
  };
}
const HELP = { nokey: 'There is no GEMINI_API_KEY secret yet, so nothing was written. Add it under Settings > Secrets and variables > Actions.', badkey: 'Google does not accept the GEMINI_API_KEY secret. Make a new key at aistudio.google.com/apikey and replace the secret.', nobook: 'Not one book could be downloaded. The reasons are in the admin panel and in the log.', nobooks: 'No books match the year, classes and versions chosen in the admin panel.', model: 'Google no longer offers the chosen AI models. Choose others in the admin panel under Lesson plan.' };
