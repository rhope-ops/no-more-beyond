// The fight of the world on the page: the playable fight of show-field.js between two ships of the world, and its result as plain data for fight.end. A thin stand-in: the session of the playable fight makes its own entrance, open(ctx, { own, foe, rules, field, seed, done }), and then this file gets shorter
import { trial } from './show-field.js';
import { arena, result, share } from './game-arena.js';
export { result };
import { loadKit, START } from './show-panels-build.js';
import { raise, toShip } from './yard-ship.js';
import { fleet } from './game-models.js';
import { looks } from './game-core.js';
import { HULLS as REAL } from './intel-hulls.js';
const HULLS = Object.fromEntries(REAL.map((h) => [h.id, h]));
const WHOSE = { nmb: 'Corporation', gfd: 'Federation', uic: 'Combine', asi: 'ASI', mma: 'Reach', cng: 'Congress', xft: 'Xenoform', exu: 'Union', spc: 'Spacer', jsn: 'Jovian' };
export async function fightView(ctx, setup, done, systems = []) {
  const [own, foe] = setup.sides.map((l) => l[0].ship), [f, l, k] = foe.hull.split('-'); await fleet(f, l); const K = await loadKit(), s = JSON.parse(JSON.stringify(START)), m = raise(s, K), ship = toShip(s, own.name || 'Second Shift', m.where); let over = false;
  const v = await trial(ctx, { ...m, ship, skill: .5, burn: undefined, back: () => { if (!over) return; const b = v.fight.b, r = result(b, setup, was); r.ships = looks(systems, b, setup); done(r); } }, arena(setup, ship, HULLS[foe.hull]));
  const F = v.fight, was = [0, 0], hurt = () => { [own, foe].forEach((q, i) => { if (!q.wear) return; for (const p of F.b.sides[i].P) if (p.kind !== 'none') p.hurt = Math.max(p.hurt, q.wear * .5); was[i] = share(F.b.sides[i]); }); }; hurt(); // an old wound counts from the first second
  const name = (t) => (typeof t === 'string' ? t.replace(/^undefined /, `${WHOSE[f] || 'Unknown'} `) : t), P = F.panel, end = P.over.bind(P); for (const q of ['brief', 'plan']) { const was_ = P[q].bind(P); P[q] = (o) => was_({ ...o, home: false, sub: name(o.sub) }); } P.over = (h, t) => { over = true; end(h, t, [['dock', 'Go on']]); }; P.pick.dataset.key = ''; F.choice();
  const step = v.step; v.step = (t, dt) => { if (over) F.idle = Math.min(F.idle, 26); if (over || t < F.last) F.last = t - dt; step(t, dt); }; // the show room starts a fight again after 45 s on its last screen. It also starts again when its clock goes back. Here the end waits for the player
  return v;
}
