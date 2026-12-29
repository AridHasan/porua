// Hands-on activities. They need no internet, no PDF and no AI.
import { L, num, $, $$, log, state, save, shuffle, zoneNow } from './core.js';
import { sound } from './sound.js';

export const LABS = {
  trace: { t: ['বর্ণ লেখা', 'Trace letters'], d: ['আঙুল দিয়ে অক্ষরের ওপর লেখো', 'Write over the letter with a finger'], cls: [1, 2, 3], m: 5 },
  namta: { t: ['নামতার দৌড়', 'Times table sprint'], d: ['৬০ সেকেন্ডে কটা পারো?', 'How many in 60 seconds?'], cls: [2, 3, 4, 5, 6, 7, 8], m: 6 },
  fraction: { t: ['ভগ্নাংশের ফিতা', 'Fraction strips'], d: ['দুটি ভগ্নাংশ পাশাপাশি রেখে মাপো', 'Lay two fractions side by side'], cls: [3, 4, 5, 6], m: 4 },
  states: { t: ['বরফ, পানি, বাষ্প', 'Ice, water, steam'], d: ['তাপ বাড়িয়ে অণুর নাচ দেখো', 'Add heat and watch the molecules'], cls: [4, 5, 6, 7, 8, 9, 10], m: 0 },
  molecule: { t: ['অণু বানাও', 'Build a molecule'], d: ['পরমাণু জুড়ে পানি তৈরি করো', 'Join atoms to make water'], cls: [5, 6, 7, 8, 9, 10], m: 1 },
  friction: { t: ['ঘর্ষণের দৌড়', 'Friction run'], d: ['কোন মেঝেতে বল বেশি দূর যায়?', 'Which floor lets the ball roll farthest?'], cls: [4, 5, 6, 7, 8], m: 1 },
  line: { t: ['সরলরেখা ধরো', 'Catch the line'], d: ['ঢাল বদলে রেখাকে বিন্দুতে নাও', 'Tune the slope to hit both points'], cls: [8, 9, 10, 11, 12], m: 2 },
};
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const fit = c => { const r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); c.width = r.width * k; c.height = r.height * k; const x = c.getContext('2d'); x.scale(k, k); return [x, r.width, r.height]; };
const resolve = v => { const s = document.createElement('i'); s.style.color = `var(${v})`; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; };

