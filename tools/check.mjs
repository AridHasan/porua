// Checks multiple-choice questions with a model that did not write them. Shared by the lesson writer and the test maker.
/** Does this question need working out? Those go to a model that can write down its working. */
export const isSum = q => /[\d০-৯]\s*[-+−×÷*/=%^√]|[-+−×÷*/=√]\s*[\d০-৯]/.test(q.q + ' ' + (q.o || []).join(' '));
/** Lets a Decision model pick the answers. judge(entries) asks it. Returns said (index of the picked option, -1 for none) and rest (questions somebody else must check).
 * When it disagrees with half of the questions, it probably does not understand the text, and nothing it said is used. */
export async function pickAnswers(judge, qs, from = 'this lesson') {
  const all = qs.map((_, i) => i), easy = all.filter(i => qs[i].o?.length === 4 && !isSum(qs[i])), said = []; if (!easy.length) return { said, rest: all, used: false };
  const a = await judge(easy.map(i => ['q' + i, { type: 'choice', instructions: `Which answer is right, going by ${from}? ${qs[i].q}`, criteria: { ...Object.fromEntries(qs[i].o.map((t, k) => ['o' + k, t])), other: 'None of these is right, or more than one is right' } }]));
  if (easy.filter(i => a['q' + i]?.choice === 'o' + qs[i].a).length < easy.length * .5) return { said, rest: all, used: false };
  for (const i of easy) { const v = a['q' + i]?.choice; said[i] = /^o\d$/.test(v) ? +v[1] : -1; } return { said, rest: all.filter(i => !easy.includes(i)), used: true };
}
