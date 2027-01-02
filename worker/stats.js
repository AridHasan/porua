// Visitor statistics for the admin panel. Only totals are kept: so many visits, so many times this lesson. No names, no ids, no IP addresses, nothing about one single visitor.
// Everything is counted by day in Bangladesh. The owner can pause and start it in the admin panel; while it is paused nothing is stored.
const DAY = /^(v|a|t|tr|tm|h:([01]\d|2[0-3])|c:([1-9]|1[0-2])|s:(bn|en|madrasa|vocational)|g:(new|[1-9]|[12]\d|3[01])|p:(phone|tablet|computer))$/, LESSON = /^(lo|ls|lf|vo|vt|vf):[\w-]{3,60}:\d{1,3}$|^x:[\w-]{3,60}:\d{1,3}:\d{1,3}$|^q[nw]:[\w-]{3,60}:\d{1,3}:[\w-]{1,20}$/;
const dkey = t => new Date(t + 6 * 36e5).toISOString().slice(0, 10), back = (d, n) => new Date(Date.parse(d) - n * 864e5).toISOString().slice(0, 10), WRITES = 30000 /* a day, so counting never eats the free share that students' accounts need */, KEEP = 120;
/** What one phone may send: known names, small numbers, the last seven days. */
export function tidyCounts(days, now = Date.now()) {
  const out = [], today = dkey(now), from = back(today, 6); let n = 0; for (const [d, all] of Object.entries(days && typeof days === 'object' ? days : {}).slice(0, 8)) if (/^\d{4}-\d\d-\d\d$/.test(d) && d >= from && d <= today && all && typeof all === 'object') for (const [k, v] of Object.entries(all)) { const c = Math.floor(+v); if (!(c > 0) || !(DAY.test(k) || LESSON.test(k)) || ++n > 300) continue; out.push([d, k, Math.min(c, /^(g|a|c|s):?/.test(k) ? 3 : 200)]); } return out;
}
export class Stats {
  constructor(ctx) { this.s = ctx.storage; this.q = (s, ...a) => this.s.sql.exec(s, ...a).toArray?.() || []; this.q('CREATE TABLE IF NOT EXISTS d (day TEXT, k TEXT, n INT, PRIMARY KEY (day, k)) WITHOUT ROWID'); this.q('CREATE TABLE IF NOT EXISTS m (k TEXT PRIMARY KEY, v TEXT)'); this.buf = new Map(); this.due = false; }
  get(k) { return this.q('SELECT v FROM m WHERE k = ?', k)[0]?.v; } set(k, v) { this.q('INSERT OR REPLACE INTO m VALUES (?,?)', k, String(v)); }
  /** Busy minutes are added up in memory and written once, which saves most of the writing. */
  flush() {
    this.due = false; if (!this.buf.size) return; const today = dkey(Date.now()); let [d, n] = (this.get('w') || ' 0').split(' '); n = +n; if (d !== today) { n = 0; this.q("DELETE FROM d WHERE day < ? AND k GLOB '*:*:*'", back(today, KEEP)); }
    for (const [id, c] of this.buf) { if (n >= WRITES) break; const i = id.indexOf(' '); this.q('INSERT INTO d VALUES (?,?,?) ON CONFLICT (day, k) DO UPDATE SET n = n + excluded.n', id.slice(0, i), id.slice(i + 1), c); n++; } this.buf.clear(); this.set('w', `${today} ${n}`);
  }
  async alarm() { this.flush(); }
  async fetch(req) {
    const b = await req.json(), J = o => Response.json(o), now = Date.now(), on = this.get('on') !== '0';
    if (b.op === 'switch') { this.flush(); this.set('on', b.on ? 1 : 0); if (b.on && !this.get('since')) this.set('since', now); return J({ on: !!b.on }); }
    if (b.op === 'add') {
      if (!on) return J({ off: 1 }); if (!this.get('since')) this.set('since', now); const add = (d, k, n) => this.buf.set(d + ' ' + k, (this.buf.get(d + ' ' + k) || 0) + n);
      for (const [d, k, n] of tidyCounts(b.days, now)) { add(d, k, n); if (k.startsWith('g:') && /^[A-Z]{2}$/.test(b.cc || '')) add(d, 'cc:' + b.cc, n); const sum = { lo: 'nlo', ls: 'nls', lf: 'nlf', vo: 'nv', vt: 'nv', vf: 'nvf', qn: 'nq', qw: 'nqw' }[k.split(':')[0]]; if (sum && k.includes(':')) add(d, sum, n); }
      if (this.buf.size > 400 || !this.s.setAlarm) this.flush(); else if (!this.due) { this.due = true; await this.s.setAlarm(now + 20000); } return J({ ok: 1 });
    }
    if (b.op === 'show') {
      this.flush(); const today = dkey(now), span = [7, 30, 90].includes(+b.days) ? +b.days : 30, from = back(today, span - 1), sum = (like, a = from) => Object.fromEntries(this.q("SELECT substr(k, instr(k, ':') + 1) AS k, SUM(n) AS n FROM d WHERE day >= ? AND k GLOB ? GROUP BY k ORDER BY n DESC LIMIT 300", a, like).map(r => [r.k, r.n])), daily = {};
      for (const r of this.q("SELECT day, CASE WHEN k GLOB 'g:*' THEN 'u' ELSE k END AS k2, SUM(n) AS n FROM d WHERE day >= ? AND (k IN ('v','a','t','tr','tm','nlo','nls','nlf','nv','nvf','nq','nqw') OR k GLOB 'g:*') GROUP BY day, k2", from)) (daily[r.day] ||= {})[r.k2] = r.n; for (const r of this.q("SELECT day, n FROM d WHERE day >= ? AND k = 'g:new'", from)) (daily[r.day] ||= {}).new = r.n;
      // Different visitors of the last N days: each phone says how many days ago it was here before, so it is counted only on its first day inside the window.
      const g = this.q("SELECT day, k, n FROM d WHERE day >= ? AND k GLOB 'g:*'", back(today, 29)), people = N => { const a = back(today, N - 1); return g.reduce((s, r) => { const place = (Date.parse(r.day) - Date.parse(a)) / 864e5 + 1, gap = r.k === 'g:new' ? 999 : +r.k.slice(2); return r.day >= a && gap >= place ? s + r.n : s; }, 0); };
      const les = {}, put = (k, f, n) => { (les[k] ||= {})[f] = n; }; for (const f of ['lo', 'ls', 'lf', 'vo', 'vt', 'vf']) for (const [k, n] of Object.entries(sum(f + ':*'))) put(k, f, n); const top = Object.fromEntries(Object.entries(les).sort((x, y) => (y[1].lo || 0) + (y[1].ls || 0) - (x[1].lo || 0) - (x[1].ls || 0)).slice(0, 400)), stops = {}; for (const [k, n] of Object.entries(sum('x:*'))) { const i = k.lastIndexOf(':'), id = k.slice(0, i); if (top[id]) (stops[id] ||= {})[k.slice(i + 1)] = n; }
      const wrong = this.q("SELECT k, SUM(n) AS n, SUM(w) AS w FROM (SELECT substr(k, 4) AS k, n, CASE WHEN k GLOB 'qw:*' THEN n ELSE 0 END AS w FROM d WHERE day >= ? AND k GLOB 'q[nw]:*') GROUP BY k HAVING SUM(w) >= 2 ORDER BY SUM(w) DESC LIMIT 60", from).map(r => ({ k: r.k, w: r.w, n: r.n - r.w }));
      return J({ on, since: +this.get('since') || 0, full: +(this.get('w') || ' 0').split(' ')[1] >= WRITES && (this.get('w') || '').startsWith(today), today, from, span, daily, people: { 1: people(1), 7: people(7), 30: people(30), all: this.q("SELECT SUM(n) AS n FROM d WHERE k = 'g:new'")[0]?.n || 0 }, visits: this.q("SELECT SUM(n) AS n FROM d WHERE k = 'v'")[0]?.n || 0, cls: sum('c:*'), ver: sum('s:*'), phone: sum('p:*'), hour: sum('h:*'), land: sum('cc:*'), lessons: top, stops, wrong });
    }
    return J({ code: 'op' });
  }
}
