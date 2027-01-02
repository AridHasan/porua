// Room for the teacher's recordings. They are about 3 MB for each lesson, far too much for the site itself, which may hold 1 GB. So they are kept in releases of this repository ("voices-1", "voices-2", ...), and the Worker hands them to the app.
// Without a Worker, or when GitHub does not answer, a recording stays in data/said/ as before.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { read } from './lib.mjs';
const env = process.env, MOST = 900 /* GitHub takes 1000 files in one release */, box = () => env.VOICE_DIR, gh = (args, ms = 120000) => execFileSync('gh', ['release', ...args], { encoding: 'utf8', timeout: ms, stdio: ['ignore', 'pipe', 'pipe'] }), again = f => { for (let i = 1; ; i++) try { return f(); } catch (e) { if (i > 2) throw e; execFileSync('sleep', [String(i * 4)]); } };
/** The name of a recording in the release. js/said.js makes the same name. */
export const assetOf = f => 's.' + f.replace('/', '.');
export const roomy = () => !!box() || env.LIVE === '1' && !!env.GITHUB_REPOSITORY && !!read('site.json', {}).workerUrl;
/** Puts these files away. files = [{ f: name in data/said/, path }]. Returns the release, or null when they have to stay where they are. N.rel counts what is in the newest one. */
export function shelve(N, files, say = console.log) {
  if (!roomy()) return null; N.rel ||= { n: 1, c: 0 }; if (N.rel.c + files.length > MOST) N.rel = { n: N.rel.n + 1, c: 0 }; const tag = 'voices-' + N.rel.n, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shelf-'));
  try { const list = files.map(x => { const t = path.join(tmp, assetOf(x.f)); fs.copyFileSync(x.path, t); return t; }); if (box()) { fs.mkdirSync(path.join(box(), tag), { recursive: true }); for (const t of list) fs.copyFileSync(t, path.join(box(), tag, path.basename(t))); } else { try { gh(['view', tag]); } catch { try { gh(['create', tag, '--title', `Recordings ${N.rel.n}`, '--notes', 'The teacher’s voice for the lessons. The robot puts them here, the app plays them.', '--latest=false']); } catch {} } again(() => gh(['upload', tag, ...list, '--clobber'], 300000)); } N.rel.c += files.length; return tag; }
  catch (e) { say(`  the recording stays on the site, GitHub did not take it: ${String(e.stderr || e.message).split('\n')[0].slice(0, 160)}`); return null; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
/** A recording as a file on this machine. */
export function fetchBack(tag, f, to) { const n = assetOf(f); if (box()) fs.copyFileSync(path.join(box(), tag, n), path.join(to, n)); else again(() => gh(['download', tag, '--pattern', n, '--dir', to, '--clobber'], 300000)); return path.join(to, n); }
export function discard(tag, f) { try { box() ? fs.rmSync(path.join(box(), tag, assetOf(f)), { force: true }) : gh(['delete-asset', tag, assetOf(f), '-y']); } catch {} }
