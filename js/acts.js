// Activities that live entirely in lesson data. The lesson writer describes one, and this file makes it work. No new code per lesson.
import { L, num, esc, $, $$, log, shuffle } from './core.js';
import { compile } from './expr.js';
import { sound } from './sound.js';
const nice = v => { const a = Math.abs(v); return num(a >= 1000 ? Math.round(v).toLocaleString('en-US') : +v.toFixed(a >= 100 ? 0 : a >= 10 ? 1 : 2)); }, unit = u => u ? ' ' + esc(u) : '', cont = `<button class="btn wide" data-done>`;
const end = (el, done, ok) => { const a = $('.after', el); a.insertAdjacentHTML('beforeend', `${cont}${L('এগিয়ে যাও', 'Continue')}</button>`); $('[data-done]', a).onclick = () => done(ok); a.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
const kinds = {
  /** A small everyday scene: choose, and see what happens. */
  story(el, a, done) {
    el.innerHTML = `<p class="stem">${esc(a.text)}</p><p class="q">${esc(a.title)}</p><div class="opts">${shuffle(a.options.map((_, i) => i)).map(i => `<button data-i="${i}">${esc(a.options[i].t)}</button>`).join('')}</div><div class="after" aria-live="polite"></div>`; let first = true;
    $$('[data-i]', el).forEach(b => b.onclick = () => { const o = a.options[+b.dataset.i]; sound(o.ok ? 'yes' : 'no'); b.disabled = true; b.classList.add(o.ok ? 'right' : 'wrong'); $('.after', el).innerHTML = `<p class="bubble">${esc(o.say)}</p>`; if (o.ok) { if (first) log('quiz'); $$('[data-i]', el).forEach(x => x.disabled = true); end(el, done, first); } else { first = false; $('.after', el).insertAdjacentHTML('beforeend', `<p class="dim">${L('অন্য কিছু করলে কী হতো? আরেকটা বেছে দেখো।', 'What if you did something else? Try another.')}</p>`); } });
  },
  pickall(el, a, done) {
    const need = a.options.filter(o => o.ok).length; let got = 0, miss = 0; el.innerHTML = `<p class="q">${esc(a.title)}</p><p class="dim" id="pa-n"></p><div class="row wrap tokens">${shuffle(a.options.map((_, i) => i)).map(i => `<button data-i="${i}">${esc(a.options[i].t)}</button>`).join('')}</div><p class="say" aria-live="polite"></p><div class="after"></div>`; const left = () => $('#pa-n', el).textContent = L(`আরও ${num(need - got)}টি বাকি`, `${need - got} to go`); left();
    $$('[data-i]', el).forEach(b => b.onclick = () => { const o = a.options[+b.dataset.i]; b.disabled = true; sound(o.ok ? 'yes' : 'no'); b.classList.add(o.ok ? 'good' : 'gone'); $('.say', el).textContent = o.say || (o.ok ? L('ঠিক।', 'Correct.') : L('এটা নয়।', 'Not this one.')); if (o.ok) { got++; log('quiz'); left(); if (got === need) { $$('[data-i]', el).forEach(x => x.disabled = true); end(el, done, miss === 0); } } else miss++; });
  },
  /** Sliders joined by a real formula: move one thing, watch the other change. */
  tune(el, a, done) {
    const f = compile(a.out.f, a.vars.map(v => v.id)), e = Object.fromEntries(a.vars.map(v => [v.id, v.start])), used = new Set(); if (!f) return done(true); const lo = Math.min(0, a.out.lo), hi = Math.max(0, a.out.hi);
    el.innerHTML = `<p class="q">${esc(a.title)}</p><div class="dial"><b></b><span>${esc(a.out.n)}</span><i><u></u></i></div>${a.vars.map((v, i) => `<label class="slide">${esc(v.n)}: <b data-v="${i}"></b><input type="range" data-r="${i}" min="${v.min}" max="${v.max}" step="${v.step}" value="${v.start}"></label>`).join('')}<div class="after">${a.text ? `<p class="bubble" hidden>${esc(a.text)}</p>` : ''}</div>`; let ended = false;
    const show = () => { const y = f(e), z = -lo / (hi - lo) * 100, p = (y - lo) / (hi - lo) * 100; $('.dial b', el).innerHTML = nice(y) + unit(a.out.unit); const u = $('.dial u', el); u.style.left = Math.min(z, p) + '%'; u.style.width = Math.abs(p - z) + '%'; a.vars.forEach((v, i) => $(`[data-v="${i}"]`, el).innerHTML = nice(e[v.id]) + unit(v.unit)); }; show();
    $$('[data-r]', el).forEach(r => { r.oninput = () => { e[a.vars[+r.dataset.r].id] = +r.value; show(); }; r.onchange = () => { used.add(r.dataset.r); if (!ended && used.size === a.vars.length) { ended = true; $('.bubble', el)?.removeAttribute('hidden'); log('quiz'); end(el, done, true); } }; });
  },
  /** First a guess, then the real number, so it sticks. */
  guess(el, a, done) {
    const step = (a.max - a.min) / 100, whole = Number.isInteger(a.answer) && a.max - a.min >= 20, mid = whole ? Math.round((a.min + a.max) / 2) : (a.min + a.max) / 2; el.innerHTML = `<p class="q">${esc(a.title)}</p><p class="sum" id="gs"></p><input type="range" min="${a.min}" max="${a.max}" step="${whole ? Math.max(1, Math.round(step)) : step}" value="${mid}" aria-label="${esc(a.title)}"><button class="btn wide" id="gs-b">${L('এটাই আমার আন্দাজ', 'That is my guess')}</button><div class="after" aria-live="polite"></div>`; const r = $('input', el), show = () => $('#gs', el).innerHTML = nice(+r.value) + unit(a.unit); r.oninput = show; show();
    $('#gs-b', el).onclick = ev => { const off = Math.abs(+r.value - a.answer) / (a.max - a.min), near = off <= .12; ev.currentTarget.remove(); r.disabled = true; sound(near ? 'win' : 'yes'); if (near) log('quiz'); $('.after', el).innerHTML = `<p class="big">${near ? L('দারুণ কাছাকাছি!', 'Very close!') : L('আসল সংখ্যাটা দেখো', 'Here is the real number')}: ${nice(a.answer)}${unit(a.unit)}</p>${a.text ? `<p>${esc(a.text)}</p>` : ''}`; end(el, done, true); };
  },
};
export const act = (el, a, done) => kinds[a.k] ? kinds[a.k](el, a, done) : done(true);
export const actName = k => ({ story: L('তুমি হলে কী করতে?', 'What would you do?'), pickall: L('সব খুঁজে বের করো', 'Find them all'), tune: L('ঘুরিয়ে দেখো', 'Try the sliders'), guess: L('আন্দাজ করো', 'Make a guess') })[k];
