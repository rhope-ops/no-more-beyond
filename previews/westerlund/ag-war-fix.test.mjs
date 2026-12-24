// Repairs of the review of AG-G6, G10 and X1 (docs/reviews/2026-12-23-antigravity-handoff/ROUND-3.md). Run: node --test previews/westerlund/ag-war-fix.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { create, open } from './game-systems.js';
import { HULLS } from './intel-data.js';
import { hexAt, fieldOf } from './game-hex.js';
import { REACH_MIND } from './rivals.js';
import { SIGN, learned } from './signs.js';
import { asked } from './game-panels.js';

const quiet = (g) => { if (g.w.fight) g.auto(); g.w.sys.me.meet = null; if (g.w.sys.life?.ask) g.w.sys.life.ask = null; };
const far = (w, own) => Object.keys(w.places).find((p) => w.places[p].hex && w.places[p].kind !== 'gate' && (own ? w.places[p].own === own : w.places[p].own && w.places[p].own !== w.me.faction) && fieldOf(w.places[p].hex) !== fieldOf(hexAt(w, w.me.at)));
const xeno = (g, at, intent, more = {}) => { const s = g.x('test').ship({ hull: 'xft-B-ship2', own: 'xft', at, tags: ['can:fight'] }); g.w.sys.war.fleets.xfT = { id: 'xfT', f: 'xft', ships: [s], at, spot: [0, 0], route: [], until: g.w.day + 5, task: 'visit', intent, provoked: intent === 'strike', acted: true, mask: null, goal: null, prey: null, ready: 0, met: false, seen: [], fresh: false, next: null, fought: 0, ...more }; return s; };

test('fault 1: a Sovereign and a Xenoform at one capital do not fight, and nobody gathers against it', () => {
  const g = create({ seed: 3 }), w = g.w, V = w.sys.war, H = V.home.exu, sov = Object.values(V.fleets).find((m) => m.f === 'exu' && m.sov); assert.ok(sov); const xs = xeno(g, H, 'strike'); let fights = 0;
  g.hear = (e) => { if (e.kind === 'fight.end' && e.sides.flat().includes(xs)) { fights++; assert.ok(!e.sides.flat().includes(sov.ships[0]), 'the Sovereign fought it'); const other = e.sides.find((l) => !l.includes(xs)); assert.equal(Object.values(V.fleets).filter((m) => m.ships.some((s) => other.includes(s))).length <= 1, true, 'fleets gathered'); } };
  for (let d = 0; d < 3; d++) { quiet(g); g.day(); } assert.ok(fights > 0);
});
