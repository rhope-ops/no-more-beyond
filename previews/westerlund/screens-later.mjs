// Makes screens-later.js: the world of screen 22, late enough for the kilo structures. The game of screens-world.js waits at South Shoal until five structures are known, and then flies to Open Question. By hand: node screens-later.mjs
import { writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
import { game, calm, fly } from './screens-world.js';
const g = game(), at = () => g.view().me.at;
for (let i = 0; i < 40 && g.view().kilo.structures.length < 5; i++) { g.act('me', 'wait', { days: 30 }); calm(g); }
const to = g.view().kilo.structures.find((q) => q.f === 'uic').at; fly(g, to);
const v = g.view(); if (at() !== to) throw Error(`The ship is at ${at()}, not at ${to}`); const z = gzipSync(g.save(), { level: 9 }).toString('base64');
writeFileSync(new URL('./screens-later.js', import.meta.url), `// Made by screens-later.mjs: a saved game for screen 22 (gzip, base64). Do not change it by hand\nexport default '${z}';\n`); console.log('day', v.day, 'credits', v.me.credits, v.kilo.structures.map((q) => `${q.name} ${q.stage} ${q.lacks || ''}`).join(', '), z.length);
