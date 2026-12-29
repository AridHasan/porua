// Tells the site what the robot is doing right now: what is being written, what is waiting, what is finished and what went wrong.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
const env = process.env, EVERY = +(env.LIVE_SECONDS || 45) * 1000;
/** The kind of a problem. js/status.js explains each kind to people and says what to do about it. */
export const kindOf = e => e?.k || (/API key|API_KEY/i.test(e?.message) ? 'badkey' : /did not return a PDF|no address|No PDF header|Failed to parse|could not be drawn|encrypted/i.test(e?.message) ? 'pdf' : /nothing readable|over 18 MB/.test(e?.message) ? 'pages' : /fetch failed|ECONN|ETIMEDOUT|ENOTFOUND|aborted|timeout| 599/i.test(e?.message) ? 'net' : /valid JSON|too few|too little/i.test(e?.message) ? 'answer' : 'other');
/** Never lets anything that looks like a key into a public file. */
const clean = s => String(s ?? '').replace(/(AIza|AQ\.|gh[pousr]_|github_pat_)[\w.-]{8,}/g, '(hidden)').replace(/\s+/g, ' ').slice(0, 220);
export function tracker(job, more = () => ({})) {
  const S = { job, state: 'running', run: +env.GITHUB_RUN_ID || 0, started: new Date().toISOString(), made: 0, failed: 0 }, now = new Map(), last = [], errors = [], counts = {}; let busy = null, sent = 0, over = false;
  const report = () => ({ ...S, ...more(), at: new Date().toISOString(), now: [...now.values()], last, errors, counts });
  async function send() {
    if (busy) return busy; sent = Date.now(); const text = JSON.stringify(report()); if (env.LIVE_DIR) fs.writeFileSync(path.join(env.LIVE_DIR, `live-${job}.json`), text); if (env.LIVE !== '1') return;
    busy = new Promise(done => { const p = spawn('sh', ['tools/live.sh', job], { stdio: ['pipe', 'ignore', 'pipe'] }); let why = ''; p.stderr.on('data', d => why += d); p.on('error', () => done()); p.on('close', c => { if (c) console.log('  the progress report could not be sent:', clean(why)); done(); }); p.stdin.on('error', () => {}); p.stdin.end(text); }).finally(() => busy = null); return busy;
  }
  const timer = setInterval(() => { if (!over) send(); }, EVERY); timer.unref();
  return {
    set: o => Object.assign(S, o), send, tick: () => Date.now() - sent > EVERY ? send() : undefined,
    /** One piece of work in progress: b book, t title, c class, ch chapter, st stage, i of n steps. */
    now(id, o) { now.set(id, { ...now.get(id), ...o, at: new Date().toISOString() }); }, clear: id => now.delete(id),
    done(o) { S.made++; last.unshift({ ...o, at: new Date().toISOString() }); last.length = Math.min(last.length, 12); },
    error(e, o = {}) { const k = kindOf(e); S.failed++; counts[k] = (counts[k] || 0) + 1; errors.unshift({ k, m: clean(e.message), ...o, at: new Date().toISOString() }); errors.length = Math.min(errors.length, 20); return k; },
    /** The last word of a run. `state`: done, quota, error, paused or time. */
    async end(state, k) { over = true; clearInterval(timer); now.clear(); Object.assign(S, { state, ...(k ? { k } : {}), ended: new Date().toISOString() }); if (state === 'error') console.log(`::error title=Porua::${HELP[k] || 'The robot stopped. See the log.'}`); await busy; await send(); await busy; if (env.GITHUB_STEP_SUMMARY) try { fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `### ${job}: ${state}\n${S.made} made, ${S.failed} problems.${k && HELP[k] ? ' ' + HELP[k] : ''}\n`); } catch {} },
  };
}
const HELP = { nokey: 'There is no GEMINI_API_KEY secret yet, so nothing was written. Add it under Settings > Secrets and variables > Actions.', badkey: 'Google does not accept the GEMINI_API_KEY secret. Make a new key at aistudio.google.com/apikey and replace the secret.', nobooks: 'No books match the year, classes and versions chosen in the admin panel.', model: 'Google no longer offers the chosen AI models. Choose others in the admin panel under Lesson plan.' };
