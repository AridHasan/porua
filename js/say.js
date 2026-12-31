// How Bangla is said. words(): numbers, signs, units, formulas and English words written out as Bangla words.
// sounds(): Bangla words turned into the sounds the voice speaks, by the rules of spoken Bangla (inherent vowel, joined letters, ফলা).

/** Joins letters that were stored in two pieces, such as ড + dot. */
export const whole = t => String(t ?? '').normalize('NFC').replace(/\u09a1\u09bc/g, '\u09dc').replace(/\u09a2\u09bc/g, '\u09dd').replace(/\u09af\u09bc/g, '\u09df').replace(/[\u200b-\u200d\ufeff]/g, '');

// ---------- numbers ----------
const N = 'শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ উনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ উনচল্লিশ চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ উনপঞ্চাশ পঞ্চাশ একান্ন বায়ান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন উনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি উনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর উনআশি আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি আটাশি উননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই'.split(' ').map(whole);
const digits = s => [...s].map(d => N[+d]).join(' ');
/** A whole number in words, the Bangladeshi way: হাজার, লাখ, কোটি. */
export function count(n) {
  if (typeof n === 'string') { n = n.replace(/^0+(?=\d)/, ''); if (n.length > 14) return digits(n); n = +n; }
  if (n < 100) return N[n]; const out = [], put = (k, w) => { if (k) out.push(count(k) + w); };
  put(Math.floor(n / 1e7), ' কোটি'); n %= 1e7; put(Math.floor(n / 1e5), ' লাখ'); n %= 1e5; put(Math.floor(n / 1000), ' হাজার'); n %= 1000; if (n >= 100) out.push(N[Math.floor(n / 100)] + 'শো'); n %= 100; if (n) out.push(N[n]); return out.join(' ');
}
const year = s => { const n = +s; return n >= 1100 && n < 2000 ? N[Math.floor(n / 100)] + 'শো' + (n % 100 ? ' ' + N[n % 100] : '') : count(s); };
const num = s => { const [a, b] = s.replace(/,/g, '').split('.'); return (a.length > 1 && a[0] === '0' ? digits(a) : count(a)) + (b ? ' দশমিক ' + digits(b) : ''); };
const ORD = { '১ম': 'প্রথম', '২য়': 'দ্বিতীয়', '৩য়': 'তৃতীয়', '৪র্থ': 'চতুর্থ', '৫ম': 'পঞ্চম', '৬ষ্ঠ': 'ষষ্ঠ', '৭ম': 'সপ্তম', '৮ম': 'অষ্টম', '৯ম': 'নবম', '১০ম': 'দশম', '১লা': 'পহেলা', '২রা': 'দোসরা', '৩রা': 'তেসরা', '৪ঠা': 'চৌঠা' };

