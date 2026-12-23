// A lost ship in each of the 18 campaigns, in the whole world with real travel: no story may stop. About two minutes. Run: node --test join-lost.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { real } from './story-real.mjs';
import { BACKGROUNDS } from './backgrounds.js';

const KEYS = Object.keys(BACKGROUNDS).filter((k) => BACKGROUNDS[k].faction);
// takes the ship away, as a lost fight does. The player is then in the pod
const sink = (g) => { g.w.sys.me.meet = null; g.x('test').lose(g.w.me.ship, 'test', { pods: true }); g.drain(); };
test('every campaign comes to its end after a lost ship: one time early, or again and again', () => { assert.equal(KEYS.length, 18); KEYS.forEach((bg, i) => {
  let lost = 0, last = 0, first = null; const often = i % 3 === 0, q = real(bg, 1, 3000, (g) => { const st = g.w.sys.story.state, s = g.w.ships[g.w.me.ship]; if (!st || g.w.fight || s?.state !== 'fit') return; first ??= st.at; if (often ? g.w.day - last > 60 && lost < 8 : !lost && st.at !== first) { last = g.w.day; lost++; sink(g); } });
  assert.ok(q.end, `${bg}: ${JSON.stringify(q)}`); assert.ok(often ? lost > 3 : lost === 1, `${bg}: ${lost}`); }); });
