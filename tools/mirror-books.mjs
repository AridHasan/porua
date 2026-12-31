// Copies the textbooks so students do not wait for slow servers.
//   In GitHub Actions: compresses each PDF and stores it in a GitHub Release (books-2026, books-2027 ...).
//   On your computer:  node tools/mirror-books.mjs --folder "C:/NCTB"   saves tidy folders by year, class and stream.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { PDFDocument } from 'pdf-lib';
import { tracker } from './live.mjs'; import { allBooks, getPdf, hosts, limits, read, write, sleep } from './lib.mjs';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, folder = arg('--folder'), LIMIT = +(process.env.MAX_BOOKS || 60), CLASS = +(arg('--class') || process.env.CLASS || 0), STOP = Date.now() + (+(process.env.MAX_MINUTES || 55)) * 60000;
const have = c => { try { execFileSync(c, ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } };
const books = read('books.json', {}), list = allBooks({ earlier: true }).filter(b => !CLASS || b.classes.includes(CLASS)).sort((a, b) => (books[a.id]?.fail || 0) - (books[b.id]?.fail || 0)), /* a book that failed is tried again after the others, never given up */ tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'porua-')), safe = s => s.replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim();
const STREAM = { bn: 'Bangla version', en: 'English version', madrasa: 'Madrasa', vocational: 'Vocational' }, gs = have('gs'), releases = new Set(); let done = 0, bad = 0; const T = folder ? null : tracker('books', () => ({ of: list.length, got: list.filter(b => books[b.id]?.r).length, hosts }));
function shrink(file) {
  if (!gs || fs.statSync(file).size < 3e6) return file; const out = file.replace(/\.pdf$/, '-s.pdf');
  try { execFileSync('gs', ['-sDEVICE=pdfwrite', '-dCompatibilityLevel=1.6', '-dNOPAUSE', '-dBATCH', '-dSAFER', '-dQUIET', '-dDetectDuplicateImages=true', '-dDownsampleColorImages=true', '-dColorImageResolution=140', '-dDownsampleGrayImages=true', '-dGrayImageResolution=140', '-dFastWebView=true', `-sOutputFile=${out}`, file], { timeout: 600000 }); } catch { return file; }
  return fs.existsSync(out) && fs.statSync(out).size > 5e4 && fs.statSync(out).size < fs.statSync(file).size * .92 ? out : file;
}
const pagesOf = async f => (await PDFDocument.load(fs.readFileSync(f), { ignoreEncryption: true, updateMetadata: false })).getPageCount();
if (!folder) limits.until = STOP;
for (const b of list) {
  if (done >= LIMIT && !folder || Date.now() > STOP && !folder) break;
  const target = folder && path.join(folder, String(b.year || 'Added'), `Class ${b.classes.join('-')}`, STREAM[b.stream] || b.stream, safe(b.title) + '.pdf');
  if (folder ? fs.existsSync(target) : books[b.id]?.r) continue;
  T?.now('b', { b: b.id, t: b.title, c: b.cls, st: 'copy' }); await T?.tick();
  try {
    const raw = path.join(tmp, b.id + '.pdf'); fs.writeFileSync(raw, await getPdf(b)); const n = await pagesOf(raw);
    if (folder) { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.copyFileSync(raw, target); console.log('+', target); }
    else {
      let f = shrink(raw); if (f !== raw && await pagesOf(f).catch(() => 0) !== n) f = raw; const tag = 'books-' + (b.year || 'added'), up = path.join(tmp, 'up'); fs.mkdirSync(up, { recursive: true }); const named = path.join(up, b.id + '.pdf'); fs.copyFileSync(f, named);
      if (!releases.has(tag)) { try { execFileSync('gh', ['release', 'view', tag], { stdio: 'ignore', timeout: 60000 }); } catch { execFileSync('gh', ['release', 'create', tag, '--title', tag, '--notes', 'Textbook PDFs published by NCTB, copied for faster reading.', '--latest=false'], { timeout: 60000 }); } releases.add(tag); }
      execFileSync('gh', ['release', 'upload', tag, named, '--clobber'], { stdio: 'ignore', timeout: 600000 }); books[b.id] = { r: tag, pages: n, size: fs.statSync(named).size, t: b.title }; write('books.json', books); fs.rmSync(named); console.log('+', b.title, `${(books[b.id].size / 1e6).toFixed(1)} MB, ${n} pages`);
    }
    done++; T?.done({ b: b.id, t: b.title, c: b.cls });
  } catch (e) { bad++; T?.error(e, { b: b.id, t: b.title, c: b.cls }); console.log('-', b.title, e.message.split('\n')[0]); if (!folder) { books[b.id] = { ...books[b.id], fail: (books[b.id]?.fail || 0) + 1 }; write('books.json', books); } }
  for (const f of fs.readdirSync(tmp)) if (f.endsWith('.pdf')) fs.rmSync(path.join(tmp, f)); await sleep(+(process.env.WAIT_MS || 1500));
}
await T?.end(Date.now() > STOP ? 'time' : 'done'); console.log(`${done} books copied, ${bad} problems.`);
process.exit(process.exitCode || 0);
