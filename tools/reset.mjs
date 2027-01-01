// "Start from the beginning" in the admin panel: takes away every lesson, its questions, its recordings and its record. Books, settings, students and the chosen voice stay.
// Videos already on YouTube stay public until the new video of the same chapter is up. Only then does the robot make the old one private.
import fs from 'node:fs'; import { ROOT, read, write } from './lib.mjs';
const at = p => new URL(p, ROOT), n = Object.values(read('packs/index.json', {})).reduce((a, b) => a + (b.chapters?.length || 0), 0), N = read('said/index.json', {}), V = read('videos.json', {}), S = read('settings.json', {});
fs.rmSync(at('packs/'), { recursive: true, force: true }); write('packs/index.json', {}); write('packs/tests.json', {});
if (fs.existsSync(at('said/'))) for (const f of fs.readdirSync(at('said/'))) if (f !== 'try' && f !== 'index.json') fs.rmSync(at('said/' + f), { recursive: true, force: true });
write('said/index.json', { at: new Date().toISOString(), made: {}, cast: {}, share: N.share || {}, ...(N.samples ? { samples: N.samples } : {}), ...(N.best ? { best: N.best } : {}), ...(N.tries ? { tries: N.tries } : {}) });
const past = { ...V.past }; for (const [k, m] of Object.entries(V.made || {})) past[k] = [...(past[k] || []), ...m.v.map(v => v.id)]; write('videos.json', { ...V, at: new Date().toISOString(), made: {}, ready: {}, past, waiting: 0 });
write('status.json', {}); write('tests-status.json', {}); if (Object.keys(S).length) write('settings.json', { ...S, renew: {}, redo: {}, checked: [], hideQ: [] }); console.log(`${n} lessons removed. ${Object.keys(past).length} older videos wait for their new version.`);
