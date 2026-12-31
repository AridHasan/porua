// What the teacher SAYS in a video. The screen shows short texts; a teacher does not read them out but talks about them: greets, asks, points at the picture, gives courage.
import { spoken } from '../js/tongue.js'; import { S, I, A, O } from './ai.mjs';
const LINES = O({ lines: A(O({ i: I, say: S })) }), digits = t => (String(t).match(/[0-9০-৯]+/g) || []).map(x => x.replace(/[০-৯]/g, d => '০১২৩৪৫৬৭৮৯'.indexOf(d))).sort().join(' ');
const KIND = { cover: 'title page: greet the students in one short sentence and say what today is about', hook: 'the question that starts the lesson: make them curious', head: 'heading of a new step: lead over from the step before in one short sentence', say: 'one sentence of the explanation, shown as text: explain exactly this', model: 'a turning 3D model appears: tell them what it is and what to look at', part: 'one part of the 3D model lights up: point at it', show: 'one line of a picture, table or diagram appears: talk about it', ex: 'an example from daily life', slip: 'a common mistake: warn kindly', key: 'the one line to remember: say it with weight', ask: 'a quiz question with four answers on the screen: ask it and tell them to think (never hint at the answer)', ans: 'the answer appears: say it and why', end: 'the key lines are on the screen: praise them, sum up in one sentence, ask them to try the exercises in the app' };
export const talkPrompt = (B, { cls, title, lang, part = 0, of = 1 }) => `You are the best-loved teacher in Bangladesh, speaking to Class ${cls} students in a lesson video on "${title}"${of > 1 ? ` (part ${part + 1} of ${of}${part ? ', so do not greet as if it were the beginning, say that you go on' : ''})` : ''}. Write what you SAY while each item is on the screen.

Talk ${lang === 'en' ? 'in simple, natural spoken English' : 'in natural spoken standard Bangla of Bangladesh (চলিত ভাষা, "তুমি", words used in Dhaka such as পানি, never Kolkata words such as জল)'}, the way a real teacher talks in class, not the way a book is written. ${cls <= 5 ? 'Short sentences. Small children are listening: be playful and encouraging.' : cls <= 8 ? 'Be lively and curious.' : 'Older students are listening: be friendly but not childish, and exact.'}

Rules:
1. One line for every item, in the same order, with the same i. The line must fit the item that is visible at that moment.
2. Say everything the item says. Keep every name, term, number and unit exactly right, and write numbers with the same digits as on the screen. Never add a fact, number or example that is not there, and never correct the content.
3. Do not just repeat the text word for word: connect it to what came before ("${lang === 'en' ? 'So what happens next?' : 'তাহলে এরপর কী হয়?'}"), ask a small question, point at the picture ("${lang === 'en' ? 'Look here' : 'এই দেখো'}"). But not in every line, and never the same phrase twice.
4. About as long as the item, at most one and a half times. Very short items may get one full sentence.
5. Only words that can be spoken: no brackets, bullets, emojis, symbols or stage directions. Write formulas and signs as words.

What the kinds of items are:
${[...new Set(B.filter(b => b.say).map(b => b.k))].map(k => `${k}: ${KIND[k] || 'text on the screen'}`).join('\n')}

ITEMS
${B.map((b, i) => b.say ? JSON.stringify({ i, kind: b.k, screen: b.say, ...(b.k === 'ask' ? { answers: b.q.o } : {}) }) : '').filter(Boolean).join('\n')}`;
/** Takes a line only when it still says the same: right language, the same numbers, no giant and no stump. Otherwise the text on the screen is spoken as it is. */
export function takeLines(B, lines, lang) {
  const by = new Map((lines || []).map(l => [l.i, String(l.say || '').normalize('NFC').replace(/[*_#<>()[\]{}]/g, ' ').replace(/\s+/g, ' ').trim()])); let own = 0, all = 0;
  const say = B.map((b, i) => { if (!b.say) return ''; all++; const t = by.get(i), n = b.say.length, bad = !t || t.length < Math.min(8, n * .5) || t.length < n * .45 && n > 40 || t.length > n * 2.2 + 90 || spoken(t) && spoken(t) !== (lang === 'en' ? 'en' : 'bn') || digits(t) !== digits(b.say) || b.k === 'ask' && B[i + 2]?.k === 'ans' && b.q.o[b.q.a].length > 3 && t.includes(b.q.o[b.q.a]) && !b.say.includes(b.q.o[b.q.a]); if (bad) return b.say; own++; return t; }); return { say, share: all ? own / all : 0 };
}
/** The whole talk for one film. Asks once more when too much had to be thrown away. */
export async function talk(bot, B, o) {
  let best = { say: B.map(b => b.say), share: 0 }; for (let go = 0; go < 2 && best.share < .8; go++) try { const { data } = await bot.ask(talkPrompt(B, o), { schema: LINES, temperature: go ? .4 : .7 }), x = takeLines(B, data.lines, o.lang); if (x.share > best.share) best = x; } catch (e) { if (['badkey', 'quota', 'model'].includes(e.k)) { if (best.share < .5) throw e; break; } } return best;
}
