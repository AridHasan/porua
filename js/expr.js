// Shared by the app and the nightly robot: a tiny safe calculator for slider activities, and the check every activity must pass.
// Formulas come from an AI, so they are parsed here and never run as code.
const FN = { sqrt: Math.sqrt, sin: x => Math.sin(x * Math.PI / 180), cos: x => Math.cos(x * Math.PI / 180), tan: x => Math.tan(x * Math.PI / 180), abs: Math.abs, round: Math.round, log: Math.log10, min: Math.min, max: Math.max };
/** Returns a function of {id: number}, or null when the text is not a plain formula. */
export function compile(text, ids) {
  const src = String(text).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi'), tk = src.match(/\d+(?:\.\d+)?|[A-Za-z_]\w*|[-+*/^(),]|\S/g) || []; let i = 0; if (!tk.length || tk.length > 80) return null;
  const bad = () => { throw new Error('formula'); }, eat = t => tk[i] === t && ++i;
  const atom = () => { const t = tk[i++]; if (t === '(') { const v = sum(); return eat(')') ? v : bad(); } if (t === '-') { const v = power(); return e => -v(e); } if (/^\d/.test(t || '')) return () => +t;
    if (t && Object.hasOwn(FN, t) && !ids.includes(t)) { if (!eat('(')) bad(); const a = [sum()]; while (eat(',')) a.push(sum()); return eat(')') ? e => FN[t](...a.map(f => f(e))) : bad(); } if (t === 'pi' && !ids.includes('pi')) return () => Math.PI; return ids.includes(t) ? e => e[t] : bad(); };
  const power = () => { const a = atom(); if (!eat('^')) return a; const b = power(); return e => a(e) ** b(e); };
  const product = () => { let a = power(); for (;;) { if (eat('*')) { const l = a, r = power(); a = e => l(e) * r(e); } else if (eat('/')) { const l = a, r = power(); a = e => l(e) / r(e); } else return a; } };
  const sum = () => { let a = product(); for (;;) { if (eat('+')) { const l = a, r = product(); a = e => l(e) + r(e); } else if (eat('-')) { const l = a, r = product(); a = e => l(e) - r(e); } else return a; } };
  try { const f = sum(); return i === tk.length ? f : null; } catch { return null; }
}
const str = s => typeof s === 'string' && s.trim().length > 0, fin = Number.isFinite;
/** Keeps only activities that work: a story needs one good choice, a slider formula must give a number everywhere, and so on. */
export function cleanActs(list, steps = 99) {
  const out = [];
  for (const a of Array.isArray(list) ? list : []) {
    const at = a.at >= 0 && a.at < steps ? a.at | 0 : 0, base = { k: a.k, at, title: a.title, ...(str(a.text) ? { text: a.text } : {}) }, o = (a.options || []).filter(x => str(x.t)).map(x => ({ t: x.t, ok: !!x.ok, ...(str(x.say) ? { say: x.say } : {}) })); if (!str(a.title)) continue;
    if (a.k === 'story') { if (str(a.text) && o.length >= 2 && o.length <= 4 && o.some(x => x.ok) && o.some(x => !x.ok) && o.every(x => x.say) && new Set(o.map(x => x.t)).size === o.length) out.push({ ...base, options: o }); }
    else if (a.k === 'pickall') { const ok = o.filter(x => x.ok).length; if (o.length >= 4 && o.length <= 8 && ok >= 2 && ok < o.length && new Set(o.map(x => x.t)).size === o.length) out.push({ ...base, options: o }); }
    else if (a.k === 'guess') { if ([a.min, a.max, a.answer].every(fin) && a.min < a.answer && a.answer < a.max) out.push({ ...base, min: a.min, max: a.max, answer: a.answer, unit: str(a.unit) ? a.unit : '' }); }
    else if (a.k === 'tune') {
      const vars = (a.vars || []).slice(0, 3).filter(v => str(v.n) && /^[A-Za-z]\w{0,7}$/.test(v.id || '') && fin(v.min) && fin(v.max) && v.min < v.max).map(v => { const step = fin(v.step) && v.step > 0 && v.step <= (v.max - v.min) / 2 ? v.step : (v.max - v.min) / 20; return { n: v.n, id: v.id, min: v.min, max: v.max, step, start: fin(v.start) && v.start >= v.min && v.start <= v.max ? v.start : v.min, unit: str(v.unit) ? v.unit : '' }; });
      const ids = vars.map(v => v.id), f = vars.length && new Set(ids).size === ids.length && str(a.out?.n) && compile(a.out.f, ids); if (!f) continue;
      let good = true, lo = Infinity, hi = -Infinity; const walk = (i, e) => { if (i === vars.length) { const y = f(e); if (!fin(y) || Math.abs(y) > 1e12) good = false; lo = Math.min(lo, y); hi = Math.max(hi, y); return; } const v = vars[i]; for (let k = 0; k <= 6; k++) walk(i + 1, { ...e, [v.id]: v.min + (v.max - v.min) * k / 6 }); }; walk(0, {});
      if (good && hi > lo) out.push({ ...base, vars, out: { n: a.out.n, f: a.out.f, unit: str(a.out.unit) ? a.out.unit : '', lo, hi } });
    }
  }
  return out.slice(0, 6);
}
