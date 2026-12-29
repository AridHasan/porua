import { capOf } from './mail.js';
// What the admin panel can do. Every call needs a pass that only an address in ADMIN_EMAILS can get, by email code.
const LIST = (v, f, n = 400) => Array.isArray(v) ? [...new Set(v.filter(f))].slice(0, n) : [], KEY = /^[\w-]{3,60}:\d{1,3}$/, MODEL = /^(gemma|gemini)-[a-z0-9.-]{2,50}$/, int = (v, a, b, d) => Number.isInteger(+v) ? Math.max(a, Math.min(b, +v)) : d;
const COURSES = ['draw', 'write', 'robot', 'code', 'music', 'sudoku', 'nono', 'abacus', 'spell'];
/** Only known settings with sensible values are ever written to the site. */
export function cleanSettings(s = {}) {
  const need = v => ['must', 'may', 'off'].includes(v) ? v : 'must';
  return { year: s.year === 'auto' || !(+s.year >= 2020 && +s.year <= 2100) ? 'auto' : +s.year, classes: LIST(s.classes, c => Number.isInteger(c) && c >= 1 && c <= 12), streams: LIST(s.streams, x => ['bn', 'en', 'madrasa', 'vocational'].includes(x)), perBook: int(s.perBook, 1, 5, 1), more: !!s.more, paused: !!s.paused,
    lessonModels: LIST(s.lessonModels, m => typeof m === 'string' && MODEL.test(m), 8), testModels: LIST(s.testModels, m => typeof m === 'string' && MODEL.test(m), 8), tests: s.tests !== false, testSets: int(s.testSets, 0, 12, 5), top: [10, 50, 100].includes(+s.top) ? +s.top : 10, login: s.login !== false, progress: s.progress !== false, approval: !!s.approval, ask: { school: need(s.ask?.school), place: need(s.ask?.place), phone: need(s.ask?.phone) },
    courses: Object.fromEntries(COURSES.map(k => [k, s.courses?.[k] !== false])), hide: LIST(s.hide, k => KEY.test(k)), redo: Object.fromEntries(Object.entries(s.redo || {}).filter(([k, t]) => KEY.test(k) && !isNaN(Date.parse(t))).slice(-200)), checked: LIST(s.checked, k => KEY.test(k), 5000), hideQ: LIST(s.hideQ, k => typeof k === 'string' && k.length < 90, 2000), notice: { bn: String(s.notice?.bn || '').slice(0, 300), en: String(s.notice?.en || '').slice(0, 300) } };
}
const un = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0))), to = s => { let o = ''; for (const c of new TextEncoder().encode(s)) o += String.fromCharCode(c); return btoa(o); };
export async function admin(op, b, env, json, gate, student) {
  const who = await gate({ op: 'open', pass: b.pass, why: 'admin' }); if (who.code) return json({ code: 'pass' }, 401);
  const gh = async (p, method = 'GET', body) => { if (!env.ADMIN_GH_TOKEN || !env.REPO) throw Object.assign(new Error('github'), { code: 'github' }); const r = await fetch(`https://api.github.com/repos/${env.REPO}/${p}`, { method, headers: { Authorization: 'Bearer ' + env.ADMIN_GH_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'porua', 'X-GitHub-Api-Version': '2022-11-28' }, ...(body ? { body: JSON.stringify(body) } : {}) }); if (!r.ok) throw Object.assign(new Error(`github ${r.status}`), { code: r.status === 401 || r.status === 403 ? 'github' : r.status === 409 || r.status === 422 ? 'busy' : 'githubdown' }); return r.status === 204 ? {} : r.json(); };
  const file = () => gh('contents/data/settings.json?ref=main');
  try {
    if (op === 'state') { const sum = await gate({ op: 'sum' }); let runs = [], settings = null, problem; try { const f = await file(); settings = JSON.parse(un(f.content)); runs = (await gh('actions/runs?per_page=15')).workflow_runs.map(r => ({ id: r.id, name: r.name, status: r.status, end: r.conclusion, at: r.created_at, ev: r.event, url: r.html_url })); } catch (e) { problem = e.code || 'githubdown'; } return json({ ...sum, cap: capOf(env), runs, settings, problem }); }
    if (op === 'save') { const s = cleanSettings(b.settings), f = await file(); await gh('contents/data/settings.json', 'PUT', { message: 'Settings from the admin panel', branch: 'main', sha: f.sha, content: to(JSON.stringify(s, null, 1)) }); return json({ settings: s }); }
    if (op === 'run') { const inputs = { class: b.cls >= 1 && b.cls <= 12 ? String(b.cls) : '', stream: ['bn', 'en', 'madrasa', 'vocational'].includes(b.stream) ? b.stream : '', books: LIST(b.books, x => /^[\w-]{3,60}$/.test(x), 40).join(','), extra: b.extra ? 'true' : 'false', only: ['lessons', 'tests', 'books'].includes(b.only) ? b.only : 'everything' }; await gh('actions/workflows/autopilot.yml/dispatches', 'POST', { ref: 'main', inputs }); return json({ ok: 1 }); }
    if (op === 'stop') { await gh(`actions/runs/${b.run | 0 || Number(b.run)}/cancel`, 'POST'); return json({ ok: 1 }); }
    if (op === 'people') return json(await gate({ op: 'list', cls: b.cls, dist: b.dist, find: b.find, limit: b.limit, from: b.from }));
    if (op === 'clear') return json(await gate({ op: 'clear', k: String(b.k) }));
    if (!/^[2-9A-HJ-NP-Z]{8}$/.test(b.id || '')) return json({ code: 'bad' }, 400);
    if (op === 'off') { await student(b.id, { op: 'off', off: !!b.off }); return json(await gate({ op: 'off', id: b.id, off: !!b.off })); }
    if (op === 'remove') { await student(b.id, { op: 'wipe' }); return json(await gate({ op: 'leave', id: b.id })); }
  } catch (e) { return json({ code: e.code || 'error' }, 502); }
  return json({ code: 'op' }, 400);
}
