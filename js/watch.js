// Plays a lesson film on the student's own phone: picture and voice are made while it runs, so it costs no data and every lesson has one at once.
import { L, esc, $, $$, log, toast, className } from './core.js'; import { Film, length, reels } from './film.js'; import { readAloud, quiet, noVoice, warm } from './voice.js'; import { icon } from './icons.js';
export { reels };
export async function watch(el, p, { reel = 0, book, next, done } = {}) {
  let wide = innerWidth > innerHeight * 1.1; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; el.innerHTML = `<div class="film ${wide ? '' : 'tall'}"><canvas role="img" aria-label="${esc(p.title)}"></canvas><button class="big" data-go aria-label="${L('চালাও', 'Play')}">${icon('film')}</button></div><p class="sr" aria-live="polite"></p><input type="range" class="seek" min="0" value="0" aria-label="${L('কোথায় আছ', 'Position')}"><div class="row filmbar"><button class="btn quiet" data-j="-1">${L('আগের ধাপ', 'Step back')}</button><button class="btn" data-go2></button><button class="btn quiet" data-j="1">${L('পরের ধাপ', 'Next step')}</button></div>${wide || !document.fullscreenEnabled ? '' : `<p class="dim">${L('ফোন আড়াআড়ি ধরলে বড় দেখা যাবে।', 'Turn the phone sideways for a wider picture.')}</p>`}`;
  const make = () => new Film($('canvas', el), p, { reel, wide, ratio: Math.min(1.5, devicePixelRatio || 1), book: book?.t || '', cls: book ? className(book.cls) : '' }); let f = make(); const B = f.beats, seek = $('.seek', el), heads = B.map((b, i) => ['cover', 'head', 'ask', 'end'].includes(b.k) ? i : -1).filter(i => i >= 0); seek.max = B.length - 1; await f.ready(); if (p.lang !== 'en') warm();
  let i = 0, on = false, t0 = 0, T = 3, raf = 0, alive = true, run = 0, last = 0, mute = false, timer = 0;
  const label = () => { $('[data-go2]', el).textContent = on ? L('থামাও', 'Pause') : i ? L('চালাও', 'Go on') : L('ভিডিও চালাও', 'Play the video'); $('.big', el).hidden = on; }, at = k => { i = k; t0 = performance.now(); T = length(B[k]); seek.value = k; f.load(k); $('.sr', el).textContent = mute ? B[k].say : ''; };
  const frame = now => { if (!alive) return; raf = requestAnimationFrame(frame); if (!f.cv.isConnected) return stop(); if (now - last < 30) return; f.dt = Math.min(.1, (now - last) / 1000) * (on && !calm ? 1 : 0); last = now; f.draw(i, on ? (now - t0) / 1000 : 9, Math.max(T, .1)); };
  const wait = (s, me) => new Promise(k => { timer = setTimeout(() => k(me === run), s * 1000); });
  /** Plays from beat k. The voice says where it is; where nothing can be heard the text sets the pace. */
  async function play(k) {
    const me = ++run; on = true; label(); clearTimeout(timer); at(k);
    while (alive && me === run && k < B.length) {
      if (B[k].wait || mute || !B[k].say) { at(k); if (!await wait(length(B[k]), me)) return; k++; continue; } let e = k; while (e < B.length && !B[e].wait && B[e].say) e++;
      const from = k; let fin, heard = new Promise(r => { fin = r; }); const ok = await readAloud(B.slice(from, e).map(b => b.say), { lang: p.lang, mark: m => { if (me !== run) return; if (m < 0) fin(1); else if (from + m !== i || !m) at(from + m); } }); if (me !== run) return; if (!ok) { mute = true; toast(noVoice(L)); continue; } await heard; if (me !== run) return; if (i < e - 1) return pause(); // somebody closed the voice if (!await wait(.4, me)) return; k = e;
    }
    if (me !== run || !alive) return; on = false; log('pages'); label(); $('.film', el).insertAdjacentHTML('beforeend', `<div class="after2">${next ? `<button class="btn" data-n>${L('পরের পর্ব', 'Next part')}</button>` : ''}<button class="btn ${next ? 'quiet' : ''}" data-d>${L('এবার নিজে করি', 'Now I try it')}</button></div>`); if (next) $('[data-n]', el).onclick = next; $('[data-d]', el).onclick = done;
  }
  const pause = () => { run++; on = false; clearTimeout(timer); quiet(); label(); }, toggle = () => { $('.after2', el)?.remove(); on ? pause() : play(i >= B.length - 1 ? 0 : i); };
  $('[data-go]', el).onclick = $('[data-go2]', el).onclick = f.cv.onclick = toggle; seek.oninput = () => { const was = on; pause(); at(+seek.value); if (was) play(i); }; $$('[data-j]', el).forEach(b => b.onclick = () => { $('.after2', el)?.remove(); const d = +b.dataset.j, k = d > 0 ? heads.find(h => h > i) ?? B.length - 1 : [...heads].reverse().find(h => h < i - 1) ?? 0, was = on; pause(); at(k); if (was) play(k); });
  /** The phone was turned: the same film goes on in the other shape. */
  const turn = async () => { const w = innerWidth > innerHeight * 1.1; if (w === wide || !alive) return; wide = w; $('.film', el).classList.toggle('tall', !w); const old = f, g = make(); g.birds = old.birds; g.cv.onclick = toggle; f = g; old.free(); f.load(i); }; addEventListener('resize', turn);
  const hide = () => { if (document.hidden && on) pause(); }; document.addEventListener('visibilitychange', hide); label(); at(0); raf = requestAnimationFrame(frame);
  function stop() { if (!alive) return; alive = false; run++; clearTimeout(timer); cancelAnimationFrame(raf); quiet(); f.free(); removeEventListener('resize', turn); document.removeEventListener('visibilitychange', hide); } return stop;
}