// ---------- units, signs, English ----------
const UNIT = { km: 'কিলোমিটার', cm: 'সেন্টিমিটার', mm: 'মিলিমিটার', nm: 'ন্যানোমিটার', m: 'মিটার', kg: 'কিলোগ্রাম', mg: 'মিলিগ্রাম', g: 'গ্রাম', L: 'লিটার', l: 'লিটার', mL: 'মিলিলিটার', ml: 'মিলিলিটার', s: 'সেকেন্ড', sec: 'সেকেন্ড', min: 'মিনিট', h: 'ঘণ্টা', hr: 'ঘণ্টা', N: 'নিউটন', J: 'জুল', kJ: 'কিলোজুল', W: 'ওয়াট', kW: 'কিলোওয়াট', kWh: 'কিলোওয়াট ঘণ্টা', V: 'ভোল্ট', A: 'অ্যাম্পিয়ার', Pa: 'প্যাসকেল', Hz: 'হার্জ', kHz: 'কিলোহার্জ', K: 'কেলভিন', mol: 'মোল', C: 'কুলম্ব', T: 'টেসলা', eV: 'ইলেকট্রন ভোল্ট', dB: 'ডেসিবেল', kcal: 'কিলোক্যালরি', cal: 'ক্যালরি', ha: 'হেক্টর', 'Ω': 'ওহম', KB: 'কিলোবাইট', MB: 'মেগাবাইট', GB: 'গিগাবাইট', TB: 'টেরাবাইট', bit: 'বিট', byte: 'বাইট' };
const BNUNIT = { 'কিমি': 'কিলোমিটার', 'সেমি': 'সেন্টিমিটার', 'মিমি': 'মিলিমিটার', 'কেজি': 'কেজি', 'মিলি': 'মিলিলিটার', 'গ্রা': 'গ্রাম', 'মি': 'মিটার', 'লি': 'লিটার' };
const LET = { A: 'এ', B: 'বি', C: 'সি', D: 'ডি', E: 'ই', F: 'এফ', G: 'জি', H: 'এইচ', I: 'আই', J: 'জে', K: 'কে', L: 'এল', M: 'এম', N: 'এন', O: 'ও', P: 'পি', Q: 'কিউ', R: 'আর', S: 'এস', T: 'টি', U: 'ইউ', V: 'ভি', W: 'ডাবলিউ', X: 'এক্স', Y: 'ওয়াই', Z: 'জেড' };
const GREEK = { 'π': 'পাই', 'θ': 'থিটা', 'α': 'আলফা', 'β': 'বিটা', 'γ': 'গামা', 'λ': 'ল্যামডা', 'μ': 'মিউ', 'ρ': 'রো', 'σ': 'সিগমা', 'ω': 'ওমেগা', 'Δ': 'ডেল্টা', 'δ': 'ডেল্টা', 'Σ': 'সামেশন', 'φ': 'ফাই', 'ε': 'এপসাইলন', 'η': 'ইটা', 'Ω': 'ওহম' };
const SIGN = { '+': 'যোগ', '−': 'বিয়োগ', '×': 'গুণ', '⋅': 'গুণ', '÷': 'ভাগ', '=': 'সমান', '≠': 'সমান নয়', '≈': 'প্রায় সমান', '<': 'ছোট', '>': 'বড়', '≤': 'ছোট বা সমান', '≥': 'বড় বা সমান', '±': 'প্লাস মাইনাস', '√': 'বর্গমূল', '∞': 'অসীম', '∠': 'কোণ', '△': 'ত্রিভুজ', '⊥': 'লম্ব', '∥': 'সমান্তরাল', '∴': 'অতএব', '∵': 'যেহেতু', '%': 'শতাংশ', '&': 'এবং', '→': ',', '⇒': 'অতএব', '⇌': 'উভমুখী', '∈': 'সদস্য', '∪': 'সংযোগ', '∩': 'ছেদ', '৳': 'টাকা', '$': 'ডলার', '°': 'ডিগ্রি' };
const EN = { app: 'অ্যাপ', computer: 'কম্পিউটার', mobile: 'মোবাইল', internet: 'ইন্টারনেট', email: 'ইমেইল', website: 'ওয়েবসাইট', web: 'ওয়েব', software: 'সফটওয়্যার', hardware: 'হার্ডওয়্যার', data: 'ডেটা', file: 'ফাইল', code: 'কোড', program: 'প্রোগ্রাম', python: 'পাইথন', google: 'গুগল', mouse: 'মাউস', keyboard: 'কিবোর্ড', network: 'নেটওয়ার্ক', video: 'ভিডিও', online: 'অনলাইন', robot: 'রোবট', cell: 'সেল', atom: 'অ্যাটম', force: 'ফোর্স', energy: 'এনার্জি', gas: 'গ্যাস', light: 'লাইট', graph: 'গ্রাফ', sin: 'সাইন', cos: 'কস', tan: 'ট্যান', cot: 'কট', sec: 'সেক', cosec: 'কোসেক', log: 'লগ', ln: 'এল এন', the: 'দ্য', a: 'এ', an: 'অ্যান', is: 'ইজ', are: 'আর', and: 'অ্যান্ড', of: 'অব', to: 'টু', in: 'ইন', on: 'অন', i: 'আই', you: 'ইউ', he: 'হি', she: 'শি', it: 'ইট', we: 'উই', they: 'দে', yes: 'ইয়েস', no: 'নো', good: 'গুড', morning: 'মর্নিং', school: 'স্কুল', book: 'বুক', teacher: 'টিচার', student: 'স্টুডেন্ট', name: 'নেম', my: 'মাই', your: 'ইয়োর', what: 'হোয়াট', this: 'দিস', that: 'দ্যাট', noun: 'নাউন', verb: 'ভার্ব', tense: 'টেন্স', sentence: 'সেন্টেন্স', word: 'ওয়ার্ড', letter: 'লেটার', dna: 'ডি এন এ', ph: 'পি এইচ', nctb: 'এন সি টি বি', pdf: 'পি ডি এফ', class: 'ক্লাস', test: 'টেস্ট', model: 'মডেল', on_: 'অন', off: 'অফ', html: 'এইচ টি এম এল', css: 'সি এস এস' };
// An English word the list does not know, written the way it is roughly said.
const roughly = w => { let s = w.toLowerCase().replace(/tion\b/g, 'শন').replace(/ee|ea|ie/g, 'ী').replace(/oo|ou/g, 'ু').replace(/ch/g, 'চ').replace(/sh/g, 'শ').replace(/th/g, 'থ').replace(/ph/g, 'ফ').replace(/ck/g, 'ক').replace(/([b-df-hj-np-tv-z])e\b/g, '$1').replace(/([b-df-hj-np-tv-z])\1/g, '$1'); const C = { b: 'ব', c: 'ক', d: 'ড', f: 'ফ', g: 'গ', h: 'হ', j: 'জ', k: 'ক', l: 'ল', m: 'ম', n: 'ন', p: 'প', q: 'ক', r: 'র', s: 'স', t: 'ট', v: 'ভ', w: 'ও', x: 'ক্স', y: 'ই', z: 'জ' }, K = { a: 'া', e: 'ে', i: 'ি', o: 'ো', u: 'া' }, F = { a: 'আ', e: 'এ', i: 'ই', o: 'ও', u: 'আ', 'ী': 'ই', 'ু': 'উ' }; let o = '', con = false; for (const c of s) { if (C[c]) { o += (con ? '্' : '') + C[c]; con = c !== 'y' && c !== 'w'; } else if (/[চশথফক]/.test(c)) { o += c; con = true; } else { const v = con ? K[c] || c : F[c] || c; o += v; con = false; } } return o.replace(/্ই/g, 'ি').replace(/্(?=[শচথ]ন?$)/g, ''); };
const ELEM = /^(?:H|He|Li|Be|B|C|N|O|F|Ne|Na|Mg|Al|Si|P|S|Cl|Ar|K|Ca|Cr|Mn|Fe|Co|Ni|Cu|Zn|Br|Ag|Sn|I|Ba|Au|Hg|Pb|U)+$/;
const english = w => { const low = w.toLowerCase(); if (!EN[low] && ((w.match(/[A-Z]/g) || []).length > 1 && ELEM.test(w) || /^[a-z]{1,3}$/.test(w))) return [...w.toUpperCase()].map(c => LET[c]).join(' '); if (/^[A-Z]{1,6}s?$/.test(w) || w.length === 1) return EN[low] && w.length > 1 ? EN[low] : [...w.toUpperCase()].map(c => LET[c]).join(' '); return EN[low] || (low.length > 3 && low.endsWith('s') && EN[low.slice(0, -1)] ? EN[low.slice(0, -1)] + 'স' : roughly(w)); };
const small = s => s.replace(/[₀-₉]/g, c => ' ' + '₀₁₂₃₄₅₆₇₈₉'.indexOf(c) + ' ');
const SUB = 'জিরো ওয়ান টু থ্রি ফোর ফাইভ সিক্স সেভেন এইট নাইন'.split(' ');
const CHEM = /\b(?:\d*(?:[A-Z][a-z]?[₀-₉]*|\([A-Z][A-Za-z₀-₉]*\)[₀-₉]*))+(?![a-z])/g, OF = 'মিটার|মিনিট|সেকেন্ড|ঘণ্টা';

