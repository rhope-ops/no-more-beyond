// People and machines on a ship in a fight: stations, wounds, dose, walking, shelter, boarding. Pure: it changes only the list it gets, and tells what happened through say(kind, member, cause).
// member: { id, kind: a word of KINDS, at: index of the part or -1 (citadel), p, state: fit|hurt|down|dead, dose Gy, fall 0..1, go: { to, p, t } | null, wake: second when a machine starts again }
export const GRAY = 2.2e-4;                        // law: gray for 1 J/m2 of 1 GeV protons. They lose 2.2 MeV for each g/cm2 (particle tables), and 1 Gy = 1 J/kg
export const THIN = { steel: 1320, water: 830 };   // law: kg/m2 that leaves 1/e of the beam (nuclear interaction length of iron 132 g/cm2, water 83 g/cm2). Secondary particles are not counted
export const RANGE = { steel: 4540, water: 3250 }; // law: kg/m2 in which a 1 GeV proton stops, 0.58 m of steel (Bethe formula, integrated; it gives the table values of water at 100 and 350 MeV)
export const AFTER = .1;                           // sample: share of the dose that comes from secondary particles, which go on behind that
export const passes = (metal, water = 0) => Math.exp(-metal / THIN.steel - water / THIN.water) * (metal / RANGE.steel + water / RANGE.water > 1 ? AFTER : 1);
export const WALK = 2;                             // sample: m/s along a handrail without weight
export const TANK = 2000;                          // sample: kg/m2 of water round the citadel, 2 m
const HARD = 5000;                                 // sample: Gy that stops a hardened machine
const FALL = [[30, 300], [80, 120], [200, 10], [1000, 2]]; // sample, from the review table: gray, seconds until the person is down. Must be checked before anybody calls it law
export const fallTime = (gy) => { if (gy < FALL[0][0]) return Infinity; for (let i = 1; i < FALL.length; i++) if (gy < FALL[i][0]) { const [a, s] = FALL[i - 1], [b, t] = FALL[i], k = Math.log(gy / a) / Math.log(b / a); return s * (t / s) ** k; } return FALL.at(-1)[1]; };
// Who works on a ship. one: the words for the log. hard: Gy that ends it at once; nothing: it falls as FALL says. pulse: share of the time that a pulse puts it off; nothing: it feels no pulse. hand: people that it puts out for each second when it defends, tough: how fast it is put out itself (all samples)
// person and xeno: only the dose. cyborg: flesh and implants, so both weapons work; it restarts by itself in half of the time. machine (a robot) and body (a machine body of a digital mind): only the pulse. tissue: the living hull of the Reach. A person dies because marrow, gut and brain fail; muscle and nerve still work after thousands of gray. Long nerves pick up a pulse, for a short time
export const KINDS = {
  person: { one: 'One person', hand: .02, tough: 1 }, xeno: { one: 'One xenohuman', hand: .02, tough: 1 }, cyborg: { one: 'One cybernetic sailor', pulse: .5, hand: .025, tough: .8 },
  machine: { one: 'One machine', hard: HARD, pulse: 1, hand: .03, tough: .6 }, body: { one: 'One machine body', hard: HARD, pulse: 1, hand: .03, tough: .6 }, tissue: { one: 'One piece of living tissue', hard: 2000, pulse: .33, hand: .025, tough: .8 },
};
const is = (m) => KINDS[m.kind] || KINDS.person;
export const soft = (m) => !is(m).hard, trips = (m) => !!is(m).pulse; // a particle beam works on it. a pulse works on it
export const TAKE = 20; // sample: s until a person who was taken fights for the Reach
export const muster = (ship) => ship.crew.map((c, id) => ({ id, kind: c.kind, at: c.at, p: [...c.p], state: 'fit', dose: 0, fall: 0, go: null, wake: 0, job: c.at }));
export const able = (m) => m.state === 'fit' || m.state === 'hurt';
export const count = (crew) => { const n = { fit: 0, hurt: 0, down: 0, dead: 0 }; for (const m of crew) n[m.state]++; return n; };
// for Sim.people: { station: counts }. Hurt people still act
export const roll = (crew) => { const o = {}; for (const m of crew) { const q = (o[m.at] ??= { fit: 0, hurt: 0, down: 0, dead: 0 }); q[m.state]++; } for (const q of Object.values(o)) { q.fit += q.hurt; q.hurt = 0; } return o; };
export const manned = (crew, i) => crew.some((m) => m.at === i && !m.go && able(m));
const sink = (m, state, cause, say) => { if (m.state === state || m.state === 'dead') return; m.state = state; m.go = null; m.cause = cause; say(state, m, cause); };

