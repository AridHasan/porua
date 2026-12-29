// Solves every generated question a second way and compares.
import test from 'node:test'; import assert from 'node:assert/strict';
Object.assign(globalThis, { localStorage: { getItem: k => k === 'porua.s.u1' ? '{"lang":"en"}' : k === 'porua.users' ? '[{"uid":"u1"}]' : null, setItem() {}, removeItem() {} }, dispatchEvent() {}, document: {} });
const { gen, topicsFor } = await import('../js/gen.js');
const N = s => (s.match(/[-−]?\d+(\.\d+)?/g) || []).map(x => +x.replace('−', '-')), g = (a, b) => b ? g(b, a % b) : a, fr = s => { const [a, b] = s.split('/').map(Number); return a / b; };
const T = Math.PI / 180, val = s => s.includes('/') ? (([a, b]) => (a.startsWith('√') ? Math.sqrt(+a.slice(1)) : +a) / (b.startsWith('√') ? Math.sqrt(+b.slice(1)) : +b))(s.split('/')) : s.startsWith('√') ? Math.sqrt(+s.slice(1)) : +s;
const SUP = s => (s[0] === '⁻' ? -1 : 1) * [...s.replace('⁻', '')].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('');
const solve = {
  add: q => (([a, b]) => a + b)(N(q)), sub: q => (([a, b]) => a - b)(q.match(/\d+/g).map(Number)), mul: q => (([a, b]) => a * b)(N(q)), div: q => (([a, b]) => a / b)(N(q)), frac: q => (([n, d, w]) => w * n / d)(N(q)),
  peri: q => (([a, b]) => /area/.test(q) ? a * b : 2 * (a + b))(N(q)), avg: q => { const v = N(q); return v.reduce((a, b) => a + b) / v.length; }, lcm: q => { const [a, b] = N(q); return /HCF/.test(q) ? g(a, b) : a * b / g(a, b); }, pct: q => (([p, w]) => w * p / 100)(N(q)),
  profit: q => (([c, s]) => Math.abs(s - c) / c * 100)(N(q)), eq: q => { const m = q.match(/If (\d+)x ([+−]) (\d+) = (-?\d+)/); return (+m[4] - (m[2] === '+' ? 1 : -1) * m[3]) / m[1]; },
  speed: q => { const [a, b] = N(q); return /How many km/.test(q) ? a * b : a / b; }, pyth: q => { const [a, b] = N(q); return /hypotenuse is/.test(q) ? Math.sqrt(a * a - b * b) : Math.hypot(a, b); }, seq: q => { const [n, a, b] = N(q); return a + (n - 1) * (b - a); }, prob: q => (([a, b]) => a / (a + b))(N(q)),
  trig: q => (([, f, d]) => Math[f](d * T))(q.match(/(\w+) (\d+)/)), pow: q => { const m = [...q.matchAll(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g)].map(x => SUP(x[0])); return q.includes('×') ? m[0] + m[1] : q.includes('÷') ? m[0] - m[1] : m[0] * m[1]; },
};
test('60,000 generated questions have the right answer, and only one', () => {
  const seen = new Set();
  for (let c = 1; c <= 12; c++) for (const { k } of topicsFor(c)) for (let lv = 1; lv <= 3; lv++) for (let i = 0; i < 250; i++) {
    const it = gen(c, lv, k); seen.add(k); assert.equal(new Set(it.o).size, 4, it.q);
    if (k === 'quad') { const m = it.q.match(/x² ([+−]) (\d*)x ([+−]) (\d+)/), b = (m[1] === '+' ? 1 : -1) * (m[2] || 1), d = (m[3] === '+' ? 1 : -1) * m[4], root = s => N(s.replace(/-/g, '−')).length === 2 && s.split(', ').map(Number); it.o.forEach((o, j) => { const [p, q] = root(o), right = p + q === -b && p * q === d; assert.equal(right, j === 0, it.q + ' ' + o); }); continue; }
    const want = solve[k](it.q), read = o => k === 'prob' ? fr(o) : k === 'trig' ? val(o) : k === 'pow' ? SUP(o.replace(/^./, '')) : +o.replace('%', '');
    it.o.forEach((o, j) => assert.equal(Math.abs(read(o) - want) < 1e-6, j === 0, `${k} L${lv}: ${it.q} -> ${o}, expected ${want}`));
  }
  assert.equal(seen.size, 18);
});
