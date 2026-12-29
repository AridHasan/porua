// Settings. The Worker address is filled in by itself: the "Set up Worker" action writes it to data/site.json.
export const config = { workerUrl: '', preview: false };
try { const r = await fetch('data/site.json', { cache: 'no-cache' }); if (r.ok) Object.assign(config, await r.json()); } catch {}