// Each lab gets an element and returns a function that stops it.
export const run = {
  friction(el) {
    const F = [['টাইলস', 'Tiles', .05, '--indigo'], ['পাকা রাস্তা', 'Road', .14, '--soft'], ['ঘাসের মাঠ', 'Grass', .32, '--leaf']]; let push = 50, raf, tried = new Set();
    el.innerHTML = `<p class="big">${L('তিনটি বলেই সমান জোরে ঠেলা দাও', 'Give all three balls the same push')}</p><div class="lanes">${F.map((f, i) => `<div style="--k:var(${f[3]})"><span>${L(f[0], f[1])}</span><i id="fr-${i}"></i><b id="fd-${i}"></b></div>`).join('')}</div><label class="slide">${L('ঠেলার জোর', 'Push')}<input type="range" id="fr-p" min="20" max="100" value="50"></label><p class="say" id="fr-s" aria-live="polite">${L('আগে অনুমান করো: কোনটা আগে থামবে?', 'Guess first: which one stops first?')}</p><button class="btn" id="fr-go">${L('ঠেলা দাও', 'Push')}</button>`;
    $('#fr-p', el).oninput = e => push = +e.target.value;
    $('#fr-go', el).onclick = () => { cancelAnimationFrame(raf); const v0 = push / 100 * 5.2, t0 = performance.now(), full = 5.2 * 5.2 / (2 * .05 * 9.8); const tick = now => { const t = (now - t0) / 1000 * 2.2; let run = false; F.forEach((f, i) => { const a = f[2] * 9.8, te = v0 / a, u = Math.min(t, te), d = v0 * u - a * u * u / 2; if (t < te) run = true; $('#fr-' + i, el).style.left = d / full * 88 + '%'; $('#fd-' + i, el).textContent = num(d.toFixed(1)) + L(' মি', ' m'); }); if (run && el.isConnected) raf = requestAnimationFrame(tick); else { $('#fr-s', el).textContent = L('মসৃণ মেঝেতে ঘর্ষণ কম, তাই বল বেশি দূর যায়। জোর বদলে আবার দেখো।', 'A smooth floor has less friction, so the ball goes farther. Change the push and try again.'); tried.add(push); if (tried.size === 2) { tried.add('x'); log('quiz', 2); sound('yes'); } } }; raf = requestAnimationFrame(tick); };
    return () => cancelAnimationFrame(raf);
  },
  states(el) {
    el.innerHTML = `<canvas class="stage" aria-label="${L('পানির অণুর চলাচল', 'Moving water molecules')}"></canvas>
      <p class="big" id="st-name" aria-live="polite"></p><p id="st-why"></p>
      <label class="slide">${L('তাপমাত্রা', 'Temperature')} <output id="st-out"></output><input id="st-t" type="range" min="-20" max="120" value="-10"></label>`;
    const cv = $('canvas', el), N = 48, W = resolve('--ink'), O = resolve('--shalu'), H = resolve('--line');
    let [x, w, h] = fit(cv), raf, last = '';
    const p = Array.from({ length: N }, (_, i) => ({ i, x: 0, y: 0, vx: Math.random() - .5, vy: Math.random() - .5, a: Math.random() * 6 }));
    const home = i => [w / 2 + (i % 8 - 3.5) * 26, h - 24 - (i / 8 | 0) * 25];
    p.forEach(q => { [q.x, q.y] = home(q.i); });
    const seen = new Set();
    const label = t => t < 0 ? ['বরফ (কঠিন)', 'Ice (solid)', 'অণুগুলো সারি বেঁধে শক্ত করে ধরে আছে। শুধু একটু কাঁপে।', 'The molecules hold tight in rows. They only shiver a little.']
      : t < 100 ? ['পানি (তরল)', 'Water (liquid)', 'অণুগুলো কাছাকাছি, কিন্তু একে অন্যের পাশ দিয়ে সরে যেতে পারে।', 'Close together, but they can slide past each other.']
        : ['জলীয়বাষ্প (বায়বীয়)', 'Steam (gas)', 'বাঁধন ছেড়ে অণুগুলো পুরো পাত্রে ছুটছে।', 'They have broken free and fill the whole container.'];
    function frame() {
      const t = +$('#st-t', el).value, k = label(t);
      if (last !== k[0]) { last = k[0]; $('#st-name', el).textContent = L(k[0], k[1]); $('#st-why', el).textContent = L(k[2], k[3]); seen.add(k[0]); if (seen.size === 3) { seen.add('done'); log('quiz', 3); } }
      $('#st-out', el).textContent = num(t) + '°C';
      x.clearRect(0, 0, w, h);
      for (const q of p) {
        if (t < 0) { const [hx, hy] = home(q.i), j = (t + 22) / 12; q.x += (hx - q.x) * .12 + (Math.random() - .5) * j; q.y += (hy - q.y) * .12 + (Math.random() - .5) * j; }
        else {
          const gas = t >= 100, s = gas ? 2.4 + (t - 100) / 14 : .5 + t / 70;
          q.vx += (Math.random() - .5) * .5; q.vy += (Math.random() - .5) * .5 + (gas ? 0 : .05);
          const v = Math.hypot(q.vx, q.vy) || 1; q.vx *= s / v; q.vy *= s / v; q.x += q.vx; q.y += q.vy;
          const top = gas ? 12 : h * .42;
          if (q.x < 12 || q.x > w - 12) { q.vx *= -1; q.x = Math.max(12, Math.min(w - 12, q.x)); }
          if (q.y > h - 12) { q.vy = -Math.abs(q.vy); q.y = h - 12; }
          if (q.y < top) { q.vy = Math.abs(q.vy); q.y += (top - q.y) * .1; }
          if (!gas) for (const r of p) if (r !== q) { const dx = q.x - r.x, dy = q.y - r.y, d = Math.hypot(dx, dy); if (d < 24 && d > 0) { q.x += dx / d * 1.3; q.y += dy / d * 1.3; } }
          q.a += .03 * s;
        }
        for (const [a, r, c] of [[-.9, 4.4, H], [.9, 4.4, H], [null, 7, O]]) { x.beginPath(); x.arc(a === null ? q.x : q.x + 8 * Math.sin(q.a + a), a === null ? q.y : q.y + 8 * Math.cos(q.a + a), r, 0, 7); x.fillStyle = c; x.fill(); if (a !== null) { x.strokeStyle = W; x.lineWidth = .8; x.stroke(); } }
      }
      raf = requestAnimationFrame(frame);
    }
    frame(); return () => cancelAnimationFrame(raf);
  },

  molecule(el) {
    const T = [['পানি', 'Water', { H: 2, O: 1 }, 'H₂O'], ['অক্সিজেন গ্যাস', 'Oxygen gas', { O: 2 }, 'O₂'], ['নাইট্রোজেন গ্যাস', 'Nitrogen gas', { N: 2 }, 'N₂'], ['কার্বন ডাই-অক্সাইড', 'Carbon dioxide', { C: 1, O: 2 }, 'CO₂'], ['মিথেন', 'Methane', { C: 1, H: 4 }, 'CH₄']];
    let k = 0, tray = [];
    const ats = { H: ['হাইড্রোজেন', 'Hydrogen'], O: ['অক্সিজেন', 'Oxygen'], N: ['নাইট্রোজেন', 'Nitrogen'], C: ['কার্বন', 'Carbon'] };
    const draw = (msg = '') => {
      const [bn, en] = T[k];
      el.innerHTML = `<p class="big">${L(`${bn} বানাও`, `Make ${en.toLowerCase()}`)}</p>
        <div class="tray">${tray.map((a, i) => `<button class="atom a${a}" data-i="${i}" aria-label="${L(ats[a][0] + ' সরাও', 'Remove ' + ats[a][1])}">${a}</button>`).join('') || `<span>${L('নিচের পরমাণুতে টোকা দাও', 'Tap the atoms below')}</span>`}</div>
        <p class="say" aria-live="polite">${msg}</p>
        <div class="row wrap">${Object.entries(ats).map(([a, n]) => `<button class="atom a${a}" data-a="${a}" aria-label="${L(n[0], n[1])}">${a}</button>`).join('')}</div>
        <div class="row"><button class="btn" id="mo-ok">${L('মিলিয়ে দেখো', 'Check')}</button></div>`;
      $$('[data-a]', el).forEach(b => b.onclick = () => { if (tray.length < 8) tray.push(b.dataset.a); draw(); });
      $$('[data-i]', el).forEach(b => b.onclick = () => { tray.splice(+b.dataset.i, 1); draw(); });
      $('#mo-ok', el).onclick = () => {
        const need = T[k][2], have = {}; tray.forEach(a => have[a] = (have[a] || 0) + 1);
        const bad = Object.keys({ ...need, ...have }).find(a => (need[a] || 0) !== (have[a] || 0));
        sound(bad ? 'no' : 'yes'); if (!bad) { const f = T[k][3]; log('quiz'); k = (k + 1) % T.length; tray = []; draw(L(`ঠিক! ওটা ছিল ${f}। এবার পরেরটা।`, `Yes! That was ${f}. Now the next one.`)); }
        else draw((need[bad] || 0) > (have[bad] || 0) ? L(`${ats[bad][0]} আরও লাগবে।`, `It needs more ${ats[bad][1].toLowerCase()}.`) : L(`${ats[bad][0]} বেশি হয়ে গেছে।`, `Too much ${ats[bad][1].toLowerCase()}.`));
      };
    };
    draw(); return () => {};
  },

  fraction(el) {
    const v = { a: 1, b: 2, c: 2, d: 3 }; let round;
    const ask = () => { const r = () => { const q = 2 + (Math.random() * 7 | 0); return [1 + (Math.random() * (q - 1) | 0), q]; }; const [a, b] = r(); let [c, d] = r(); [v.a, v.b, v.c, v.d] = [a, b, c, d]; round = true; draw(); };
    const bar = (n, q, c) => `<div class="fbar" role="img" aria-label="${num(n)}/${num(q)}">${Array.from({ length: q }, (_, i) => `<i style="${i < n ? `background:var(${c})` : ''}"></i>`).join('')}</div>`;
    const step = (k, t) => `<div class="step"><button data-k="${k}" data-s="-1" aria-label="${t} −">−</button><b>${num(v[k])}</b><button data-k="${k}" data-s="1" aria-label="${t} +">+</button></div>`;
    const draw = (msg = '') => {
      el.innerHTML = `<p class="big">${L('কোনটা বড়?', 'Which is bigger?')}</p>
        ${bar(v.a, v.b, '--shalu')}<div class="fr">${step('a', L('লব', 'numerator'))}<hr>${step('b', L('হর', 'denominator'))}</div>
        ${bar(v.c, v.d, '--indigo')}<div class="fr">${step('c', L('লব', 'numerator'))}<hr>${step('d', L('হর', 'denominator'))}</div>
        <p class="say" aria-live="polite">${msg}</p>
        <div class="row wrap"><button class="btn" data-g="1">${L('ওপরেরটা', 'Top')}</button><button class="btn" data-g="0">${L('সমান', 'Equal')}</button><button class="btn" data-g="-1">${L('নিচেরটা', 'Bottom')}</button></div>
        <button class="link" id="fr-new">${L('নতুন দুটো দাও', 'Give me two new ones')}</button>`;
      $$('[data-k]', el).forEach(b => b.onclick = () => { const k = b.dataset.k, top = k === 'a' ? 'b' : k === 'c' ? 'd' : null; v[k] = Math.max(1, Math.min(top ? v[top] : 12, v[k] + +b.dataset.s)); if (k === 'b') v.a = Math.min(v.a, v.b); if (k === 'd') v.c = Math.min(v.c, v.d); draw(); });
      $$('[data-g]', el).forEach(b => b.onclick = () => {
        const x = v.a * v.d, y = v.c * v.b, ok = Math.sign(x - y) === +b.dataset.g;
        if (ok && round) { log('quiz'); round = false; }
        draw(ok ? L(`ঠিক! একই হরে নিলে ${num(x)}/${num(v.b * v.d)} আর ${num(y)}/${num(v.b * v.d)}।`, `Right! With one denominator: ${x}/${v.b * v.d} and ${y}/${v.b * v.d}.`) : L('রঙিন অংশের শেষ মাথা দুটো মিলিয়ে আবার দেখো।', 'Look again at where the two coloured parts end.'));
      });
      $('#fr-new', el).onclick = ask;
    };
    ask(); return () => {};
  },

  line(el) {
    let A, B, m = 0, c = 0, won;
    const next = () => { const M = [-2, -1, 1, 2, .5][Math.random() * 5 | 0], C = (Math.random() * 5 | 0) - 2; A = [-2, M * -2 + C]; B = [2, M * 2 + C]; won = false; };
    next();
    el.innerHTML = `<p class="big" id="ln-eq" aria-live="polite"></p><canvas class="stage sq" aria-label="${L('লেখচিত্র', 'Graph')}"></canvas>
      <label class="slide">${L('ঢাল', 'Slope')} m<input id="ln-m" type="range" min="-3" max="3" step=".5" value="0"></label>
      <label class="slide">${L('ছেদাংশ', 'Intercept')} c<input id="ln-c" type="range" min="-5" max="5" step="1" value="0"></label>
      <button class="btn" id="ln-n" hidden>${L('নতুন বিন্দু', 'New points')}</button>`;
    const col = { l: resolve('--line'), i: resolve('--ink'), r: resolve('--shalu'), g: resolve('--leaf') };
    const draw = () => {
      const [x, w, h] = fit($('canvas', el)), u = w / 12, X = a => w / 2 + a * u, Y = b => h / 2 - b * u;
      x.lineWidth = 1; for (let i = -6; i <= 6; i++) { x.strokeStyle = i ? col.l : col.i; x.beginPath(); x.moveTo(X(i), 0); x.lineTo(X(i), h); x.moveTo(0, Y(i)); x.lineTo(w, Y(i)); x.stroke(); }
      const ok = [A, B].every(([a, b]) => Math.abs(m * a + c - b) < 1e-9);
      x.strokeStyle = ok ? col.g : col.r; x.lineWidth = 4; x.beginPath(); x.moveTo(0, Y(m * -6 + c)); x.lineTo(w, Y(m * 6 + c)); x.stroke();
      for (const [a, b] of [A, B]) { x.fillStyle = col.i; x.beginPath(); x.arc(X(a), Y(b), 8, 0, 7); x.fill(); }
      $('#ln-eq', el).textContent = `y = ${num(m)}x ${c < 0 ? '−' : '+'} ${num(Math.abs(c))}` + (ok ? L('  ধরে ফেলেছ!', '  Got it!') : '');
      if (ok && !won) { won = true; sound('win'); log('quiz'); } $('#ln-n', el).hidden = !ok;
    };
    $('#ln-m', el).oninput = e => { m = +e.target.value; draw(); }; $('#ln-c', el).oninput = e => { c = +e.target.value; draw(); };
    $('#ln-n', el).onclick = () => { next(); draw(); }; requestAnimationFrame(draw); return () => {};
  },

  namta(el) {
    let t, left, score, q, tmr;
    const max = zoneNow() < 4 ? 5 : 12;
    const start = () => { left = 60; score = 0; ask(); clearInterval(tmr); tmr = setInterval(() => { left--; if (left <= 0) end(); else { const o = $('#nm-t', el); if (o) o.textContent = num(left); } }, 1000); };
    const ask = (msg = '') => {
      const a = 2 + (Math.random() * (max - 1) | 0), b = 1 + (Math.random() * 10 | 0); q = a * b;
      const o = new Set([q]); while (o.size < 4) { const z = q + [-a, a, -b, b, 1, -1, 2, 10][Math.random() * 8 | 0]; if (z > 0) o.add(z); else o.add(q + o.size + 1); }
      el.innerHTML = `<div class="row between"><span>${L('সময়', 'Time')} <b id="nm-t">${num(left)}</b></span><span>${L('পয়েন্ট', 'Score')} <b>${num(score)}</b></span></div>
        <p class="sum">${num(a)} × ${num(b)}</p><p class="say" aria-live="polite">${msg}</p><div class="opts two">${shuffle(o).map(n => `<button data-n="${n}">${num(n)}</button>`).join('')}</div>`;
      $$('[data-n]', el).forEach(z => z.onclick = () => { const ok = +z.dataset.n === q; sound(ok ? 'yes' : 'no'); if (ok) { score++; log('quiz'); } ask(ok ? '' : `${num(a)} × ${num(b)} = ${num(q)}`); });
    };
    const end = () => { clearInterval(tmr); const best = Math.max(score, state.best.namta || 0); state.best.namta = best; save(); intro(L(`${num(score)}টা ঠিক হয়েছে! সেরা: ${num(best)}`, `${score} right! Best: ${best}`)); };
    const intro = m => { el.innerHTML = `<p class="big">${m}</p><button class="btn" id="nm-go">${L('শুরু করো', 'Start')}</button>`; $('#nm-go', el).onclick = start; };
    intro(L('৬০ সেকেন্ডে যত পারো গুণ করো', 'Multiply as many as you can in 60 seconds')); return () => clearInterval(tmr);
  },

  trace(el) {
    const set = L('অআইঈউঊঋএঐওঔকখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহ', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'); let k = 0, off = () => {};
    const go = () => {
      const ch = set[k];
      el.innerHTML = `<canvas class="stage sq trace" aria-label="${ch}"></canvas><p class="say" aria-live="polite">${L('ধূসর অক্ষরের ওপর আঙুল চালাও', 'Move your finger over the grey letter')}</p>
        <div class="row between"><button class="btn quiet" id="tr-p">${L('আগেরটা', 'Back')}</button><button class="btn quiet" id="tr-c">${L('মুছে ফেলো', 'Clear')}</button><button class="btn" id="tr-n">${L('পরেরটা', 'Next')}</button></div>`;
      const cv = $('canvas', el); let [x, w, h] = fit(cv), down, done;
      const red = resolve('--shalu'), grey = resolve('--line'), S = 44, m = document.createElement('canvas'); m.width = m.height = S;
      const font = s => `700 ${s}px "Anek Bangla"`;
      const put = (g, s) => { g.font = font(s * .74); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, s / 2, s * .54); };
      const mx = m.getContext('2d', { willReadFrequently: true }); put(mx, S);
      const px = mx.getImageData(0, 0, S, S).data, want = new Set(); for (let i = 0; i < S * S; i++) if (px[i * 4 + 3] > 120) want.add(i);
      const got = new Set(); x.fillStyle = grey; put(x, w); x.strokeStyle = red; x.lineWidth = w * .06; x.lineCap = x.lineJoin = 'round';
      const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      cv.onpointerdown = e => { down = at(e); cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = e => {
        if (!down) return; const p = at(e); x.beginPath(); x.moveTo(...down); x.lineTo(...p); x.stroke();
        for (let s = 0; s <= 1; s += .25) { const cx = (down[0] + (p[0] - down[0]) * s) / w * S, cy = (down[1] + (p[1] - down[1]) * s) / w * S; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const i = (cy + b | 0) * S + (cx + a | 0); if (want.has(i)) got.add(i); } }
        down = p; if (!done && got.size / want.size > .86) { done = true; sound('win'); log('quiz'); $('.say', el).textContent = L('দারুণ হয়েছে!', 'Beautifully done!'); }
      };
      cv.onpointerup = cv.onpointercancel = () => down = null;
      $('#tr-c', el).onclick = go; $('#tr-n', el).onclick = () => { k = (k + 1) % set.length; go(); }; $('#tr-p', el).onclick = () => { k = (k - 1 + set.length) % set.length; go(); };
    };
    (document.fonts?.load('700 80px "Anek Bangla"', 'অA') || Promise.resolve()).finally(go); return off;
  },
};
