// Repeatable chance: the same level number always makes the same level, on every phone.
export function seed(...parts) {
  let s = 2166136261; for (const c of parts.join('|')) { s ^= c.charCodeAt(0); s = Math.imul(s, 16777619); } s >>>= 0;
  const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1)); r.num = (a, b) => a + r() * (b - a); r.pick = l => l[Math.floor(r() * l.length)]; r.yes = (p = .5) => r() < p; r.mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }; for (let i = 0; i < 3; i++) r(); return r;
}
export const band = c => c <= 2 ? 0 : c <= 5 ? 1 : c <= 8 ? 2 : 3;
