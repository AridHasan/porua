// The book reader: real pages when the PDF can be fetched, Google's viewer when it cannot.
import { L, num, esc, $, $$, state, save, log, pdfGet, pdfPut, pdfDel, toast, packIndex, getPack, addCard, dayKey, hush, siteBooks, chaptersOf } from './core.js';
import { pool } from './bank.js';
import * as G from './games.js';
import { LABS, run } from './labs.js';
import { show3d } from './scene3d.js';
import { scenesOf, near } from './learn.js';
import { sound } from './sound.js';
import { config } from './config.js';
import { tutor, tutorOn, tutorTitle } from './tutor.js';
import { langOf } from './tongue.js';
import { icon } from './icons.js';

const driveView = id => `https://drive.google.com/file/d/${id}/view`;
const driveDown = id => `https://drive.google.com/uc?export=download&id=${id}`;
const workerPdf = id => config.workerUrl.replace(/\/$/, '') + '/pdf/' + id;

export async function reader(root, book, { page: startPage, openLesson }) {
  const rec = state.books[book.id] ||= { p: 1, n: 0, read: [], ink: {}, marks: [] };
  rec.t = book.t; rec.cls = book.cls; rec.stream = book.stream; state.last = book.id; save();
  const idx = await packIndex(), chapters = chaptersOf(idx, book), copy = (await siteBooks())[book.id], expect = book.mine ? 0 : copy?.pages || idx[book.id]?.pages || 0;
  let pins = state.pins !== false, sheetStop = null;
  let page = startPage || rec.p || 1, zoom = 1, tool = '', doc = null, timer, task, dead = false, pageSpots = [], rendered = 0;

  root.innerHTML = `<div class="reader">
    <header><a class="ib" href="#/${book.mine ? 'study' : 's/' + (book.now || book.id)}" aria-label="${L('বিষয়ে ফেরো', 'Back to the subject')}">${icon('back')}</a><h1>${esc(book.t)}</h1>
      <button class="ib" id="rd-mark" aria-label="${L('পৃষ্ঠা চিহ্ন দাও', 'Bookmark this page')}">${icon('mark')}</button>
      <button class="ib" id="rd-more" aria-label="${L('আরও', 'More')}">${icon('more')}</button></header>
    <div class="desk"><div class="paper" id="rd-paper"><p class="load">${L('বই খোলা হচ্ছে', 'Opening the book')}</p></div></div>
    <button class="lessonbar" id="rd-lesson" hidden></button>
    <footer id="rd-foot"></footer>
    <aside class="sheet" id="rd-sheet" hidden><div class="sheethead"><h2></h2><button class="ib" id="rd-x" aria-label="${L('বন্ধ করো', 'Close')}">${icon('x')}</button></div><div class="sheetbody"></div></aside></div>`;
  const paper = $('#rd-paper'), sheet = $('#rd-sheet');
  const canAsk = tutorOn() || config.preview, lang = langOf(book.t, book.stream);
  const open = (title, fill) => { hush(); $('h2', sheet).textContent = title; sheetStop?.(); sheetStop = null; const b = $('.sheetbody', sheet); b.innerHTML = ''; sheet.hidden = false; fill(b); $('.reader').classList.add('split'); };
  const close = () => { sheetStop?.(); sheetStop = null; sheet.hidden = true; $('.reader').classList.remove('split'); };
  $('#rd-x').onclick = close;

  const chapterAt = p => chapters.find(c => !c.old && p >= c.from && p <= c.to);
  function onPage() {
    rec.p = page; save();
    $('#rd-mark').classList.toggle('on', rec.marks.includes(page));
    const c = chapterAt(page) || (doc ? null : chapters.find(x => !state.learn[`${x.src}:${x.no}`]?.done) || chapters[0]), b = $('#rd-lesson');
    b.hidden = !c; if (c) { b.innerHTML = `<b>${esc(c.title)}</b><span>${L('খেলতে খেলতে শেখো', 'Learn by playing')}</span>`; b.onclick = () => openLesson(c); }
    drawPins(c);
    clearTimeout(timer);
    if (doc) timer = setTimeout(() => { if (!rec.read.includes(page)) { rec.read.push(page); save(); log('pages'); } }, 8000);
  }
  $('#rd-mark').onclick = () => { const i = rec.marks.indexOf(page); i < 0 ? rec.marks.push(page) : rec.marks.splice(i, 1); rec.marks.sort((a, b) => a - b); save(); onPage(); toast(i < 0 ? L(`পৃষ্ঠা ${num(page)} চিহ্ন দেওয়া হলো`, `Page ${page} bookmarked`) : L('চিহ্ন সরানো হলো', 'Bookmark removed')); };

  // ---- more menu ----
  $('#rd-more').onclick = () => open(L('এই বই', 'This book'), async b => {
    const kept = await pdfGet(book.id);
    b.innerHTML = `${book.mine ? '' : `<p>${L('সংস্করণ', 'Edition')}: ${num(book.year || '')}, ${esc(book.by || 'NCTB')}</p>`}
      <div class="menu">
        ${canFetch && !kept ? `<button id="mn-keep">${L('ফোনে রেখে দাও (ইন্টারনেট ছাড়া পড়তে)', 'Keep on this phone for offline reading')}</button>` : ''}
        ${kept ? `<button id="mn-del">${L('ফোন থেকে মুছে ফেলো', 'Remove from this phone')}</button>` : ''}
        ${doc && canAsk ? `<button id="mn-make">${L('এই পাতা থেকে কুইজ বানাও', 'Make a quiz from this page')}</button>` : ''}${pageSpots.length || !pins ? `<button id="mn-pins">${pins ? L('পাতার বোতামগুলো লুকাও', 'Hide the buttons on the page') : L('পাতার বোতামগুলো দেখাও', 'Show the buttons on the page')}</button>` : ''}
        ${drive ? `<a href="${driveDown(book.id)}" target="_blank" rel="noopener">${L('PDF নামাও', 'Download the PDF')}</a>` : ''}
        <label>${L('নামানো PDF এখানে খোলো', 'Open a downloaded PDF here')}<input type="file" id="mn-file" accept="application/pdf"></label>
        ${drive ? `<a href="${driveView(book.id)}" target="_blank" rel="noopener">${L('গুগল ড্রাইভে খোলো', 'Open in Google Drive')}</a>` : ''}
        ${book.alt ? `<a href="${esc(book.alt)}" target="_blank" rel="noopener">${L('সরকারি ড্রাইভে খোলো', 'Open in the government drive')}</a>` : ''}
      </div>${rec.marks.length && doc ? `<h3>${L('চিহ্ন দেওয়া পৃষ্ঠা', 'Bookmarks')}</h3><div class="row wrap chips">${rec.marks.map(m => `<button data-m="${m}">${num(m)}</button>`).join('')}</div>` : ''}`;
    $('#mn-file', b).onchange = async e => { const f = e.target.files[0]; if (f) { close(); await useFile(f); } };
    $$('[data-m]', b).forEach(x => x.onclick = () => { close(); go(+x.dataset.m); });
    if ($('#mn-make', b)) $('#mn-make', b).onclick = () => makeQuiz(b);
    if ($('#mn-pins', b)) $('#mn-pins', b).onclick = () => { pins = !pins; state.pins = pins; save(); close(); onPage(); };
    if ($('#mn-del', b)) $('#mn-del', b).onclick = async () => { await pdfDel(book.id); toast(L('মুছে ফেলা হলো', 'Removed')); close(); };
    if ($('#mn-keep', b)) $('#mn-keep', b).onclick = async e => {
      const btn = e.currentTarget; btn.disabled = true;
      try {
        const r = await fetch(bookUrl()); if (!r.ok) throw 0;
        const parts = [], rd = r.body.getReader(); let got = 0;
        for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; btn.textContent = L(`নামছে: ${num((got / 1048576).toFixed(1))} MB`, `Downloading: ${(got / 1048576).toFixed(1)} MB`); }
        await pdfPut(book.id, new Blob(parts, { type: 'application/pdf' })); btn.textContent = L('রাখা হয়েছে', 'Saved on this phone');
      } catch { btn.disabled = false; btn.textContent = L('নামানো গেল না। আবার চেষ্টা করো', 'Download failed. Try again'); }
    };
  });
  async function useFile(f) {
    try {
      const n = await load({ data: await f.arrayBuffer() }, expect);
      if (n) return mismatch(f, n);
      pdfPut(book.id, f).catch(() => toast(L('খোলা হয়েছে, তবে ফোনে জায়গা কম বলে রাখা যায়নি', 'Opened, but there was no room to keep a copy'))); }
    catch { toast(L('এই ফাইলটা PDF হিসেবে খোলা গেল না', 'That file could not be opened as a PDF')); if (!doc) embed(); }
  }

  // ---- real pages ----
  function mismatch(f, n) {
    open(L('এটা কি ঠিক বই?', 'Is this the right book?'), b => {
      b.innerHTML = `<p>${L(`‘${esc(book.t)}’ বইয়ে ${num(expect)} পৃষ্ঠা থাকার কথা, কিন্তু এই PDF-এ আছে ${num(n)} পৃষ্ঠা। ভুল বই হলে পাঠ আর পাতা মিলবে না।`, `“${esc(book.t)}” should have ${expect} pages, but this PDF has ${n}. If it is a different book, lessons will not match the pages.`)}</p><div class="stack"><button class="btn" id="mm-my">${L('আলাদা বই হিসেবে ‘আমার বই’-এ রাখো', 'Keep it separately in My Books')}</button><button class="btn quiet" id="mm-yes">${L('এটাই ঠিক বই, খোলো', 'It is the right book, open it')}</button><button class="btn quiet" id="mm-no">${L('অন্য ফাইল বেছে নেব', 'Choose another file')}</button></div>`;
      $('#mm-my').onclick = async () => { const id = 'my-' + Date.now().toString(36); try { await pdfPut(id, f); } catch { return toast(L('ফোনে জায়গা কম', 'Not enough space on this phone')); } state.my[id] = { t: f.name.replace(/\.pdf$/i, '').slice(0, 80), sub: book.sub, cls: book.cls, kind: 'pdf' }; save(); location.hash = '#/b/' + id; };
      $('#mm-yes').onclick = async () => { close(); await load({ data: await f.arrayBuffer() }); pdfPut(book.id, f).catch(() => {}); }; $('#mm-no').onclick = close;
    });
  }
  async function makeQuiz(b) {
    const img = shot(); if (!tutorOn()) return b.innerHTML = `<p>${L('এটি চালু হবে সাইটে Worker বসানোর পর।', 'This starts working once the site’s Worker is set up.')}</p>`; const at = page; b.innerHTML = `<p>${L('পাতাটা পড়ে প্রশ্ন বানাচ্ছি', 'Reading the page and writing questions')}</p>`;
    try { const r = await fetch(config.workerUrl.replace(/\/$/, '') + '/make', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: img, cls: book.cls, lang }) }), j = await r.json(); if (r.status === 429) return b.innerHTML = `<p>${L('আজকের ভাগ শেষ। কাল আবার এসো।', 'Today’s share is used up. Come back tomorrow.')}</p>`; if (!r.ok || !j.quiz.length) throw 0;
      const qs = j.quiz.map((q, i) => ({ ...q, lv: 2, id: `${book.id}:p${at}:${Date.now().toString(36)}${i}`, key: `${book.id}:p${at}`, bookId: book.id })); b.innerHTML = `<div class="lab"></div><p class="dim">${L('AI-এর বানানো প্রশ্ন। সন্দেহ হলে পাতার সঙ্গে মিলিয়ে নাও।', 'Written by AI just now. If something looks wrong, trust the page.')}</p>`; G.quiz($('.lab', b), qs, { key: `${book.id}:p${at}`, done: close });
    } catch { b.innerHTML = `<p>${L('এই পাতা থেকে প্রশ্ন বানানো গেল না। লেখা আছে এমন পাতায় চেষ্টা করো।', 'No questions could be made from this page. Try a page with more text.')}</p>`; }
  }
  // ---- buttons that sit right on the picture or paragraph they belong to ----
  async function drawPins(c) {
    pageSpots = []; $$('.pin', paper).forEach(p => p.remove()); if (!c || !doc) return; const at = page; let p; try { p = await getPack(c.src, c.file); } catch { return; } if (at !== page || !$('.leaf') || dead) return;
    pageSpots = (p.spots || []).filter(s => s.p === at && s.x > 0 && s.x < 1 && s.y > 0 && s.y < 1); if (!pins) return; const qs = pool(p, { bookId: book.id });
    const T = { q: ['q', L('এখানে একটা প্রশ্ন আছে', 'A question about this')], '3d': ['cube', L('3D-তে দেখো', 'See it in 3D')], word: ['word', L('শব্দের মানে', 'What this word means')], lab: ['lab', L('নিজে করে দেখো', 'Try it yourself')] };
    for (const s of pageSpots) { const w = T[s.k]; if (!w || (s.k === 'q' && !qs[s.i]) || (s.k === 'word' && !p.words[s.i]) || (s.k === '3d' && !scenesOf(p).length) || (s.k === 'lab' && !LABS[p.lab])) continue; const b = document.createElement('button'); b.className = 'pin k' + s.k; b.style.left = s.x * 100 + '%'; b.style.top = s.y * 100 + '%'; b.setAttribute('aria-label', w[1]); b.innerHTML = icon(w[0]); b.onclick = () => { sound('tap'); b.classList.add('seen'); open(w[1], el => { if (s.k === 'word') el.innerHTML = `<p class="big">${esc(p.words[s.i].w)}</p><p>${esc(p.words[s.i].m)}</p>`; else { el.innerHTML = '<div class="lab"></div>'; const L2 = $('.lab', el); if (s.k === 'q') G.question(L2, qs[s.i], { after: close }); if (s.k === '3d') { let off, gone; sheetStop = () => { gone = true; off?.(); }; show3d(L2, { ...(scenesOf(p)[s.i] || scenesOf(p)[0]), lang: p.lang }).then(f => gone ? f() : off = f); } if (s.k === 'lab') sheetStop = run[p.lab](L2); } }); }; $('.leaf').append(b); }
  }

  // ---- real pages ----
  const drive = !book.mine && /^1[\w-]{32}$/.test(book.id), canFetch = !book.mine && !!(copy?.site || config.workerUrl), bookUrl = () => copy?.site ? `books/${book.id}.pdf` : workerPdf(book.id);
  async function load(src, want) {
    const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
    const d = await pdfjs.getDocument({ rangeChunkSize: 262144, isEvalSupported: false, ...src }).promise;
    if (dead) return void d.destroy();
    if (want && d.numPages !== want) { const n = d.numPages; d.destroy(); return n; }
    doc?.destroy(); doc = d; rec.n = doc.numPages; page = Math.min(page, doc.numPages); save();
    paper.className = 'paper'; paper.innerHTML = `<div class="leaf"><canvas id="pg"></canvas><canvas id="ink"></canvas><i id="crop" hidden></i></div>`;
    foot(); bindInk(); await draw(); onPage();
  }
  async function draw() {
    if (!doc) return; const mine = ++rendered; task?.cancel();
    const p = await doc.getPage(page); if (mine !== rendered || dead) return;
    const base = p.getViewport({ scale: 1 }), box = paper.parentElement, wide = box.clientWidth - 16, tall = box.clientHeight - 16;
    const fitW = wide / base.width, s = (innerWidth > 900 ? Math.min(fitW, tall / base.height * 1.35) : fitW) * zoom, dpr = Math.min(2, devicePixelRatio || 1);
    const v = p.getViewport({ scale: s * dpr }), c = $('#pg'); if (!c) return;
    const o = document.createElement('canvas'); o.width = v.width; o.height = v.height;
    task = p.render({ canvasContext: o.getContext('2d'), viewport: v });
    try { await task.promise; } catch { return; }
    if (mine !== rendered || dead) return;
    c.width = v.width; c.height = v.height; c.getContext('2d').drawImage(o, 0, 0);
    const leaf = $('.leaf'); leaf.style.width = base.width * s + 'px'; leaf.style.height = base.height * s + 'px';
    const k = $('#ink'); k.width = v.width; k.height = v.height; inkDraw();
  }
  const go = p => { if (!doc) return; p = Math.max(1, Math.min(doc.numPages, p)); if (p === page) return; page = p; paper.parentElement.scrollTop = 0; foot(); draw(); onPage(); };
  function foot() {
    const f = $('#rd-foot');
    f.innerHTML = `<div class="tools">
        <button data-t="pen" class="${tool === 'pen' ? 'on' : ''}">${icon('pen')}<span>${L('কলম', 'Pen')}</span></button>
        <button data-t="hl" class="${tool === 'hl' ? 'on' : ''}">${icon('hl')}<span>${L('দাগ', 'Marker')}</span></button>
        <button id="ft-undo">${icon('undo')}<span>${L('ফেরাও', 'Undo')}</span></button>
        ${canAsk ? `<button data-t="crop" class="${tool === 'crop' ? 'on' : ''}">${icon('crop')}<span>${L('কেটে জিজ্ঞেস', 'Snip & ask')}</span></button>` : ''}
        <button id="ft-card">${icon('card')}<span>${L('কার্ড', 'Card')}</span></button>
        <button id="ft-zoom">${icon('zoom')}<span>${num(zoom)}×</span></button></div>
      <div class="pager"><button class="ib" id="ft-prev" aria-label="${L('আগের পৃষ্ঠা', 'Previous page')}" ${page <= 1 ? 'disabled' : ''}>${icon('prev')}</button>
        <input id="ft-range" type="range" min="1" max="${doc.numPages}" value="${page}" aria-label="${L('পৃষ্ঠা', 'Page')}"><output>${num(page)}/${num(doc.numPages)}</output>
        <button class="ib" id="ft-next" aria-label="${L('পরের পৃষ্ঠা', 'Next page')}" ${page >= doc.numPages ? 'disabled' : ''}>${icon('next')}</button></div>`;
    $$('[data-t]', f).forEach(b => b.onclick = () => { tool = tool === b.dataset.t ? '' : b.dataset.t; $('#ink').style.touchAction = tool ? 'none' : ''; if (tool === 'crop') toast(L('যে অংশটা বুঝতে চাও, আঙুল টেনে বেছে নাও', 'Drag a box around the part you want')); foot(); });
    $('#ft-prev').onclick = () => go(page - 1); $('#ft-next').onclick = () => go(page + 1);
    $('#ft-range').oninput = e => f.querySelector('output').textContent = `${num(e.target.value)}/${num(doc.numPages)}`; $('#ft-range').onchange = e => go(+e.target.value);
    $('#ft-undo').onclick = () => { rec.ink[page]?.pop(); save(); inkDraw(); };
    $('#ft-zoom').onclick = () => { zoom = zoom === 1 ? 1.5 : zoom === 1.5 ? 2.2 : 1; foot(); draw(); };
    $('#ft-card').onclick = () => newCard();
  }
  function newCard() {
    open(L('নিজের কার্ড বানাও', 'Make your own card'), b => {
      b.innerHTML = `<form class="stack"><label>${L('প্রশ্ন', 'Question')}<input id="nc-q" maxlength="200" required></label><label>${L('উত্তর', 'Answer')}<textarea id="nc-a" rows="3" maxlength="400" required></textarea></label><button class="btn">${L('কার্ড রাখো', 'Save card')}</button></form><p class="dim">${L('নিজের ভাষায় লিখলে মনে থাকে বেশি। কার্ডটা কাল আবার আসবে।', 'Your own words stick better. The card returns tomorrow.')}</p>`;
      $('form', b).onsubmit = e => { e.preventDefault(); const id = `own:${book.id}:${Date.now()}`; addCard(id, $('#nc-q').value.trim(), $('#nc-a').value.trim(), book.id); const d = new Date(); d.setDate(d.getDate() + 1); state.cards[id].due = dayKey(d); log('cards'); toast(L('কার্ড রাখা হলো', 'Card saved')); close(); };
    });
  }

  // ---- drawing, snipping, swiping ----
  function inkDraw(live) {
    const k = $('#ink'); if (!k) return; const x = k.getContext('2d'); x.clearRect(0, 0, k.width, k.height); x.lineCap = x.lineJoin = 'round';
    for (const s of [...(rec.ink[page] || []), ...(live ? [live] : [])]) {
      x.strokeStyle = s.h ? 'rgba(255,196,0,.42)' : '#c41e3a'; x.lineWidth = k.width * (s.h ? .034 : .005); x.beginPath();
      s.p.forEach(([a, b], i) => i ? x.lineTo(a * k.width, b * k.height) : x.moveTo(a * k.width, b * k.height)); if (s.p.length === 1) x.lineTo(s.p[0][0] * k.width + 1, s.p[0][1] * k.height); x.stroke();
    }
  }
  function bindInk() {
    const k = $('#ink'), crop = $('#crop'); let a, cur, t0;
    const at = e => { const r = k.getBoundingClientRect(); return [+((e.clientX - r.left) / r.width).toFixed(4), +((e.clientY - r.top) / r.height).toFixed(4)]; };
    k.onpointerdown = e => { a = at(e); t0 = [e.clientX, e.clientY, e.timeStamp]; if (tool) k.setPointerCapture(e.pointerId); if (tool === 'pen' || tool === 'hl') cur = { h: tool === 'hl' ? 1 : 0, p: [a] }; };
    k.onpointermove = e => {
      if (!a || !tool) return; const b = at(e);
      if (cur) { cur.p.push(b); inkDraw(cur); }
      else { crop.hidden = false; Object.assign(crop.style, { left: Math.min(a[0], b[0]) * 100 + '%', top: Math.min(a[1], b[1]) * 100 + '%', width: Math.abs(a[0] - b[0]) * 100 + '%', height: Math.abs(a[1] - b[1]) * 100 + '%' }); }
    };
    k.onpointerup = e => {
      if (!a) return; const b = at(e);
      if (cur) { (rec.ink[page] ||= []).push(cur); cur = null; save(); inkDraw(); }
      else if (tool === 'crop') {
        crop.hidden = true; const w = Math.abs(a[0] - b[0]), h = Math.abs(a[1] - b[1]);
        if (w > .04 && h > .02) { const img = shot(Math.min(a[0], b[0]), Math.min(a[1], b[1]), w, h); tool = ''; k.style.touchAction = ''; foot(); ask(img); }
      }
      a = null;
    };
    k.onpointercancel = () => { a = cur = null; crop.hidden = true; };
    const desk = paper.parentElement; let sx, sy;
    desk.ontouchstart = e => { [sx, sy] = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : [null]; };
    desk.ontouchend = e => { if (tool || zoom > 1 || sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) go(page + (dx < 0 ? 1 : -1)); };
  }
  function shot(x = 0, y = 0, w = 1, h = 1) {
    const c = $('#pg'); if (!c) return null; const W = c.width * w, H = c.height * h, s = Math.min(1, 1000 / Math.max(W, H)), o = document.createElement('canvas');
    o.width = W * s; o.height = H * s; o.getContext('2d').drawImage(c, c.width * x, c.height * y, W, H, 0, 0, o.width, o.height); return o.toDataURL('image/jpeg', .8);
  }
  async function ask(image) {
    const c = chapterAt(page); let notes = '';
    if (c) try { const p = await getPack(c.src, c.file); notes = near(p, Math.max(0, p.summary.findIndex(s => s.p >= page))); } catch {}
    open(tutorTitle(lang), b => sheetStop = tutor(b, { lang, cls: book.cls, book: book.t, page, notes, image, pageImage: () => shot() }));
  }

  // ---- fallback: Google's own viewer ----
  function embed() {
    if (book.mine) { paper.innerHTML = `<div class="empty"><p class="big">${L('এই ফোনে PDF-টা আর নেই', 'The PDF is no longer on this phone')}</p><label class="btn">${L('PDF আবার বেছে নাও', 'Choose the PDF again')}<input type="file" id="em-file" accept="application/pdf"></label></div>`; paper.className = 'paper embed'; $('#rd-foot').innerHTML = ''; $('#em-file').onchange = e => e.target.files[0] && useFile(e.target.files[0]); return; }
    paper.className = 'paper embed';
    paper.innerHTML = config.preview
      ? `<div class="empty"><p class="big">${L('এই ডেমোতে বইয়ের পাতা দেখানো যায় না', 'This demo cannot show the book pages')}</p><p>${L('আসল সাইটে বই এখানেই খুলবে। এখন চাইলে PDF নামিয়ে এখানে খুলে সব সুবিধা পরখ করতে পারো।', 'On your own site the book opens right here. To try the full reader now, download the PDF and open it below.')}</p><div class="row wrap"><a class="btn quiet" href="${driveView(book.id)}" target="_blank" rel="noopener">${L('ড্রাইভে দেখো', 'View in Drive')}</a><label class="btn">${L('PDF খোলো', 'Open a PDF')}<input type="file" id="em-file" accept="application/pdf"></label></div></div>`
      : `<iframe src="https://drive.google.com/file/d/${book.id}/preview" title="${esc(book.t)}" allow="fullscreen"></iframe>`;
    const f = $('#rd-foot');
    f.innerHTML = `<div class="pager em"><span>${L('আজ কত পৃষ্ঠা পড়লে?', 'Pages read today?')}</span><button class="btn" id="em-1">${L('১ পৃষ্ঠা পড়েছি', 'I read 1 page')}</button></div>`;
    $('#em-1').onclick = () => { log('pages'); rec.manual = (rec.manual || 0) + 1; save(); toast(L(`আজ ${num(state.days[dayKey()].pages)} পৃষ্ঠা হলো`, `${state.days[dayKey()].pages} pages today`)); };
    if ($('#em-file')) $('#em-file').onchange = e => e.target.files[0] && useFile(e.target.files[0]);
    onPage();
  }

  const key = e => { if (e.target.matches?.('input,textarea')) return; if (e.key === 'ArrowRight') go(page + 1); if (e.key === 'ArrowLeft') go(page - 1); if (e.key === 'Escape') close(); };
  let rz; const size = () => { clearTimeout(rz); rz = setTimeout(draw, 150); };
  addEventListener('keydown', key); addEventListener('resize', size);
  (async () => {
    const kept = await pdfGet(book.id);
    try {
      if (kept) await load({ data: await kept.arrayBuffer() });
      else if (canFetch) { try { await load({ url: bookUrl() }); } catch (e) { if (!copy?.site || !config.workerUrl) throw e; await load({ url: workerPdf(book.id) }); } }
      else embed();
    } catch { if (!dead) embed(); }
  })();
  return () => { dead = true; clearTimeout(timer); removeEventListener('keydown', key); removeEventListener('resize', size); sheetStop?.(); doc?.destroy(); };
}
