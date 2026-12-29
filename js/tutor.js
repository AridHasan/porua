// The live tutor. It talks only to your own Worker, never straight to an AI company.
import { L, esc, $, $$, state, toast } from './core.js';
import { config } from './config.js';
import { icon } from './icons.js';
import { readAloud, noVoice } from './voice.js';
export const tutorOn = () => !!config.workerUrl;

export function tutor(el, ctx) {
  const hist = [];
  const chips = [['সহজ করে বোঝাও', 'Explain it simply'], ['বাস্তব উদাহরণ দাও', 'Give a real-life example'], ['শুধু একটা ইঙ্গিত দাও', 'Give me just a hint'], ['আমাকে একটা প্রশ্ন করো', 'Ask me a question']];
  el.innerHTML = `<div class="chat" aria-live="polite"><p class="ai">${ctx.image ? L('যে অংশটা কেটেছ, সেটা দেখছি। কী জানতে চাও?', 'I can see the part you selected. What would you like to know?') : L('এই পৃষ্ঠার কোন জায়গাটা কঠিন লাগছে?', 'Which part of this page feels hard?')}</p></div>
    ${ctx.image ? `<img class="snip" src="${ctx.image}" alt="${L('বাছাই করা অংশ', 'Selected part')}">` : ''}
    <div class="row wrap chips">${chips.map((c, i) => `<button data-c="${i}">${L(...c)}</button>`).join('')}</div>
    <form class="ask"><input id="tu-q" maxlength="500" autocomplete="off" aria-label="${L('প্রশ্ন', 'Question')}" placeholder="${L('প্রশ্ন লেখো', 'Type a question')}"><button class="btn">${L('পাঠাও', 'Send')}</button></form>
    <p class="dim">${L('টিউটর একটা AI, তাই ভুল করতে পারে। বইয়ের সঙ্গে মিলিয়ে নাও। নিজের নাম, ঠিকানা বা ফোন নম্বর লিখো না।', 'The tutor is an AI and can be wrong. Check it against the book. Never type your name, address or phone number.')}</p>`;
  const chat = $('.chat', el), add = (who, t) => { const p = document.createElement('p'); p.className = who; p.textContent = t; chat.append(p); p.scrollIntoView({ block: 'nearest' }); return p; };
  const send = async q => {
    if (!q.trim() || el.dataset.busy) return; add('me', q); $('#tu-q', el).value = '';
    if (!tutorOn()) return add('ai', L('টিউটর এখনো চালু হয়নি। Worker বসালে এখানে উত্তর আসবে।', 'The tutor is not switched on yet. Answers appear here once the Worker is set up.'));
    el.dataset.busy = 1; const wait = add('ai wait', L('ভাবছি', 'Thinking'));
    try {
      const r = await fetch(config.workerUrl.replace(/\/$/, '') + '/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q, history: hist.slice(-6), cls: state.me?.cls, lang: state.lang, book: ctx.book, page: ctx.page, notes: ctx.notes, image: ctx.image || ctx.pageImage?.() }) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 429) wait.textContent = j.code === 'quota' ? L('আজকের সব প্রশ্ন শেষ। কাল আবার এসো। এখন পাঠের কুইজটা খেলতে পারো।', 'Today’s questions are used up. Come back tomorrow, or try the lesson quiz now.') : L('একটু ধীরে। এক মিনিট পরে আবার জিজ্ঞেস করো।', 'Slow down a little. Ask again in a minute.');
      else if (!r.ok || !j.a) throw 0;
      else { wait.textContent = j.a; const h = document.createElement('button'); h.className = 'ib hearit'; h.innerHTML = icon('sound'); h.setAttribute('aria-label', L('শোনাও', 'Listen')); h.onclick = () => readAloud([j.a], { lang: /[\u0980-\u09ff]/.test(j.a) ? 'bn' : 'en' }).then(ok => ok || toast(noVoice(L))); wait.append(h); hist.push({ role: 'user', content: q }, { role: 'assistant', content: j.a }); }
    } catch { wait.textContent = L('উত্তর আনা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করো।', 'Could not get an answer. Check the internet and try again.'); }
    wait.classList.remove('wait'); delete el.dataset.busy;
  };
  $('form', el).onsubmit = e => { e.preventDefault(); send($('#tu-q', el).value); };
  $$('[data-c]', el).forEach(b => b.onclick = () => send(L(...chips[+b.dataset.c])));
}
