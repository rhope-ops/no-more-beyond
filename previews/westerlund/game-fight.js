// The fight of the world on the page: two ships of the world go into the playable fight (open() in show-field.js), in the field of their hex (arena() in game-arena.js), and its result comes back as plain data for fight.end. The ships are finished when they come (fighter() in play-world.js)
import { open } from './show-field.js';
import { result as baseResult, share } from './game-arena.js';
import { aftermath } from './adrift.js';
import { loadKit } from './show-panels-build.js';
import { raise } from './yard-ship.js';
import { screenOf, isOurs, HULL, FIRST } from './join-yard.js';
import { fleet } from './game-models.js';
import { ready, told } from './play-world.js';
export function result(b, setup, was) {
  aftermath(b, b.choice || [], { me: 0 });
  return baseResult(b, setup, was);
}
// the picture of a ship: a design of the yard is built from its line of text, a hull of a faction has its model
async function shown(ship) {
  if (ship.hull && !isOurs(ship)) { const [f, l] = ship.hull.split('-'); await fleet(f, l); return { ship }; }
  const D = screenOf(ship) ?? screenOf({ hull: HULL, mods: [FIRST] }) /* a ship without its design: until join-yard.js leaves the ship of fighter() alone */, m = raise(D, await loadKit());
  return { G: m.G, ship: { ...ship, parts: ship.parts.map((p, i) => { const sim = m.where.get(D.list[i]?.uid); return sim ? { ...p, sim } : p; }) } }; // the parts of the design and of the model have the same order here
}
export async function fightView(ctx, setup, done, systems = []) {
  const q = ready(setup); let was = [0, 0];
  const opts = q.all?.length > 2
    ? { place: q.place, own: await shown(q.own), foe: await shown(q.foe), all: await Promise.all(q.all.map(shown)), teams: q.teams, ...(q.come && { come: q.come }), done: (b) => done(told(b, setup, was, systems)) }
    : { place: q.place, own: await shown(q.own), foe: await shown(q.foe), done: (b) => done(told(b, setup, was, systems)) };
  const v = await open(ctx, opts); was = v.fight.b.sides.map(share); return v;
}
