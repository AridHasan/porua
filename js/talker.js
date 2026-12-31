// Runs the Bangla voice in the background, so the page stays quick. Everything happens on the phone itself.
let S = null, ort = null; const V = new URL('../voice/', import.meta.url), Q = '?v=3';
/** Reads a file with a report of how much has arrived. */
async function get(name, seen) {
  const r = await fetch(new URL(name + Q, V)); if (!r.ok) throw new Error(name + ' ' + r.status); if (!r.body) { const b = await r.arrayBuffer(); seen(b.byteLength); return b; }
  const parts = [], rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; seen(value.length); } const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out.buffer;
}
async function load() {
  const SIZE = 43.2e6; let got = 0, last = 0; const seen = n => { got += n; const p = Math.min(99, Math.floor(got / SIZE * 100)); if (p !== last) { last = p; postMessage({ load: p }); } };
  const [m, g, j, w, wasm] = await Promise.all([import(V + 'ort.wasm.min.mjs' + Q), get('graph.onnx', seen), get('w8.json', seen), get('w8.bin', seen), get('ort-wasm-simd-threaded.wasm', seen)]); ort = m; const t = JSON.parse(new TextDecoder().decode(j));
  // The large part is stored in one byte a number, the part that shapes pitch and timing in two. Both are opened up here.
  const half = new Float32Array(65536); for (let i = 0; i < 65536; i++) { const e = i >> 10 & 31, x = i & 1023; half[i] = (i >> 15 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + x / 1024) : 2 ** -14 * x / 1024); }
  const f = new Float32Array(t.size / 4); for (const [o, n, k, p] of t.t) { if (!n) { const h = new Uint16Array(w, p, k); for (let i = 0, d = o / 4; i < k; i++) f[d++] = half[h[i]]; continue; } const s = new Float32Array(w, p, n), q = new Int8Array(w, p + 4 * n, n * k); let d = o / 4, z = 0; for (let i = 0; i < n; i++) for (let e = 0; e < k; e++) f[d++] = q[z++] * s[i]; }
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmBinary = wasm; ort.env.wasm.wasmPaths = { mjs: V + 'ort-wasm-simd-threaded.mjs' + Q }; ort.env.logLevel = 'error';
  S = await ort.InferenceSession.create(new Uint8Array(g), { executionProviders: ['wasm'], externalData: [{ path: 'w', data: new Uint8Array(f.buffer) }], graphOptimizationLevel: 'all', enableMemPattern: false });
}
/** The voice breathes for half a second before and after every phrase. Only a moment of that is kept. */
function trim(x) { const S = 220, n = Math.floor(x.length / S), e = new Float32Array(n); let top = 0; for (let i = 0; i < n; i++) { let v = 0; for (let k = i * S; k < i * S + S; k++) v += x[k] * x[k]; e[i] = Math.sqrt(v / S); if (e[i] > top) top = e[i]; } let a = 0, z = n - 1; while (a < z && e[a] < top * .025) a++; while (z > a && e[z] < top * .025) z--; const out = Float32Array.from(x.subarray(Math.max(0, a * S - 700), Math.min(x.length, z * S + 1600))), L = out.length; for (let i = 0; i < 200 && i < L; i++) { out[i] *= i / 200; out[L - 1 - i] *= i / 200; } return out; }
let ready = null, job = 0; const line = [];
async function work() {
  if (work.on) return; work.on = true;
  while (line.length) { const { id, key, ids, who, slow } = line.shift(); if (key !== job) continue;
    try { const t = performance.now(), big = a => new ort.Tensor('int64', BigInt64Array.from(a.map(BigInt)), [1, a.length]), r = await S.run({ input: big(ids), input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]), scales: new ort.Tensor('float32', Float32Array.from([.667, slow, .8]), [3]), sid: new ort.Tensor('int64', BigInt64Array.from([BigInt(who)]), [1]) });
      const a = trim(r.output.data); r.output.dispose?.(); let top = 0; for (const x of a) if (x > top) top = x; else if (-x > top) top = -x; if (top > .01) { const k = .85 / top; for (let i = 0; i < a.length; i++) a[i] *= k; } postMessage({ id, key, a, ms: performance.now() - t }, [a.buffer]); }
    catch (e) { postMessage({ id, key, bad: String(e?.message || e) }); }
    await new Promise(k => setTimeout(k)); }
  work.on = false;
}
onmessage = async ({ data: d }) => {
  if (d.stop) { job = d.stop; line.length = 0; return; }
  try { await (ready ||= load().then(() => postMessage({ ready: 1 }))); } catch (e) { ready = null; return postMessage({ fail: String(e?.message || e) }); }
  if (d.ids) { job = Math.max(job, d.key); line.push(d); work(); }
};
