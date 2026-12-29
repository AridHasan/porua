// The live tutor. It talks only to your own Worker, never straight to an AI company.
// It speaks the language of the book, not of the app's buttons: see tongue.js.
import { L, esc, $, $$, state, toast } from './core.js';
import { config } from './config.js';
import { icon } from './icons.js';
import { readAloud, noVoice } from './voice.js';
import { spoken } from './tongue.js';
export const tutorOn = () => !!config.workerUrl;
export const tutorTitle = lang => lang === 'en' ? 'Ask the tutor' : 'টিউটরকে জিজ্ঞেস করো';

/** ctx: lang (the book's language), book, page, notes, image or pageImage(), step() = what is on the lesson screen, chips. Returns a function that stops it. */
export function tutor(el, ctx) {
  const hist = [], T = (bn, en) => ctx.lang === 'en' ? en : bn; let busy = false, gone = false;
  const chips = ctx.chips || [['সহজ করে বোঝাও', 'Explain it simply'], ['বাস্তব উদাহরণ দাও', 'Give a real-life example'], ['শুধু একটা ইঙ্গিত দাও', 'Give me just a hint'], ['আমাকে একটা প্রশ্ন করো', 'Ask me a question']];
  el.innerHTML = `<div class="tutor" lang="${ctx.lang === 'en' ? 'en' : 'bn'}"><div class="chat" aria-live="polite"><p class="ai">${ctx.image ? T('যে অংশটা কেটেছ, সেটা দেখছি। কী জানতে চাও?', 'I can see the part you selected. What would you like to know?') : ctx.step ? T('এই ধাপের কোন জায়গাটা কঠিন লাগছে?', 'Which part of this step feels hard?') : T('এই পৃষ্ঠার কোন জায়গাটা কঠিন লাগছে?', 'Which part of this page feels hard?')}</p></div>
    ${ctx.image ? `<img class="snip" src="${ctx.image}" alt="${T('বাছাই করা অংশ', 'Selected part')}">` : ''}
    <div class="row wrap chips">${chips.map((c, i) => `<button data-c="${i}">${T(...c)}</button>`).join('')}</div>
    <form class="ask"><input id="tu-q" maxlength="500" autocomplete="off" aria-label="${T('প্রশ্ন', 'Question')}" placeholder="${T('প্রশ্ন লেখো', 'Type a question')}"><button class="btn">${T('পাঠাও', 'Send')}</button></form>
    <p class="dim">${T('টিউটর একটা AI, তাই ভুল করতে পারে। বইয়ের সঙ্গে মিলিয়ে নাও। নিজের নাম, ঠিকানা বা ফোন নম্বর লিখো না।', 'The tutor is an AI and can be wrong. Check it against the book. Never type your name, address or phone number.')}</p></div>`;
  const chat = $('.chat', el), add = (who, t) => { const p = document.createElement('p'); p.className = who; p.textContent = t; chat.append(p); chat.scrollTop = chat.scrollHeight; return p; };
  const WHY = { slow: () => T('একটু ধীরে। এক মিনিট পরে আবার জিজ্ঞেস করো।', 'Slow down a little. Ask again in a minute.'), quota: () => T('আজকের সব প্রশ্ন শেষ। কাল আবার এসো। এখন পাঠের কুইজটা খেলতে পারো।', 'Today’s questions are used up. Come back tomorrow, or try the lesson quiz now.'), net: () => T('ইন্টারনেট নেই মনে হচ্ছে। সংযোগ দেখে আবার চেষ্টা করো।', 'You seem to be offline. Check the connection and try again.'), late: () => T('উত্তর আসতে বেশি সময় লাগছে। আবার চেষ্টা করো।', 'The answer is taking too long. Try again.'), ai: () => T('টিউটর এখন উত্তর দিতে পারছে না। একটু পরে আবার চেষ্টা করো।', 'The tutor cannot answer just now. Try again in a little while.') };
  async function post(q) {
    let image = ctx.image; if (!image) try { image = ctx.pageImage?.(); } catch {}
    let r; try { r = await fetch(config.workerUrl.replace(/\/$/, '') + '/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout?.(60000), body: JSON.stringify({ q, history: hist.slice(-6), cls: ctx.cls || state.me?.cls, lang: ctx.lang === 'en' ? 'en' : 'bn', book: ctx.book, page: ctx.page, notes: ctx.notes, step: ctx.step?.(), image }) }); } catch (e) { throw e.name === 'TimeoutError' ? 'late' : navigator.onLine === false ? 'net' : 'ai'; }
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.a) throw WHY[j.code] ? j.code : 'ai'; return j.a;
  }
  async function send(q) {
    q = q.trim(); if (!q || busy) return; add('me', q); $('#tu-q', el).value = '';
    if (!tutorOn()) return add('ai', T('টিউটর এখনো চালু হয়নি। Worker বসালে এখানে উত্তর আসবে।', 'The tutor is not switched on yet. Answers appear here once the Worker is set up.'));
    answer(q, add('ai wait', T('ভাবছি', 'Thinking')));
  }
  async function answer(q, box) {
    busy = true; box.className = 'ai wait'; box.textContent = T('ভাবছি', 'Thinking'); const b = document.createElement('button');
    try { const a = await post(q); if (gone) return; box.textContent = a; hist.push({ role: 'user', content: q }, { role: 'assistant', content: a }); b.className = 'ib hearit'; b.innerHTML = icon('sound'); b.setAttribute('aria-label', L('শোনাও', 'Listen')); b.onclick = () => readAloud(a.match(/[^।.?!\n]+[।.?!\n]*/g) || [a], { lang: spoken(a) || 'bn' }).then(ok => ok || toast(noVoice(L))); }
    catch (k) { if (gone) return; box.textContent = (WHY[k] || WHY.ai)() + ' '; if (k !== 'quota') { b.className = 'link'; b.textContent = T('আবার চেষ্টা', 'Try again'); b.onclick = () => { if (!busy) answer(q, box); }; } }
    box.classList.remove('wait'); if (b.className) box.append(b); busy = false; chat.scrollTop = chat.scrollHeight;
  }
  $('form', el).onsubmit = e => { e.preventDefault(); send($('#tu-q', el).value); };
  $$('[data-c]', el).forEach(b => b.onclick = () => send(T(...chips[+b.dataset.c])));
  if (ctx.first) send(ctx.first); return () => { gone = true; };
}
