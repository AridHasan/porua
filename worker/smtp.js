// Sends one email through Gmail (or any mail server that speaks TLS from the first byte, port 465).
const b64 = s => { let o = ''; for (const c of new TextEncoder().encode(s)) o += String.fromCharCode(c); return btoa(o); }, fold = s => s.replace(/.{1,76}/g, '$&\r\n'), word = s => `=?UTF-8?B?${b64(s)}?=`, clean = s => String(s).replace(/[\r\n<>]/g, '');
/** Long subjects are split into several encoded words, as mail servers expect. */
const subjectLine = s => { const out = []; let now = ''; for (const ch of s) { if (new TextEncoder().encode(now + ch).length > 42) { out.push(word(now)); now = ''; } now += ch; } return [...out, word(now)].join('\r\n '); };
export function message({ from, name, to, subject, html }) {
  const mark = 'porua-' + crypto.randomUUID(), plain = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, '$2: $1').replace(/<\/(p|h1|h2|div)>|<hr>/g, '\n\n').replace(/<[^>]+>/g, '').trim(), part = (type, body) => `--${mark}\r\nContent-Type: ${type}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${fold(b64(body))}`;
  return [`From: ${word(name)} <${clean(from)}>`, `To: <${clean(to)}>`, `Subject: ${subjectLine(subject)}`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${crypto.randomUUID()}@${clean(from).split('@')[1]}>`, 'MIME-Version: 1.0', 'Auto-Submitted: auto-generated', `Content-Type: multipart/alternative; boundary="${mark}"`].join('\r\n') + '\r\n\r\n' + part('text/plain', plain) + part('text/html', html) + `--${mark}--\r\n`;
}
export async function smtp(m, { host = 'smtp.gmail.com', port = 465, user, pass, connect }) {
  connect ||= (await import('cloudflare:sockets')).connect; const socket = connect({ hostname: host, port }, { secureTransport: 'on', allowHalfOpen: false }), w = socket.writable.getWriter(), r = socket.readable.getReader(), dec = new TextDecoder(), enc = new TextEncoder(); let buf = '';
  const talk = async () => {
    /** Reads one whole reply; long ones have a dash after the number on every line but the last. */
    const reply = async want => { for (;;) { const end = buf.match(/^(?:\d{3}-[^\n]*\n)*(\d{3})(?: [^\n]*)?\r?\n/); if (end) { buf = buf.slice(end[0].length); if (+end[1] !== want) throw Object.assign(new Error('smtp ' + end[0].trim().slice(0, 160)), { smtp: +end[1] }); return end[0]; } const { value, done } = await r.read(); if (done) throw new Error('smtp closed'); buf += dec.decode(value, { stream: true }); } }, say = async (line, want) => { await w.write(enc.encode(line + '\r\n')); return reply(want); };
    await reply(220); await say('EHLO porua.app', 250); await say('AUTH PLAIN ' + b64(`\0${user}\0${pass}`), 235); await say(`MAIL FROM:<${clean(user)}>`, 250); await say(`RCPT TO:<${clean(m.to)}>`, 250); await say('DATA', 354); await say(message({ ...m, from: user }).replace(/^\./gm, '..') + '.', 250); await w.write(enc.encode('QUIT\r\n')).catch(() => {});
  };
  let t; try { await Promise.race([talk(), new Promise((_, no) => { t = setTimeout(() => no(new Error('smtp timeout')), 20000); })]); } finally { clearTimeout(t); try { await socket.close(); } catch {} }
}
