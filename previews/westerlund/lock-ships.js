// What makes a lock easier or harder, the ships and the fights of the firing solution (lock.js). Pure data.
// Each trait is a factor on some of the ELEMENTS. Own crew, sensors, counter-sensors, kind of ship and damage all work the same way, for the player and for each enemy
export const ELEMENTS = {
  grow: 'how fast its lock on another ship grows', keep: 'how slowly that lock fades', crew: 'how well the crew hold the locks that the captain does not hold', mark: 'how large the mark is', steady: 'how soon the ship flies steady again', gate: 'how wide the gate for its guns is', load: 'how fast its guns load',
  hide: 'how slowly the locks of others on it grow', throw: 'how far a hard push throws the mark of others', dodge: 'how long the moment for a dodge is', weave: 'how much weaving slows the locks of others', cool: 'how fast it sheds heat', again: 'how long others need to line up again after they lost it',
};
export const TRAITS = {
  crew: { green: { grow: .82, keep: .8, crew: .65, steady: .8, gate: .85, load: .9, dodge: .85, weave: .85 }, steady: {}, veteran: { grow: 1.2, keep: 1.3, crew: 1.4, steady: 1.3, gate: 1.18, load: 1.12, dodge: 1.18, weave: 1.2 } },
  sensors: { poor: { grow: .8, keep: .85, mark: .8 }, fair: {}, sharp: { grow: 1.25, keep: 1.2, mark: 1.25 } },
  counter: { none: { hide: .82, again: .8 }, some: {}, strong: { hide: 1.28, throw: 1.3, again: 1.3 } },
  ship: { fighter: { hide: 1.45, throw: 1.3, steady: 1.3, grow: .8 }, escort: { hide: 1.18, throw: 1.1 }, cruiser: {}, capital: { hide: .75, throw: .6, steady: .7, grow: 1.2 } },
  jets: { none: { dodge: .85, weave: .7, throw: .75 }, some: {}, heavy: { dodge: 1.25, weave: 1.4, throw: 1.35 } }, // engines that swivel. How many ships carry them differs from faction to faction
  // what is broken on a ship
  hurt: { engines: { hide: .8, dodge: .8, weave: .6, throw: .5, steady: .7 }, sensors: { grow: .55, keep: .7, mark: .8 }, guns: { load: .6 }, radiators: { cool: .5 }, crew: { grow: .85, crew: .7, dodge: .85, load: .85 } },
};
// all factors of a ship. has: { crew: 'green', sensors: 'fair', …, hurt: ['engines'] }
export function factors(has) { const f = Object.fromEntries(Object.keys(ELEMENTS).map((k) => [k, 1])), put = (t) => { for (const [k, x] of Object.entries(t || {})) f[k] *= x; }; for (const k of ['crew', 'sensors', 'counter', 'ship', 'jets']) put(TRAITS[k][has[k]]); for (const h of has.hurt || []) put(TRAITS.hurt[h]); return f; }
// the guns of the own ship. yaw: degrees to the right of the nose, arc: how far beside that they reach, near and far: harm close by and far away, load: seconds, n: slugs, heat
export const GUNS = [
  { id: 'lance', name: 'Great railgun', what: 'slug', yaw: 0, arc: 17, near: 12, far: 15, load: 4, n: 1, heat: 9 }, { id: 'beam', name: 'Beam', what: 'beam', yaw: 0, arc: 115, near: 8, far: 5, load: 3, n: 1, heat: 6 },
  { id: 'port', name: 'Port battery', what: 'slug', yaw: -90, arc: 52, near: 30, far: 11, load: 3.8, n: 3, heat: 9 }, { id: 'star', name: 'Starboard battery', what: 'slug', yaw: 90, arc: 52, near: 30, far: 11, load: 3.8, n: 3, heat: 9 },
  { id: 'light', name: 'Light guns', what: 'light', yaw: 0, arc: 180, near: 4.5, far: 2, load: 2.4, n: 1, heat: 2 },
];
export const PARTS = ['engines', 'sensors', 'guns', 'radiators'];
// len: metres. harm: of one strike. slot: how far off it lines up
export const KIND = {
  own: { len: 602, hull: 110, shield: 46, has: { crew: 'steady', sensors: 'fair', counter: 'some', ship: 'cruiser', jets: 'some' } },
  escort: { model: 'cngAship1', len: 168, hull: 60, shield: 18, harm: 16, speed: .21, R: [2700, 1650], swing: [4.5, 3], quick: 1, has: { crew: 'steady', sensors: 'fair', counter: 'some', ship: 'escort', jets: 'heavy' } },
  cruiser: { model: 'cngAship2', len: 600, hull: 150, shield: 40, harm: 27, speed: .16, R: [5200, 4300], swing: [3.5, 2], quick: .62, has: { crew: 'steady', sensors: 'sharp', counter: 'some', ship: 'cruiser', jets: 'some' } },
};
export const FIGHTS = [
  { id: 'one', name: 'One on one', says: 'A single Congress escort. Learn the rhythm.', foes: [['escort', 'Point of Order', { hull: 165, shield: 28, speed: .27, harm: 18 }]] },
  { id: 'three', name: 'Three at once', says: 'A cruiser and two escorts. While you shake one, the next lines up.', foes: [['cruiser', 'Casting Vote'], ['escort', 'Point of Order'], ['escort', 'Roll Call']] },
  { id: 'five', name: 'Five on you', says: 'A cruiser and four escorts. You can hold three locks. They all aim at you.', foes: [['cruiser', 'Casting Vote', { hull: 110 }], ['escort', 'Point of Order', { hull: 44 }], ['escort', 'Roll Call', { hull: 44 }], ['escort', 'Show of Hands', { hull: 44 }], ['escort', 'Quorum Call', { hull: 44 }]] },
];
