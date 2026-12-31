// Writes data/models.json, the short list of 3D models for the Play rooms, from js/kit.js. Run it after adding a model: node tools/build-models.mjs
import fs from 'node:fs'; import { KIT } from '../js/kit.js';
fs.writeFileSync(new URL('../data/models.json', import.meta.url), JSON.stringify(Object.entries(KIT).map(([id, k]) => ({ id, m: id, cls: Array.from({ length: k.cls[1] - k.cls[0] + 1 }, (_, i) => k.cls[0] + i), title: k.t }))));
