// Counts visits, lessons, videos and tests for the owner's statistics. Only totals leave the phone ("this lesson was opened once more"), never who it was.
// The phone itself remembers that it was counted today. Nothing is sent from the demo, by test users, or from a device on which the admin panel was opened.
import { config } from './config.js'; import { state, user } from './core.js';
const KEY = 'porua.count', HALF = 18e5, read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, dhaka = (t = Date.now()) => new Date(t + 216e5).toISOString();
let box = read(), timer = 0, busy = false; box.q ||= {}; const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(box)); } catch {} }, active = () => !!config.workerUrl && !config.preview && !box.mine && !state.tester && !(box.off > Date.now()), seen = new Map();
/** Adds n to a counter. once = the same thing again within ten minutes is not counted twice. */
export function count(k, n = 1, once) { if (!active() || !(n > 0)) return; if (once) { if (Date.now() - (seen.get(k) || 0) < 6e5) return; seen.set(k, Date.now()); } const d = dhaka().slice(0, 10), q = box.q[d] ||= {}; if (!q[k] && Object.keys(q).length > 250) return; q[k] = (q[k] || 0) + n; keep(); clearTimeout(timer); timer = setTimeout(send, 240000); }
/** Somebody is here. Called for every screen; a new visit begins after half an hour of quiet. */
export function here() {
  if (!active()) return; const now = Date.now(), d = dhaka().slice(0, 10);
  if (!(now - box.at < HALF)) { if (box.cur) { left(); } count('v'); count('h:' + dhaka().slice(11, 13)); setTimeout(send, 5000); }
  if (box.day !== d) { const gap = box.day ? Math.round((Date.parse(d) - Date.parse(box.day)) / 864e5) : 0; count('g:' + (box.day ? Math.max(1, Math.min(31, gap)) : 'new')); count('p:' + (matchMedia('(pointer:coarse)').matches ? Math.min(screen.width, screen.height) >= 600 ? 'tablet' : 'phone' : 'computer')); box.day = d; }
  if (state.me && box.cd !== d) { count('c:' + +state.me.cls); count('s:' + state.me.stream); box.cd = d; } if (user()?.cloud && box.ad !== d) { count('a'); box.ad = d; }
  box.at = now; keep();
}
/** A lesson on its way: where somebody stops is told only when they do not come back to it. It is kept on the phone, so closing the browser does not lose it. */
export const begin = k => { if (box.cur) left(); count('ls:' + k); if (active()) { box.cur = { k, i: 0 }; keep(); } };
export const step = i => { if (box.cur && Number.isInteger(i)) { box.cur.i = i; box.at = Date.now(); keep(); } };
export const finished = () => { if (box.cur) count('lf:' + box.cur.k); delete box.cur; keep(); };
export const left = () => { const c = box.cur; delete box.cur; if (c) count(`x:${c.k}:${Math.min(999, c.i)}`); keep(); };
/** The owner's own visits are left out from the moment they open the admin panel on this device. */
export const notMe = () => { box.mine = 1; box.q = {}; delete box.cur; keep(); };
async function send() {
  clearTimeout(timer); if (busy || !active() || !Object.keys(box.q).length || navigator.onLine === false) return; busy = true; const old = dhaka(Date.now() - 6 * 864e5).slice(0, 10), out = Object.fromEntries(Object.entries(box.q).filter(([d]) => d >= old)); box.q = {}; keep();
  try { const r = await fetch(config.workerUrl.replace(/\/$/, '') + '/count', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ days: out }), keepalive: true }); if (!r.ok) throw new Error(r.status); if ((await r.json()).off) { box.off = Date.now() + 36e5; box.q = {}; delete box.cur; } } catch { for (const [d, q] of Object.entries(out)) for (const [k, n] of Object.entries(q)) { const t = box.q[d] ||= {}; t[k] = (t[k] || 0) + n; } } busy = false; keep();
}
if (typeof document !== 'undefined') document.addEventListener?.('visibilitychange', () => { if (document.hidden) send(); else here(); });
