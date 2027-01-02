// YouTube, through Google's official Data API. The three keys live only in GitHub's secrets: YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN.
import fs from 'node:fs'; import { openAsBlob } from 'node:fs';
const env = process.env, API = env.YT_API || 'https://www.googleapis.com', AUTH = env.YT_AUTH || 'https://oauth2.googleapis.com/token', cut = (s, n) => { s = String(s || '').replace(/[<>]/g, ''); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
/** What went wrong, in one word the admin panel can explain. */
export const kind = (status, why = '') => /invalid_grant|invalid_client|unauthorized_client/.test(why) ? 'badkey' : /quotaExceeded|uploadLimitExceeded|rateLimitExceeded|dailyLimitExceeded/.test(why) ? 'limit' : /youtubeSignupRequired|channelNotFound/.test(why) ? 'nochannel' : /accessNotConfigured|SERVICE_DISABLED/.test(why) ? 'noapi' : /insufficientPermissions|ACCESS_TOKEN_SCOPE/.test(why) ? 'scope' : status === 401 ? 'badkey' : 'error';
export const ready = () => !!(env.YT_CLIENT_ID && env.YT_CLIENT_SECRET && env.YT_REFRESH_TOKEN);
let token = '', until = 0;
async function pass() {
  if (token && Date.now() < until) return token; const r = await fetch(AUTH, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: env.YT_CLIENT_ID.trim(), client_secret: env.YT_CLIENT_SECRET.trim(), refresh_token: env.YT_REFRESH_TOKEN.trim(), grant_type: 'refresh_token' }) }), j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw Object.assign(new Error(`Google did not accept the YouTube keys: ${j.error || r.status}`), { k: kind(r.status, j.error || '') }); token = j.access_token; until = Date.now() + (j.expires_in || 3600) * 1000 - 120000; return token;
}
async function call(url, o = {}, tries = 4) {
  for (let i = 1; ; i++) {
    let r; try { r = await fetch(url, { ...o, headers: { Authorization: 'Bearer ' + await pass(), ...o.headers } }); } catch (e) { if (e.k || i >= tries) throw e; await new Promise(k => setTimeout(k, i * +(env.YT_WAIT || 5000))); continue; }
    if (r.ok) return r; const t = await r.text(), why = (() => { try { const e = JSON.parse(t).error; return [e.errors?.[0]?.reason, e.status, e.message].filter(Boolean).join(' '); } catch { return t.slice(0, 200); } })();
    if (r.status >= 500 && i < tries) { await new Promise(k => setTimeout(k, i * +(env.YT_WAIT || 5000))); continue; } throw Object.assign(new Error(`YouTube answered ${r.status}: ${why.slice(0, 240)}`), { k: kind(r.status, why), status: r.status });
  }
}
const send = (path, body, method = 'POST') => call(`${API}/youtube/v3/${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
/** Uploads one file. kids: YouTube asks every uploader to say whether a video is made for children. */
export async function upload(file, { title, text, tags = [], lang = 'bn', kids, privacy = 'public' }) {
  const size = fs.statSync(file).size, meta = { snippet: { title: cut(title, 98), description: cut(text, 4400), tags: tags.map(t => cut(t, 28)).slice(0, 12), categoryId: '27', defaultLanguage: lang, defaultAudioLanguage: lang }, status: { privacyStatus: privacy, selfDeclaredMadeForKids: !!kids, embeddable: true, license: 'youtube' } };
  const open = await call(`${API}/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status`, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': String(size) }, body: JSON.stringify(meta) }), to = open.headers.get('location'); if (!to) throw new Error('YouTube gave no address for the upload');
  // One try only: sending a whole film twice could put it on the channel twice.
  const r = await call(to, { method: 'PUT', headers: { 'Content-Type': 'video/mp4' }, body: await openAsBlob(file) }, 1), j = await r.json(); if (!j.id) throw new Error('YouTube gave no number for the video'); return { id: j.id, privacy: j.status?.privacyStatus };
}
/** { id: { p: 'public' | 'private' | 'unlisted' | 'gone' | 'failed', n: times watched } } for videos this robot uploaded. */
export async function numbers(ids) {
  const out = {}; for (let i = 0; i < ids.length; i += 50) { const part = ids.slice(i, i + 50), j = await call(`${API}/youtube/v3/videos?part=status,statistics&id=${part.join(',')}`).then(r => r.json()); for (const id of part) out[id] = { p: 'gone' }; for (const v of j.items || []) out[v.id] = { p: ['failed', 'rejected', 'deleted'].includes(v.status.uploadStatus) ? 'failed' : v.status.privacyStatus, ...(v.status.uploadStatus === 'processed' ? { done: 1 } : {}), ...(v.statistics?.viewCount !== undefined ? { n: +v.statistics.viewCount } : {}) }; } return out;
}
export const look = async ids => Object.fromEntries(Object.entries(await numbers(ids)).map(([id, x]) => [id, x.p]));
export const retire = (id, kids) => send('videos?part=status', { id, status: { privacyStatus: 'private', selfDeclaredMadeForKids: !!kids } }, 'PUT');
/** Deletes a video for good. One that is not there any more is fine too. */
export const remove = id => call(`${API}/youtube/v3/videos?id=${id}`, { method: 'DELETE' }).catch(e => { if (e.status !== 404) throw e; });
/** Every video on the channel that this robot made: [{ id, k, reel }]. It is known by the link to its lesson in the description, so videos of your own are never in this list. */
export async function ours(site) {
  const c = await call(`${API}/youtube/v3/channels?part=contentDetails&mine=true`).then(r => r.json()), list = c.items?.[0]?.contentDetails?.relatedPlaylists?.uploads, out = []; if (!list || !site) return out; let page = '';
  for (let i = 0; i < 400; i++) { const j = await call(`${API}/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${list}${page ? `&pageToken=${page}` : ''}`).then(r => r.json()); for (const x of j.items || []) { const t = x.snippet?.description || '', at = t.indexOf(`${site}#/l/`), m = at >= 0 && t.slice(at + site.length).match(/^#\/l\/([\w-]+)\/(\d+)/); if (m && /NCTB|এনসিটিবি/.test(t)) out.push({ id: x.snippet.resourceId.videoId, k: `${m[1]}:${m[2]}` }); } page = j.nextPageToken; if (!page) break; } return out;
}
export const playlist = (title, text, lang, privacy = 'public') => send('playlists?part=snippet,status', { snippet: { title: cut(title, 140), description: cut(text, 4900), defaultLanguage: lang }, status: { privacyStatus: privacy } }).then(j => j.id);
/** Gives a playlist another name and description. Its address and its videos stay. */
export const renameList = (id, title, text, lang) => send('playlists?part=snippet', { id, snippet: { title: cut(title, 140), description: cut(text, 4900), defaultLanguage: lang } }, 'PUT');
/** What is in a playlist: [{ item, id, title }], in its order. */
export async function items(list) { const out = []; let page = ''; for (let i = 0; i < 100; i++) { const j = await call(`${API}/youtube/v3/playlistItems?part=id,snippet&maxResults=50&playlistId=${list}${page ? `&pageToken=${page}` : ''}`).then(r => r.json()); for (const x of j.items || []) out.push({ item: x.id, id: x.snippet.resourceId.videoId, title: x.snippet.title || '' }); page = j.nextPageToken; if (!page) break; } return out; }
const place = (list, id, position) => ({ playlistId: list, resourceId: { kind: 'youtube#video', videoId: id }, ...(position === undefined ? {} : { position }) }), manual = e => /manualSortRequired/.test(e.message);
/** Puts a video into a playlist. YouTube needs a moment before it knows a new playlist or a new video, and answers "not found" until then, so this is tried several times. */
async function patient(go, position) { for (let i = 1; ; i++) try { return await go(position); } catch (e) { if (manual(e)) { if (position === undefined) return; position = undefined; continue; } if (![404, 409].includes(e.status) || i >= 5) throw e; await new Promise(k => setTimeout(k, i * +(env.YT_SEAT || 8000))); } }
export const addTo = (list, id, position) => patient(p => send('playlistItems?part=snippet', { snippet: place(list, id, p) }), position);
export const moveTo = (list, x, position) => patient(p => p === undefined ? null : send('playlistItems?part=snippet', { id: x.item, snippet: place(list, x.id, p) }, 'PUT'), position);
export const removeList = id => call(`${API}/youtube/v3/playlists?id=${id}`, { method: 'DELETE' }).catch(e => { if (e.status !== 404) throw e; });
export const dropItem = item => call(`${API}/youtube/v3/playlistItems?id=${item}`, { method: 'DELETE' }).catch(e => { if (e.status !== 404) throw e; });
/** Gives a video another title. Its description, tags, views and address stay. Returns false when it is not there. */
export async function retitle(id, title) { const x = (await call(`${API}/youtube/v3/videos?part=snippet&id=${id}`).then(r => r.json())).items?.[0]; if (!x) return false; const { description, tags, categoryId, defaultLanguage, defaultAudioLanguage } = x.snippet; title = cut(title, 98); if (x.snippet.title !== title) await send('videos?part=snippet', { id, snippet: { title, description, ...(tags ? { tags } : {}), categoryId: categoryId || '27', ...(defaultLanguage ? { defaultLanguage } : {}), ...(defaultAudioLanguage ? { defaultAudioLanguage } : {}) } }, 'PUT'); return true; }
