// The laws of a fight that starts at 1,000 km and has turns of 60 s: flight, chance to hit, cone, sudden dodge, closing, jump. Pure: numbers and closed forms, no ship, no dice, no drawing.
// All numbers to tune the long fight are here and nowhere else. The fight that uses them: far-battle.js. The test (far-law.test.mjs) has the table of the plan in plain numbers and its own flight of a shell.
// SI units. law: known physics. sample: a number for the game, free to change.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const FAR = {
  secs: 60, start: 1e6, away: 2e6, long: 30, vain: 2, hidden: 2,            // sample: s for each turn, m at the start, m at which a ship is away, turns until both break off, turns without a weapon until a ship is beaten, turns unseen until a ship that runs is away
  charge: 60,                                                    // sample: s to load a railgun: one heavy shell for each gun and turn
  g: { one: 10, large: .5, hard: 1.5, tonnes: 20000 }, dv: 12000, // sample: m/s2 of the usual thrust, share of it for a ship over so many t, hard / usual, m/s of propellant for a fight
  shell: { speed: 8000 },                                        // sample: m/s from the barrel
  missile: { push: 200, burn: 30, like: 3 },                     // sample: m/s2 and s, so 6 km/s. like: it counts at the flak and at the hull as an old missile with a third of its speed. So flak has the same 5 s, from 30 km, and the shield gets the same energy
  hit: { e: 1.6, flight: 125, rest: .23, g: .77, sensors: .25, crew: .25, blind: 2, part: 38 }, // sample (table of the plan): what sensors and crew take away from e, at most half together
  duty: .8,                                                      // sample, measured in fights: share of the time that a ship pushes. In between it turns, or coasts to its place
  cool: .25,                                                    // sample: share of the old cooling of a shield. A heavy shell each minute meets it, not a light one each 10 s
  dodge: { g: 3, secs: 10, from: 5, to: 23, more: 10, settle: 20, rest: 120, cost: .04, hurt: .15, wild: [26, 22, 16, 7, 2] }, // the window comes from the flight of a shell that steers with 2 g and has 2,500 m/s for it (far-law.test.mjs flies it). more: s for each g of thrust before. settle: s after hard thrust. rest: s for the drive. hurt: chance that somebody is hurt. wild: s of error when the crew chooses the moment, for captains of 0 to 4
  jump: { turns: 12, back: 2 },                                  // sample: turns to load, turns that a hit, a dodge or hard thrust costs
  ambush: 40,                                                    // sample: s until the first shells land when a hidden ship begins
  beam: 100000,                                                  // sample (table of the plan): m. Up to here a beam has its old strength, at 300 km it is 9 times weaker, at 1,000 km 100 times
  brake: .85, near: 20000,                                       // sample: share of the thrust that a pilot plans with, m at which he stops when no other distance is ordered
};
// law: a ship is large by its mass. Then half of the thrust, and no sudden dodge
export const large = (tonnes) => tonnes > FAR.g.tonnes;
export const thrust = (tonnes) => (large(tonnes) ? FAR.g.large : 1) * FAR.g.one; // m/s2, usual
// law: way after t s of flight for a thing that starts with v m/s, pushes with a for b s and then coasts
export const way = (t, v, a = 0, b = 0) => { const s = Math.min(t, b); return v * t + a * s * s / 2 + a * s * (t - s); };
// s until something that goes way() meets a target. r: from here to the target, w: speed of the target (each [x, z, y]). v, a, b as in way(). Infinity: it never arrives. law: it flies straight to the place where both are at the same time
export function meet(r, w, v, a = 0, b = 0) {
  const gap = (t) => Math.hypot(r[0] + w[0] * t, r[1] + w[1] * t, r[2] + w[2] * t) - way(t, v, a, b), d = Math.hypot(...r); if (d < 1) return 0;
  let lo = 0, hi = Math.max(1, d / Math.max(1, v + a * b)); for (let i = 0; gap(hi) > 0; i++) { if (i > 12) return Infinity; lo = hi; hi *= 2; }
  let f0 = gap(lo), f1 = gap(hi); for (let i = 0; i < 40 && hi - lo > 1e-3; i++) { let t = i % 3 === 2 ? (lo + hi) / 2 : hi - f1 * (hi - lo) / (f1 - f0); t = clamp(t, lo, hi); const f = gap(t); if (Math.abs(f) < .5) return t; if (f > 0) { lo = t; f0 = f; } else { hi = t; f1 = f; } } return (lo + hi) / 2;
}
// s of flight over d m when the ships come nearer with c m/s
export const shellTime = (d, c = 0) => (FAR.shell.speed + c > 0 ? d / (FAR.shell.speed + c) : Infinity);
export const missileTime = (d, c = 0) => meet([d, 0, 0], [-c, 0, 0], 0, FAR.missile.push, FAR.missile.burn);
// how well a ship aims: 1 with basic sensors and a basic crew, down to .5. level: technology of the ship (1 basic, 2 the best). skill: 0 to 1 (.5 is a usual crew)
export const eye = ({ level = 1, skill = .5, blind = false } = {}) => (1 - FAR.hit.sensors * clamp(level - 1, 0, 1) - FAR.hit.crew * clamp((skill - .5) * 2, 0, 1)) * (blind ? FAR.hit.blind : 1);
// sample (the plan): the chance falls with the time of flight and with the thrust of the target in g
export const chance = (flight, g, eyes = 1) => 1 / (1 + (FAR.hit.e * flight / FAR.hit.flight * (FAR.hit.rest + FAR.hit.g * g) * eyes) ** 2);
// sample (the plan: a single part can be aimed at when the ship is near): chance that a shell that hits finds the part that it was meant for
export const aimed = (flight, eyes = 1) => 1 / (1 + (flight / FAR.hit.part * eyes) ** 2);
// law: m from the expected place that a ship can reach in this time. Sensors and crew make the cone that is drawn smaller
export const cone = (flight, a, eyes = 1) => a * flight * flight / 2 * eyes;
// s before the impact between which a sudden dodge beats a shell. g: thrust of the ship before it
export const window = (g = 0) => [FAR.dodge.from, FAR.dodge.to + FAR.dodge.more * clamp(g, 0, 1)];
export const beats = (lead, g = 0) => { const [a, z] = window(g); return lead >= a && lead <= z; };
// law: s and m/s to come from rest over d m to rest again. a: m/s2 of both ships together, mine: of the own ship
export const close = (d, a, mine = a) => { const t = 2 * Math.sqrt(d / a); return { secs: t, turns: t / FAR.secs, spends: mine * t }; };
// law: the speed at which a ship with this thrust can still stop in d m
export const approach = (d, a) => Math.sqrt(2 * a * FAR.brake * Math.max(0, d));
