// Reads aloud live with the voice built into the phone. Free, nothing to download, nothing stored.
const y = window.speechSynthesis; let now = 0;
/** Voices can arrive a moment after the page does. */
const voices = () => new Promise(k => { if (!y) return k([]); const v = y.getVoices(); if (v.length) return k(v); const t = setTimeout(() => k(y.getVoices()), 1200); y.addEventListener?.('voiceschanged', () => { clearTimeout(t); k(y.getVoices()); }, { once: true }); });
export function quiet() { now++; y?.cancel(); }
/** Reads sentences one after another. mark(i) says which one is being read, -1 when finished. Resolves false when there is no voice for the language. */
export async function readAloud(sentences, { lang = 'bn', mark = () => {} } = {}) {
  quiet(); const me = now, code = lang === 'en' ? 'en' : 'bn', all = await voices(); if (!y || me !== now) return !!y;
  const own = all.filter(v => v.lang.toLowerCase().replace('_', '-').startsWith(code)), v = own.find(v => /-bd|-gb/i.test(v.lang.replace('_', '-'))) || own[0]; if (!v && all.length) return false;
  let i = 0; const next = () => { if (me !== now) return mark(-1); if (i >= sentences.length) { mark(-1); return; } mark(i); const u = new SpeechSynthesisUtterance(sentences[i]); u.lang = v?.lang || (code === 'en' ? 'en-GB' : 'bn-BD'); if (v) u.voice = v; u.rate = .9; u.onend = () => { i++; next(); }; u.onerror = () => { if (me === now) { now++; mark(-1); } }; y.speak(u); }; next(); return true;
}
export const noVoice = L => L('এই ফোনে বাংলা কণ্ঠ নেই। ফোনের Text-to-speech সেটিংসে বাংলা যোগ করো।', 'This phone has no voice for this language. Add one in its text-to-speech settings.');