/** Numbers, signs, units, formulas and English words written as Bangla words. fixes: the admin's own corrections, {word: how it is said}. */
export function words(text, fixes = {}) {
  let t = whole(text).replace(/[০-৯]/g, d => d.charCodeAt(0) - 0x9e6).replace(/\$\$?([^$]*)\$\$?/g, '$1').replace(/\\(?:frac|dfrac)\{([^{}]*)\}\{([^{}]*)\}/g, ' $1 / $2 ').replace(/\\sqrt\{([^{}]*)\}/g, ' √ $1 ').replace(/\\times/g, '×').replace(/\\div/g, '÷').replace(/\\[a-z]+/g, ' ').replace(/(?<!_)_(?!_)|[*`#{}\\]/g, ' ');
  t = t.replace(/(\d+)(ম|য়|র্থ|ষ্ঠ|লা|রা|ঠা)(?![\u0980-\u09ff])/g, (m, a, b) => { const k = a.replace(/\d/g, d => String.fromCharCode(0x9e6 + +d)) + b; return ORD[whole(k)] ? ` ${ORD[whole(k)]} ` : ` ${count(a)}তম `; });
  t = t.replace(/(\d+)(শে|এ)(?![\u0980-\u09ff])/g, (m, a, b) => { const c = count(a); return b === 'শে' && c.endsWith('শ') ? c + 'ে' : c + b; });
  t = t.replace(/(\d{1,2}):(\d{2})(?!\d)(\s*টা(?:\u09df|র)?(?![\u0980-\u09ff]))?/g, (m, a, b, e = '') => ` ${N[+a]}টা${+b ? ' ' + N[+b] + ' মিনিট' + (/\u09df/.test(e) ? 'ে' : '') : e.trim().slice(2)} `);
  t = t.replace(/_{2,}/g, ' শূন্যস্থান ').replace(/([\w.\u0980-\u09ff²³]+)\s*([<>])\s*(-?[\w.]+)/g, (m, a, s, b) => `${a}, ${b} এর চেয়ে ${s === '>' ? 'বড়' : 'ছোট'}`).replace(/\)(²|\^2)/g, '), পুরোটার বর্গ ').replace(/\)(³|\^3)/g, '), পুরোটার ঘন ');
  t = t.replace(/(\d)\s*[-–—]\s*(?=\d)/g, (m, a, i) => /[=+×÷]/.test(t) ? `${a} − ` : `${a} থেকে `);
  t = t.replace(/[°º]\s*C\b/g, ' ডিগ্রি সেলসিয়াস ').replace(/[°º]\s*F\b/g, ' ডিগ্রি ফারেনহাইট ').replace(/[°º]/g, ' ডিগ্রি ');
  const U = Object.keys(UNIT).sort((a, b) => b.length - a.length).join('|'), sq = (p, u) => (p === '²' || p === '^2' ? 'বর্গ ' : p === '³' || p === '^3' ? 'ঘন ' : '') + u;
  t = t.replace(new RegExp(`(\\d)\\s*(${U})(²|³|\\^2|\\^3)?(?:\\s*/\\s*(h|s|min|hr|m)(²|³|\\^2|\\^3)?)?(?![A-Za-z])`, 'g'), (m, d, u, p, v, q) => v ? `${d} ${sq(p, UNIT[u])} প্রতি ${q && /[sh]/.test(v) ? 'বর্গ ' : q ? sq(q, '') : ''}${UNIT[v]} ` : `${d} ${sq(p, UNIT[u])} `);
  t = t.replace(/(\d)\s*(কিমি|সেমি|মিমি|মিলি|গ্রা|কেজি|মি|লি)\.?(?![\u0980-\u09ff])/g, (m, d, u) => `${d} ${BNUNIT[u]} `).replace(/(^|\s)(কিমি|সেমি|মিমি)\.?(?![\u0980-\u09ff])/g, (m, a, u) => a + BNUNIT[u]).replace(new RegExp(`(${OF}|কিলোমিটার)\\s*/\\s*(${OF})`, 'g'), '$1 প্রতি $2').replace(/(^|\s)ড\.\s/g, '$1ডক্টর ').replace(/(^|\s)মো\.\s/g, '$1মোহাম্মদ ').replace(/(^|\s)ইত্যাদি\./g, '$1ইত্যাদি।');
  t = t.replace(/₂?[⁺⁻]/g, m => (m.includes('⁺') ? ' প্লাস ' : ' মাইনাস ')).replace(CHEM, m => /[₀-₉]/.test(m) ? ' ' + m.replace(/[₀-₉]+/g, x => ' ' + [...x].map(c => SUB['₀₁₂₃₄₅₆₇₈₉'.indexOf(c)]).join(' ') + ' ').replace(/[()]/g, ' ').replace(/([A-Z])([a-z]?)/g, (x, a, b) => ` ${LET[a]} ${b ? LET[b.toUpperCase()] + ' ' : ''}`) + ' ' : m);
  t = small(t).replace(/(?<=[\w)০-৯])(²|\^2)/g, ' এর বর্গ ').replace(/(?<=[\w)])(³|\^3)/g, ' এর ঘন ').replace(/\^\(?(\w+)\)?/g, ' এর ঘাত $1 ');
  t = t.replace(/(\d+)\s*\/\s*(\d+)/g, (m, a, b) => +b > 1 && +b < 1000 && +a < 1000 ? ` ${count(b)} ভাগের ${count(a)} ` : ` ${count(a)} বাই ${count(b)} `).replace(/\s\/\s|(?<=[\w)])\/(?=[\w(])/g, ' ভাগ ').replace(/\//g, ' বা ');
  t = t.replace(/(^|[^\d.])(1[1-9]\d\d)(?=\s*(?:সাল|খ্রি|খ্রিস্টাব্দ|বঙ্গাব্দ|-এর|এর|থেকে|,|।|$|\s*(?:মার্চ|ডিসেম্বর)))/g, (m, a, y) => `${a}${year(y)}`).replace(/(জানুয়ারি|ফেব্রুয়ারি|মার্চ|এপ্রিল|মে|জুন|জুলাই|আগস্ট|সেপ্টেম্বর|অক্টোবর|নভেম্বর|ডিসেম্বর)\s*,?\s*(1[1-9]\d\d)/g, (m, a, y) => `${a} ${year(y)}`);
  t = t.replace(/(^|[\s(=])[-−](?=\s*\d)/g, '$1 মাইনাস ').replace(/\s[-–—]\s/g, m => /[=+×÷]/.test(t) ? ' বিয়োগ ' : ', ');
  t = t.replace(/\d[\d,]*(?:\.\d+)?/g, m => { const end = m.match(/,+$/)?.[0] || ''; return num(m.slice(0, m.length - end.length)) + end; });
  t = t.replace(/(?<=[\u0980-\u09ff]) (?=(?:টি|টা|টির|টিকে|টার|টে|জন|জনের|তম|শত|গুণ)(?![\u0980-\u09ff]))/g, ' ');
  t = t.replace(/[A-Za-z]+(?:'[a-z]+)?/g, w => ` ${english(w.replace(/'.*/, ''))} `).replace(/[Α-ωΩ]/g, c => ` ${GREEK[c] || ''} `).replace(/[+−×⋅÷=≠≈<>≤≥±√∞∠△⊥∥∴∵%&→⇒⇌∈∪∩৳$°]/g, c => ` ${SIGN[c]} `);
  t = whole(t).replace(/[;:()[\]“”"‘’'«»|…]/g, m => /[;:(|…]/.test(m) ? ', ' : ' ').replace(/\s+([,।?!])/g, '$1').replace(/([,।?!])(?:\s*,)+/g, '$1').replace(/^[\s,]+/, '').replace(/\s+/g, ' ').trim();
  const keys = Object.keys(fixes || {}).filter(k => k && fixes[k]); if (keys.length) { const F = Object.fromEntries(keys.map(k => [whole(k), whole(fixes[k])])); t = t.split(/([\s,।?!-]+)/).map(w => { if (F[w]) return F[w]; const s = w.match(/^(.+?)(ের|র|কে|তে|ে|টি|টির|টা|গুলো|গুলোর|গুলোতে|গুলি|রা|দের|ও|ই|য়)$/); return s && F[s[1]] ? F[s[1]] + (/[\u09be-\u09cc]$/.test(F[s[1]]) ? s[2].replace(/^\u09c7(?=.)/, '').replace(/^\u09c7$/, '\u09df') : s[2]) : w; }).join(''); }
  return t;
}

// ---------- Bangla sounds ----------
const C = { ক: 'k', খ: 'kʰ', গ: 'ɡ', ঘ: 'ɡʰ', ঙ: 'ŋ', চ: 'tʃ', ছ: 'tʃʰ', জ: 'ɟ', ঝ: 'ɟʰ', ঞ: 'n', ট: 'ʈ', ঠ: 'ʈʰ', ড: 'ɖ', ঢ: 'ɖʰ', ণ: 'n', ত: 't', থ: 'tʰ', দ: 'd', ধ: 'dʰ', ন: 'n', প: 'p', ফ: 'f', ব: 'b', ভ: 'bʰ', ম: 'm', য: 'dʒ', র: 'ɾ', ল: 'l', শ: 'ʃ', ষ: 'ʃ', স: 'ʃ', হ: 'h', 'ড়': 'r.', 'ঢ়': 'r.', 'য়': 'j', 'ৎ': 't', 'ং': 'ŋ' };
const V = { অ: 'ɔ', আ: 'a', ই: 'i', ঈ: 'i', উ: 'u', ঊ: 'u', ঋ: 'ɾi', এ: 'e', ঐ: 'oi', ও: 'o', ঔ: 'ou', 'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ɾi', 'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou' };
const HI = new Set('ইঈউঊ' + 'িীুূ');
const set = s => new Set(whole(s).split(/\s+/));
// Verb roots whose final letter closes when an ending follows: করতে = kor-te, not koro-te.
const ROOT = 'কর বল চল পড় ধর মর সর নড় লড় ভর ঝর গড় চড় কম জম নাম থাক রাখ মার পার ছাড় বাড় জান আন টান মান হাস ভাস কাট ফাট হাঁট ঢাক ডাক আঁক দেখ লেখ লিখ শেখ শিখ খেল ফেল মেল ওঠ উঠ শোন শুন বোঝ বুঝ খোঁজ খুঁজ ঘোর ঘুর ফের ফির মিল মেশ মিশ জ্বল গল টল ডুব ডোব ভাঙ রাঁধ বাঁধ কাঁদ নাচ বাঁচ আস বস হট ছুট ফুট ফোট পাঠ পুড় পোড় তুল তোল ভুল ভোল খুল খোল জিত হার লাগ জাগ ভাব নাড় ঘট রট কিন কেন গুন গোন ধুক রচ লড় সাজ বাজ ভিজ ভেজ শুক চেন চিন ছিঁড় নেভ নিভ টিপ চাপ মাপ কাঁপ ঝুল ঝোল দুল দোল ঠেল হেল বেড় বের ঘষ চাষ পোষ পুষ বদল';
const VERB = new RegExp('^(' + whole(ROOT).split(' ').sort((a, b) => b.length - a.length).join('|') + ')(তে|তাম|তেন|ত|তো|তেই|ছে|ছি|ছেন|ছ|ছো|ছিল|ছিলেন|ছিলাম|ছিলে|বে|বেন|বি|ব|বো|বেই|লে|লেই|লেন|লাম|ল|লো|লেও|তেও|নি|বার|বা)$');
// Endings and second halves of joined words: the letter before them closes (চার|পাশে, তিন|টি, গাছ|গুলো).
const JOIN = new RegExp('^(?:' + whole('রা দের দেরকে কে টা টার টাকে টাই টি টির টিকে টিতে টিই টু টুকু টুকুর টে গুলো গুলোর গুলোকে গুলোতে গুলি গুলির গুলিকে খানা খানি খানে খানেক খানকার কার কারি কারী কারীর কারীরা পাশ পাশে পাশের চেয়ে দিক দিকে দিকের দিন দিনের দিনে বার ভাবে ভাগ ভাগে কাল কালে কালের কালীন বেলা বেলায় বাড়ি বাড়িতে মতো মাত্র ছাড়া জন জনের জনকে রকম রকমের সাথে সঙ্গে গাছ গাছে গাছের পাতা ঘর ঘরে ঘরের পথ পথে পথের পত্র পাখি তলা তলায় তালি দার দারি ওয়ালা লা লার লাকে নি ড়ি ড়ির মা জা জার জায় শো শত ই ও').split(' ').join('|') + ')$');
const OPEN = new RegExp('^(?:' + whole('উপ|অপ|অব|পর|প্রতি|পরি|অতি|অধি|অভি|অনু|জন|জল|জীব|বন|সম|মন|নব|বহু|মহা|স্ব|সহ|গণ|শত|নর|পদ|রাজ|লোক|দেশ|ঘন|বায়ু|ভূ') + ')$');
// Said differently from what the rules give. ~ marks a word that keeps this sound when endings are added.
// Words that follow Google's Bangladeshi dictionary, not this list (they were said in a Kolkata way before).
const BD = new Set(whole('আদালত নিরাপদ অদ্ভুত বিদ্যালয় বিশ্ববিদ্যালয় বিষয় হৃদয় অক্সিজেন তির্যক ইসলাম ফসফরাস গেছে ঝরে গড়ে জনে হয়ে হয়েছে হয়েছিল হয়েছেন আবহাওয়া সেলসিয়াস সোডিয়াম সৌরজগৎ একতা').split(' '));
const LEX = Object.fromEntries(whole(`মধ্যক moddʰok|বাস্তুতন্ত্র bastutɔntɾo|প্রত্যয় pɾottɔj|অব্যয় ɔbbɔj|দ্রব dɾɔb|দ্রব্য dɾobbo|সূক্ষ্ম ʃukʰkʰo|শৃঙ্খল sɾiŋkʰol|পরিসংখ্যান poɾiʃɔŋkʰan|খাদ্য kʰaddo|একে eke|একের æker|পিচ্ছিল pitʃtʃʰil|লেখো lekʰo|এটাই eʈai|এটা eʈa|এটি eʈi|বায়বীয় bajobijo|জলীয়বাষ্প ɟolijobaʃpo|জলীয় ɟolijo|বদলের bɔdoleɾ|বদলে bɔdole|অ্যাটম æʈom|সময় ʃɔmoj|অসম্ভব ɔʃɔmbʰob|সম্ভব ʃɔmbʰob|একদম ækdom|আয়তন ajoton|আকর্ষণ akɔɾʃon|ধরন dʰɔɾon|উনত্রিশ unotɾiʃ|একচল্লিশ æktʃolliʃ|একষট্টি ækʃoʈʈi|চুরানব্বই tʃuɾanobboi|উনআশি unaʃi|উনচল্লিশ unotʃolliʃ|উনপঞ্চাশ unopɔntʃaʃ|উনষাট unoʃaʈ|উনসত্তর unoʃottoɾ|একান্ন ækanno|একাশি ækaʃi|একানব্বই ækanobboi|সতেরো ʃɔteɾo|তেরো teɾo|একত্রিশ ektɾiʃ|বত্রিশ botɾiʃ|পঁয়ত্রিশ pojtɾiʃ|ছত্রিশ tʃʰotɾiʃ|পঁয়তাল্লিশ pojtalliʃ|পঁয়ষট্টি pojʃoʈʈi|সাতষট্টি ʃatʃoʈʈi|উননব্বই unonobboi|তিরানব্বই tiɾanobboi|নিরানব্বই niɾanobboi|পঁচাত্তর potʃattoɾ|পঁচাশি potʃaʃi|পঁচানব্বই potʃanobboi|দুর্বল duɾbol|উদাহরণ udahoɾon|আঁকড়ে akɾe|অংশ ɔŋʃo|ক্ষয়ে kʰɔje|ক্ষয় kʰɔj|গ্রহণ ɡɾohon|তিনজনে tinɟone|এক æk|একা æka|একই eki|একটি ekʈi|একটু ekʈu|একটা ækʈa|একক ækok|একতা ekota|একুশ ekuʃ|একাত্তর ækattoɾ|এখন ækʰon|এখনো ækʰono|এখনও ækʰono|এমন æmon|যেমন dʒæmon|তেমন tæmon|কেমন kæmon|কেন kæno|যেন dʒæno|হেন hæno|এত æto|এতো æto|দেখা dækʰa|দেখায় dækʰaj|দেখাও dækʰao|দেখান dækʰan|দেখানো dækʰano|খেলা kʰæla|মেলা mæla|বেলা bæla|ফেলা fæla|হেলানো hælano|হেলা hæla|ঠেলা ʈʰæla|পেঁচা pætʃa|ফেনা fæna|গেল ɡælo|গেছে ɡætʃʰe|ব্যক্তি bekti|ব্যতীত betito|ব্যতিক্রম betikɾom|
বন bon|মন mon|জন ɟon|ধন dʰon|ক্ষণ kʰon|মনে mone|বনে bone|জনে ɟone|করে koɾe|ধরে dʰoɾe|বলে bole|চলে tʃole|পড়ে por.e|সরে ʃoɾe|ঝরে ɟʰoɾe|গলে ɡole|জমে ɟome|বসে boʃe|গড়ে ɡor.e|হলে hole|হতে hote|হবে hɔbe|হবেন hɔben|হলো holo|হল holo|হত hoto|হয়ে hoje|হয়েছে hojetʃʰe|হয়েছিল hojetʃʰilo|হয়েছেন hojetʃʰen|হচ্ছে hotʃtʃʰe|হয়নি hɔjni|নয়তো nɔjto|নইলে noile|
ভাল bʰalo|বড় bɔr.o|বড়দের bɔr.odeɾ|ছোট tʃʰoʈo|মত mɔto|মতো mɔto|কত kɔto|যত dʒɔto|তত tɔto|শত ʃɔto|গত ɡɔto|নত nɔto|ক্ষত kʰɔto|দ্রুত dɾuto|ঘন ɡʰɔno|সম ʃɔmo|নব nɔbo|শুভ ʃubʰo|কোন kon|তব tɔbo|যুব dʒubo|ছিল tʃʰilo|দিল dilo|নিল nilo|পেল pelo|এল elo|যাব dʒabo|খাব kʰabo|পাব pabo|চাব tʃabo|দেব debo|নেব nebo|হব hɔbo|আছ atʃʰo|কর kɔɾo|বল bɔl|দশক dɔʃok|দশকে dɔʃoke|
গণিত ɡonit|পর্বত pɔɾbot|ভারত bʰaɾot|ভারতে bʰaɾote|ভারতের bʰaɾoteɾ|জগৎ ɟɔɡot|জগতে ɟɔɡote|জগতের ɟɔɡoteɾ|ফেরত feɾot|আদালত adalot|নিরাপদ niɾapod|অদ্ভুত odbʰut|বৃহত্তর bɾihɔttɔɾo|বৃহত্তম bɾihɔttɔmo|আহ্বান aobʰan|জিহ্বা ɟibbʰa|বিহ্বল biubʰɔl|ব্রাহ্মণ bɾammon|ব্রহ্মপুত্র bɾommoputtɾo|কাশ্মীর kaʃmiɾ|বাল্ব balb|বিদ্যালয় biddalɔj|বিশ্ববিদ্যালয় biʃʃobiddalɔj|মহাবিদ্যালয় mɔhabiddalɔj|
সংখ্যা ʃoŋkʰa|সরবরাহ ʃɔɾboɾaho|আবহাওয়া abohaoa|জলবায়ু ɟɔlobaju|সমতল ʃɔmotɔl|অতল ɔtɔl|ভূতল bʰutɔl|অসীম oʃim|অধীন odʰin|অনিয়ম ɔnijom|সকল ʃɔkol|আমরা amɾa|তোমরা tomɾa|আপনি apni|আপনার apnaɾ|আপনাকে apnake|আপনারা apnaɾa|আপনাদের apnadeɾ|কলকাতা kolkata|সরকার ʃɔɾkaɾ|সরকারি ʃɔɾkaɾi|দরকার dɔɾkaɾ|দরকারি dɔɾkaɾi|তরকারি tɔɾkaɾi|চশমা tʃɔʃma|দরজা dɔɾɟa|জানালা ɟanala|জায়গা ɟajɡa|কমলা kɔmla|চাকরি tʃakɾi|আলাদা alada|হাওয়া haoa|খাওয়া kʰaoa|যাওয়া dʒaoa|পাওয়া paoa|দেওয়া deoa|নেওয়া neoa|চাওয়া tʃaoa|হওয়া hɔoa|ওয়াট oaʈ|সৌরজগৎ ʃouɾoɟɔɡot|সৌরজগতের ʃouɾoɟɔɡoteɾ|
এবং eboŋ|অথবা ɔtʰoba|কিংবা kiŋba|অর্থাৎ ɔɾtʰat|হঠাৎ hɔʈʰat|বরং bɔɾoŋ|সবাই ʃɔbai|সবার ʃɔbaɾ|সবুজ ʃobuɟ|নতুন notun|পুরনো puɾono|রবীন্দ্রনাথ ɾobindɾonatʰ|নজরুল noɟɾul|ইসলাম iʃlam|বঙ্গবন্ধু bɔŋɡobondʰu|গ্রহ ɡɾoho|স্নেহ sneho|শ্রম sɾom|ক্রয় kɾɔj|প্রশ্ন pɾoʃno|উদ্ভিদ udbʰid|ব্যথা bætʰa|তির্যক tiɾdʒok|জ্যামিতি ɟæmiti|সেন্টিমিটার senʈimiʈaɾ|সেকেন্ড sekenɖ|সেলসিয়াস selsijas|সোডিয়াম soɖijam|সিস্টেম sisʈem|গ্যাস ɡæs|বাস bas|ক্লাস klas|প্লাস plas|মাইনাস mainas|সেল sel|সাইকেল saikel|ফসফরাস fɔsfoɾas|অক্সিজেন oksiɟen|হাইড্রোজেন haiɖɾoɟen|নাইট্রোজেন naiʈɾoɟen|কার্বন kaɾbon|মার্বেল maɾbel|মিটার miʈaɾ|গড়ানো ɡɔr.ano|ছয় tʃʰɔj|নয় nɔj|সত্তর ʃottoɾ|বিষয় biʃɔj|পরিচয় poɾitʃɔj|আশ্রয় asɾɔj|হৃদয় hɾidɔj|উদয় udɔj|কোণ kon|ধরনের dʰɔɾoneɾ|অনেক ɔnek|অণু onu|বছর bɔtʃʰoɾ|পাশাপাশি paʃapaʃi`).replace(/\n/g, '').split('|').map(x => x.trim().split(' ')));
const ONE = new RegExp('^এক(?:' + whole('বার|সাথে|সঙ্গে|দিন|জন|রকম|পাশ|ভাবে|মাত্র|দিক|ধরনের|গুচ্ছ|ঘেয়ে|টানা') + ')');
const KEEPT = set('পর্বত ভারত জগত ফেরত আদালত বসত');
const NOTV = set('সরল কমল আসল আসলে আসলেই ফাটল বসত ভরত মানব সরব');
const SOFT = /^অ(?:সু|সী|স্থি|স্বী|বি|নি|শু|দৃ|মি|মূ|পূ|চি|জী|নী|খু|দূ|ভি(?=ন্ন))/;

/** Splits a word into letters-with-vowel. v: the written vowel, '' none, null the unwritten one. */
function split(w) {
  const u = []; let i = 0; const L = [...w];
  while (i < L.length) {
    const c = L[i];
    if (V[c] && !/[\u09be-\u09cc]/.test(c)) { u.push({ c: [], v: c, n: false }); i++; if (c === 'অ' && L[i] === '্' && L[i + 1] === 'য' && L[i + 2] === 'া') { u.at(-1).v = 'æ'; i += 3; } if (c === 'এ' && L[i] === '্' && L[i + 1] === 'য' && L[i + 2] === 'া') { u.at(-1).v = 'æ'; i += 3; } }
    else if (c === 'ং' || c === 'ৎ') { u.push({ c: [c], v: '', n: false }); i++; }
    else if (c === 'ঃ') { if (u.length) u.at(-1).h = true; i++; }
    else if (c === 'ঁ') { if (u.length) u.at(-1).n = true; i++; }
    else if (C[c]) { const x = { c: [c], v: null, n: false }; i++; while (L[i] === '্' && C[L[i + 1]]) { x.c.push(L[i + 1]); i += 2; } if (L[i] === 'ঁ') { x.n = true; i++; } if (L[i] === '্') { x.v = ''; i++; } else if (/[\u09be-\u09cc]/.test(L[i] || '')) { x.v = L[i]; i++; } u.push(x); }
    else i++;
  } return u;
}
/** Sounds of joined consonants. first: at the start of a word, where a second letter is dropped instead of doubled. */
function joined(cs, first, next) {
  let c = [...cs], pre = '', y = false, twice = false; if (c.length === 1) return { s: C[c[0]], y };
  if (c[0] === 'র') { pre = 'ɾ'; c = c.slice(1); if (c.length === 1) return { s: pre + C[c[0]], y }; }
  if (c.at(-1) === 'য') { y = true; c.pop(); twice = c.length === 1; }
  if (c.length > 1 && c.at(-1) === 'ব' && !'মবলর'.includes(c.at(-2)) && !(c.length === 2 && c[0] === 'গ')) { c.pop(); twice = c.length === 1; }
  if (c.length > 1 && c.at(-1) === 'ম' && 'তদষশসহ'.includes(c.at(-2)) || c.join('') === 'কষম' || c.join('') === 'কষণ') { const h = c[0] === 'হ'; c.pop(); if (h) return { s: 'mm', y }; twice = c.length === 1; }
  let s; const j = c.join('');
  if (j === 'কষ') return { s: pre + (first ? 'kʰ' : 'kʰkʰ'), y, up: true };
  if (j === 'জঞ') return { s: pre + (first ? 'ɡ' : 'ɡɡ'), y: first, up: true };
  if (j === 'হন' || j === 'হণ') return { s: 'nn', y }; if (j === 'হল') return { s: first ? 'l' : 'll', y };
  if (j === 'হ' && twice) return { s: cs.at(-1) === 'য' ? (first ? 'h' : 'ɟɟʰ') : 'bʰ', y };
  s = c.map((x, i) => { const n = c[i + 1]; if (x === 'স' && n && 'তথনরলকখপফটম'.includes(n)) return 's'; if (x === 'শ' && n && 'রল'.includes(n)) return 's'; if (x === 'ঞ') return 'n'; if (x === 'ঙ') return 'ŋ'; return C[x]; }).join('');
  if (twice && !first && !pre) s = s.replace(/ʰ$/, '') + s; return { s: pre + s, y };
}
// ---------- the dictionary ----------
let D = null; const FEATS = [1, -1, 'p', 2, -2, 3, 'q', -3, 4, -4];
const spots = (w, n) => { let a = 2166136261, b = 5381; for (const c of w) { const k = c.codePointAt(0); a = Math.imul(a ^ k, 16777619) >>> 0; b = (Math.imul(b, 33) + k) >>> 0; } return Array.from({ length: 8 }, (_, i) => (a + Math.imul(i + 1, b | 1)) >>> 0).map(x => x % n); };
/** A small map of which words the dictionary lists (it may say yes to 1 in 300 others). */
export const mapOf = ws => { const n = ws.length * 12 | 0, m = new Uint8Array(Math.ceil(n / 8)); for (const w of ws) for (const s of spots(w, n)) m[s >> 3] |= 1 << (s & 7); let t = ''; for (const x of m) t += String.fromCharCode(x); return { n, m: btoa(t) }; };
const known = w => D?.map ? spots(w, D.map.n).every(s => D.map.bits[s >> 3] >> (s & 7) & 1) : false;
/** Hands over voice/words.json. Until then the rules below do all words. */
export const learn = d => { D = d; if (d?.map && !d.map.bits) d.map.bits = Uint8Array.from(atob(d.map.m), c => c.charCodeAt(0)); };
/** A long word nobody listed is often two listed ones: বাস্তু and তন্ত্র. The most even cut wins. */
function halves(w) { if (w.length < 6 || !D?.map || known(w)) return null; const ok = p => p.length > 2 && !/^[\u09be-\u09cd\u0981-\u0983]/.test(p) && (LEX[p] || known(p)), cut = []; for (let i = 3; i <= w.length - 3; i++) if (w[i - 1] !== '্' && ok(w.slice(0, i)) && ok(w.slice(i))) cut.push(i); cut.sort((a, b) => Math.abs(a - w.length / 2) - Math.abs(b - w.length / 2)); return cut.length ? sound(w.slice(0, cut[0])) + sound(w.slice(cut[0])) : null; }
/** How the dictionary says a word. Words it does not list are said like the listed words that look most like them. */
export function listed(w, plain) {
  if (!D) return null; if (!plain && D.not?.[w]) return D.not[w].replace(/kkʰ/g, 'kʰkʰ'); const g = [...w], y = []; for (let i = 0; i < g.length; i++) { let n = D.tree[g[i]] ?? D.table.indexOf(''); for (const f of FEATS) { if (!Array.isArray(n)) break; const s = n[1][f === 'p' ? y[i - 1] ?? -1 : f === 'q' ? y[i - 2] ?? -1 : g[i + f] ?? '#']; if (s === undefined) { n = n[0]; break; } n = s; } y.push(Array.isArray(n) ? n[0] : n); if (g[i] === 'ষ' && !(g[i - 1] === '্' && g[i - 2] === 'ক') && /k/.test(D.table[y[i]])) y[i] = D.table.indexOf('ʃ'); }
  const o = y.map(k => D.table[k]); if (plain) return o.join(''); return o.join('').replace(/kkʰ/g, 'kʰkʰ');
}
/** One Bangla word as sounds. */
export function sound(word) {
  const w = whole(word).replace(/[^\u0980-\u09ff]/g, ''); if (!w) return ''; if (D && BD.has(w)) { const s = listed(w); if (s) return s; } if (LEX[w]) return LEX[w];
  if (ONE.test(w)) return 'æk' + sound(w.slice(2)); if (/^এক(?:া|ে)/.test(w)) return 'æ' + sound(w.slice(1));
  if (NOTV.has(w) || !VERB.test(w)) for (const [e, s] of ENDS) if (w.endsWith(e) && w.length > e.length + 1) { const b = LEX[w.slice(0, -e.length)]; if (b && (!/^[ɾeju]/.test(s) || (/[aeiouɔæ]$/.test(b) ? /^[ɾju]/.test(s) : /^e/.test(s)))) return b + s; }
  const verb = NOTV.has(w) ? null : VERB.exec(w); if (!verb && w.length > 1) { const s = halves(w) || listed(w); if (s) return /^[\u0995-\u09b9\u09dc-\u09df]{2}\u09bf\u09df\u09c7/.test(w) ? s.replace('ɔ', 'o') : s; } const u = split(w), last = u.length - 1, out = [], keep = []; if (last < 0) return '';
  const rest = i => u.slice(i + 1).map(x => x.c.join('্') + (x.v || '') + (x.n ? 'ঁ' : '')).join(''), root = verb ? split(verb[1]).length - 1 : -1;
  const isHi = x => x && (HI.has(x.v) || x.v === 'ৃ' || x.v === 'ঋ');
  // 1. Which unwritten vowels are said at all?
  u.forEach((x, i) => {
    if (x.v !== null) { keep[i] = true; return; } const p = u[i - 1], c = x.c, one = c.length === 1;
    if (i === last) {
      if (!i) { keep[i] = true; return; } const j = c.join('');
      if (verb && i > root) { keep[i] = /^(?:[লতবছ]|ছিল)$/.test(verb[2]); return; }
      if (!one) { keep[i] = !(/^(?:রক|রড|রট|রচ|রম|রভ|রস)$/.test(j) && p && /[াে]/.test(p.v || '') && !/ধ|ক$/.test(p.c.join('')) || /^(?:সট|নট|নড|লট|লড|লব|কস|মপ|নস|সক|কট|পট|ফট|লফ|নজ|নচ)$/.test(j) && !/[\u09cd]/.test('') && p?.v !== null || /^(?:সট|লব|কস)$/.test(j)); return; }
      keep[i] = p.v === '' && 'ং'.includes(p.c[0] || 'x') || p.h || c[0] === 'হ' || c[0] === 'ঢ়' || p.v === 'ৃ' && (last === 1 || c[0] === 'ত') || c[0] === 'য়' && /[িী]/.test(p.v || '') || c[0] === 'ত' && (p.v === 'ি' && last > 1 || p.v === null && !KEEPT.has(w)) || /[ৈৌ]/.test(p.v || '') && !/^[ষড়ট]/.test(c[0]) || last > 1 && p.v === null && p.c.length === 1 && p.c[0] === 'ত' && 'রম'.includes(c[0]) && u[last - 2].v === null; return;
    }
    const n = u[i + 1], tail = rest(i);
    if (!i || !one) { keep[i] = true; return; }
    if (i + 1 === last && !n.c.length && (n.v === 'ই' || n.v === 'ও')) { keep[i] = false; return; }
    if (verb && i === root) { keep[i] = false; return; }
    const head = u.slice(0, i + 1).map(z => z.c.join('্') + (z.v || '')).join('');
    keep[i] = !(c[0] !== 'হ' && JOIN.test(tail) && !OPEN.test(head) && (keep[i - 1] || p.v) && n.v !== '');
  });
  // 2. Is it অ or ও?
  u.forEach((x, i) => {
    const first = i === 0, n = u[i + 1], nn = u[i + 2]; let g = x.c.length ? joined(x.c, first, n) : { s: '' }, v;
    if (x.v === null || x.v === 'অ') {
      const raise = n && (isHi(n) || n.c.length > 1 && (n.c.at(-1) === 'য' && n.c[0] !== 'র' || n.c.join('') === 'কষ' || n.c.join('').startsWith('কষ') || n.c.join('') === 'জঞ'));
      if (!keep[i]) v = '';
      else if (g.y && first) v = isHi(n) ? 'e' : 'æ';
      else if (first) {
        v = raise ? 'o' : 'ɔ'; if (verb && i < root && /^[তছবলন]/.test(verb[2])) v = 'o';
        if (x.v === null && x.c.length > 1 && x.c.at(-1) === 'র' && n && n.c[0] !== 'য়') v = 'o';
        if (x.v === 'অ' && SOFT.test(w)) v = 'ɔ'; if (/^স(?:ম্|ং|জী|ঙ্ক)/.test(w)) v = 'ɔ';
        if (/^(?:মন|বন|জন|ধন)(?:ের|ে|কে|টা|টি)$/.test(w)) v = 'o';
      } else v = i === last && last > 0 ? 'o' : n && n.c.length > 1 && (n.c[0] === 'র' || n.c.join('') === 'নতর') && !raise ? 'ɔ' : last > 1 && i === last - 1 && x.c[0] === 'ত' && 'রম'.includes(u[last].c[0] || '-') && u[last].v === null && keep[last] ? 'ɔ' : 'o';
    } else if (x.v === '') v = '';
    else if (x.v === 'æ') v = 'æ';
    else if (x.v === 'া' && g.y) v = first || i < last && !/^বিদ্যা/.test(w) ? 'æ' : 'a';
    else if (x.v === 'ে' && first && g.y) v = 'e';
    else v = V[x.v];
    if (g.y && x.v === 'া' && !first && i === last) v = 'a';
    if (x.c[0] === 'স' && x.c.length === 1 && x.v === 'ৃ') g = { s: 's' };
    if (x.c[0] === 'য়' && x.c.length === 1 && i && u[i - 1].v && /[ওো]/.test(u[i - 1].v) && x.v === 'া') g = { s: '' };
    let s = g.s; if (i && u[i - 1].h && s) s = s.replace(/ʰ$/, '') + s;
    out.push(s + (v || ''));
  });
  return out.join('').replace(/ʰʰ/g, 'ʰ');
}
const ENDS = whole('সহ ʃɔho|গুলোতে ɡulote|গুলোর ɡuloɾ|গুলোকে ɡuloke|গুলো ɡulo|গুলি ɡuli|টিকে ʈike|টির ʈiɾ|টার ʈaɾ|টি ʈi|টা ʈa|দের deɾ|জন ɟon|কে ke|তে te|রা ɾa|ের eɾ|র ɾ|ে e|ও o|ই i|য় j').split('|').map(x => x.split(' '));
/** Marks the beat: strong on the first syllable, light on every second one after it, as the voice learned it. */
const beat = s => { let k = 0; return s.replace(/[aeiouɔæãẽĩõũ]+/g, m => (k++ % 2 ? '' : k === 1 ? 'ˈ' : 'ˌ') + m); };
/** Bangla text as sounds for the voice: words, with , and . for short and long rests. */
const TWO = Object.fromEntries('করে kɔɾe|ধরে dʰɔɾe|বলে bɔle|চলে tʃɔle|পড়ে pɔr.e|সরে ʃɔɾe|ঝরে ɟʰɔɾe|গলে ɡɔle|জমে ɟɔme|বসে bɔʃe|গড়ে ɡɔr.e|নড়ে nɔr.e|কমে kɔme|ভরে bʰɔɾe|মরে mɔɾe'.split('|').map(x => whole(x).split(' '))), GOES = set('না নি এবং আর কেন কি কিন্তু তাই তবে কিনা যে');
/** করে ends a sentence as kɔre (does), but goes on as kore (doing). */
const ends = t => t.replace(/([\u0980-\u09ff]+)(?=(\s*[।,.?!]|\s*$|\s+([\u0980-\u09ff]+)))/g, (m, w, x, next) => TWO[w] && (!next || GOES.has(next)) ? w + '\u0001' : m);
export const sounds = t => ends(whole(t)).replace(/[।?!]+/g, ' . ').replace(/[,–—]/g, ' , ').split(/[\s-]+/).filter(Boolean).reduce((o, w) => { if (w === '.' || w === ',') { if (o.length) o[o.length - 1] = o.at(-1).replace(/[.,]$/, '') + w; } else { const s = w.endsWith('\u0001') ? TWO[w.slice(0, -1)] : sound(w); if (s) o.push(beat(s)); } return o; }, []);
const ID = { ',': 3, '.': 4, 'ˈ': 6, 'ˌ': 7, a: 8, b: 9, c: 10, d: 11, e: 12, f: 13, h: 14, i: 15, j: 16, k: 17, l: 18, m: 19, n: 20, o: 21, p: 22, r: 24, s: 25, t: 26, u: 27, v: 28, w: 29, 'ã': 30, 'æ': 31, 'õ': 32, 'ĩ': 33, 'ŋ': 34, 'ũ': 35, 'ɔ': 39, 'ɖ': 41, 'ɟ': 45, 'ɡ': 46, 'ɾ': 49, 'ʃ': 50, 'ʈ': 51, 'ʒ': 53, 'ʰ': 54, 'ː': 55, 'ẽ': 56 };
/** The numbers the voice file expects. */
export function ids(list) { const r = [0, 1, 0]; list.forEach((w, i) => { for (const c of w.normalize('NFC')) if (ID[c]) r.push(ID[c], 0); if (i < list.length - 1) r.push(5, 0); }); if (!/[.,]$/.test(list.at(-1) || '')) r.push(4, 0); r.push(2, 0); return r; }
/** Cuts a long sentence at commas so the first part can start quickly. */
export const phrases = (t, max = 90) => { const out = []; for (const s of t.split(/(?<=[।?!])\s*/)) { if (!/[\u0980-\u09ff]/.test(s)) continue; if (s.length <= max) { out.push(s); continue; } let now = ''; for (const p of s.split(/(?<=,)\s*/)) { if (now && (now + ' ' + p).length > max) { out.push(now); now = p; } else now = now ? now + ' ' + p : p; } if (now) out.push(now); } return out.flatMap(p => { if (p.length <= max * 1.7) return [p]; const w = p.split(' '), h = Math.ceil(w.length / Math.ceil(p.length / max)), r = []; for (let i = 0; i < w.length; i += h) r.push(w.slice(i, i + h).join(' ')); return r; }); };
