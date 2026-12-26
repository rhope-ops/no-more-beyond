// The throwaway fight films: scripted motion, no rules of the engine. Each film: { length, words: [[from, to, text]], make, over? }
import { arc } from './film-arc.js';
import { stern } from './film-stern.js';
import { thrust } from './film-thrust.js';
import { guns } from './film-guns.js';
import { choices } from './film-choices.js';
import { fold } from './film-fold.js';
import { shield } from './film-shield.js';
import { beam } from './film-beam.js';
import { chaff } from './film-chaff.js';
import { mouths } from '../mouths.js';
export const films = { arc, thrust, fold, stern, shield, beam, chaff, guns, choices,
  // not a film: which guns the ships have
  probe: { length: 1, make: async (ctx) => { const l = []; for (const id of ['exuProle1', 'exuProle3', 'exuProle4', 'exuProle5', 'exuProle7', 'spcRrole1', 'spcRrole2', 'spcRrole5', 'jsnRrole4']) { try { const s = await ctx.ship(id.slice(0, 3), id[3], id.slice(4)); const k = {}; for (const kind of ['rail', 'spine', 'beam', 'laser', 'pd', 'guard', 'cell', 'cells', 'tube', 'cut']) { let m = []; try { m = mouths(s, kind); } catch { /* none */ } if (m.length) k[kind] = [m.length, m[0].of?.mount ? 'turns' : 'fixed', ...m.slice(0, 2).map((x) => [x.of.p, x.of.d].map((v) => v.toArray().map((q) => +q.toFixed(1)).join(' ')).join(' > '))]; } l.push([id, Math.round(s.len), s.box.min.toArray().map(Math.round), s.box.max.toArray().map(Math.round), k]); s.free(); } catch (x) { l.push([id, String(x).slice(0, 200)]); } } ctx.note = JSON.stringify(l); return { step() {} }; } } };
