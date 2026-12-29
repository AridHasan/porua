// Draws the running-stitch motifs. One study day = one patch of the quilt.
const TAU = Math.PI * 2, P = (r, a) => `${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`;
const petals = (n, r1, r2, w) => Array.from({ length: n }, (_, i) => {
  const a = i / n * TAU - TAU / 4;
  return `M${P(r1, a)}Q${P((r1 + r2) / 2, a - w)} ${P(r2, a)}Q${P((r1 + r2) / 2, a + w)} ${P(r1, a)}`;
}).join('');
const ring = r => `M${50 - r} 50a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const M = [
  /* lotus */ [petals(8, 9, 36, .42), petals(8, 9, 24, .3) + ring(6)],
  /* sun */ [ring(15) + petals(12, 20, 37, .12), ring(8)],
  /* fish */ ['M16 50Q40 22 66 50Q40 78 16 50M66 50L84 34Q78 50 84 66Z', 'M30 47a2.5 2.5 0 1 0 .1 0M42 38Q50 50 42 62M52 40Q59 50 52 60'],
  /* mango leaf */ ['M50 14C80 26 84 62 58 80C34 92 18 66 34 52C46 42 60 54 50 64', 'M52 26C70 36 72 58 58 68M42 60a4 4 0 1 0 .1 0'],
  /* boat */ ['M12 56Q50 84 88 56Q70 66 50 66Q30 66 12 56M50 62V20Q74 34 52 52', 'M14 78q9-7 18 0t18 0t18 0t18 0M50 24Q36 36 44 54'],
  /* leaf spray */ ['M50 86Q48 50 50 14M50 70Q28 68 24 50Q44 50 50 70M50 70Q72 68 76 50Q56 50 50 70M50 46Q32 44 30 28Q46 30 50 46M50 46Q68 44 70 28Q54 30 50 46', 'M50 26a5 5 0 1 0 .1 0'],
  /* star */ [Array.from({ length: 8 }, (_, i) => `M${P(37, i / 8 * TAU)}L${P(15, (i + .5) / 8 * TAU)}L${P(37, (i + 1) / 8 * TAU)}`).join(''), ring(9)],
  /* bird */ ['M20 58Q30 34 54 40Q60 24 74 30L84 36L74 40Q74 66 46 68Q34 70 20 58M20 58L10 72', 'M68 35a1.8 1.8 0 1 0 .1 0M36 54Q48 46 60 52Q50 62 36 54M46 68V82M54 67V82'],
];
const THREAD = ['var(--shalu)', 'var(--indigo)', 'var(--leaf)', 'var(--marigold)'];
export function motif(i) { return M[((i % M.length) + M.length) % M.length]; }
/* level 0 = plain cloth, 1..3 = more stitching */
export function patch(seed, level, label = '') {
  const [a, b] = motif(seed), c1 = THREAD[seed % 4], c2 = THREAD[(seed + 1 + (seed >> 2)) % 4];
  const st = (d, c, w, on) => on ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="4.6 2.6" stroke-linecap="round" stroke-linejoin="round"/>` : '';
  return `<svg viewBox="0 0 100 100" class="patch l${level}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>`
    + st('M6 6H94V94H6Z', level ? c1 : 'var(--line)', 1.8, true)
    + st(a, c1, 3.1, level > 0) + st(b, c2, 2.7, level > 1)
    + st('M12 12H88V88H12Z', 'var(--marigold)', 1.8, level > 2) + '</svg>';
}
