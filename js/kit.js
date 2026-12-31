// Ready 3D models, made by hand. The lesson robot only chooses one of them; it never invents shapes.
// Every model: name, classes, words that belong to it, its parts (Bangla name | English name | Bangla sentence | English sentence) and how it is built.
import { LIFE } from './kit-life.js'; import { WORLD } from './kit-world.js';
export const KIT = { ...LIFE, ...WORLD };
/** Tools for building: every one gives back a mesh. Sizes are in units, a whole model is about 6 wide. */
export function tools(T) {
  const V = p => new T.Vector3(...p), rnd = s => { let x = s * 9301 + 49297; return () => (x = (x * 9301 + 49297) % 233280) / 233280; };
  const mat = (c, o = 1, x = {}) => new T.MeshStandardMaterial({ color: c, roughness: .5, metalness: 0, transparent: o < 1, opacity: o, depthWrite: o === 1, side: o < 1 || x.two ? T.DoubleSide : T.FrontSide, ...(x.glow ? { emissive: c, emissiveIntensity: x.glow } : {}), ...(x.flat ? { flatShading: true } : {}), ...(x.rough !== undefined ? { roughness: x.rough } : {}), ...(x.metal ? { metalness: x.metal } : {}), ...(x.map ? { map: x.map } : {}), ...(x.vc ? { vertexColors: true } : {}) }), M = (g, c, o, x) => new T.Mesh(g, mat(c, o, x));
  const noise = (x, y, z, s) => Math.sin(x * 1.7 + s) * Math.cos(y * 1.9 + s * 1.3) + Math.sin(z * 2.3 - s * .7 + x) * .6 + Math.cos(x * 3.1 + y * 2.7 + s) * .35;
  const warp = (g, f) => { const p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v, i); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  // smooth where the surface bends gently, sharp at real edges
  const soft = (g, lim = .6) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, by = new Map(), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), N = [], out = new Float32Array(p.count * 3), key = i => `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`; for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); const n = B.cross(C).clone(); for (let j = 0; j < 3; j++) { N[i + j] = n; const q = key(i + j); by.has(q) ? by.get(q).push(n) : by.set(q, [n]); } } for (let i = 0; i < p.count; i++) { const n = N[i], l = n.length() || 1; A.set(0, 0, 0); for (const m of by.get(key(i))) if (m.dot(n) > lim * l * (m.length() || 1)) A.add(m); A.normalize(); out.set([A.x, A.y, A.z], i * 3); } g.setAttribute('normal', new T.BufferAttribute(out, 3)); return g; };
  const curve = (p, close) => new T.CatmullRomCurve3(p.map(V), !!close), h = {
    T, V, rnd, mat, M, warp, noise,
    ball: (r, c, o, x) => M(new T.SphereGeometry(r, 40, 28), c, o, x), egg: (a, b, d, c, o, x) => { const m = M(new T.SphereGeometry(1, 40, 28), c, o, x); m.scale.set(a, b, d); return m; },
    /** A soft, uneven, living shape. */
    blob: (r, c, { n = .08, f = 1.5, s = [1, 1, 1], o = 1, seed = 1, fold = 0, ...x } = {}) => { const g = warp(new T.SphereGeometry(1, 72, 52), v => { const q = 1 + n * noise(v.x * f, v.y * f, v.z * f, seed) + (fold ? -fold * Math.pow(Math.abs(Math.sin(noise(v.x * 2.6, v.y * 2.6, v.z * 2.6, seed) * 5)), .35) : 0); v.multiplyScalar(r * q); v.set(v.x * s[0], v.y * s[1], v.z * s[2]); }); return M(g, c, o, x); },
    /** A box with soft edges. */
    box: (w, t, d, c, e = .06, o = 1, x) => { e = Math.min(e, w / 2.1, t / 2.1, d / 2.1); const s = new T.Shape(), a = w / 2 - e, b = t / 2 - e; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: d - 2 * e, bevelEnabled: e > 0, bevelSize: e, bevelThickness: e, bevelSegments: 3, curveSegments: 4 }); g.translate(0, 0, -(d - 2 * e) / 2); return M(g, c, o, x); },
    cyl: (a, b, t, c, o, x) => M(new T.CylinderGeometry(a, b, t, 44), c, o, x), cone: (r, t, c, o, x) => M(new T.ConeGeometry(r, t, 44), c, o, x), ring: (r, t, c, o, x) => M(new T.TorusGeometry(r, t, 14, 80), c, o, x),
    pill: (r, l, c, o, x) => M(new T.CapsuleGeometry(r, l, 10, 26), c, o, x), disc: (r, c, o, x) => M(new T.CircleGeometry(r, 56), c, o, { two: 1, ...x }),
    /** A turned shape: points [radius, height] from bottom to top. turn = how much of the circle, so it can be cut open. */
    lathe: (p, c, { o = 1, turn = 1, from = 0, ...x } = {}) => M(new T.LatheGeometry(new T.SplineCurve(p.map(q => new T.Vector2(q[0], q[1]))).getPoints(p.length * 8), 64, from * Math.PI * 2, turn * Math.PI * 2), c, o, { two: 1, ...x }),
    /** A bent pipe through points. grow(t) makes it thicker or thinner along the way. */
    pipe: (p, r, c, { o = 1, close, grow, seg = 0, ...x } = {}) => { const k = curve(p, close), n = seg || Math.min(260, p.length * 16), g = new T.TubeGeometry(k, n, r, 14, !!close); if (grow) { const a = g.attributes.position, v = new T.Vector3(), q = new T.Vector3(); for (let i = 0; i <= n; i++) { k.getPointAt(i / n, q); const s = grow(i / n); for (let j = 0; j <= 14; j++) { const at = i * 15 + j; v.fromBufferAttribute(a, at).sub(q).multiplyScalar(s).add(q); a.setXYZ(at, v.x, v.y, v.z); } } g.computeVertexNormals(); } return M(g, c, o, x); },
    /** A flat outline with thickness. */
    cut: (p, d, c, { bevel = .05, curved = true, holes = [], o = 1, ...x } = {}) => { const S = q => { const s = curved ? new T.Shape(new T.SplineCurve([...q, q[0]].map(a => new T.Vector2(...a))).getPoints(q.length * 9)) : new T.Shape(q.map(a => new T.Vector2(...a))); return s; }, s = S(p); s.holes = holes.map(q => new T.Path(S(q).getPoints())); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 24 }); g.translate(0, 0, -d / 2); return M(curved || bevel ? soft(g) : g, c, o, x); },
    /** A leaf or petal: length, half-width along the way, and how it bends. */
    sheet: (l, wide, c, bend, o = 1) => { const g = new T.PlaneGeometry(2, 1, 14, 26); warp(g, v => { const t = v.y + .5, u = v.x, w = wide(t); v.set(u * w, t * l, 0); bend?.(v, t, u); }); return M(g, c, o, { two: 1 }); },
    /** A slice of a round thing, angles in radians. */
    slice: (r, a, b, d, c, bevel = 0, o = 1) => { const s = new T.Shape(), n = Math.max(6, Math.round(Math.abs(b - a) * 14)); s.moveTo(0, 0); for (let i = 0; i <= n; i++) { const t = a + (b - a) * i / n; s.lineTo(Math.cos(t) * r, Math.sin(t) * r); } s.closePath(); return M(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }), c, o); },
    arrow: (a, b, c, r = .05) => { const g = new T.Group(), A = V(a), B = V(b), d = B.clone().sub(A), l = d.length(), s = M(new T.CylinderGeometry(r, r, l - r * 5, 16), c), t = M(new T.ConeGeometry(r * 2.6, r * 5.5, 24), c); s.position.y = (l - r * 5) / 2; t.position.y = l - r * 2.7; g.add(s, t); g.position.copy(A); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return g; },
    line: (a, b, c, r = .025, o = 1) => { const A = V(a), B = V(b), d = B.clone().sub(A), m = M(new T.CylinderGeometry(r, r, d.length(), 12), c, o); m.position.copy(A).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m; },
    group: (...m) => { const g = new T.Group(); if (m.length) g.add(...m.flat()); return g; }, at: (m, p = [0, 0, 0], r = [0, 0, 0], s) => { m.position.set(...p); m.rotation.set(...r.map(d => d * Math.PI / 180)); if (s) m.scale.multiply(new T.Vector3(...[s].flat().length > 1 ? s : [s, s, s])); return m; },
    /** Many small things in one shape's volume, always in the same places. */
    scatter: (n, seed, f) => { const q = rnd(seed), g = new T.Group(); for (let i = 0; i < n; i++) g.add(f(q, i)); return g; }
  }; return h;
}
const two = s => s.split('|');
/** Builds a model. Gives back its parts: name, explanation, object, and what moves. */
export function build(T, id, opt) {
  const k = KIT[id]; if (!k) return null; const h = tools(T), parts = new Map(), o = k.fix ? k.fix(opt) : opt;
  const add = (key, m, p, r, s, live) => { if (p) h.at(m, p, r, s); let x = parts.get(key); if (!x) { const [bn, en, a, b] = two(typeof k.parts[key] === 'function' ? k.parts[key](o) : k.parts[key]); parts.set(key, x = { key, n: [bn, en], d: [a, b], g: new T.Group(), live: [] }); } x.g.add(m); if (live) x.live.push([m, live]); return m; };
  k.make(h, add, o, T); const order = Object.keys(k.parts); return { id, dark: !!k.dark, spin: !!k.spin, turn: k.turn, parts: [...parts.values()].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)), title: k.name ? k.name(o) : k.t };
}
export const kitTitle = (id, opt) => { const k = KIT[id]; return k.name ? k.name(k.fix ? k.fix(opt) : opt) : k.t; };
/** The parts a model really has with this choice, without building it: [{ key, n: [bn, en], d: [bn, en] }]. */
export const partsOf = (id, opt) => { const k = KIT[id], o = k.fix ? k.fix(opt) : opt; return Object.entries(k.parts).filter(([key]) => !k.has || k.has(o, key)).map(([key, t]) => { const [a, b, c, d] = two(typeof t === 'function' ? t(o) : t); return { key, n: [a, b], d: [c, d] }; }); };
/** Which ready model belongs to a text? Used for older lessons and to double-check the robot's choice. Returns [id, option] or null. */
export function kitFor(text, cls = 0) {
  const t = String(text || '').normalize('NFC').toLowerCase(); let best = null; for (const [id, k] of Object.entries(KIT)) { if (cls && k.cls && (cls < k.cls[0] - 1 || cls > k.cls[1] + 1)) continue; const m = t.match(k.words); if (m && (!best || m[0].length > best[2])) best = [id, k.guess?.(t), m[0].length]; } return best && best.slice(0, 2);
}
/** The list the robot reads. */
export const kitList = cls => Object.entries(KIT).filter(([, k]) => !cls || cls >= k.cls[0] - 1 && cls <= k.cls[1] + 1).map(([id, k]) => `${id}: ${k.t[1]}. ${k.shows}${k.of ? ` of = ${k.of}` : ''}`).join('\n');
