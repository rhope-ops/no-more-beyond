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
// law: heavy ions do more harm to a living cell than protons with the same dose, 2 to 4 times (relative biological effectiveness). A part of this beam is ions: 2 is a sample. It changes nothing for a machine (the Maintainer, 2026-12-23: the beam gets stronger against people)
export const HARM = 2;
const FALL = [[30, 300], [80, 120], [200, 10], [1000, 2]]; // sample, from the review table: gray, seconds until the person is down. Must be checked before anybody calls it law
export const fallTime = (gy) => { if (gy < FALL[0][0]) return Infinity; for (let i = 1; i < FALL.length; i++) if (gy < FALL[i][0]) { const [a, s] = FALL[i - 1], [b, t] = FALL[i], k = Math.log(gy / a) / Math.log(b / a); return s * (t / s) ** k; } return FALL.at(-1)[1]; };
// Who works on a ship: one strength and one price for each kind (the Maintainer, 2026-12-22; the grades 1 to 5 are in docs/specs/westerlund-decisions.md, this table gives them units). The order between the kinds is decided, the numbers are samples
// one: the words for the log. hand: people that it puts out for each second when it defends, tough: how fast it is put out itself
// g: [what it bears all day, what it bears for a short time, those seconds, what happens then]. hot: share of its speed that it loses when the coolant is at the limit
// flesh: a dose counts 1 / flesh. hard: Gy that ends it at once; nothing: it falls as FALL says. pulse: share of the time that a pulse puts it off; nothing: it feels no pulse. A body needs longer than a robot, because its mind has to enter it again
// skill: 1 to 5 at the start, best: where service can bring it (a robot stays where it is). work: speed, 1 is a baseline human. away: skill and work of a cybernetic sailor who is not at the station that he is wired to. cost: to replace one, in baseline humans
// A person dies because marrow, gut and brain fail; muscle and nerve still work after thousands of gray. Long nerves pick up a pulse, for a short time
export const KINDS = {
  person: { one: 'One person', hand: .02, tough: 1, g: [5, 9, 15, 'faints'], hot: .45, flesh: 1, skill: 3, best: 5, work: 1, cost: 1 },
  xeno: { one: 'One xenohuman', hand: .02, tough: 1, g: [7, 14, 15, 'faints'], hot: .3, flesh: 2, skill: 5, best: 7, work: 1.2, cost: 12 },
  cyborg: { one: 'One cybernetic sailor', hand: .025, tough: .8, g: [7, 14, 15, 'faints'], hot: .6, flesh: 1.4, pulse: .5, skill: 5, best: 7, work: 1.4, away: { skill: -2, work: 1 }, cost: 6 },
  machine: { one: 'One machine', hand: .03, tough: .6, g: [15, 25, 60, 'breaks'], hot: .3, hard: HARD, pulse: 1, skill: 3, best: 3, work: .75, cost: 2 },
  body: { one: 'One machine body', hand: .03, tough: .6, g: [Infinity, Infinity, Infinity, ''], hot: .45, hard: HARD, pulse: 2, skill: 4, best: 6, work: 1.2, cost: 4 },
  tissue: { one: 'One piece of living tissue', hand: .025, tough: .8, g: [9, 25, 8, 'tears'], hot: .15, hard: 2000, pulse: .33, skill: 4, best: 6, work: 1, cost: 6 },
};
export const LEARN = .1; // sample: share of what is left to learn that one fight teaches
const is = (m) => KINDS[m.kind] || KINDS.person;
export const soft = (m) => !is(m).hard, trips = (m) => !!is(m).pulse; // a particle beam works on it. a pulse works on it
// whom the Reach takes alive, to make a pilot of them later: xenohumans, metahumans of another people, and a human who is clearly better than the usual one of their kind (sample: one step of skill). All others become biomass (the Maintainer, 2026-12-23)
export const valued = (m) => !!m.notable || m.kind === 'xeno' || m.kind === 'tissue' || !is(m).hard && (m.skill ?? 0) >= is(m).skill + 1;
export const TAKE = 20; // sample: s until a person who was taken fights for the Reach
// how well and how fast somebody works where he is now. fever: 0 = cool ship, 1 = the coolant is at its limit. Skill 3 is speed 1, each step more gives a tenth. A wounded hand works at half speed
export const post = (m) => m.at >= 0 && m.at === m.job;
// team: how well the department of this person is led (staff.js), 1 for an average crew and for a ship without names
const own = (m) => (m.skill ?? is(m).skill) + (is(m).away && !post(m) ? is(m).away.skill : 0);
export const craft = (m) => own(m) * (m.team ?? 1);
export const pace = (m, fever = 0) => (is(m).away && !post(m) ? is(m).away.work : is(m).work) * (.7 + .1 * own(m)) * (m.team ?? 1) * (1 - is(m).hot * fever) * (m.state === 'hurt' ? .5 : 1);
// after a fight: who lives learns, who died is replaced by a beginner of the same kind. crew: Side.crew. Gives the crew for ship.crew, and what the new ones cost in baseline humans
export const service = (crew) => { let cost = 0; return { crew: crew.filter((m) => !m.notable /* they stand in ship.notable, and muster() adds them again */).map((m) => { const k = is(m), s = m.skill ?? k.skill; if (m.state === 'dead') cost += k.cost; return { kind: m.kind, at: m.job, p: [...(m.home || m.p)], skill: m.state === 'dead' ? k.skill : s + LEARN * (k.best - s) }; }), cost }; };
// g on a body for dt seconds. Under what it bears all day it recovers. At its highest load it lasts so many seconds, above that a shorter time in proportion. Then a person faints, tissue tears (hurt, then out), a machine breaks. Large ships never reach 1 g, so this is for fighters
export function press(m, g, t, dt, cause, say) { const [day, top, sec, end] = is(m).g; if (m.state === 'dead' || day === Infinity) return; m.load = Math.max(0, (m.load || 0) + dt / sec * (g > day ? (g - day) / (top - day) : -.5)); if (m.load < 1) return; m.load = 0;
  if (end === 'faints') { if (able(m)) { m.was = m.state; sink(m, 'down', cause, say); m.wake = t + 12; } } else if (m.state === 'fit' && end === 'tears') sink(m, 'hurt', cause, say); else { sink(m, 'down', cause, say); m.wake = Infinity; } }
