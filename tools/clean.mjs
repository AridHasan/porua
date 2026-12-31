// Repairs what the AI models sometimes send: a sentence repeated over and over, and two steps that say the same.
import { covered } from './facts.mjs';
const SENT = /[^।.?!]+(?:[।.?!](?!\s|$)[^।.?!]*)*[।.?!]*\s*/g, key = s => s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]/gu, '').toLowerCase();
/** Takes repeated sentences and endlessly repeated phrases out of a text. Sums such as 100 + 100 + 100 stay as they are. */
export function unloop(text) {
  let s = String(text); const seen = new Set(), parts = s.match(SENT); if (parts?.length > 1 && parts.join('').length === s.length) s = parts.filter(p => { const k = key(p); if (k.length < 6) return true; if (seen.has(k)) return false; seen.add(k); return true; }).join('').trim();
  s = s.replace(/((?:[^\s]+\s+){1,14}?)\1{2,}/g, (all, one) => /[0-9০-৯+×=]/.test(one) || key(one).length < 6 ? all : one); return s === text ? text : s.trim();
}
/** Goes through a whole answer. lost = how many letters were pure repetition. */
export function clean(data) { let lost = 0; const go = x => { if (typeof x === 'string') { if (x.length < 24) return x; const y = unloop(x); if (x.length - y.length > 200) lost += x.length - y.length; return y; } if (Array.isArray(x)) return x.map(go); if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, go(v)])); return x; }; const out = go(data); return { data: out, lost }; }
/** Steps with the same heading: what the later one repeats goes, what is new in it moves into the earlier one or stays under a heading of its own. Everything that points at a step moves along. */
export function merge(r, more = '(আরও)') {
  const keep = [], to = {}, head = new Map(); (r.summary || []).forEach((s, i) => { const k = key(s.h), at = head.get(k); if (at === undefined) { head.set(k, keep.length); to[i] = keep.length; keep.push({ ...s }); return; }
    const a = keep[at], fresh = (s.t.match(SENT) || [s.t]).filter(x => key(x).length > 5 && !covered(x, [`${a.h} ${a.t}`]) && !a.t.includes(x.trim())), same = fresh.length <= 1 || fresh.join('').length < s.t.length * .45; if (same) { if (fresh.length && a.t.length + fresh.join('').length < 520) a.t = `${a.t.trim()} ${fresh.join('').trim()}`; for (const f of ['ex', 'slip', 'key', 'show']) if (!has(a[f]) && has(s[f])) a[f] = s[f]; if (s.pages) a.pages = [...new Set([...(a.pages || []), ...s.pages])]; to[i] = at; return; }
    let h = `${s.h.trim()} ${more}`, n = 2; while (head.has(key(h))) h = `${s.h.trim()} ${more} ${n++}`; head.set(key(h), keep.length); to[i] = keep.length; keep.push({ ...s, h }); });
  if (keep.length === r.summary?.length && keep.every((s, i) => s.h === r.summary[i].h)) return r; const move = (l, k) => (l || []).map(x => x[k] in to ? { ...x, [k]: to[x[k]] } : x); return { ...r, summary: keep, quiz: r.quiz && move(r.quiz, 's'), fill: move(r.fill, 's'), scenes: move(r.scenes, 'at'), acts: move(r.acts, 'at') };
}
const has = v => typeof v === 'string' ? v.trim() : v && v.k && v.k !== 'none';
