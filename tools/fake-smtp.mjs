// A pretend Gmail for the tests. It speaks real SMTP, one line at a time, and is as strict as the real one about the order of things.
export function fakeGmail(mails, { user = 'porua.app@gmail.com', pass = 'abcdabcdabcdabcd' } = {}) {
  const un = s => Buffer.from(s, 'base64').toString('utf8');
  return (addr, opts) => {
    if (addr.port !== 465 || opts.secureTransport !== 'on') throw new Error('Gmail wants TLS on 465'); let out, buf = '', stage = 'hello', body = '', to = ''; const enc = new TextEncoder(), dec = new TextDecoder();
    const readable = new ReadableStream({ start(c) { out = t => { const b = enc.encode(t + '\r\n'); c.enqueue(b.slice(0, 5)); c.enqueue(b.slice(5)); }; out('220 smtp.gmail.com ESMTP'); } });
    const line = l => {
      if (stage === 'data') { if (l !== '.') { body += l.replace(/^\.\./, '.') + '\r\n'; return; } stage = 'mail'; const head = body.split('\r\n\r\n')[0].replace(/\r\n /g, ''), subject = [...head.match(/^Subject: (.*)$/m)[1].matchAll(/=\?UTF-8\?B\?([^?]+)\?=/g)].map(m => un(m[1])).join(''), parts = body.split(/--porua-[\w-]+(?:--)?\r\n/).slice(1, 3).map(p => un(p.split('\r\n\r\n')[1])); if (body.split('\r\n').some(x => x.length > 900)) return out('500 line too long'); mails.push({ to, subject, text: parts[0], html: parts[1], head }); return out('250 2.0.0 OK'); }
      if (/^EHLO /.test(l)) { stage = 'auth'; return out('250-smtp.gmail.com at your service\r\n250-SIZE 35882577\r\n250 SMTPUTF8'); } if (/^AUTH PLAIN /.test(l) && stage === 'auth') { if (un(l.slice(11)) !== `\0${user}\0${pass}`) return out('535 5.7.8 Username and Password not accepted'); stage = 'mail'; return out('235 2.7.0 Accepted'); }
      if (l === `MAIL FROM:<${user}>` && stage === 'mail') { stage = 'to'; return out('250 2.1.0 OK'); } if (/^RCPT TO:<[^<>\s]+@[^<>\s]+>$/.test(l) && stage === 'to') { to = l.slice(9, -1); stage = 'ready'; return out('250 2.1.5 OK'); } if (l === 'DATA' && stage === 'ready') { stage = 'data'; body = ''; return out('354 Go ahead'); } if (l === 'QUIT') return out('221 closing'); out('503 5.5.1 bad sequence: ' + l.slice(0, 20));
    };
    const writable = new WritableStream({ write(c) { buf += dec.decode(c, { stream: true }); let i; while ((i = buf.indexOf('\r\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 2); line(l); } } }); return { readable, writable, close: async () => {} };
  };
}