// ship.notable: the special people on board, [{ name, kind, at }]: kind of KINDS (nothing: a person), at: index of the part where they work, or nothing for the reserve. They come in addition to ship.crew, so a ship that is armed or staffed again keeps them. The crew system fills the list. No More Beyond boards for them and takes them alive
const guests = (ship) => (ship.notable || []).map((q) => { const at = ship.parts[q.at] && ship.parts[q.at].kind !== 'none' ? q.at : -1; return { kind: KINDS[q.kind] ? q.kind : 'person', at, p: at < 0 ? q.p || ship.citadel || [0, 0, 0] : ship.parts[at].p, skill: q.skill, notable: q.name }; });
export const muster = (ship) => [...ship.crew, ...guests(ship)].map((c, id) => ({ id, notable: c.notable, kind: c.kind, team: c.team, at: c.at, p: [...c.p], home: c.p, skill: c.skill ?? (KINDS[c.kind] || KINDS.person).skill, state: 'fit', dose: 0, fall: 0, go: null, wake: 0, job: c.at }));
export const able = (m) => (m.state === 'fit' || m.state === 'hurt') && !m.cut; // cut: a body whose mind has no relay to it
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
export function radiate(crew, list, flux, dt, cause) { for (const [m, metal] of list) { if (m.state === 'dead') continue; const tank = m.at === -1 && !m.go ? TANK : 0; m.dose += flux * dt * passes(metal, tank) * GRAY; m.ray = cause; m.harm = HARM; } }
// An electromagnetic pulse at second t: what has a circuit or a long nerve in it falls, and starts again after its share of sec. A person feels nothing
export const stun = (m, t, sec, cause, say) => { if (!trips(m) || m.state === 'dead') return; if (able(m)) { m.was = m.state; m.wake = 0; sink(m, 'down', cause, say); } m.wake = Math.max(m.wake, t + sec * is(m).pulse); }; // who is down for another reason has wake Infinity
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// One tick: dose works, machines wake, people walk. jobs: [[part index, p], ...] stations that need somebody, the most important first. shelter: everybody who can goes to the citadel, and stays there
export function live(crew, t, dt, { jobs = [], shelter = false, citadel = [0, 0, 0] }, say) {
  for (const m of crew) { if (m.state === 'dead') continue;
    if (!soft(m) && m.dose > is(m).hard) { sink(m, 'dead', m.ray, say); continue; } if (m.wake && m.state === 'down' && t >= m.wake) { m.state = m.was || 'fit'; say('up', m, 'It starts again'); }
    if (soft(m) && m.dose * (m.harm || 1) / is(m).flesh >= 30 && m.state !== 'down') { m.fall += dt / fallTime(m.dose * (m.harm || 1) / is(m).flesh); if (m.fall >= 1) { sink(m, 'down', m.ray, say); m.wake = Infinity; } }
    if (m.go && able(m) && t >= m.go.t) { m.at = m.go.to; m.p = [...m.go.p]; m.go = null; say('arrive', m); } }
  const send = (m, to, p) => { m.go = { to, p, from: [...m.p], t0: t, t: t + dist(m.p, p) / WALK }; say('walk', m); };
  if (shelter) { for (const m of crew) if (able(m) && soft(m) && m.at !== -1 && m.go?.to !== -1) send(m, -1, citadel); return; }
  const held = new Map(); for (const m of crew) if (able(m)) { const at = m.go ? m.go.to : m.at; held.set(at, (held.get(at) || 0) + 1); }
  for (const [i, p] of jobs) { if (held.get(i)) continue; let best = null, d = Infinity; for (const m of crew) { if (!able(m) || m.go || (m.at !== -1 && held.get(m.at) < 2)) continue; const x = dist(m.p, p); if (x < d) { d = x; best = m; } } if (!best) break; held.set(best.at, held.get(best.at) - 1); held.set(i, 1); send(best, i, p); }
}
// Boarding: Lanchester's law, both sides lose in proportion to the other side (law, 1916), and only those in the same section meet. A section is cleared, then the next door: 5 s, or 25 s when it is shut (sample).
// sample: a boarder puts 0.05 people out for each second, a sailor 0.02, a machine 0.03, each times its speed(m). party: { n, x: where they are, far: length of a section, dead: share that dies, robots: machines, harder to stop, alive: special people are taken alive, takes: true = each beaten human stands up again TAKE s later and fights for them (the Reach), only who is valued() stays a captive; 'machine' = each beaten machine does, because a mind of The Congress enters it }
export function brawl(crew, party, t, dt, sealed, r, cause, say, speed = () => 1) {
  if (party.new) { const n = party.new.filter((x) => x <= t).length; if (n) { party.new.splice(0, n); party.n += n; party.took = (party.took || 0) + n; } } const D = crew.filter(able); if (!D.length) return party.n > 0 ? 'taken' : 'lost'; let here = D.filter((m) => Math.abs(m.p[0] - party.x) < party.far / 2);
  if (!here.length) { if (party.next == null) party.next = t + (sealed ? 25 : 5); if (t < party.next) return 'fight'; party.next = null; const m = D.reduce((a, b) => (Math.abs(b.p[0] - party.x) < Math.abs(a.p[0] - party.x) ? b : a)); party.x = m.p[0]; here = D.filter((q) => Math.abs(q.p[0] - party.x) < party.far / 2); } party.next = null;
  party.n = Math.max(0, party.n - here.reduce((n, m) => n + is(m).hand * speed(m), 0) * (party.robots ? .6 : 1) * dt); party.owe = (party.owe || 0) + party.n * .05 * (here.length ? here.reduce((n, m) => n + is(m).tough, 0) / here.length : 1) * dt; // a machine is 40% harder to stop, on both sides
  while (party.owe >= 1 && here.length) { party.owe--; const m = here.splice(Math.floor(r() * here.length), 1)[0], keep = party.takes === true && valued(m) || party.alive && !!m.notable; sink(m, !keep && r() < party.dead ? 'dead' : 'down', cause, say); m.wake = Infinity; if (keep) { m.captive = true; party.caught = (party.caught || 0) + 1; } else if (party.takes === 'machine' ? m.kind === 'machine' : party.takes && soft(m)) (party.new ||= []).push(t + TAKE); } return party.n < .5 ? 'lost' : 'fight';
}
