// Before publishing: puts as many copied books as fit straight into the site, so the full reader works without any server.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { read } from './lib.mjs';
/** Books with lessons come first, then small ones, up to the size limit of GitHub Pages. */
export function choose(books, index, cap) {
  let left = cap; return Object.entries(books).filter(([, b]) => b.r && b.size).sort(([a, x], [b, y]) => (index[b]?.chapters?.length ? 1 : 0) - (index[a]?.chapters?.length ? 1 : 0) || String(y.r).localeCompare(String(x.r)) || x.size - y.size).filter(([, b]) => b.size <= left && (left -= b.size, true)).map(([id]) => id);
}
/** The recorded voices share the space of the site with the books. */
const weigh = d => !fs.existsSync(d) ? 0 : fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? weigh(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const site = process.argv[2], cache = process.argv[3], books = read('books.json', {}), repo = process.env.GITHUB_REPOSITORY, pick = choose(books, read('packs/index.json', {}), +(process.env.SITE_BOOKS_MB || 600) * 1e6 - weigh('data/said') - weigh('data/packs')); fs.mkdirSync(path.join(site, 'books'), { recursive: true }); fs.mkdirSync(cache, { recursive: true }); let ok = 0;
  for (const id of pick) try { const c = path.join(cache, id + '.pdf'); if (!fs.existsSync(c) || fs.statSync(c).size !== books[id].size) { const r = await fetch(`https://github.com/${repo}/releases/download/${books[id].r}/${id}.pdf`); if (!r.ok) throw new Error(r.status); fs.writeFileSync(c, Buffer.from(await r.arrayBuffer())); } fs.copyFileSync(c, path.join(site, 'books', id + '.pdf')); books[id].site = 1; ok++; } catch (e) { console.log('skip', id, e.message); }
  for (const f of fs.readdirSync(cache)) if (!pick.includes(f.replace('.pdf', ''))) fs.rmSync(path.join(cache, f));
  fs.writeFileSync(path.join(site, 'data', 'books.json'), JSON.stringify(books)); console.log(ok, 'books placed in the site.');
}
