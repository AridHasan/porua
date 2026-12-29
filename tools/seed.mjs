// Turns seed-2026.txt into data/catalog.json. Only needed once; build-catalog.mjs keeps it fresh after that.
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const shelves = [];
for (const line of fs.readFileSync(new URL('tools/seed-2026.txt', root), 'utf8').split('\n')) {
  if (!line.trim() || line[0] === '#') continue;
  if (line[0] === '@') {
    const [id, stream, classes, page] = line.slice(1).split('|');
    shelves.push({ id, stream, classes: classes.split(',').map(Number), year: 2026, page: 'https://nctb.gov.bd/pages/static-pages/' + page, books: [] });
    continue;
  }
  const [n, bt, et, bi, ei] = line.split('|');
  for (const id of [bi, ei]) if (id && id !== '=' && !/^1[\w-]{32}$/.test(id)) throw new Error('Bad id ' + line);
  const b = { n: +n, bn: { t: bt, id: bi } };
  if (ei) b.en = { t: et === '=' ? bt : et, id: ei === '=' ? bi : ei };
  shelves.at(-1).books.push(b);
}
const ids = shelves.flatMap(s => s.books.flatMap(b => [...new Set([b.bn.id, b.en?.id].filter(Boolean))]));
const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
if (dup.length) throw new Error('Duplicate ids ' + dup);
fs.writeFileSync(new URL('data/catalog.json', root), JSON.stringify({ updated: '2026-12-29', shelves }, null, 1));
console.log(shelves.length, 'shelves,', ids.length, 'PDFs');
