// Robot puzzles. Each one is made by the phone and solved first, so there is always a way and the shortest one is known.
export const band = c => c <= 3 ? 0 : c <= 5 ? 1 : c <= 8 ? 2 : 3;
const rng = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const LIM = [6, 9, 12, 16];
/** Shortest program. Younger children move by arrows; others turn and go forward; from Class 6 a "repeat" piece costs one command. */
export function solve(z) {
  const { n, wall, start, dir, goal, gems, b } = z, W = new Set(wall.map(([x, y]) => x + y * n)), G = new Map(gems.map(([x, y], i) => [x + y * n, 1 << i])), all = (1 << gems.length) - 1, key = s => s.join(), q = [[0, start[0], start[1], dir, 0, []]], seen = new Map();
  while (q.length) { let m = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[m][0]) m = i; const [d, x, y, f, g, path] = q[m]; q[m] = q.at(-1); q.pop(); const k = key([x, y, b ? f : 0, g]); if (seen.has(k)) continue; seen.set(k, d); if (x === goal[0] && y === goal[1] && g === all) return path; if (d > 40) return null;
    const go = (cost, step, times, cmd) => { let X = x, Y = y, gg = g; for (let i = 0; i < times; i++) { X += step[0]; Y += step[1]; if (X < 0 || Y < 0 || X >= n || Y >= n || W.has(X + Y * n)) return; gg |= G.get(X + Y * n) || 0; } q.push([d + cost, X, Y, f, gg, [...path, ...cmd]]); };
    if (!b) DIR.forEach((s, i) => go(1, s, 1, ['a' + i])); else { go(1, DIR[f], 1, ['f']); if (b > 1) for (const t of [2, 3, 4]) go(2, DIR[f], t, ['x' + t, 'f']); q.push([d + 1, x, y, (f + 1) % 4, g, [...path, 'r']], [d + 1, x, y, (f + 3) % 4, g, [...path, 'l']]); }
  } return null;
}
export function puzzle(cls, no) {
  const b = band(cls); for (let t = 0; ; t++) {
    const r = rng(no * 7919 + b * 104729 + t * 31), R = n => Math.floor(r() * n), n = Math.min(b < 1 ? 6 : 8, [4, 5, 6, 6][b] + (no > 6 ? 1 : 0) + (no > 40 ? 1 : 0)), free = new Set(Array.from({ length: n * n }, (_, i) => i)), take = () => { const a = [...free], i = a[R(a.length)]; free.delete(i); return [i % n, i / n | 0]; };
    const start = take(), goal = take(), gems = Array.from({ length: b < 1 ? (no > 15 ? 1 : 0) : no > 30 ? 3 : no > 8 ? 2 : no > 3 ? 1 : 0 }, take), wall = Array.from({ length: Math.round(n * n * (.12 + Math.min(no, 20) * .007)) }, take), z = { n, b, start, dir: b ? R(4) : 1, goal, gems, wall }, s = solve(z), low = [2, 4, 6, 8][b] + Math.min([6, 9, 9, 10][b], Math.floor(no / 4)); if (s && s.length >= low && s.length <= low + 6) return { ...z, best: s.length, room: Math.max(LIM[b], s.length + 5) }; if (t > 1500) { if (s) return { ...z, best: s.length, room: s.length + 6 }; }
  }
}
/** Runs a program and lists every position, ending early at a wall. */
export function run(z, prog) {
  const W = new Set(z.wall.map(String)), got = new Set(), out = []; let [x, y] = z.start, f = z.dir, rep = 1, ok = true; const pick = () => z.gems.forEach((g, i) => { if (g[0] === x && g[1] === y) got.add(i); });
  prog.forEach((c, i) => { if (!ok) return; if (c[0] === 'x') { rep = +c[1]; return; } for (let k = 0; k < rep && ok; k++) { if (c === 'l') f = (f + 3) % 4; else if (c === 'r') f = (f + 1) % 4; else { const s = c[0] === 'a' ? DIR[+c[1]] : DIR[f], X = x + s[0], Y = y + s[1]; if (X < 0 || Y < 0 || X >= z.n || Y >= z.n || W.has(String([X, Y]))) { ok = false; out.push({ x, y, f, i, hit: 1 }); break; } x = X; y = Y; pick(); } out.push({ x, y, f, i, got: got.size }); } rep = 1; });
  return { path: out, done: ok && x === z.goal[0] && y === z.goal[1] && got.size === z.gems.length, hit: !ok };
}
