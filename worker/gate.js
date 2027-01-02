// The front door: PINs, email codes, who belongs to which guardian, the private student list, and question reports.
// Email addresses are never stored. Only a keyed fingerprint is, which is enough to recognise the same address again.
const enc = t => new TextEncoder().encode(t), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), b64 = s => btoa(String.fromCharCode(...enc(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const BURNER = /@(mailinator|guerrillamail|10minutemail|tempmail|temp-mail|yopmail|trashmail|sharklasers|getnada|maildrop|dispostable|throwawaymail|fakeinbox|mintemail|moakt|emailondeck|mohmal|tempail|burnermail|discard|mailnesia|spamgourmet|inboxkitten|1secmail|mail-temp|minuteinbox)\./;
/** One person, one address: capital letters, dots and +tags in the usual mail services do not make a new one. */
export function tidyMail(e) { e = String(e || '').trim().toLowerCase(); if (e.length > 120 || !/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e)) return ''; let [u, d] = e.split('@'); u = u.split('+')[0]; if (d === 'googlemail.com') d = 'gmail.com'; if (d === 'gmail.com') u = u.replace(/\./g, ''); return u ? `${u}@${d}` : ''; }
const DAY = 864e5, BITS = 15, KIDS = 4, TRIES = 5, LAST = 10;
/** Four to six digits, in Bangla or English numerals. Not 1111, 1234 or 4321, which everyone would try first. Returns '' when it will not do. */
export function tidyPin(p) { p = String(p ?? '').trim().replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d)); const step = [...p].slice(1).map((d, i) => (+d - +p[i] + 10) % 10); return /^\d{4,6}$/.test(p) && !(new Set(step).size === 1 && [0, 1, 9].includes(step[0])) ? p : ''; }
export class Gate {
  constructor(ctx) {
    this.s = ctx.storage; this.q = (s, ...a) => ctx.storage.sql.exec(s, ...a).toArray();
    for (const t of ['CREATE TABLE IF NOT EXISTS codes (h TEXT, why TEXT, code TEXT, till INT, bad INT, PRIMARY KEY (h, why))', 'CREATE TABLE IF NOT EXISTS sent (h TEXT, ip TEXT, t INT)', 'CREATE TABLE IF NOT EXISTS used (c TEXT PRIMARY KEY, t INT)', 'CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, h TEXT, cls INT, ver TEXT, dist INT, upa TEXT, school TEXT, phone TEXT, agreed INT, made INT, seen INT, pts INT, off INT)', 'CREATE INDEX IF NOT EXISTS ph ON people (h)', 'CREATE TABLE IF NOT EXISTS pins (id TEXT PRIMARY KEY, p TEXT, t INT)', 'CREATE TABLE IF NOT EXISTS tries (h TEXT PRIMARY KEY, bad INT, till INT, t INT)', 'CREATE TABLE IF NOT EXISTS reports (k TEXT PRIMARY KEY, q TEXT, n INT, t INT, why TEXT)', 'CREATE TABLE IF NOT EXISTS testers (h TEXT PRIMARY KEY, label TEXT, t INT)']) this.q(t);
  }
  async sign(t) { if (!this.key) { let k = await this.s.get('secret'); if (!k) { k = hex(crypto.getRandomValues(new Uint8Array(32))); await this.s.put('secret', k); } this.key = await crypto.subtle.importKey('raw', enc(k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); } return hex(await crypto.subtle.sign('HMAC', this.key, enc(t))); }
  async pass(o, ms) { const b = b64(JSON.stringify({ ...o, till: Date.now() + ms })); return b + '.' + await this.sign('pass:' + b); }
  async open(t, why) { const [b, s] = String(t || '').split('.'); if (!b || !s || s !== await this.sign('pass:' + b)) return null; const o = JSON.parse(un64(b)); return o.why === why && o.till > Date.now() ? o : null; }
  /** Wrong PINs are counted for each email. Five in a row: wait 15 minutes. Ten in a row: only an email code opens it again. */
  shut(h, now) { const r = this.q('SELECT * FROM tries WHERE h = ?', h)[0]; return !r ? '' : r.bad >= LAST ? 'pinoff' : r.till > now ? 'locked' : ''; }
  miss(h, now) { this.q('INSERT INTO tries VALUES (?,1,0,?) ON CONFLICT (h) DO UPDATE SET bad = bad + 1, t = excluded.t', h, now); const { bad } = this.q('SELECT bad FROM tries WHERE h = ?', h)[0]; if (bad % TRIES === 0) this.q('UPDATE tries SET till = ? WHERE h = ?', now + 9e5, h); this.q('DELETE FROM tries WHERE t < ? AND h NOT IN (SELECT h FROM people)', now - DAY); return bad >= LAST ? 'pinoff' : bad % TRIES === 0 ? 'locked' : 'pin'; }
  /** The admin's door. Only addresses in ADMIN_EMAILS, and exactly six digits, because the panel shows students' details. */
  listed(m, admins) { return !!m && (admins || []).map(tidyMail).includes(m); }
  adminPin(p) { p = tidyPin(p); return p.length === 6 ? p : ''; }
  /** An admin pass works for 12 hours, and only while the address is still on the list and the PIN is still the same. */
  async adminOpen(t, admins) { const o = await this.open(t, 'admin'); if (!o || this.q('SELECT t FROM pins WHERE id = ?', 'admin:' + o.h)[0]?.t !== o.v) return null; for (const m of (admins || []).map(tidyMail)) if (m && o.h === await this.sign('mail:' + m)) return o; return null; }
  async put(id, pin, now) { this.q('INSERT OR REPLACE INTO pins VALUES (?,?,?)', id, await this.sign(`pin:${id}:${pin}`), now); }
  async fetch(req) {
    const b = await req.json(), now = Date.now(), J = (o, status = 200) => Response.json(o, { status }), q = this.q, h = b.email !== undefined && await this.sign('mail:' + tidyMail(b.email));
    switch (b.op) {
      // A small puzzle the phone solves in about a second. One sign-up barely notices; a robot making thousands does.
      case 'hello': { const c = `${now + 6e5}.${hex(crypto.getRandomValues(new Uint8Array(8)))}`; return J({ c: c + '.' + (await this.sign('puzzle:' + c)).slice(0, 32), bits: BITS }); }
      case 'start': {
        const [t, r, s] = String(b.c || '').split('.'), d = new Uint8Array(await crypto.subtle.digest('SHA-256', enc(`${b.c}:${b.n}`))); if (!s || s !== (await this.sign(`puzzle:${t}.${r}`)).slice(0, 32) || +t < now || (d[0] << 8 | d[1]) >> 16 - BITS || q('SELECT c FROM used WHERE c = ?', r).length) return J({ code: 'robot' }, 403);
        q('INSERT INTO used VALUES (?,?)', r, now); q('DELETE FROM used WHERE t < ?', now - 12e5); q('DELETE FROM sent WHERE t < ?', now - DAY); q('DELETE FROM codes WHERE till < ?', now); const m = tidyMail(b.email); if (!m || BURNER.test(m)) return J({ code: 'mail' }, 400);
        const n = (w, ...a) => q(`SELECT COUNT(*) AS c FROM sent WHERE ${w}`, ...a)[0].c, admin = b.why === 'admin'; if (admin && !(b.admins || []).map(tidyMail).includes(m)) return J({ quiet: 1 }); // says the same as for a real admin, so addresses cannot be guessed
        const known = q('SELECT id FROM people WHERE h = ? LIMIT 1', h).length > 0; if (b.want === 'pin' && !known) return J({ quiet: 1 }); // no email is spent on an address without an account, and the answer does not give that away
        if (n('h = ? AND t > ?', h, now - 36e5) >= 4 || n('h = ?', h) >= 8 || n('ip = ?', b.ip || '') >= 40) return J({ code: 'many' }, 429); if (n('1') >= (b.cap) + (admin ? 15 : 0)) return J({ code: 'full' }, 429);
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'); q('INSERT OR REPLACE INTO codes VALUES (?,?,?,?,0)', h, b.why, await this.sign(`code:${h}:${code}`), now + 9e5); q('INSERT INTO sent VALUES (?,?,?)', h, b.ip || '', now); return J({ code });
      }
      case 'check': {
        const r = q('SELECT * FROM codes WHERE h = ? AND why = ?', h, b.why)[0]; if (!r || r.till < now) return J({ code: 'old' }, 401); if (r.code !== await this.sign(`code:${h}:${String(b.code || '').trim()}`)) { if (r.bad >= 4) q('DELETE FROM codes WHERE h = ? AND why = ?', h, b.why); else q('UPDATE codes SET bad = bad + 1 WHERE h = ? AND why = ?', h, b.why); return J({ code: 'wrong' }, 401); }
        q('DELETE FROM codes WHERE h = ? AND why = ?', h, b.why); if (b.why === 'admin') return J({ pass: await this.pass({ why: 'adminset', h, n: hex(crypto.getRandomValues(new Uint8Array(8))) }, 9e5) }); // a code only lets an admin choose a PIN
        return J({ pass: await this.pass({ why: b.why, h }, 18e5), ids: q('SELECT id, cls FROM people WHERE h = ?', h) });
      }
      // Everyday login. The pass opens only the students whose PIN this is, and cannot add anyone new.
      case 'pin': {
        const stop = this.shut(h, now); if (stop) return J({ code: stop }, 401); const pin = tidyPin(b.pin), ids = []; if (pin) for (const p of q('SELECT people.id, cls, p FROM people JOIN pins ON pins.id = people.id WHERE h = ?', h)) if (p.p === await this.sign(`pin:${p.id}:${pin}`)) ids.push({ id: p.id, cls: p.cls });
        if (!ids.length) return J({ code: this.miss(h, now) }, 401); q('DELETE FROM tries WHERE h = ?', h); return J({ pass: await this.pass({ why: 'in', h, ids: ids.map(x => x.id) }, 18e5), ids, by: 'pin' });
      }
      // Admin login. An address that is not on the list gets the same answer as a wrong PIN.
      case 'adminpin': {
        const k = 'admin:' + h, stop = this.shut(k, now); if (stop) return J({ code: stop }, 401); const pin = this.adminPin(b.pin), had = q('SELECT p, t FROM pins WHERE id = ?', k)[0];
        if (!pin || !had || !this.listed(tidyMail(b.email), b.admins) || had.p !== await this.sign(`pin:${k}:${pin}`)) return J({ code: this.miss(k, now) }, 401); q('DELETE FROM tries WHERE h = ?', k); return J({ pass: await this.pass({ why: 'admin', h, v: had.t }, 12 * 36e5) });
      }
      // Choosing the admin PIN needs an emailed code, which works once, or the current PIN from inside the panel. Every other device is logged out.
      case 'adminset': {
        const pin = this.adminPin(b.pin), o = b.old === undefined ? await this.open(b.pass, 'adminset') : await this.adminOpen(b.pass, b.admins); if (!o) return J({ code: 'pass' }, 401); if (!pin) return J({ code: 'weak6' }, 400); const k = 'admin:' + o.h;
        if (b.old === undefined) { let on = false; for (const m of (b.admins || []).map(tidyMail)) on ||= !!m && o.h === await this.sign('mail:' + m); if (!on || q('SELECT c FROM used WHERE c = ?', o.n).length) return J({ code: 'pass' }, 401); q('INSERT INTO used VALUES (?,?)', o.n, now); }
        else { const stop = this.shut(k, now); if (stop) return J({ code: stop }, 401); if (q('SELECT p FROM pins WHERE id = ?', k)[0]?.p !== await this.sign(`pin:${k}:${tidyPin(b.old)}`)) return J({ code: this.miss(k, now) }, 401); }
        const v = Math.max(now, (q('SELECT t FROM pins WHERE id = ?', k)[0]?.t || 0) + 1); await this.put(k, pin, v); q('DELETE FROM tries WHERE h = ?', k); return J({ pass: await this.pass({ why: 'admin', h: o.h, v }, 12 * 36e5) });
      }
      // A new PIN needs the old one, or a fresh email code. A student without a PIN can simply set one.
      case 'setpin': {
        const pin = tidyPin(b.pin), who = q('SELECT h FROM people WHERE id = ?', b.id)[0], had = q('SELECT p FROM pins WHERE id = ?', b.id)[0]; if (!who) return J({ code: 'key' }, 401); if (!pin) return J({ code: 'weak' }, 400);
        if (b.pass) { const o = await this.open(b.pass, 'in'); if (!o || o.ids || o.h !== who.h) return J({ code: 'pass' }, 401); } else if (had) { const stop = this.shut(who.h, now); if (stop) return J({ code: stop }, 401); if (had.p !== await this.sign(`pin:${b.id}:${tidyPin(b.old)}`)) return J({ code: this.miss(who.h, now) }, 401); }
        await this.put(b.id, pin, now); q('DELETE FROM tries WHERE h = ?', who.h); return J({ ok: 1 });
      }
      case 'open': { const o = b.why === 'admin' ? await this.adminOpen(b.pass, b.admins) : await this.open(b.pass, b.why); return o ? J(o) : J({ code: 'pass' }, 401); }
      case 'pass': return J({ pass: await this.pass(b.o, b.ms) });
      case 'join': { const o = await this.open(b.pass, 'in'); if (!o || o.ids) return J({ code: 'pass' }, 401); if (q('SELECT COUNT(*) AS c FROM people WHERE h = ?', o.h)[0].c >= KIDS) return J({ code: 'family' }, 403); return J({ h: o.h }); }
      case 'enter': { const p = b.p; q('INSERT OR REPLACE INTO people VALUES (?,?,?,?,?,?,?,?,?,?,?,0,0)', b.id, b.h, p.cls, p.ver, p.dist, p.upa, p.school, p.phone, now, now, now); if (b.pin) await this.put(b.id, tidyPin(b.pin), now); return J({ ok: 1 }); }
      case 'mine': { const o = await this.open(b.pass, 'in'); return o && (!o.ids || o.ids.includes(b.id)) && q('SELECT id FROM people WHERE id = ? AND h = ?', b.id, o.h).length ? J({ ok: 1 }) : J({ code: 'pass' }, 401); }
      case 'guardian': return q('SELECT id FROM people WHERE id = ? AND h = ?', b.id, h).length ? J({ ok: 1 }) : J({ code: 'guardian' }, 403);
      case 'room': { const c = q('SELECT COUNT(*) AS c FROM sent WHERE h = ?', 'ask:' + b.id)[0].c, all = q('SELECT COUNT(*) AS c FROM sent')[0].c; if (c >= 3) return J({ code: 'many' }, 429); if (all >= b.cap) return J({ code: 'full' }, 429); q('INSERT INTO sent VALUES (?,?,?)', 'ask:' + b.id, '', now); return J({ ok: 1 }); }
      case 'info': { if (b.p) q('UPDATE people SET dist = ?, upa = ?, school = ?, phone = ? WHERE id = ?', b.p.dist, b.p.upa, b.p.school, b.p.phone, b.id); return J({ ...q('SELECT dist, upa, school, phone, agreed FROM people WHERE id = ?', b.id)[0], pin: q('SELECT id FROM pins WHERE id = ?', b.id).length > 0 }); }
      case 'seen': q('UPDATE people SET cls = ?, ver = ?, seen = ?, pts = ? WHERE id = ?', b.cls, b.ver, now, b.pts, b.id); return J({ ok: 1 });
      case 'off': q('UPDATE people SET off = ? WHERE id = ?', b.off ? 1 : 0, b.id); return J({ ok: 1 });
      case 'leave': q('DELETE FROM people WHERE id = ?', b.id); q('DELETE FROM pins WHERE id = ?', b.id); return J({ ok: 1 });
      case 'report': q('INSERT INTO reports VALUES (?,?,1,?,?) ON CONFLICT (k) DO UPDATE SET n = n + 1, t = excluded.t, why = excluded.why', b.k, b.q, now, b.why); q('DELETE FROM reports WHERE k NOT IN (SELECT k FROM reports ORDER BY n DESC, t DESC LIMIT 500)'); return J({ ok: 1 });
      // Test users may look at every class. Like everyone, they are known only by a fingerprint of the address; the label shows two letters of it.
      case 'testers': return J({ list: q('SELECT h AS k, label, t FROM testers ORDER BY t DESC') });
      case 'tester': { const m = tidyMail(b.email); if (b.on === false) q('DELETE FROM testers WHERE h = ?', b.k || ''); else { if (!m) return J({ code: 'mail' }, 400); if (q('SELECT COUNT(*) AS c FROM testers')[0].c >= 50) return J({ code: 'many' }, 429); q('INSERT OR REPLACE INTO testers VALUES (?,?,?)', h, `${m.slice(0, 2)}•••@${m.split('@')[1]}`, now); } const k = b.on === false ? b.k || '' : h; return J({ ids: q('SELECT id FROM people WHERE h = ?', k).map(x => x.id), list: q('SELECT h AS k, label, t FROM testers ORDER BY t DESC') }); }
      case 'tests': return J({ on: q('SELECT 1 AS y FROM people JOIN testers ON testers.h = people.h WHERE id = ?', b.id).length });
      case 'clear': q('DELETE FROM reports WHERE k = ?', b.k); return J({ ok: 1 });
      case 'joins': return J({ rows: q("SELECT strftime('%Y-%m-%d', made / 1000 + 21600, 'unixepoch') AS d, COUNT(*) AS n FROM people WHERE made > ? GROUP BY d", now - 90 * DAY) });
      case 'sum': return J({ mail: q('SELECT COUNT(*) AS c FROM sent WHERE t > ?', now - DAY)[0].c, people: q('SELECT COUNT(*) AS c FROM people')[0].c, active: q('SELECT COUNT(*) AS c FROM people WHERE seen > ?', now - 7 * DAY)[0].c, byClass: q('SELECT cls, COUNT(*) AS n FROM people GROUP BY cls ORDER BY cls'), byDist: q('SELECT dist, COUNT(*) AS n FROM people GROUP BY dist ORDER BY n DESC LIMIT 64'), reports: q('SELECT * FROM reports ORDER BY n DESC, t DESC LIMIT 100') });
      case 'list': { const w = [], a = []; if (b.cls) { w.push('cls = ?'); a.push(+b.cls); } if (b.dist) { w.push('dist = ?'); a.push(+b.dist); } if (b.find) { w.push("(school LIKE ? ESCAPE '!' OR phone LIKE ? ESCAPE '!' OR id = ?)"); const f = `%${String(b.find).slice(0, 40).replace(/[!%_]/g, '!$&')}%`; a.push(f, f, String(b.find).toUpperCase().replace(/[^A-Z0-9]/g, '')); } const W = w.length ? 'WHERE ' + w.join(' AND ') : ''; return J({ n: q(`SELECT COUNT(*) AS c FROM people ${W}`, ...a)[0].c, rows: q(`SELECT id, cls, ver, dist, upa, school, phone, agreed, made, seen, pts, off FROM people ${W} ORDER BY pts DESC, made DESC LIMIT ? OFFSET ?`, ...a, Math.min(5000, b.limit || 50), b.from | 0) }); }
    }
    return J({ code: 'op' }, 400);
  }
}