// A hit in part i. frac: energy that stayed in it / energy that destroys it. through: a plate was pierced, so fragments fly even when the part still works
export function wound(crew, i, frac, through, r, cause, say) {
  const dead = 1 - Math.exp(-2 * Math.min(frac, 3)) + (through ? .05 : 0), hurt = dead + (through ? .15 : 0) + .3 * Math.min(1, frac); // sample: a destroyed part kills 86% of those in it
  for (const m of crew) if (m.at === i && !m.go && m.state !== 'dead') { const x = r(); if (x < dead) sink(m, 'dead', cause, say); else if (x < hurt && m.state === 'fit') sink(m, 'hurt', cause, say); }
}
// joules for each m2 at the skin, and what stands in the way for each member: kg/m2 of metal. Water of the citadel comes on top
export function radiate(crew, list, flux, dt, cause) { for (const [m, metal] of list) { if (m.state === 'dead') continue; const tank = m.at === -1 && !m.go ? TANK : 0; m.dose += flux * dt * passes(metal, tank) * GRAY; m.ray = cause; } }
// An electromagnetic pulse at second t: what has a circuit or a long nerve in it falls, and starts again after its share of sec. A person feels nothing
export const stun = (m, t, sec, cause, say) => { if (!trips(m) || m.state === 'dead') return; if (able(m)) { m.was = m.state; m.wake = 0; sink(m, 'down', cause, say); } m.wake = Math.max(m.wake, t + sec * is(m).pulse); }; // who is down for another reason has wake Infinity
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// One tick: dose works, machines wake, people walk. jobs: [[part index, p], ...] stations that need somebody, the most important first. shelter: everybody who can goes to the citadel, and stays there
export function live(crew, t, dt, { jobs = [], shelter = false, citadel = [0, 0, 0] }, say) {
  for (const m of crew) { if (m.state === 'dead') continue;
    if (!soft(m) && m.dose > is(m).hard) { sink(m, 'dead', m.ray, say); continue; } if (trips(m) && m.state === 'down' && t >= m.wake) { m.state = m.was || 'fit'; say('up', m, 'It starts again'); }
    if (soft(m) && m.dose >= 30 && m.state !== 'down') { m.fall += dt / fallTime(m.dose); if (m.fall >= 1) { sink(m, 'down', m.ray, say); m.wake = Infinity; } }
    if (m.go && able(m) && t >= m.go.t) { m.at = m.go.to; m.p = [...m.go.p]; m.go = null; say('arrive', m); } }
  const send = (m, to, p) => { m.go = { to, p, from: [...m.p], t0: t, t: t + dist(m.p, p) / WALK }; say('walk', m); };
  if (shelter) { for (const m of crew) if (able(m) && soft(m) && m.at !== -1 && m.go?.to !== -1) send(m, -1, citadel); return; }
  const held = new Map(); for (const m of crew) if (able(m)) { const at = m.go ? m.go.to : m.at; held.set(at, (held.get(at) || 0) + 1); }
  for (const [i, p] of jobs) { if (held.get(i)) continue; let best = null, d = Infinity; for (const m of crew) { if (!able(m) || m.go || (m.at !== -1 && held.get(m.at) < 2)) continue; const x = dist(m.p, p); if (x < d) { d = x; best = m; } } if (!best) break; held.set(best.at, held.get(best.at) - 1); held.set(i, 1); send(best, i, p); }
}
// Boarding: Lanchester's law, both sides lose in proportion to the other side (law, 1916), and only those in the same section meet. A section is cleared, then the next door: 5 s, or 25 s when it is shut (sample).
// sample: a boarder puts 0.05 people out for each second, a sailor 0.02, a machine 0.03. party: { n, x: where they are, far: length of a section, dead: share that dies, robots: machines, harder to stop, takes: each beaten human stands up again TAKE s later and fights for them (the Reach) }
export function brawl(crew, party, t, dt, sealed, r, cause, say) {
  if (party.new) { const n = party.new.filter((x) => x <= t).length; if (n) { party.new.splice(0, n); party.n += n; party.took = (party.took || 0) + n; } } const D = crew.filter(able); if (!D.length) return party.n > 0 ? 'taken' : 'lost'; let here = D.filter((m) => Math.abs(m.p[0] - party.x) < party.far / 2);
  if (!here.length) { if (party.next == null) party.next = t + (sealed ? 25 : 5); if (t < party.next) return 'fight'; party.next = null; const m = D.reduce((a, b) => (Math.abs(b.p[0] - party.x) < Math.abs(a.p[0] - party.x) ? b : a)); party.x = m.p[0]; here = D.filter((q) => Math.abs(q.p[0] - party.x) < party.far / 2); } party.next = null;
  party.n = Math.max(0, party.n - here.reduce((n, m) => n + is(m).hand, 0) * (party.robots ? .6 : 1) * dt); party.owe = (party.owe || 0) + party.n * .05 * (here.length ? here.reduce((n, m) => n + is(m).tough, 0) / here.length : 1) * dt; // a machine is 40% harder to stop, on both sides
  while (party.owe >= 1 && here.length) { party.owe--; const m = here.splice(Math.floor(r() * here.length), 1)[0]; sink(m, r() < party.dead ? 'dead' : 'down', cause, say); m.wake = Infinity; if (party.takes && soft(m)) (party.new ||= []).push(t + TAKE); } return party.n < .5 ? 'lost' : 'fight';
}
