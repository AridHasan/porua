// Where does a book really begin? The contents page gives printed page numbers, the robot needs positions in the PDF. A wrong answer here means lessons from the wrong pages, so it has to be proved.
/** t = what the model read. h = { first, n } from last year's edition: where its first chapter begins and how many pages it has. Gives { off, sure }: PDF position = printed number + off. */
export function place(t, h = null, n = 0) {
  const from = Math.min(...t.chapters.map(c => c.from)), A = t.firstChapterPdf ? t.firstChapterPdf - from : null, B = t.firstPagePdf ? t.firstPagePdf - 1 : null, after = t.contentsPdf || 0, ok = o => o !== null && from + o >= 1 && from + o > after, c = [...new Set([A, B].filter(ok))], like = h?.first >= 5 && n && Math.abs(n - h.n) <= 6 ? o => Math.abs(from + o - h.first) <= 3 : null;
  if (like) { const x = c.find(like); return x !== undefined ? { off: x, sure: true } : { off: h.first - from, sure: false, from }; }
  if (A === null && ok(B)) return { off: B, sure: true }; return c.length ? { off: c[0], sure: A === B, from } : { off: Math.max(B ?? 0, after + 1 - from), sure: false, from };
}
export const askWhere = (job, title, n) => `These are the first pages of the PDF of a school textbook, "${job.title}", Class ${job.cls}. Count the pages from 1, covers and empty pages too. at = the position of the page where the first chapter, "${title}", itself begins: the page with its heading and its first text or picture, not the page that lists the contents. contents = the position of the last page of the table of contents. Use 0 for what is not on these ${n} pages.`;
/** Was this table of contents read the old way and does it look wrong? */
export const doubtful = (e, h) => { if (!e.toc?.length || e.tv) return false; const f = Math.min(...e.toc.map(c => c.from)); return f < 5 || !!(h?.first >= 5 && e.pages && Math.abs(e.pages - h.n) <= 6 && Math.abs(f - h.first) > 3); };
export const startOf = e => e?.toc?.length ? { first: Math.min(...e.toc.map(c => c.from)), n: e.pages || Math.max(...e.toc.map(c => c.to)) } : null;
