// Avatars, badges and the daily challenge that everyone in a class shares.
import { state, save, award, log, L, num, $, dayKey, streak, className, esc } from './core.js';
import { gen } from './gen.js';
import * as G from './games.js';
import { patch } from './kantha.js';
import { icon } from './icons.js';
import { sound } from './sound.js';
const F = ['#c41e3a', '#2b5fb0', '#17805a', '#e79a1b', '#7a3f9b', '#0f7f86', '#d1571f', '#5b6b8c'];
/* Original faces: tiger, doel, elephant, hilsa, owl, frog, fox, turtle */
const eyes = (y = 47, d = 14, r = 4.5) => `<circle cx="${50 - d}" cy="${y}" r="${r}" fill="#221838"/><circle cx="${50 + d}" cy="${y}" r="${r}" fill="#221838"/>`, smile = (y = 64) => `<path d="M42 ${y}q8 7 16 0" fill="none" stroke="#221838" stroke-width="3" stroke-linecap="round"/>`;
export const AVATARS = [
  `<circle cx="27" cy="28" r="11" fill="#f08a24"/><circle cx="73" cy="28" r="11" fill="#f08a24"/><circle cx="50" cy="52" r="31" fill="#f59a34"/><ellipse cx="50" cy="65" rx="17" ry="12" fill="#fff"/><path d="M50 22v10M41 24l2 8M59 24l-2 8M20 50h10M21 59h9M80 50H70M79 59h-9" stroke="#221838" stroke-width="4" stroke-linecap="round"/><path d="M46 58h8l-4 5z" fill="#c41e3a"/>${eyes()}${smile(67)}`,
  `<circle cx="50" cy="52" r="31" fill="#221838"/><path d="M24 66q26 26 52 0-8 18-26 18T24 66z" fill="#fff"/><circle cx="38" cy="46" r="9" fill="#fff"/><circle cx="62" cy="46" r="9" fill="#fff"/>${eyes(47, 12)}<path d="M44 55h12l-6 11z" fill="#f0a81e"/>`,
  `<circle cx="22" cy="48" r="17" fill="#9aa6bb"/><circle cx="78" cy="48" r="17" fill="#9aa6bb"/><circle cx="50" cy="48" r="27" fill="#b4bfd1"/><path d="M43 56q0 24 6 26t9-7" fill="none" stroke="#9aa6bb" stroke-width="12" stroke-linecap="round"/>${eyes(43)}`,
  `<path d="M12 50Q42 16 74 50Q42 84 12 50Z" fill="#b9c8d6"/><path d="M72 50L92 32Q84 50 92 68Z" fill="#8fa3b5"/><path d="M12 50Q42 40 74 50" fill="none" stroke="#6f879c" stroke-width="3"/><path d="M42 38q8 12 0 24M54 40q7 10 0 20" fill="none" stroke="#6f879c" stroke-width="3"/><circle cx="28" cy="45" r="5" fill="#221838"/>`,
  `<path d="M24 22l14 10h24l14-10v34q0 28-26 28T24 56z" fill="#8a5a36"/><circle cx="37" cy="46" r="13" fill="#fff"/><circle cx="63" cy="46" r="13" fill="#fff"/>${eyes(46, 13, 6)}<path d="M45 56h10l-5 10z" fill="#f0a81e"/><path d="M38 72q12 8 24 0" fill="none" stroke="#d9b38c" stroke-width="3"/>`,
  `<circle cx="32" cy="32" r="13" fill="#5cae46"/><circle cx="68" cy="32" r="13" fill="#5cae46"/><ellipse cx="50" cy="56" rx="34" ry="26" fill="#6cc152"/><circle cx="32" cy="31" r="7" fill="#fff"/><circle cx="68" cy="31" r="7" fill="#fff"/>${eyes(32, 18)}<path d="M28 60q22 18 44 0" fill="none" stroke="#221838" stroke-width="3.500" stroke-linecap="round"/>`,
  `<path d="M20 20l20 14h20l20-14-4 36-26 28-26-28z" fill="#e0602a"/><path d="M24 56l26 28 26-28q-14 0-26 12-12-12-26-12z" fill="#fff"/>${eyes(50)}<circle cx="50" cy="70" r="5" fill="#221838"/>`,
  `<ellipse cx="50" cy="56" rx="32" ry="24" fill="#3c8a5a"/><path d="M50 34v44M30 44l40 24M70 44L30 68" stroke="#2a6a43" stroke-width="4"/><circle cx="50" cy="26" r="14" fill="#93c572"/>${eyes(24, 6, 3)}<path d="M45 31q5 4 10 0" fill="none" stroke="#221838" stroke-width="2.500" stroke-linecap="round"/>`,
];
export const avatar = i => `<svg viewBox="0 0 100 100" class="ava" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="${F[i % 8]}" opacity=".22"/>${AVATARS[(i || 0) % AVATARS.length]}</svg>`;

