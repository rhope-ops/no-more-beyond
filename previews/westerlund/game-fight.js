// The fight of the world on the page: two ships of the world go into the playable fight (open() in show-field.js), in the field of their hex (arena() in game-arena.js), and its result comes back as plain data for fight.end. The ships are finished when they come (fighter() in play-world.js)
import { open } from './show-field.js';
import { arena, result, share } from './game-arena.js';
import { loadKit } from './show-panels-build.js';
import { raise } from './yard-ship.js';
import { screenOf } from './join-yard.js';
import { fleet } from './game-models.js';
import { looks } from './game-core.js';
import { fighter, tame } from './play-world.js';
export { result };
// the place and both ships, without a picture: for the tests too. A setup without fighter() still works, but then the systems did not change the enemy
export function ready(setup) {
  const [own, enemy] = setup.sides.map((l) => (l[0].ship.parts ? l[0].ship : fighter(l[0].ship))), place = arena(setup, own, enemy); if (setup.styles?.[1]) place.enemy = { ...place.enemy, style: setup.styles[1] }; return { place, own, foe: tame(enemy, place.mass) };
}
export async function fightView(ctx, setup, done, systems = []) {
  const { place, own, foe } = ready(setup), [f, l] = foe.hull.split('-'); await fleet(f, l); const K = await loadKit(), D = screenOf(own), m = raise(D, K); let was = [0, 0];
  const ship = { ...own, parts: own.parts.map((p, i) => { const sim = m.where.get(D.list[i]?.uid); return sim ? { ...p, sim } : p; }) }; // the parts of the design and of the model have the same order here
  const v = await open(ctx, { place, own: { ...m, ship }, foe, done: (b) => { const r = result(b, setup, was); r.ships = looks(systems, b, setup); done(r); } }); was = v.fight.b.sides.map(share); return v;
}
