// The lesson as a journey: one small idea at a time, and something to do after each.
import { state, save, log, award, L, num, esc, $, $$, toast, dayKey, shuffle } from './core.js';
import { pool, next, ladder } from './bank.js';
import * as G from './games.js';
import { LABS, run } from './labs.js';
import { show3d } from './scene3d.js';
import { bird, icon } from './icons.js';
import { act } from './acts.js';
import { sound } from './sound.js';
import { readAloud, quiet, noVoice, warm } from './voice.js';
import { tutor, tutorOn, tutorTitle } from './tutor.js';
import { langOf } from './tongue.js';
import { config } from './config.js';

/** A lesson may have one 3D scene (older files) or several, each tied to a step. */
export const scenesOf = p => p.scenes?.length ? p.scenes : p.scene ? [p.scene] : [];
/** Builds the path from whatever the lesson has. */
export function plan(p) {
  const qs = pool(p), used = new Set(), out = [{ k: 'hook' }], at3 = scenesOf(p).map((s, j) => ({ k: '3d', j, at: s.at ?? null })), extra = [LABS[p.lab] && { k: 'lab' }, p.match?.length > 2 && { k: 'match' }, p.order?.items?.length > 2 && { k: 'order' }, p.sort && { k: 'sort' }].filter(Boolean);
  p.summary.forEach((s, i) => {
    const n = (p.parts || []).findIndex((x, n) => n && x.at === i); if (n > 0) out.push({ k: 'part', n }); out.push({ k: 'say', i }); const f = (p.fill || []).find(x => x.s === i), q = qs.filter(x => x.s === i && !used.has(x.id)).sort((a, b) => a.lv - b.lv)[0] || (qs[0]?.s === undefined && qs.find(x => !used.has(x.id)));
    if (f) out.push({ k: 'fill', f }); if (q && (!f || i % 2)) { used.add(q.id); out.push({ k: 'q', id: q.id }); } const here = at3.filter(x => x.at === i); if (here.length) here.forEach(x => { out.push(x); at3.splice(at3.indexOf(x), 1); }); else { const free = at3.find(x => x.at === null || x.at < i); if (free) { out.push(free); at3.splice(at3.indexOf(free), 1); } else if (extra.length) out.push(extra.shift()); }
    (p.acts || []).forEach((a, j) => { if (a.at === i) out.push({ k: 'act', j }); });
  });
  at3.forEach(x => out.push(x)); extra.forEach(x => out.push(x)); out.push({ k: 'final' }); return out;
}
/** The steps around step i, for the tutor: in a long lesson the beginning is not what the student is asking about. */
export const near = (p, i = 0) => p.summary.slice(Math.max(0, Math.min(i - 4, p.summary.length - 9))).map(s => `${s.h}: ${s.t}`).join('\n').slice(0, 3000);
export function learn(root, p, { part, exit, openPage, title, child, book }) {
  const key = `${p.book}:${p.no}`, steps = plan(p), qs = pool(p), rec = state.learn[key] ||= { step: 0, stars: 0 }; if (rec.v !== p.at) { if (rec.v || p.full) rec.step = 0; rec.v = p.at; } /* a lesson that was written again starts from the beginning */ let i = p.parts?.[part] ? part && steps.findIndex(s => s.k === 'part' && s.n === part) + 1 : rec.step >= steps.length - 1 || rec.done ? 0 : rec.step, stopStep = null, good = 0, all = 0, alive = true;
  root.innerHTML = `<div class="learn"><header><button class="ib" id="ln-x" aria-label="${L('বন্ধ করো', 'Close')}">${icon('x')}</button><div class="path" role="progressbar" aria-label="${esc(title)}"><i></i></div><button class="ib" id="ln-back" aria-label="${L('আগের ধাপ', 'Previous step')}">${icon('undo')}</button></header><div class="stagebox" id="ln-s"></div>${tutorOn() || config.preview ? `<button class="askme" id="ln-ask">${icon('q')} ${L('বুঝিনি, জিজ্ঞেস করি', 'I have a question')}</button><aside class="sheet" id="ln-sheet" hidden><div class="sheethead"><h2></h2><button class="ib" id="ln-sx" aria-label="${L('বন্ধ করো', 'Close')}">${icon('x')}</button></div><div class="sheetbody"></div></aside>` : ''}</div>`;
  const box = $('#ln-s'), mark = ok => { all++; if (ok) good++; };
  $('#ln-x').onclick = exit; $('#ln-back').onclick = () => { if (i) { i--; show(); } };
  // The tutor sees the step the student is on, so nobody has to explain where they are stuck.
  let endAsk = null; const lang = book && !book.mine ? langOf(book.t, book.stream) : p.lang || 'bn', sheet = $('#ln-sheet'), shut = () => { endAsk?.(); endAsk = null; if (sheet) sheet.hidden = true; };
  const seen = () => { const s = steps[i], q = s.k === 'q' && qs.find(q => q.id === s.id); return s.k === 'say' ? `${p.summary[s.i].h}: ${p.summary[s.i].t}` : q ? `A question the student is working on. Do not give the answer away: ${q.q} Options: ${q.o.join(' / ')}` : s.k === 'fill' ? `A sentence with a blank. Do not give the answer away: ${s.f.t} Options: ${s.f.o.join(' / ')}` : s.k === '3d' ? `A 3D model: ${scenesOf(p)[s.j].title}. Parts: ${scenesOf(p)[s.j].parts.map(x => x.n).join(', ')}` : s.k === 'act' ? `An activity: ${p.acts[s.j].title || ''} ${p.acts[s.j].text || ''}` : p.goal; };
  const askTutor = (first, step = seen) => { if (!sheet) return; quiet(); shut(); $('h2', sheet).textContent = tutorTitle(lang); sheet.hidden = false; endAsk = tutor($('.sheetbody', sheet), { lang, cls: book?.cls || state.me?.cls, book: [book?.t, p.title || title].filter(Boolean).join(', '), notes: near(p, steps.slice(0, i + 1).findLast(s => s.k === 'say')?.i), step, first }); };
  const T = (bn, en) => lang === 'en' ? en : bn, stuck = sheet && ((k, q, mine) => askTutor(k === 'hint' ? T(`আমি “${mine}” ভেবেছিলাম, সেটা ঠিক নয়। উত্তর না বলে একটা ইঙ্গিত দাও।`, `I chose “${mine}” and it is not right. Give me a hint without telling the answer.`) : T(`আমি “${mine}” বেছেছিলাম। কেন ভুল হলো?`, `I chose “${mine}”. Why is it wrong?`), () => k === 'hint' ? `A question the student is working on. Do not give the answer away: ${q.q} Options: ${q.o.join(' / ')}` : `The student got this question wrong: ${q.q} Options: ${q.o.join(' / ')} Right answer: ${q.o[q.a]}. Reason: ${q.why}`));
  if (sheet) { $('#ln-ask').onclick = () => sheet.hidden ? askTutor() : shut(); $('#ln-sx').onclick = shut; }
  const go = () => { i++; rec.step = Math.max(rec.step || 0, i); save(); show(); };
  const nextBtn = (t = L('এগিয়ে যাও', 'Continue')) => `<button class="btn wide" data-next>${t}</button>`, bind = () => { $('[data-next]', box).onclick = () => { sound('tap'); go(); }; };
  function words(t) { let h = esc(t); for (const w of [...(p.words || [])].sort((a, b) => b.w.length - a.w.length)) { const e = esc(w.w); if (h.includes(e) && !h.includes(`>${e}<`)) h = h.replace(e, `<button class="gl" data-w="${esc(w.m)}">${e}</button>`); } return h; }
  const talk = (html, mood = '') => `<div class="talk">${child ? bird(mood) : ''}<div class="bubble">${html}</div></div>`;
  function show() {
    stopStep?.(); stopStep = null; shut(); quiet(); if (!alive) return; const s = steps[i]; box.className = 'stagebox in-' + s.k; $('.path i', root).style.width = i / (steps.length - 1) * 100 + '%'; $('#ln-back').disabled = !i; scrollTo(0, 0);
    if (s.k === 'hook') { box.innerHTML = `${talk(`<p class="big">${esc(p.hook || p.goal)}</p>`, 'think')}<p>${L('উত্তরটা মনে মনে ভাবো। তারপর চলো দেখি তুমি ঠিক ভেবেছিলে কি না।', 'Have a guess first. Then let us see if you were right.')}</p><p class="dim">${L('এই পাঠ শেষে:', 'By the end:')} ${esc(p.goal)}</p>${nextBtn(L('চলো শুরু করি', 'Let’s go'))}`; bind(); }
    if (s.k === 'part') { const N = p.parts.length, x = p.parts[s.n]; box.innerHTML = `${talk(`<p class="big">${L(`${num(N)} ভাগের ${num(s.n)} ভাগ শেষ!`, `Part ${s.n} of ${N} done!`)}</p>`, 'happy')}<p>${L('এরপর:', 'Next:')} <b>${esc(x.h)}</b></p><p class="dim">${L('এখন থামলেও ক্ষতি নেই, এখান থেকেই আবার শুরু হবে।', 'You can stop here. You will start again from this point.')}</p>${nextBtn(L('পরের ভাগে যাই', 'On to the next part'))}<button class="btn quiet wide" data-stop>${L('আজ এ পর্যন্ত', 'That is enough for today')}</button>`; bind(); $('[data-stop]', box).onclick = exit; }
    if (s.k === 'say') {
      const x = p.summary[s.i], parts = x.t.match(/[^।.?!]+[।.?!]+(?=\s|$)|[^।.?!]+$/g)?.map(t => t.trim()).filter(Boolean) || [x.t]; let n = 1;
      box.innerHTML = `<h2>${esc(x.h)}</h2>${talk('<div class="lines"></div>')}<div class="row wrap"><button class="btn quiet" data-hear>${icon('sound')} ${L('শোনাও', 'Listen')}</button>${x.p && openPage ? `<button class="btn quiet" data-p>${L('বইয়ের পাতা', 'Book page')}</button>` : ''}</div><p class="mean" aria-live="polite"></p>${nextBtn()}`;
      const lines = $('.lines', box), draw = () => { lines.innerHTML = parts.slice(0, n).map((t, k) => `<p class="${k === n - 1 ? 'new' : ''}">${words(t)}</p>`).join(''); $('[data-next]', box).textContent = n < parts.length ? L('তারপর?', 'And then?') : L('বুঝেছি', 'Got it'); $$('.gl', box).forEach(b => b.onclick = () => { $('.mean', box).innerHTML = `<b>${esc(b.textContent)}</b>: ${esc(b.dataset.w)}`; sound('tap'); }); };
      draw(); $('[data-next]', box).onclick = () => { sound('tap'); if (n < parts.length) { n++; draw(); } else { log('pages'); go(); } };
      const hear = async () => { n = parts.length; draw(); if (!await readAloud([x.h + '।', ...parts], { lang: p.lang, mark: k => { if (box.contains(lines)) $$('.lines p', box).forEach((e, j) => e.classList.toggle('read', j === k - 1)); } })) toast(noVoice(L)); };
      $('[data-hear]', box).onclick = hear; if (state.auto) hear();
      if ($('[data-p]', box)) $('[data-p]', box).onclick = () => openPage(x.p);
    }
    if (s.k === 'q') G.question(box, qs.find(q => q.id === s.id), { retry: true, ask: stuck, openPage, after: ok => { mark(ok); go(); } });
    if (s.k === 'fill') G.fill(box, s.f, ok => { mark(ok); go(); });
    if (s.k === 'match') G.match(box, p.match, go); if (s.k === 'sort') G.sort(box, p.sort, go); if (s.k === 'order') G.order(box, p.order, go);
    if (s.k === 'act') act(box, p.acts[s.j], ok => { mark(ok); go(); });
    if (s.k === '3d' || s.k === 'lab') {
      box.innerHTML = `<h2>${s.k === '3d' ? esc(scenesOf(p)[s.j].title) : L(...LABS[p.lab].t)}</h2><div class="lab"></div>${nextBtn(L('দেখা হলো, এগোই', 'Seen it, continue'))}`; bind();
      if (s.k === 'lab') stopStep = run[p.lab]($('.lab', box)); else { let off, dead; stopStep = () => { dead = true; off?.(); }; show3d($('.lab', box), scenesOf(p)[s.j]).then(f => dead ? f() : off = f); }
    }
    if (s.k === 'final') {
      const lad = ladder(key), used = new Set(); let n = 0, right = 0; const size = Math.min(3, qs.length);
      const one = () => { const it = n < size && next(qs, used, lad.lv); if (!it) return finish(right, size); used.add(it.id); G.question(box, it, { ask: stuck, openPage, last: n + 1 >= size, head: `<p class="dim">${L('শেষ যাচাই', 'Final check')} ${num(n + 1)}/${num(size)}</p>`, after: ok => { mark(ok); lad.step(ok); if (ok) right++; n++; one(); } }); }; one();
    }
  }
  function finish() {
    const pc = all ? good / all : 1, stars = pc >= .85 ? 3 : pc >= .6 ? 2 : 1; const firstTime = !rec.done; rec.done ||= dayKey(); rec.stars = Math.max(rec.stars || 0, stars); rec.step = 0; if (firstTime) { G.lessonCards(p); award(20 * stars); } save(); sound('win');
    $('.path i', root).style.width = '100%';
    box.innerHTML = `<div class="finish">${child ? bird('happy') : ''}<div class="stars" role="img" aria-label="${L(`${num(stars)}টি ফুল`, `${stars} of 3 flowers`)}">${[1, 2, 3].map(n => icon('flower', n <= stars ? 'on' : '')).join('')}</div><p class="big">${[, L('শেষ করেছ! আরেকবার করলে আরও পাকা হবে।', 'You finished. One more go will make it stick.'), L('ভালো হয়েছে! দু-একটা জায়গা আবার দেখো।', 'Well done. One or two spots need another look.'), L('দারুণ! পাঠটা তোমার আয়ত্তে।', 'Excellent. This lesson is yours.')][stars]}</p>
      <p>${esc(p.hook || '')}</p><p class="dim">${L('এবার উত্তরটা কাউকে নিজের ভাষায় বুঝিয়ে বলো। বোঝাতে পারলেই শেখা হয়।', 'Now explain the answer to someone in your own words. If you can teach it, you know it.')}</p>${firstTime ? `<p class="dim">${L(`${num(p.cards.length)}টি কার্ড তোমার তালিকায় যোগ হলো।`, `${p.cards.length} cards were added to your deck.`)}</p>` : ''}<button class="btn wide" id="ln-end">${L('শেষ', 'Done')}</button></div>`;
    $('#ln-end').onclick = exit;
  }
  if (p.lang !== 'en') warm(); show(); return () => { alive = false; shut(); stopStep?.(); quiet(); };
}
