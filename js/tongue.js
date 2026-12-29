// Which language a book is taught in. The tutor, the lesson writer and the page quiz all use this one rule:
// English for English-version books and for English as a subject, Bangla for everything else, whatever language the app's buttons are in.
export function langOf(title, version) {
  const t = String(title || ''); if (/english|ইংরেজি|ইংলিশ/i.test(t)) return 'en'; // English as a subject, or a title marked “English version”
  return version !== 'en' || /[\u0980-\u09ff]/.test(t) || /\bbangla\b|\bbengali\b/i.test(t) ? 'bn' : 'en'; // Bangla books of the English version keep their Bangla titles
}
/** The language a text is really written in: 'bn', 'en', or '' when there are too few letters to tell. */
export function spoken(text) { const s = String(text || ''), b = (s.match(/[\u0985-\u09b9\u09ce\u09dc-\u09df]/g) || []).length, e = (s.match(/[a-z]/gi) || []).length; return b + e < 4 ? '' : b * 1.6 >= e ? 'bn' : 'en'; }