export function badges() {
  const done = Object.values(state.learn).filter(l => l.done), right = Object.values(state.q).reduce((a, q) => a + q[0], 0), found = Object.keys(state.found).length, st = streak(), full = Object.values(state.days).filter(d => (d.pages || 0) >= 3 && (d.quiz || 0) >= 5 && (d.cards || 0) >= 5).length, aced = state.mocks.some(m => m.n >= 10 && m.r / m.n >= .9), up = Object.entries(state.zone).some(([c, p]) => +c >= +state.me.cls && p >= 1000);
  const B = (m, n, need, t, d) => ({ m, on: n >= need, t, d: n >= need ? d : `${num(Math.min(n, need))}/${num(need)}` });
  return [B(5, done.length, 1, L('প্রথম পাঠ', 'First lesson'), L('পেয়েছ', 'Earned')), B(1, st, 7, L('টানা ৭ দিন', '7 days running'), L('পেয়েছ', 'Earned')), B(6, right, 100, L('১০০ সঠিক', '100 right'), L('পেয়েছ', 'Earned')), B(2, found, 3, L('3D অভিযাত্রী', '3D explorer'), L('পেয়েছ', 'Earned')), B(0, full, 10, L('১০টি পুরো নকশা', '10 full patches'), L('পেয়েছ', 'Earned')), B(4, aced ? 1 : 0, 1, L('পরীক্ষায় ৯০%', '90% in a test'), L('পেয়েছ', 'Earned')), B(7, up ? 1 : 0, 1, L('নতুন ঘর খোলা', 'Opened a room'), L('পেয়েছ', 'Earned')), B(3, Object.keys(state.daily).length, 10, L('১০ চ্যালেঞ্জ', '10 challenges'), L('পেয়েছ', 'Earned'))];
}

export const dailyDone = () => dayKey() in state.daily;
/** Same date and class give the same questions on every phone. */
export function dailySet(cls, day) {
  let h = 2166136261; for (const c of `${day}/${cls}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const real = Math.random; Math.random = () => { h = (h + 0x6D2B79F5) >>> 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  try { const out = []; for (let i = 0; out.length < 5 && i < 60; i++) { const g = gen(cls, [1, 1, 2, 2, 3][out.length]); if (!out.some(o => o.q === g.q)) out.push(g); } return out; } finally { Math.random = real; }
}
export function daily(main, go) {
  const day = dayKey(), cls = +state.me.cls; main.innerHTML = `<section class="wrap narrow"><div class="crumb"><a class="ib" href="#/" aria-label="${L('ফিরে যাও', 'Go back')}">${icon('back')}</a><h1>${L('আজকের চ্যালেঞ্জ', 'Today’s challenge')}</h1></div><div class="lab" id="dl"></div></section>`; const el = $('#dl');
  if (dailyDone()) { el.innerHTML = `<p class="sum">${num(state.daily[day])}/${num(5)}</p><p class="big center">${L('আজকের চ্যালেঞ্জ হয়ে গেছে। কাল নতুন ৫টি আসবে।', 'Done for today. Five new ones arrive tomorrow.')}</p>`; return; }
  const set = dailySet(cls, day); let i = 0, right = 0; const step = () => { if (i >= 5) { state.daily[day] = right; save(); award(right === 5 ? 100 : right * 10); sound('win'); el.innerHTML = `<p class="sum">${num(right)}/${num(5)}</p><p class="big center">${right === 5 ? L('পাঁচে পাঁচ! বাড়তি ১০০ পয়েন্ট।', 'Five out of five! 100 bonus points.') : L('কাল আবার চেষ্টা করো। পাঁচটাই ঠিক হলে ১০০ পয়েন্ট।', 'Try again tomorrow. All five right earns 100 points.')}</p><button class="btn wide" id="dl-e">${L('শেষ', 'Done')}</button>`; $('#dl-e').onclick = () => go('#/'); return; }
    G.question(el, set[i], { last: i === 4, head: `<div class="dots" aria-hidden="true">${set.map((_, k) => `<i class="${k < i ? 'on' : k === i ? 'now' : ''}"></i>`).join('')}</div><p class="dim">${className(cls)}</p>`, after: ok => { if (ok) right++; i++; step(); } }); };
  el.innerHTML = `<p class="big">${L(`${className(cls)}র সবাই আজ এই একই ৫টি প্রশ্ন পাচ্ছে। একবারই সুযোগ।`, `Everyone in ${className(cls)} gets these same 5 questions today. You have one go.`)}</p><button class="btn wide" id="dl-g">${L('শুরু', 'Start')}</button>`; $('#dl-g').onclick = () => { state.daily[day] = 0; save(); step(); };
}
