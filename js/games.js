// Adaptive quiz, flip cards, matching, sorting, ordering and fill-in. All run on lesson data.
import { L, num, esc, $, $$, log, shuffle, state, save, addCard, cardId, dueCards, gradeCard } from './core.js';
import { next, answered, ladder, lvName } from './bank.js';
import { gen } from './gen.js';
import { sound } from './sound.js';
import { readAloud, noVoice } from './voice.js';
import { icon } from './icons.js';
import { config } from './config.js';

/** One question. Calls after(ok) when the student moves on. */
export function question(el, it, { after, openPage, last, head = '', retry, ask } = {}) {
  const order = shuffle(it.o.map((_, k) => k)); let first = true;
  el.innerHTML = `${head}<div class="qrow"><p class="q">${esc(it.q)}</p><button class="ib" data-say aria-label="${L('প্রশ্নটা শোনাও', 'Read the question aloud')}">${icon('sound')}</button></div><div class="opts">${order.map(k => `<button data-k="${k}">${esc(it.o[k])}</button>`).join('')}</div><div class="after" aria-live="polite"></div>`;
  $('[data-say]', el).onclick = async () => { if (!await readAloud([it.q, ...order.map(k => it.o[k] + '।')], { lang: /[\u0980-\u09ff]/.test(it.q) ? 'bn' : state.lang })) import('./core.js').then(c => c.toast(noVoice(L))); };
  $$('[data-k]', el).forEach(b => b.onclick = () => {
    const ok = +b.dataset.k === it.a; sound(ok ? 'yes' : 'no'); if (first) answered(it, ok); const was = first; first = false; if (was) el.dataset.ok = ok ? 1 : 0;
    if (!ok && retry) { b.disabled = true; b.classList.add('wrong'); $('.after', el).innerHTML = `<p>${L('এটা নয়। আরেকবার ভাবো।', 'Not that one. Think again.')}</p>${ask ? `<button class="link" data-ask>${L('টিউটরের কাছে ইঙ্গিত নাও', 'Ask the tutor for a hint')}</button>` : ''}`; if (ask) $('[data-ask]', el).onclick = () => ask('hint', it, it.o[+b.dataset.k]); return; }
    $$('[data-k]', el).forEach(x => { x.disabled = true; if (+x.dataset.k === it.a) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
    $('.after', el).innerHTML = `<p><b>${ok ? L('ঠিক।', 'Correct.') : L('এবার হলো না।', 'Not this time.')}</b> ${esc(it.why)}</p>${!ok && !it.id.startsWith('gen:') ? `<p class="dim">${L('প্রশ্নটা তোমার কার্ডে রাখা হলো।', 'This question is now in your cards.')}</p>` : ''}
      <div class="row between">${it.p && openPage ? `<button class="btn quiet" data-p>${L('বইয়ে দেখো', 'See it in the book')}</button>` : '<span></span>'}<button class="btn" data-go>${last ? L('ফল দেখো', 'See result') : L('এগিয়ে যাও', 'Continue')}</button></div>${config.workerUrl && !it.id.startsWith('gen:') && !it.id.startsWith('my-') ? `<button class="link flagq" data-bad>${L('প্রশ্নে ভুল আছে?', 'Is this question wrong?')}</button>` : ''}`;
    if (!ok && ask) { $('.after', el).insertAdjacentHTML('beforeend', `<button class="link" data-ask>${L('কেন ভুল হলো? টিউটরকে জিজ্ঞেস করো', 'Why was it wrong? Ask the tutor')}</button>`); $('[data-ask]', el).onclick = () => ask('why', it, it.o[+b.dataset.k]); }
    if ($('[data-bad]', el)) $('[data-bad]', el).onclick = e => { e.currentTarget.outerHTML = `<p class="dim">${L('ধন্যবাদ। আমরা দেখব।', 'Thank you. We will look at it.')}</p>`; fetch(config.workerUrl.replace(/\/$/, '') + '/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: it.id, q: `${it.q} [${it.o[it.a]}]`, why: 'wrong' }) }).catch(() => {}); };
    if ($('[data-p]', el)) $('[data-p]', el).onclick = () => openPage(it.p);
    $('[data-go]', el).onclick = () => after(el.dataset.ok === '1'); $('[data-go]', el).focus({ preventScroll: true });
  });
}
/** A round of n questions that gets harder or easier as the student answers. */
export function quiz(el, items, { key, n = 5, done, openPage, topic, cls } = {}) {
  const used = new Set(), lad = ladder(key), size = topic !== undefined ? 10 : Math.min(n, items.length); let i = 0, right = 0;
  const step = () => {
    const it = topic !== undefined ? gen(cls, lad.lv, topic || undefined) : next(items, used, lad.lv); if (!it || i >= size) return end(); used.add(it.id);
    question(el, it, { openPage, last: i + 1 >= size, head: `<div class="dots" aria-hidden="true">${Array.from({ length: size }, (_, k) => `<i class="${k < i ? 'on' : k === i ? 'now' : ''}"></i>`).join('')}</div><p class="dim">${lvName(it.lv || 2)}${it.tn ? ', ' + esc(it.tn) : ''}</p>`, after: ok => { if (ok) right++; lad.step(ok); i++; step(); } });
  };
  const end = () => {
    const pc = Math.round(right / size * 100); state.quiz[key] = Math.max(state.quiz[key] || 0, pc); save(); if (pc >= 60) sound('win');
    el.innerHTML = `<p class="sum">${num(right)}/${num(size)}</p><p class="big">${right === size ? L('সবগুলো ঠিক!', 'Every one right!') : right * 2 >= size ? L('ভালো এগোচ্ছ।', 'You are getting there.') : L('পাঠটা আরেকবার দেখে আবার চেষ্টা করো।', 'Go through the lesson again, then have another go.')}</p><p class="dim">${L('পরের বার নতুন প্রশ্ন আর আগের ভুলগুলো আসবে।', 'Next time brings new questions and the ones you missed.')}</p>
      <div class="row wrap"><button class="btn quiet" id="qz-r">${L('আরেক রাউন্ড', 'Another round')}</button>${done ? `<button class="btn" id="qz-d">${L('ফিরে যাও', 'Go back')}</button>` : ''}</div>`;
    $('#qz-r', el).onclick = () => quiz(el, items, { key, n, done, openPage, topic, cls }); if (done) $('#qz-d', el).onclick = done;
  };
  step();
}

export function cards(el, list, { done } = {}) {
  let i = 0; const nextCard = () => {
    if (i >= list.length) { el.innerHTML = `<p class="big">${L('আজকের কার্ড শেষ।', 'That is all for today.')}</p><p>${L('ভুল হলে কার্ড কাল আবার আসবে। ঠিক হলে আসবে কিছুদিন পরে।', 'Cards you missed return tomorrow. Cards you knew come back later.')}</p>${done ? `<button class="btn" id="cd-d">${L('ফিরে যাও', 'Go back')}</button>` : ''}`; if (done) $('#cd-d', el).onclick = done; return; }
    const c = list[i];
    el.innerHTML = `<p class="dim">${num(i + 1)} / ${num(list.length)}</p><button class="flip" aria-label="${L('কার্ড উল্টাও', 'Flip the card')}"><span>${esc(c.q)}</span><small>${L('মনে মনে উত্তর দাও, তারপর টোকা দাও', 'Answer in your head, then tap')}</small></button><div class="row" id="cd-a"></div>`;
    $('.flip', el).onclick = e => { sound('tap'); e.currentTarget.classList.add('back'); e.currentTarget.innerHTML = `<span>${esc(c.a)}</span>`; e.currentTarget.onclick = null; $('#cd-a', el).innerHTML = `<button class="btn quiet" data-ok="0">${L('পারিনি', 'Missed it')}</button><button class="btn" data-ok="1">${L('পেরেছি', 'Knew it')}</button>`; $$('[data-ok]', el).forEach(b => b.onclick = () => { gradeCard(c.id, b.dataset.ok === '1'); i++; nextCard(); }); };
  };
  nextCard();
}
export function lessonCards(pack) {
  pack.cards.forEach((c, i) => { const id = cardId(pack.book, pack.no, i); if (!state.gone[id]) addCard(id, c.q, c.a, pack.book); });
  return dueCards().filter(c => c.id.startsWith(`${pack.book}:${pack.no}:`));
}
const fin = (el, done) => { sound('win'); setTimeout(() => { el.innerHTML = `<p class="big">${L('সব মিলে গেছে!', 'All done!')}</p><button class="btn" id="fn">${L('এগিয়ে যাও', 'Continue')}</button>`; $('#fn', el).onclick = done; }, 450); };

export function match(el, pairs, done) {
  let pick = null, left = pairs.length; const col = (side, a) => shuffle(a).map(([p, k]) => `<button data-s="${side}" data-k="${k}">${esc(p)}</button>`).join('');
  el.innerHTML = `<p class="q">${L('জোড়া মেলাও', 'Match the pairs')}</p><div class="pairs"><div>${col('l', pairs.map((p, k) => [p[0], k]))}</div><div>${col('r', pairs.map((p, k) => [p[1], k]))}</div></div><p class="say" aria-live="polite"></p>`;
  $$('.pairs button', el).forEach(b => b.onclick = () => {
    if (!pick || pick.dataset.s === b.dataset.s) { pick?.classList.remove('pick'); pick = b; b.classList.add('pick'); return; }
    if (pick.dataset.k === b.dataset.k) { sound('yes'); for (const z of [pick, b]) { z.classList.remove('pick'); z.classList.add('right'); z.disabled = true; } log('quiz'); $('.say', el).textContent = ''; if (!--left) fin(el, done); }
    else { sound('no'); pick.classList.remove('pick'); $('.say', el).textContent = L('এ দুটো জোড়া নয়। আবার দেখো।', 'Those two do not go together. Look again.'); }
    pick = null;
  });
}
export function sort(el, s, done) {
  const items = shuffle(s.items); let i = 0; const show = (msg = '') => {
    if (i >= items.length) return fin(el, done);
    el.innerHTML = `<p class="q">${L('কোন ঝুড়িতে যাবে?', 'Which basket does it go in?')}</p><p class="token">${esc(items[i][0])}</p><p class="say" aria-live="polite">${msg}</p><div class="opts two">${s.bins.map((b, k) => `<button data-b="${k}">${esc(b)}</button>`).join('')}</div>`;
    $$('[data-b]', el).forEach(b => b.onclick = () => { if (!items[i]) return; if (+b.dataset.b === items[i][1]) { sound('yes'); log('quiz'); i++; show(L('ঠিক।', 'Correct.')); } else { sound('no'); show(L('অন্য ঝুড়িটা ভেবে দেখো।', 'Think about the other basket.')); } });
  }; show();
}
export function order(el, o, done) {
  let mix = shuffle(o.items), n = 0; if (mix.every((x, i) => x === o.items[i])) mix = [...mix.slice(1), mix[0]];
  el.innerHTML = `<p class="q">${esc(o.title)}</p><ol class="slots">${o.items.map((_, i) => `<li><b>${num(i + 1)}</b><span></span></li>`).join('')}</ol><p class="say" aria-live="polite">${L('ঠিক ক্রমে একটার পর একটা টোকা দাও', 'Tap them one by one in the right order')}</p><div class="row wrap tokens">${mix.map(x => `<button>${esc(x)}</button>`).join('')}</div>`;
  $$('.tokens button', el).forEach((b, i) => b.onclick = () => { if (mix[i] === o.items[n]) { sound('yes'); $$('.slots span', el)[n].textContent = mix[i]; b.disabled = true; b.classList.add('gone'); n++; log('quiz'); $('.say', el).textContent = ''; if (n === mix.length) fin(el, done); } else { sound('no'); $('.say', el).textContent = L('এটার আগে আরেকটা আসবে।', 'Something else comes before that.'); } });
}
export function fill(el, f, done) {
  const [a, b] = f.t.split('___'), opt = shuffle(f.o.map((_, i) => i)); el.innerHTML = `<p class="q">${L('ফাঁকা জায়গায় কোনটা বসবে?', 'Which word fits?')}</p><p class="gap">${esc(a)}<i>?</i>${esc(b || '')}</p><p class="say" aria-live="polite"></p><div class="row wrap tokens">${opt.map(i => `<button data-i="${i}">${esc(f.o[i])}</button>`).join('')}</div><div class="after"></div>`; let first = true;
  $$('[data-i]', el).forEach(x => x.onclick = () => { const ok = +x.dataset.i === f.a; if (ok) { sound('yes'); $('.gap i', el).textContent = f.o[f.a]; $('.gap i', el).classList.add('in'); $$('[data-i]', el).forEach(z => z.disabled = true); log('quiz'); $('.say', el).textContent = ''; $('.after', el).innerHTML = `<div class="row between"><span></span><button class="btn" data-go>${L('এগিয়ে যাও', 'Continue')}</button></div>`; $('[data-go]', el).onclick = () => done(first); } else { first = false; sound('no'); x.disabled = true; x.classList.add('gone'); $('.say', el).textContent = L('এটা বসে না। আরেকটা দেখো।', 'That does not fit. Try another.'); } });
}
