// Turns a scene description (plain data, written by hand or by Gemini) into a 3D model you can turn, tap and take apart.
import { L, esc, $, $$, log, num, shuffle, state, save } from './core.js';
import { sound } from './sound.js';
const T2 = v => Array.isArray(v) ? L(...v) : v;
export const LAND = [[[-17, 15], [-5, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -15], [33, -28], [18, -34], [12, -17], [8, 4], [-8, 5]], [[-9, 38], [-2, 44], [-4, 48], [8, 54], [6, 62], [25, 71], [60, 69], [105, 77], [180, 67], [160, 60], [140, 54], [131, 43], [122, 37], [121, 28], [108, 20], [105, 9], [100, 14], [103, 2], [98, 16], [91, 22], [87, 21], [80, 15], [77, 8], [72, 20], [62, 25], [57, 26], [59, 22], [45, 13], [35, 30], [36, 36], [27, 37], [23, 38], [15, 40], [12, 44], [3, 43]], [[-168, 66], [-125, 70], [-95, 72], [-80, 73], [-62, 58], [-56, 52], [-70, 43], [-81, 31], [-80, 25], [-90, 30], [-97, 26], [-95, 18], [-87, 21], [-83, 10], [-78, 8], [-105, 20], [-115, 30], [-124, 42], [-132, 56], [-152, 60]], [[-78, 8], [-60, 10], [-50, 0], [-35, -7], [-40, -22], [-55, -35], [-65, -42], [-68, -55], [-74, -50], [-71, -18], [-81, -5]], [[114, -22], [130, -12], [137, -16], [142, -11], [153, -27], [146, -39], [130, -32], [115, -34]], [[-55, 60], [-22, 70], [-20, 82], [-60, 82], [-68, 76]], [[-180, -78], [-60, -72], [0, -70], [90, -66], [180, -78], [180, -90], [-180, -90]]];
export function earthMap(THREE) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#2f7fd6'; x.fillRect(0, 0, 1024, 512);
  LAND.forEach((p, i) => { x.fillStyle = i > 4 ? '#eef3f6' : '#4e9b47'; x.beginPath(); p.forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo']((a + 180) / 360 * 1024, (90 - b) / 180 * 512)); x.fill(); });
  x.fillStyle = '#e0182d'; x.beginPath(); x.arc((90 + 180) / 360 * 1024, (90 - 24) / 180 * 512, 11, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** Accepts only what the engine can draw, so a bad file can never break the page. */
export function checkScene(s) {
  const n = (v, d, m = 8) => Number.isFinite(+v) ? Math.max(-m, Math.min(m, +v)) : d, v3 = (v, d) => [0, 1, 2].map(i => n(v?.[i], d, 360));
  const ok = ['sphere', 'ellipsoid', 'box', 'cylinder', 'cone', 'torus', 'ring', 'earth', 'saturn', 'rock', 'dome', 'arrow', 'cluster', 'electrons', 'capsule', 'tube'];
  const parts = (s?.parts || []).filter(p => p && ok.includes(p.s) && p.n).slice(0, 44).map(p => ({ ...p, p: v3(p.p, 0).map(a => n(a, 0)), r: v3(p.r, 0), z: (p.z || [1]).slice(0, 3).map(a => Math.max(.02, Math.abs(n(a, 1)))), c: /^#[0-9a-f]{6}$/i.test(p.c) ? p.c : '#8890a8', o: p.o ? Math.max(.1, Math.min(1, +p.o)) : 1 }));
  return parts.length > 1 ? { title: s.title, parts } : null;
}
export async function show3d(el, raw, { onwin } = {}) {
  const scene = checkScene(raw); if (!scene) { el.innerHTML = `<p>${L('মডেলটা দেখানো গেল না।', 'This model could not be shown.')}</p>`; return () => {}; }
  const P = scene.parts, names = [...new Set(P.map(p => T2(p.n)))], moving = P.some(p => p.orbit || p.spin);
  el.innerHTML = `<div class="three"><canvas aria-label="${esc(T2(scene.title))}"></canvas><p class="hint">${L('ঘোরাও, টোকা দাও', 'Drag to turn, tap a part')}</p></div><div class="part" aria-live="polite"><b>${esc(T2(scene.title))}</b><span>${L('কোনো অংশে টোকা দিলে তার কথা জানবে।', 'Tap a part to find out about it.')}</span></div>
    <div class="row wrap chips parts">${names.map((n, i) => `<button data-n="${i}">${esc(n)}</button>`).join('')}</div>
    <label class="slide">${L('অংশগুলো আলাদা করো', 'Take it apart')}<input type="range" min="0" max="100" value="0" class="ex" aria-label="${L('আলাদা করো', 'Take apart')}"></label>
    ${moving ? `<label class="slide">${L('গতি', 'Speed')}<input type="range" min="0" max="300" value="100" class="sp" aria-label="${L('গতি', 'Speed')}"></label>` : ''}
    <button class="btn quiet find">${L('খুঁজে বের করো খেলি', 'Play: find the part')}</button><p class="dim">${L('এটি শেখার জন্য সহজ মডেল, আসল মাপে নয়।', 'A simple model for learning. Not to scale.')}</p>`;
  const info = $('.part', el), say = (b, t) => { info.innerHTML = `<b>${esc(b)}</b><span>${esc(t)}</span>`; };
  let game = null, THREE, stop = () => {};
  const pickName = i => { const p = P.find(x => T2(x.n) === names[i]); if (!p) return; if (game) return guess(i); say(T2(p.n), T2(p.d) || ''); hot(names[i]); sound('tap'); };
  let hot = () => {};
  const ask = () => { if (!game.left.length) { say(L('সব খুঁজে পেয়েছ!', 'You found them all!'), L(`ভুল হয়েছে ${num(game.miss)} বার`, `Missed ${game.miss} times`)); sound('win'); log('quiz', 3, game.miss ? 15 : 30); state.found[T2(scene.title)] = 1; save(); game = null; $('.find', el).textContent = L('আবার খেলি', 'Play again'); onwin?.(); return; } game.now = game.left.pop(); say(L(`‘${names[game.now]}’ কোথায়?`, `Where is the ${names[game.now].toLowerCase()}?`), L('মডেলে টোকা দাও', 'Tap it on the model')); };
  const guess = i => { if (i === game.now) { sound('yes'); hot(names[i]); setTimeout(ask, 700); } else { game.miss++; sound('no'); info.querySelector('span').textContent = L(`ওটা ‘${names[i]}’। আবার খোঁজো।`, `That is the ${names[i].toLowerCase()}. Try again.`); } };
  $('.find', el).onclick = () => { game = { left: shuffle(names.map((_, i) => i)).slice(0, 5), miss: 0 }; ask(); };
  $$('[data-n]', el).forEach(b => b.onclick = () => pickName(+b.dataset.n));
  let gl; try { THREE = await import('../vendor/three/three.module.min.js'); gl = new THREE.WebGLRenderer({ canvas: $('canvas', el), antialias: true, alpha: true }); }
  catch { $('.three', el).innerHTML = `<p class="big">${L('এই ফোনে 3D চলছে না। নিচের নামগুলোতে টোকা দাও।', '3D does not run on this phone. Tap the names below.')}</p>`; return () => {}; }
  gl.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const world = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .1, 200), root = new THREE.Group(); world.add(root);
  const glow = P.some(p => p.glow); world.add(new THREE.AmbientLight(0xffffff, glow ? .35 : 1.5));
  if (glow) root.add(new THREE.PointLight(0xfff2d0, 60, 0, 1.4)); else { const d = new THREE.DirectionalLight(0xffffff, 2.4); d.position.set(3, 5, 6); world.add(d); }
  const G = { sphere: z => new THREE.SphereGeometry(z[0], 40, 28), ellipsoid: () => new THREE.SphereGeometry(1, 32, 22), box: z => new THREE.BoxGeometry(z[0], z[1] ?? z[0], z[2] ?? z[0]), cylinder: z => new THREE.CylinderGeometry(z[0], z[1] ?? z[0], z[2] ?? 1, 36), cone: z => new THREE.ConeGeometry(z[0], z[1] ?? 1, 36), torus: z => new THREE.TorusGeometry(z[0], z[1] ?? .15, 16, 60), ring: z => new THREE.TorusGeometry(z[0], .018, 8, 120).rotateX(Math.PI / 2), earth: z => new THREE.SphereGeometry(z[0], 48, 32), saturn: z => new THREE.SphereGeometry(z[0], 36, 24), rock: z => new THREE.DodecahedronGeometry(z[0], 0), capsule: z => new THREE.CapsuleGeometry(z[0], z[1] ?? 1, 8, 24), tube: z => new THREE.CylinderGeometry(z[0], z[0], z[1] ?? 1, 36, 1, true), dome: z => new THREE.SphereGeometry(z[0], 48, 32, 0, Math.PI * 1.5).rotateY(Math.PI * .75) };
  const objs = P.map((p, i) => {
    const g = new THREE.Group(), mat = p.glow ? new THREE.MeshBasicMaterial({ color: p.c }) : new THREE.MeshStandardMaterial({ color: p.s === 'earth' ? '#ffffff' : p.c, roughness: .55, metalness: .04, flatShading: p.s === 'rock', transparent: p.o < 1, opacity: p.o, depthWrite: p.o === 1, side: ['dome', 'tube'].includes(p.s) ? THREE.DoubleSide : THREE.FrontSide, map: p.s === 'earth' ? earthMap(THREE) : null });
    const add = m => { m.userData.i = i; g.add(m); return m; };
    if (p.s === 'arrow') { add(new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, p.z[0], 16), mat)); add(new THREE.Mesh(new THREE.ConeGeometry(.2, .4, 20), mat)).position.y = p.z[0] / 2 + .15; }
    else if (p.s === 'cluster') { const [r, n = 6, k = 0] = raw.parts[P.length === raw.parts.length ? i : 0].z; for (let a = 0; a < n; a++) { const j = a * 2 + k, y = 1 - (j + .5) / n, q = Math.sqrt(Math.max(0, 1 - y * y)), th = j * 2.4; add(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat)).position.set(q * Math.cos(th) * r * 1.7, y * r * 1.7, q * Math.sin(th) * r * 1.7); } }
    else if (p.s === 'electrons') { const n = Math.round(p.z[1] || 2); for (let a = 0; a < n; a++) { const t = a / n * Math.PI * 2; add(new THREE.Mesh(new THREE.SphereGeometry(.13, 18, 12), mat)).position.set(Math.cos(t) * p.z[0], 0, Math.sin(t) * p.z[0]); } }
    else { const m = add(new THREE.Mesh(G[p.s](p.z), mat)); if (p.s === 'ellipsoid') m.scale.set(p.z[0], p.z[1] ?? p.z[0], p.z[2] ?? p.z[0]); if (p.s === 'dome') { const inner = Math.max(0, ...P.filter(q => ['dome', 'sphere'].includes(q.s) && q.z[0] < p.z[0] && q.p.join() === p.p.join()).map(q => q.z[0])); for (const a of [Math.PI, Math.PI / 2]) add(new THREE.Mesh(new THREE.RingGeometry(inner, p.z[0], 48, 1, -Math.PI / 2, Math.PI).rotateY(a + Math.PI * .75), mat)); } if (p.s === 'saturn') { const r = add(new THREE.Mesh(new THREE.RingGeometry(p.z[0] * 1.35, p.z[0] * 2.1, 60), new THREE.MeshStandardMaterial({ color: '#cdb58a', side: THREE.DoubleSide, transparent: true, opacity: .85 }))); r.rotation.x = Math.PI / 2.3; } }
    g.rotation.set(...p.r.map(d => d * Math.PI / 180)); if (p.tilt) g.rotation.z = -(+p.tilt || 0) * Math.PI / 180;
    if (p.orbit && !P.some(q => q.s === 'ring' && Math.abs(q.z[0] - p.orbit.r) < .1)) { const o = new THREE.Mesh(new THREE.TorusGeometry(p.orbit.r, .01, 6, 120).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8f97b5', transparent: true, opacity: .55 })); root.add(o); }
    root.add(g); return { g, p, home: new THREE.Vector3(...p.p), mat, a: i * 1.3 };
  });
  const box = new THREE.Box3().setFromObject(root), mid = box.getCenter(new THREE.Vector3()); let rad = Math.max(...objs.map(o => (o.p.orbit ? o.p.orbit.r : o.home.distanceTo(mid)) + Math.max(...(o.p.s === 'cluster' ? [.6] : o.p.z.slice(0, o.p.s === 'electrons' ? 1 : 3))) * (o.p.s === 'box' ? .62 : 1)));
  if (!moving || !P.some(p => p.orbit)) rad = Math.min(rad, box.getSize(new THREE.Vector3()).length() / 2 * .96); if (!moving) root.position.sub(mid); let dist = rad / Math.sin(19 * Math.PI / 180) * 1.1, rx = moving ? .5 : .28, ry = .5, ex = 0, sp = 1, raf, alive = true, drag, pts = new Map(), pinch, w0 = 0;
  hot = name => objs.forEach(o => { const on = T2(o.p.n) === name; if (o.mat.emissive) o.mat.emissive.set(on ? 0x553300 : 0); o.g.scale.setScalar(on ? 1.12 : 1); });
  const cv = $('canvas', el), ray = new THREE.Raycaster();
  cv.onpointerdown = e => { pts.set(e.pointerId, [e.clientX, e.clientY]); drag = [e.clientX, e.clientY, 0]; try { cv.setPointerCapture(e.pointerId); } catch {} $('.hint', el)?.remove(); };
  cv.onpointermove = e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dist = Math.max(rad * 1.2, Math.min(rad * 7, dist * pinch / d)); pinch = d; drag[2] = 99; return; } const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; ry += dx * .01; rx = Math.max(-1.4, Math.min(1.4, rx + dy * .01)); drag = [e.clientX, e.clientY, drag[2] + Math.abs(dx) + Math.abs(dy)]; };
  cv.onpointerup = e => { pts.delete(e.pointerId); pinch = 0; if (!drag || drag[2] > 8) return; const r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); const hits = ray.intersectObjects(objs.map(o => o.g), true).filter(h => h.object.userData.i !== undefined), solid = hits.find(h => P[h.object.userData.i].o > .5) || hits[0]; if (solid) pickName(names.indexOf(T2(P[solid.object.userData.i].n))); };
  cv.onpointercancel = e => { pts.delete(e.pointerId); pinch = 0; };
  cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(rad * 1.2, Math.min(rad * 7, dist * (1 + Math.sign(e.deltaY) * .08))); }, { passive: false });
  $('.ex', el).oninput = e => ex = e.target.value / 100; if ($('.sp', el)) $('.sp', el).oninput = e => sp = e.target.value / 100;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; if (calm) { sp = 0; if ($('.sp', el)) $('.sp', el).value = 0; }
  let last = performance.now();
  const frame = now => {
    if (!alive) return; raf = requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!cv.isConnected) return stop();
    const w = cv.clientWidth; if (w !== w0) { w0 = w; gl.setSize(w, cv.clientHeight, false); cam.aspect = w / cv.clientHeight; cam.updateProjectionMatrix(); }
    for (const o of objs) {
      const q = o.p; if (q.orbit) { o.a += (+q.orbit.v || .3) * dt * sp; o.g.position.set(Math.cos(o.a) * q.orbit.r * (1 + ex * .5), 0, -Math.sin(o.a) * q.orbit.r * (1 + ex * .5)); }
      else { const away = o.home.clone().sub(moving ? new THREE.Vector3() : mid); if (away.length() < .05) away.set(0, (objs.indexOf(o) - objs.length / 2) * .22 * rad * .9, 0); o.g.position.copy(o.home).addScaledVector(away, ex * 1.1); }
      if (q.spin) o.g.children[0].rotation.y += q.spin * dt * sp; if (q.s === 'electrons') o.g.rotation.y += .5 * dt * (calm ? 0 : 1);
    }
    if (!drag && !calm && !moving) ry += dt * .25; root.rotation.set(rx, ry, 0); cam.position.set(0, 0, dist * (1 + ex * .55) * Math.max(1, 1 / cam.aspect)); cam.lookAt(0, 0, 0); gl.render(world, cam);
  };
  raf = requestAnimationFrame(frame);
  stop = () => { if (!alive) return; alive = false; cancelAnimationFrame(raf); root.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); gl.dispose(); gl.forceContextLoss?.(); };
  return () => stop();
}
