// The fight of the world on the page: two ships of the world go into the playable fight (open() in show-field.js), in the field of their hex (arena() in game-arena.js), and its result comes back as plain data for fight.end. The ships are finished when they come (fighter() in play-world.js)
import { open } from './show-field.js';
import { result, share } from './game-arena.js';
import { loadKit } from './show-panels-build.js';
import { raise } from './yard-ship.js';
import { screenOf, HULL, FIRST } from './join-yard.js';
import { fleet } from './game-models.js';
import { ready, told } from './play-world.js';
export { result };
export async function fightView(ctx, setup, done, systems = []) {
  const { place, own, foe } = ready(setup), [f, l] = foe.hull.split('-'); await fleet(f, l); const K = await loadKit(), D = screenOf(own) ?? screenOf({ hull: HULL, mods: [FIRST] }) /* a ship without its design: until join-yard.js leaves the ship of fighter() alone */, m = raise(D, K); let was = [0, 0];
  const ship = { ...own, parts: own.parts.map((p, i) => { const sim = m.where.get(D.list[i]?.uid); return sim ? { ...p, sim } : p; }) }; // the parts of the design and of the model have the same order here
  const v = await open(ctx, { place, own: { ...m, ship }, foe, done: (b) => done(told(b, setup, was, systems)) }); was = v.fight.b.sides.map(share); return v;
}
