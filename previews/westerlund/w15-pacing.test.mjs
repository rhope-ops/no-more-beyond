// node --test previews/westerlund/w15-pacing.test.mjs   W15: Hide beats Fly on in recognizable close/visible hostile cases, and non-danger contacts rest longer
import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from './game-systems.js';
import { REST, FOE_AGAIN } from './game-life.js';

test('W15: Hide beats Fly on when hostile contact is close or player is visible', () => {
  assert.ok(REST >= 18, `expected REST >= 18, got ${REST}`);
  assert.ok(FOE_AGAIN >= 15, `expected FOE_AGAIN >= 15, got ${FOE_AGAIN}`);
  const g = create({ seed: 1 });
  // Probe real choice generation by triggering a hostile contact via first/choices indirectly across ships
  const my = g.w.sys.life;
  const x = g.x('test');
  let checked = 0, hideBetter = 0;
  const startHex = g.w.places[g.w.me.at].hex;
  const [f, cr] = startHex.split(':'), [c0, r0] = cr.split(',').map(Number);
  for (const d of [1, 2, 3, 4, 5, 6]) {
    const pir = Object.keys(g.w.ships).find((s) => g.w.ships[s].own === 'pir' && g.w.ships[s].state === 'fit');
    assert.ok(pir);
    const to = `${f}:${c0 + d},${r0}`;
    my.ask = null;
    my.heard = {};
    g.w.ships[g.w.me.ship].at = g.w.me.at = startHex;
    g.w.ships[pir].at = to;
    g.w.sys.me.meet = null;
    x.say('contact.now', { hex: startHex });
    g.drain();
    if (my.ask?.foe) {
      checked++;
      const h = my.ask.choices.find((c) => c.do === 'hide');
      const o = my.ask.choices.find((c) => c.do === 'on');
      if (h && o && h.chance > o.chance) hideBetter++;
    }
  }
  assert.ok(checked >= 1, 'expected at least 1 hostile contact');
  assert.ok(hideBetter >= Math.ceil(checked * 0.7), `expected Hide > Fly on in >=70% of close hostile cases, got ${hideBetter}/${checked}`);
});
