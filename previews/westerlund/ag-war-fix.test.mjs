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

test('fault 0: a report to the law carries its reward, and the game can be saved after it', () => {
  let n = 0; for (let seed = 1; seed <= 12 && n < 2; seed++) {
    const g = create({ seed }), w = g.w; for (let d = 0; d < 45; d++) { quiet(g); g.day(); } quiet(g);
    const P = Object.keys(w.ships).find((k) => w.ships[k].own === 'pir' && w.ships[k].state === 'fit'), at = w.me.at; if (!P || !at) continue;
    w.ships[P].at = at; w.sys.me.meet = { ship: P, f: 'pir', n: 1, foe: true, at, size: 0 }; g.x('test').say('meet', { ship: P, at }); g.drain();
    if (!g.view().pirates.met?.choices?.find((q) => q.do === 'inform')?.ok) continue;
    const said = []; g.hear = (e) => { if (e.kind === 'crime.reward') said.push(e.sum); }; if (!g.act('pirates', 'inform', {}).ok || !said.length) continue; n++;
    assert.ok(said.every(Number.isFinite), `the reward is ${said}`); assert.doesNotThrow(() => open(g.save()));
  } assert.ok(n, 'no report was tried');
});
test('fault 0: a departure whose trip is over before the word is heard leaves no NaN', () => {
  const g = create({ seed: 1 }), w = g.w, me = w.me.ship; g.x('test').make(me, 'nevenite', 3000, 'test'); const said = []; g.hear = (e) => { if (e.kind === 'prey') said.push(e.days); };
  for (let i = 0; i < 300; i++) { w.sys.life.prey = null; w.sys.life.last = -99; delete w.ships[me].due; g.x('test').say('leave', { ship: me, at: w.me.at, to: Object.keys(w.places)[1] }); g.drain(); }
  assert.deepEqual(said, []); assert.doesNotThrow(() => g.save());
});
test('fault 1: a Sovereign and a Xenoform at one capital do not fight, and nobody gathers against it', () => {
  const g = create({ seed: 3 }), w = g.w, V = w.sys.war, H = V.home.exu, sov = Object.values(V.fleets).find((m) => m.f === 'exu' && m.sov); assert.ok(sov); const xs = xeno(g, H, 'strike'); let fights = 0;
  g.hear = (e) => { if (e.kind === 'fight.end' && e.sides.flat().includes(xs)) { fights++; assert.ok(!e.sides.flat().includes(sov.ships[0]), 'the Sovereign fought it'); const other = e.sides.find((l) => !l.includes(xs)); assert.equal(Object.values(V.fleets).filter((m) => m.ships.some((s) => other.includes(s))).length <= 1, true, 'fleets gathered'); } };
  for (let d = 0; d < 3; d++) { quiet(g); g.day(); } assert.ok(fights > 0);
});
test('fault 2: the view has the signs that the player or a source of the player could see, and no other', () => {
  let all = 0, shown = 0; for (let seed = 1; seed <= 4; seed++) { const g = create({ seed }), w = g.w; for (let d = 0; d < 250; d++) { quiet(g); g.day(); const X = w.sys.war.xeno, v = g.view().war, here = fieldOf(hexAt(w, w.me.at) || '-:');
    const ok = (p) => w.places[p]?.own === 'me' || w.places[p]?.own === w.me.faction || w.places[p]?.hex && fieldOf(w.places[p].hex) === here || Object.values(w.ships).some((s) => s.own === 'me' && s.at === p);
    for (const s of X.signs) if (s.day === w.day) { all++; const has = v.xenoSigns.some((q) => q.place === s.place && q.day === s.day); assert.equal(has, ok(s.place), `seed ${seed} day ${w.day}`); shown += has; } } }
  assert.ok(all > 8 && shown < all, `${shown} of ${all}`);
});
