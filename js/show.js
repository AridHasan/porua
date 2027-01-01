// Draws the picture of a step and its example, common mistake and line to remember.
import { L, num, esc, $, $$ } from './core.js';
import { value } from './step.js';
import { icon } from './icons.js';
const E = esc, two = (a, b) => `<b>${E(a)}</b>${b ? `<small>${E(b)}</small>` : ''}`;
const DRAW = {
  flow: x => `<ol class="s-flow">${x.a.map((a, i) => `<li><i>${num(i + 1)}</i><span>${two(a, x.b?.[i])}</span></li>`).join('')}</ol>`,
  time: x => `<ol class="s-time">${x.a.map((a, i) => `<li><b>${E(a)}</b><span>${E(x.b?.[i] || '')}</span></li>`).join('')}</ol>`,
  cycle: x => { const n = x.a.length, R = 39, at = (i, r) => { const t = i / n * Math.PI * 2 - Math.PI / 2; return [50 + Math.cos(t) * r, 50 + Math.sin(t) * r]; }; return `<div class="s-cycle"><svg viewBox="0 0 100 100" aria-hidden="true">${x.a.map((_, i) => { const g = Math.PI / n * .62, t0 = i / n * Math.PI * 2 - Math.PI / 2 + g, t1 = (i + 1) / n * Math.PI * 2 - Math.PI / 2 - g, p = t => [50 + Math.cos(t) * R, 50 + Math.sin(t) * R].map(v => v.toFixed(2)).join(' '), e = [50 + Math.cos(t1) * R, 50 + Math.sin(t1) * R], d = t1 + Math.PI / 2, w = 3.2, h = [d + 2.6, d - 2.6].map(q => `${(e[0] + Math.cos(q) * w).toFixed(2)} ${(e[1] + Math.sin(q) * w).toFixed(2)}`); return `<path class="run" d="M${p(t0)}A${R} ${R} 0 0 1 ${p(t1)}"/><path d="M${h[0]}L${p(t1)}L${h[1]}"/>`; }).join('')}</svg>${x.a.map((a, i) => { const [l, t] = at(i, R); return `<button style="left:${l}%;top:${t}%" data-cy="${i}" aria-pressed="${!i}"><i>${num(i + 1)}</i>${E(a)}</button>`; }).join('')}<p aria-live="polite">${E(x.b?.[0] || x.title)}</p></div>`; },
  compare: x => { const [p, q] = x.title.split('|').map(s => s.trim()); return `<table class="s-cmp"><thead><tr><th>${E(p)}</th><th>${E(q)}</th></tr></thead><tbody>${x.a.map((a, i) => `<tr class="hd"><th colspan="2" scope="rowgroup">${E(a)}</th></tr><tr><td>${E(x.b[i])}</td><td>${E(x.c[i])}</td></tr>`).join('')}</tbody></table>`; },
  tree: x => `<div class="s-tree"><b class="root">${E(x.title)}</b><ul>${x.a.map((a, i) => `<li>${two(a, x.b?.[i])}</li>`).join('')}</ul></div>`,
  sum: (x, step) => `<div class="s-sum"><p class="ask">${E(x.title)}</p><ol>${x.a.map((a, i) => `<li ${step && i ? 'hidden' : ''} class="${i === x.a.length - 1 ? 'ans' : ''}"><b>${E(a)}</b>${x.b?.[i] ? `<small>${E(x.b[i])}</small>` : ''}</li>`).join('')}</ol>${step && x.a.length > 1 ? `<button class="btn quiet" data-line>${L('পরের লাইনটা কী হবে?', 'What comes next?')}</button>` : ''}</div>`,
  bars: x => { const v = x.b.map(value), top = Math.max(...v); return `<div class="s-bars">${x.a.map((a, i) => `<div><span>${E(a)}</span><i><b style="width:${Math.max(1.5, v[i] / top * 100)}%"></b></i><em>${E(x.b[i])}</em></div>`).join('')}</div>`; },
  formula: x => `<div class="s-form"><p class="ask">${E(x.title)}</p><dl>${x.a.map((a, i) => `<div><dt>${E(a)}</dt><dd>${E(x.b[i])}${x.c?.[i] ? `<small>${L('একক', 'unit')}: ${E(x.c[i])}</small>` : ''}</dd></div>`).join('')}</dl></div>`,
  parts: x => `<div class="s-parts">${x.a.map((a, i) => `<span><b>${E(a)}</b><small>${E(x.b[i])}</small></span>`).join('')}</div>`,
};
const own = ['compare', 'tree', 'sum', 'formula'];
/** step = worked problems open line by line. */
/** A picture cut out of the student's own textbook (tools/pics.mjs). When it cannot be loaded, nothing is shown. */
export const bookPic = (x, lang) => x?.f ? `<figure class="bpic"><img src="data/packs/${E(x.f)}" width="${+x.w || 720}" height="${+x.h || 480}" alt="${E(x.cap || '')}" loading="lazy" decoding="async" onerror="this.parentNode.remove()"><figcaption><b>${lang === 'en' ? 'From your book' : 'তোমার বই থেকে'}</b>${x.cap ? ' ' + E(x.cap) : ''}</figcaption></figure>` : '';
export const picture = (x, step) => DRAW[x?.k] ? `<figure class="pic">${own.includes(x.k) ? '' : `<figcaption>${E(x.title)}</figcaption>`}${DRAW[x.k](x, step)}</figure>` : '';
export function wire(el, x, { done } = {}) {
  if (!x || !el) return; $$('[data-cy]', el).forEach(b => b.onclick = () => { $$('[data-cy]', el).forEach(o => o.setAttribute('aria-pressed', o === b)); $('.s-cycle p', el).textContent = x.b?.[+b.dataset.cy] || x.a[+b.dataset.cy]; });
  const l = $('[data-line]', el); if (l) l.onclick = () => { const h = $$('.s-sum li[hidden]', el); if (h[0]) { h[0].hidden = false; h[0].classList.add('new'); } if (h.length < 2) { l.remove(); done?.(); } };
}
/** The three boxes under an explanation. */
export const NAMES = { ex: ['যেমন', 'For example'], slip: ['এখানে অনেকে ভুল করে', 'Many go wrong here'], key: ['মনে রেখো', 'Remember'] };
export const box = (k, t, lang = 'bn') => t ? `<div class="bx ${k}"><b>${NAMES[k][+(lang === 'en')]}</b><p>${E(t)}</p></div>` : '';
