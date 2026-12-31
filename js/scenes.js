// 3D models of a lesson. New lessons name a ready model. Lessons from before had models put together by the AI:
// those become the ready model on the same subject, and the ones without such a model are left out.
export async function readyScenes(p) {
  const old = p.scenes?.length ? p.scenes : p.scene ? [p.scene] : []; if (!old.length) return p; const { KIT, kitFor, kitTitle } = await import('./kit.js'), en = p.lang === 'en', to = {}, scenes = [];
  old.forEach((s, i) => { let m = s.m, of = s.of; if (!KIT[m]) { const f = kitFor([s.title, ...(s.parts || []).map(x => x.n)].flat().join(' ')) || []; [m, of] = f; } if (!m || scenes.some(x => x.m === m && String(x.of ?? '') === String(of ?? ''))) return; const k = KIT[m], o = k.fix ? k.fix(of) : of; to[i] = scenes.length; scenes.push({ m, of, ...(s.at === undefined ? {} : { at: s.at }), title: kitTitle(m, of)[+en], say: s.say || '', names: Object.values(k.parts).map(t => (typeof t === 'function' ? t(o) : t).split('|')[+en]) }); });
  const { scene, ...rest } = p; return { ...rest, scenes, spots: (p.spots || []).map(s => s.k !== '3d' ? s : to[s.i || 0] === undefined ? null : { ...s, i: to[s.i || 0] }).filter(Boolean) };
}
