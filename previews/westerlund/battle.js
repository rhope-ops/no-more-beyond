// The fight of two ships: mass, speed, thickness, energy, heat and time decide it. No hit points, no damage table, no drawing, no library.
// SI units (m, s, kg, J, W, K). Part tables say MW, t and MJ. law: known physics with its source. sample: a number for the preview, free to change.
//
// One turn is 10 s. Both sides give orders, then the clock runs. const b = new Battle([shipA, shipB], { seed, d }); const seen = look(b, 0); const { events, frames, over } = b.turn([orders0, orders1]);
// order: { t: second in the turn, do, ... }  fire { arm | gun, at }, hold { arm | gun }, missiles { n, at }, board { n }, overcharge, barrage, sand, decoy, roll { dur }, dodge { dur }, turn { yaw }, burn { way: -1 closer, 1 away }, flee, seal, take { what: ship | arms | kill }, drop, raise, vent, scan, shelter, stations
// at: index of a part of the other ship, a list of them (the first that still works; missiles share the list out), or -1 for the citadel.
import { PARTS, FIT, FIXED } from './parts.js';
import { crafted } from './makers.js'; import { Sim, STEP, cleanSpec } from './sim.js';
import { muster, able, manned, roll as folk, wound, radiate, stun, live, brawl, count, soft, trips, KINDS, pace, craft } from './crew.js'; import { STAFF } from './doctrine.js'; import * as spill from './adrift.js'; import { GRAVITY, MINES, TETHERS, JAMMING, FIGHTERS, PLASMA, ROCKS, nevenOf, holdNevenOf, gravityPull, makeMine, normalizeMine, mineWakes, mineLaw, hasMineSign, ownerOf, fighterPilotNeeded, plasmaFlux, rockEnergy, rockRecoil } from './weapons.js';
export const LONG = 20; // sample: turns
export const LEAVE_IN = 20, BARE = 5; // an escape: seconds of running until the jump, and seconds without a shield at its end (samples)
export const TURN = 10, TICK = .1, SUB = Math.round(TICK / STEP);
const STEEL = 7850, HEAVY = 17600, SIGMA = 5.67e-8, MJ = 1e6;      // law: kg/m3 of steel and of a tungsten alloy; W/m2K4
export const GUN = { speed: 8000, charge: 10, eff: .5, slim: 3 };   // sample: m/s, s, share of the power that becomes motion, length / width of the slug
export const LIGHT = { wave: 1.06e-6, mirror: .85, eff: .4, boil: 7.6e6, stay: .03, sweep: 1 }; // wave: law, m (neodymium). boil: law, J/kg to heat, melt and boil steel. mirror m, eff, stay (share of the light in a narrow hole that breaks machinery), sweep s: sample
export const MISSILE = { push: 200, burn: 10, charge: 60, dry: 80, explosive: 5.5e6, jet: .2, dust: .3, cone: .35, depth: 6, reach: 10000, }; // explosive: law, J/kg (HMX 5.5 to 5.7). depth: sample, widths of its cone that a jet goes through (5 to 8 are common)
export const SLUGS = 40; // sample (the economy session): slugs for each railgun in a full load
export const FLAK = { each: 2, kill: .6, pod: .15, barrage: 2.5, long: 6, reload: 20 }; // sample: a gun crew follows 2 targets for each battery and gives each a burst every 2 s
export const TILE = { size: 4, left: [1, .7, .45, .3, .2] };      // sample: m, and strength after 0, 1, 2, 3, 4 and more hits. A brittle tile cracks whole (known from ceramic plate)
export const SPOIL = 40;                                            // sample: J/kg that stops a machine. A 10 g fragment at 1 km/s (5 kJ) that cuts one pipe ends the work of 125 kg
export const SHIELD = { back: .4, late: .2, more: .5, boost: 5, wear: .12 }; // wear: an overload burns out this share of the coils (a coil that quenches heats itself), so a shield gets weaker with each one   // sample: it returns at 40% of its store, or at 20% if it broke when it was overcharged. more: extra store for boost seconds
// A salvo that is timed: missiles worth blow of the store land within sec seconds on a shield that was open already, or ripe full before the first one. It cools down every coil at one time, so the shield stays off for hold seconds or more. A salvo that breaks a cold shield alone does not do it (samples; the Administrator, 2026-12-23: timing must pay)
export const TIMED = { ripe: .6, blow: .3, sec: 4, hold: 36 };
export const BEAM = { wide: 5, eff: .5 }, PULSE = { wide: 15, trip: 1e5, inside: .2, sleep: 30 }; // sample: radius of the spot in m at 30 km. PULSE: J/m2 that trips a machine, share that gets in behind plate, s until it runs again
export const SKIN = { t: .008, breaks: 10, left: .2 };             // sample: the outer skin. A slug shorter than 10 x its thickness breaks up on it (law: this is how a Whipple shield works)
// A steady burn can be led, so a slug forgives divert m of it. A jink is a burst of the side jets with no warning: burst x their usual push for the same time, and for burst x the propellant, for long s at most. The slug sees it late and corrects only jink m. Then the jets are hot and rest for rest s, so a pilot has to choose the moment (samples)
export const SHIFT = { divert: 30, jink: 2, burst: 8, long: 4, rest: 20 };                                // sample: m that a slug can correct at the end of its flight
// how a ship boards when its side has no habit of its own. craft: 'pod' lands on the hull and cuts for 8 s, 'ram' goes through the plate and stops inside. dead: share of the people that the boarders put out who die
export const BOARD = { craft: 'pod', men: 6, dead: .5, robots: false };
// boarding hand-order limits: target must be seen, within near m, and |closing| <= fast m/s (samples)
export const BOARD_LIMIT = { near: 20000, fast: 450 };
// hull junctions on haulers and small ships: breaking a joint detaches the section and all parts/crew/cargo inside (samples)
export const JOINT = { hold: { loose: 3e7, weak: 9e7, tear: 7e7, hab: 2e8 }, roles: new Set(['hauler', 'miner', 'tug', 'freighter', 'trader']), laser: .35, range: 10000 /* m: from farther away nobody can aim at one */, neck: .2 /* the joint is this share of the size of its block, and at least least m */, least: 1 };
const neck = (j) => Math.max(JOINT.least, j.r * JOINT.neck); // m
export function jointsOf(ship) {
  const units = ship?.spec?.units; if (!units?.length) return [];
  const smallOrHauler = (ship.cls ?? 1) === 0 || JOINT.roles.has(ship.role) || units.some((u) => u.hold === 'loose' || u.kind === 'loose') || (ship.parts || []).some((p) => p.kind === 'cargo' || p.kind === 'bay');
  if (!smallOrHauler) return [];
  const out = [];
  units.forEach((u, ui) => {
    if (u.parent == null || !u.hold || u.hold === 'frame' || !JOINT.hold[u.hold]) return;
    const tree = new Set([ui]);
    for (let pass = 0; pass < units.length; pass++) units.forEach((c, ci) => { if (c.parent != null && tree.has(c.parent)) tree.add(ci); });
    const parts = [];
    (ship.parts || []).forEach((p, pi) => { if (p.kind !== 'none' && p.sim && tree.has(p.sim[0])) parts.push(pi); });
    let cans = 0; for (const ti of tree) cans += units[ti]?.cans || 0;
    out.push({ j: out.length, unit: ui, parent: u.parent, name: u.name || `Joint ${ui}`, hold: u.hold, p: u.at ? [...u.at] : [0, 0, 0], r: Math.max(2, u.r || 4), need: JOINT.hold[u.hold], cans, parts });
  });
  return out;
}
// ASI last strike: when an ASI ship cannot win and the damage is worth the ship, it signals 1 turn ahead then rams or blows its reactor (samples)
export const LAST_STRIKE = { ramRange: 10000, blowRange: 8000, ramSpeed: 240, blowJ: 8e10, worthMass: .5, weakArms: .25 };
export const RAM = { kg: 40000, speed: 1000, push: 50, hit: 60, cut: .6, flak: .1 }; // sample: m/s on the way, m/s2 (then it brakes the same way, because its crew must live), m/s at the hull, m of steel that its cutting charge opens, chance of a burst to stop it
export const ramTime = (d, c = 0) => { const T = (x) => (x < RAM.speed ** 2 / RAM.push ? 2 * Math.sqrt(Math.max(0, x) / RAM.push) : x / RAM.speed + RAM.speed / RAM.push); let t = T(d); for (let i = 0; i < 6; i++) t = T(Math.max(0, d - c * t)); return t; }; // law: speed up, coast, brake; on a short way there is no coast. c: m/s at which the ships close
export const POD = { speed: 800, slow: 5 };            // sample: m/s, and s to brake and land
export const podTime = (d, c = 0) => d / (POD.speed + c) + POD.slow;
export const BOW = .02;                                // sample: rad between the bow and the target at which a fixed light gun shoots. The barrel itself corrects the rest
export const JETS = { eff: .5 };                       // sample: share of the electric power that turns the ship. The rest is heat. A ship turns only with a drive that works: its side jets are fed from there
export const CUTTER = { speed: 600, kill: .5, rate: .012, stay: 25 };  // sample: m/s, chance of a burst, damage for each second to a part of 100 t, s until it is used up
// when a crew leaves its ship. Each term is a thing that the crew knows; the sum is held against the nerve of the faction for stay seconds. wait: a person who is down counts half, because nobody carries him to a pod: a captain does not leave him. sample: all of it. The Union and the Reach stay long, the Spacers go early, JSN counts lives first
export const LEAVE = { dark: .25, flat: .3, air: 1.2, people: .7, wait: .5, arms: .25, engine: .2, danger: .3, stay: 6, nerve: { asi: 1.8, exu: 1.05, gfd: .85, mma: 1.6, jsn: .65, nmb: .75, uic: .5, spc: .55, cng: .9 } };
// boarders for each sailor who can still act, at which a crew gives up. Nobody gives up to people who leave no survivors
export const YIELD = { asi: Infinity, exu: 3, gfd: 2.5, mma: Infinity, jsn: 1, nmb: 1.5, uic: 1, spc: 1.2, cng: 2 };
export const HOLDS = 1.5; // law: a field at its limit holds the pressure p = B2 / 2 mu0, and plasma of that pressure holds 3/2 p V of heat. So 1 J of field, from the guns, holds 1.5 J of what hits the shield
const VENT = { left: .85, shed: .92 }; // left: sample, share of the coolant that stays. shed: what the radiators still do with it. By hand: coolant gives off 20% of its temperature on its way through the panels (sample). With .85 of the flow that is 23.5%, so the mean panel is at .8825 and not at .9, and (.8825 / .9)^4 = .92
// a craft that comes for a part and not for the ship (Spacers, ASI). cut: s for a part of 100 t, least and most: s. want: parts at home, and then the ship runs. wait: s that it stays outside a live shield until that opens. flak: chance of a burst: it comes with cold engines, so it is found late (samples)
export const MINER = { cut: 6, least: 8, most: 30, want: 2, near: 15000, wait: 15, flak: .04 };
// a ship that only machines run shuts every door behind the boarders after so many seconds. Who does not hold its bridge by then never gets the ship: it can be beaten, and not taken. When its bridge was dead before they came, the doors are shut already (sample)
export const LOCK = 10;
export const DOSED = 200; // sample: Gy after which the beam goes to the next crew. These people fall in 5 s (FALL and HARM in crew.js), and a machine feels nothing of it
// a ship without radiators outside (Navy, The Congress). One gauge: the share of its cold store that is used. guns, drives: above this they give half. until: the doors stay open down to this. flow: share of the heat over the resting temperature that the coolant gives to the store in 1 s: enough that all guns stay under the coolant limit until the store is full, so there is one gauge and not two. old: the same without this law. doors: m2 on a ship of 60,000 t, by the law of squares and cubes on others: 53 MW, a tenth of what open radiators shed there. With 2,000 m2 the ship never tires, because 212 MW is more than its shield needs. at: K of what is behind them (all samples)
export const STORE = { guns: .8, drives: .9, until: .8, flow: .5, old: .15, doors: 500, at: 1200 };
const near = (l, p, ok = () => true) => { let k = 0, d = Infinity; l.forEach((q, i) => { const x = Math.hypot(...q.p.map((v, j) => v - p[j])); if (x < d && ok(q, i)) { d = x; k = i; } }); return k; }; // index of the nearest
// The Congress: s until a relay that still runs has taken over one more station of a silent one. slit: its closed hull opens a slit to fire, the shield has a hole there, and so much of a pulse comes in as far as the relays behind it (samples)
export const RELAY = { take: 15, slit: .2 };
// what the hands on a ship do, at speed 1 (samples). lock: s until a gun follows a new target. mend: share of a part that one hand repairs in 1 s, calm: only after so many s without a hit there, and no better than keep: burned metal needs a yard
export const WORK = { lock: 1.5, mend: .002, calm: 5, keep: .1 };
// sample: share of a team factor that counts when guns load and coolant flows (gunners, engineers). It is small because a fight is a race: 5% less fire for one side changes who wins. Table of measured wins: docs/tasks/westerlund-crew.md
export const TEAM = .1;
export const HOT = 1.1; // sample: the guns stop when the coolant is this much hotter than the design temperature of the radiators. A whole ship stays under it with all guns, one that has lost half of them does not
export const LAWS = { limit: true, crack: true, channels: true, heat: true, flight: true, reload: true, store: true, crew: true, relay: true, spill: true, bow: false }; // bow: OFF until docs/tasks/westerlund-bow.md has a design that a review accepts. A ship with light guns in fixed barrels (FIXED in parts.js) turns the bow that a person sees to the target, and only then they shoot (nose()). Off for joined groups. a test switches one off. store: a full cold store slows the ship and opens its doors. crew: speed and skill of the hands count. relay: a body that has lost its relay stands still. spill: people go out of an opened part, boats pick them up, flak shoots at them (adrift.js). limit: a shield can fill up. flight: slugs and missiles need time

// ---- the laws, one by one, so that a test can check each with pencil and paper
export const gunShot = (mw, sec = GUN.charge, speed = GUN.speed) => { const J = mw * MJ * sec * GUN.eff, kg = 2 * J / speed ** 2; return { J, kg, long: slugLong(kg) }; }; // law: kinetic energy
export const slugLong = (kg) => Math.cbrt(4 * GUN.slim ** 2 * kg / (Math.PI * HEAVY)); // law: volume of a rod
export const depth = (long, rho = HEAVY) => long * Math.sqrt(rho / STEEL);              // law: a fast long rod goes in by length x root of the densities (Birkhoff); its speed does not matter
export const spot = (d) => 2.44 * LIGHT.wave * d / LIGHT.mirror;                         // law: width of the smallest spot (Airy)
export const burnTime = (watts, d, t) => t * Math.PI / 4 * spot(d) ** 2 * STEEL * LIGHT.boil / watts; // law: energy to boil away the hole
export const radiated = (m2, k, e = .9) => 2 * m2 * e * SIGMA * k ** 4;                   // law: Stefan and Boltzmann, both sides
export const slugTime = (d, c = 0) => d / (GUN.speed + c);                                // law. c: m/s at which the ships close, so what flies has that speed too
export const flightTime = (d, c = 0) => { const a = MISSILE.push, b = MISSILE.burn, s = a * b * b / 2 + c * b; return d < s ? (Math.sqrt(c * c + 2 * a * d) - c) / a : b + (d - s) / (a * b + c); }; // law: burn, then coast
export const jet = (c = 0) => ({ J: MISSILE.charge * MISSILE.explosive * MISSILE.jet, dust: MISSILE.dust * MISSILE.dry * (MISSILE.push * MISSILE.burn + c) ** 2 / 2, depth: MISSILE.cone * MISSILE.depth });
export const lanceShare = (hot, cold) => .3 * Math.max(0, 1 - cold / hot);              // law: Carnot. .3: sample, real engine x laser, so 1,600 K to 800 K gives 15%

const dice = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), sum = (l, f) => { let n = 0; for (let i = 0; i < l.length; i++) n += f(l[i]); return n; }, r1 = (x) => Math.round(x * 10) / 10;
// a direction in space -> the rest space of a ship that has turned (yaw about y, then roll about its own long axis)
export const inShip = (S, v) => { const c = Math.cos(S.yaw), s = Math.sin(S.yaw), x = c * v[0] - s * v[2], z = s * v[0] + c * v[2], a = Math.cos(S.roll), b = Math.sin(S.roll); return [x, a * v[1] + b * z, -b * v[1] + a * z]; };
const hulled = (sim, w) => { w?.dmg.forEach((d, u) => sim.units[u].dmg.set(d)); return sim; }; // wound: { up, dmg } of each cell, for a hull that comes out of an earlier fight
const ARMS = new Set(['rail', 'laser', 'lance', 'beam', 'emp']);

// All parts, all sides and all things in flight have the same fields from the start, also those that come into use later. Then the engine of the browser reads each of them in one step: with fields that come in another order for each part, one fight takes about twice the time
const none = undefined, whole = (from, to) => { for (const k in from) if (to[k] === none) to[k] = from[k]; return to; };
const COMES = { pod: POD.speed, miner: POD.speed, cutter: CUTTER.speed, ram: RAM.speed / 2, tendril: MINES.tendrilSpeed, anchor: TETHERS.speed, plasma: PLASMA.speed, rock: ROCKS.speed }; // m/s of what flies slower than a missile

export class Battle {
  constructor(ships, { seed = 1, d = 30000, drift = 0, laws = {}, skill = [.5, .5], sims = true, record = true, yaw, exact = false, long = LONG, leave = LEAVE_IN, bare = BARE, quick = null, day = 0, mines = [] } = {}) {
    this.leaveIn = leave; this.bare = bare; this.quick = quick; /* quick: a ship that has just arrived has a hot Folder engine. Who turns to run in its first turn needs only this share of the time: one number for each ship. Nothing: no such rule */ this.many = false; // a place can make the jump slower: rocks and dust near a Folder engine disturb its field (sample)
    this.seed = seed; this.r = dice(seed * 7919 + 5); this.mind = ships.map((_, k) => (k === 0 ? dice(seed * 104729 + 1) : k === 1 ? dice(seed * 1299709 + 2) : dice(seed * 1299709 + k * 7919 + k + 1))); this.t = 0; this.turns = 0; this.d = d; this.drift = drift; this.laws = { ...LAWS, ...laws }; if (ships.some((s) => s.doors != null)) this.laws.bow = false; /* join() in shipdata.js makes one side of several ships, one over the other: a sum for the war, with no picture and no bow */ this.record = record; this.exact = exact; this.long = long; this.log = []; this.fly = []; this.wells = []; this.fighters = []; this.day = day; this.mines = mines.map((m) => normalizeMine(m)); this.ids = 0; this.over = null;
    this.sides = ships.map((ship, k) => this.side(ship, k, skill[k] ?? skill[1] ?? .5, sims && ship.spec ? Object.assign(hulled(new Sim(cleanSpec(ship.spec), seed * 2 + k, ship.wound), ship.wound), { held: true }) : null, yaw?.[k] ?? Math.PI / 2 + (this.r() - .5) * .8));
    for (const S of this.sides) S.rich = () => this.rich(S); for (const S of this.sides) this.worn(S);
    for (const S of this.sides) if (S.ship.low && S.on) { S.Q = this.cap(S) * .5; S.low = true; }
    for (const S of this.sides) this.tell('start', S.k, { crew: S.crew.length }, `${S.ship.name}, ${S.ship.tonnes.toLocaleString('en-US')} t, ${S.crew.length} on board`);
    this.first = this.sides.map((S) => this.energy(S)); const c = dice(seed * 15485863 + 3); for (const S of this.sides) S.nerve = (LEAVE.nerve[S.ship.fleet] ?? .8) * (this.exact ? 1 : .85 + .3 * c()); if (this.laws.spill) spill.begin(this);
  }
  side(ship, k, skill, sim, yaw) {
    const level = ship.level || 1 /* technology (strength.js) */, cells = ship.parts, P = cells.map((q, i) => { const own = q.level || level /* a group can have ships of two sizes (join() in shipdata.js) */, T = crafted(PARTS[q.part] || {}, q, own) /* maker and grade (makers.js); without them: better() */, s = q.share, kg = Math.max(1, (T.mass || 50) * s * 1000); return whole(q, { part: q.part, kind: q.kind, name: q.name, p: q.p, r: q.r, share: q.share, run: q.run, seats: q.seats, arm: q.arm, level: q.level, plate: q.plate && { ...q.plate, t: q.plate.t * own } /* a better alloy: as good as so many m of steel */, i, T, kg, mw: (T.mw || 0) * s, light: (T.beam || 0) * s, ok: q.kind !== 'none', hurt: q.kind !== 'none' && q.hurt || 0 /* a ship that was repaired on the spot starts with its damage (flyable() in tow.js) */, cap: 0, aim: null, on: none, joint: none, area: Math.PI * q.r ** 2, tiles: q.plate ? new Map() : null, burns: new Map(), told: 0, stun: 0, dose: 0, store: 0, stock: q.kind === 'missiles' ? Math.round((T.load || 0) * s) : 0, shot: none, need: none, hand: none, lock: none, lit: none, litOn: none, calm: none, seen0: none }); });
    const rails = P.filter((p) => p.arm === 'rail' && p.ok); rails.forEach((p, i) => { p.shot = gunShot(p.mw / (p.T.quick ?? 1), this.laws.far?.charge /* the long fight (far-battle.js) */); p.shot.sec = this.laws.far?.charge ?? GUN.charge; p.need = p.shot.J / GUN.eff; p.cap = p.need * (this.exact ? 0 : p.T.ready ? 1 : i / rails.length); }); // the crews load one after the other
    const of = (kind) => P.filter((p) => p.kind === kind && p.ok), rad = of('radiator'), cold = of('cold')[0] || (ship.cls === 0 && !rad.length ? of('sink')[0] : null), K = rad.length ? Math.max(...rad.map((p) => p.T.kelvin)) : 1200;
    const load = (w) => ship[w] ?? sum(P, (p) => (p.ok && p.T.weapon === w ? Math.round(p.T.shots * p.share) : 0)); // the weapons of weapons.js: from the modules of the ship, or a number that says what it carries
    return { k, ship, level, P, skill, sim, yaw, roll: this.exact ? 0 : this.r() * 6.28, orders: [], crew: muster(ship), K, T: K * .85, T0: K * .85, Tmax: K * HOT, C: ship.fit.loop * level * MJ, cold: cold ? { left: cold.T.sink * cold.share * MJ, full: cold.T.sink * cold.share * MJ, glow: radiated(STORE.doors * (ship.doors ?? (ship.tonnes / 60000) ** (2 / 3)), STORE.at) / 2, p: cold } : null, wide: false, batt: sum(of('battery'), (p) => p.T.hold * p.share) * MJ, hot: false, Q: 0, on: P.some((p) => p.kind === 'shield' && p.ok), why: '', back: Math.min(SHIELD.back, ...of('shield').map((p) => p.T.back ?? 1)), boost: 0, boostEnd: -1, barrage: -1, reload: -1, sand: -1, sands: ship.fit.sand, decoy: -1, decoys: ship.fit.decoy, rollEnd: -1, spin: 0, dodge: [-9, -9, 0, 0], jets: -1, flee: 0, ran: 0, dv: ship.fit.dv ?? 600, want: null, vented: 0, thrust: 0, sealed: false, drives: of('drive'), board: ship.board || BOARD, loot: [], home: [], held: 0, blow: null, locked: false, burst: false, only: ship.crew.length > 0 && ship.crew.every((m) => m.kind === 'machine'), scan: -1, bright: -1, shelter: false, pods: ship.fit.pods, party: { n: 0 }, leech: [], ins: 0, outs: 0, power: 1, dealt: 0, seq: 0, rich: none, nerve: 0, quiet: none, wave: none, leaves: none, quits: none, cover: none, say: none, wants: none, spare: none, doubt: none, mouth: none, ruin: none, full0: none, vain: none, swing: none, drawn: none, rate: none, pulse: none, lines: none, taken: none, off: none, waiting: none, gone: none, feint: none, alone: none, caught: none, tornAt: none, tornIs: none, team: k, end: null, bow: FIXED.has(ship.id), head: none, low: false, mark: none, come: none, queue: none, joints: jointsOf(ship).map((j) => ({ ...j, ok: true, hurt: 0 })), detached: [], lastStrike: null, gravity: load('gravity'), gravNext: -1, folderOff: false, folderUp: -1, mines: load('mines'), mineNext: -1, mineAct: ship.mineAct || (ship.fleet === 'mma' ? 'tendrils' : 'fly'), tethers: load('tethers'), tetherNext: -1, anchored: null, cutAt: -1, jammer: load('jammer'), jamNext: -1, jamEnd: -1, fighters: load('fighters'), fighterNext: -1, plasma: load('plasma'), plasmaNext: -1, rocks: load('rocks'), rockNext: -1,
      guns: P.filter((p) => p.arm), rads: rad, shields: of('shield'), flaks: of('flak'), belts: of('belt'), reactors: of('reactor'), batts: of('battery'), sensors: of('sensor'), bridges: of('bridge'), relays: of('relay'), jobs: ['bridge', 'reactor', 'gun', 'flak', 'shield', 'missiles', 'sensor', 'drive'].flatMap((q) => P.filter((p) => p.kind === q && p.run === 'inter')) };
  }
// a weapon of weapons.js that can fire: something in it, and one of its modules works. A ship that only has a number has no module to lose. Fighters also need a bay
  has(S, w) { if (!(S[w] > 0)) return false; const l = S.P.filter((p) => p.T.weapon === w && p.kind !== 'none'); return l.length ? l.some((p) => this.runs(S, p)) : w !== 'fighters' || this.bayOk(S); }
  bayOk(S) { const bays = S.P.filter((p) => p.kind === 'hangar' || p.T.weapon === 'fighters'); return bays.length ? bays.some((p) => p.ok) : !S.end; }
  jammed(S, target = null) { const F = target || this.mark(S); return !!F && F.jamEnd > this.t && this.hostile(S, F) && this.away(S, F) <= JAMMING.range && this.away(S, F) > JAMMING.burnThrough; }
  anchoredPair(A, B) { return !!A?.anchored && !!B?.anchored && A.anchored.with === B.k && B.anchored.with === A.k; }
  unanchor(A, B, why = 'broken') { if (A?.anchored) { A.anchored = null; A.cutAt = -1; } if (B?.anchored) { B.anchored = null; B.cutAt = -1; } if (A) this.tell('unanchored', A.k, { with: B?.k ?? -1, why }, `Anchor cables break (${why})`); }
  // ---- who is where. With two ships the other one is the target, the enemy and the winner. A battle of several ships (melee.js) gives these words their meaning there
  get secs() { return TURN; }                                                         // s for each turn. The long fight has its own (far-battle.js)
  mark(S) { return this.sides[1 - S.k]; }                                             // the ship that S has as its target
  foe(S, o) { return o?.on == null ? this.mark(S) : this.sides[o.on]; }               // o: an order, a gun or a shot that can name another ship
  here() { return this.sides; }                                                       // the ships that are still in the fight
  away(S, F) { void S; void F; return this.d; }                                       // m between two ships
  closing(S, F) { void S; void F; return this.close(); }                              // m/s at which they come nearer
  hostile(A, B) { return !!A && !!B && A.k !== B.k; }                                 // two ships on opposing sides
  foes(S) { return this.here().filter((F) => this.hostile(S, F)); }                   // all active enemies of S
  against(S, m) { return this.hostile(S, this.sides[m.side]); }                       // does this shot come from an enemy of S
  beat(S, how, text, by = 1 - S.k) { this.finish(by, how, text); }                    // S is out of the fight. by: who did it
  // ---- what works
  runs(S, p) { return p.ok && p.stun <= this.t && (p.run !== 'inter' || this.held(S, p)); }
  held(S, p) { const m = p.hand; return m !== undefined && m.at === p.i && !m.go && able(m) || (p.hand = manned(S.crew, p.i)) !== undefined; } // p.hand: who was found there the last time, so most questions need no search
  some(S, l) { for (let i = 0; i < l.length; i++) if (this.runs(S, l[i])) return true; return false; }
  fever(S) { return clamp((S.T - (S.T0 + S.Tmax) / 2) / ((S.Tmax - S.T0) / 2), 0, 1); }
  speed(S, ...parts) { if (!this.laws.crew) return 1; const l = S.crew.filter((m) => !m.go && able(m) && parts.some((p) => p.i === m.at)); return l.length ? sum(l, (m) => pace(m, this.fever(S))) / l.length : 1; } // mean of those who stand there; an AI works at speed 1
  team(S, d) { return this.laws.crew ? 1 - TEAM * (1 - (S.ship.teams?.[d] ?? 1)) : 1; } // how well a department is led (staff.js), 1 for an average crew: gunners load, engineers cool
  // the last seconds before the jump. law: none, a sample: a Folder field and a shield do not stand in one place, so the shield is down
  jumps(S) { return S.flee > 0 && this.runsFree(S) && S.ran >= this.leaves(S) - this.bares(S); }
  // s of running until the jump, and s without a shield at its end, for this ship: as it is now, or as it would be with the order in this turn
  share(S) { return S.flee ? S.quick ?? 1 : this.turns === (S.come?.turn ?? 0) ? this.quick?.[S.k] ?? 1 : 1; }
  leaves(S) { return this.leaveIn * this.share(S); }
  bares(S) { return this.bare * this.share(S); }
  // why a ship can not jump any more, or nothing
  stuck(S) { return S.anchored ? 'anchored by cables' : !S.P.some((p) => p.kind === 'folder' && p.ok) ? 'no Folder engine works' : S.folderOff ? 'Folder engine is shut down' : S.folderUp > this.t ? 'Folder engine is starting' : !S.drives.some((p) => p.ok) ? 'no drive works' : S.dv <= 0 ? 'no propellant is left' : ''; }
  // how fast the jump comes nearer: a damaged or lost Folder engine or drive makes it later (sample: the shares of both, multiplied)
  loads(S) { return ['folder', 'drive'].reduce((n, k) => { const l = S.P.filter((p) => p.kind === k); return n * sum(l, (p) => (p.ok ? 1 - p.hurt : 0)) / Math.max(1, l.length); }, 1); }
  // it can leave: drives that push, a Folder engine that works, nobody of the enemy on board
  runsFree(S) { return !this.stuck(S) && this.push(S) > 0 && !(S.party.n > 0); }
  onTarget(p) { return !(p.lock > this.t); }
  // A ship with fixed light guns (law bow) has two headings. S.yaw is the heading of the rules: an order to turn moves it, and it says which parts a shot meets. S.head is the heading that a person sees: the bow follows the target of the light, and light leaves only along it.
  // So the picture is right, and the rule that points the barrel gives nobody armour. With one heading for both, the ship turned its strongest side to the enemy, and won or lost up to 70 of 100 fights more
  // off: the angle from the bow that a person sees to the target of gun p. lined: that gun may shoot
  off(S, p) { const F = this.foe(S, p); if (!F) return 0; return wrap((S.at && F.at ? Math.atan2(S.at[1] - F.at[1], F.at[0] - S.at[0]) : S.k ? Math.PI : 0) - (S.head ?? S.yaw)); }
  lined(S, p) { return !S.bow || !this.laws.bow || p.arm === 'rail' || Math.abs(this.off(S, p)) < BOW; }
  lamp(S) { return S.guns.find((p) => p.arm !== 'rail' && p.ok && p.aim != null); }
  // the heading with which it comes into the fight: the bow at its first target, if it sees one, else at the place where it expects one. It changes nothing, so the picture can ask before the first second. guess(), room(): places and rocks (field-battle.js)
  bearing(S) { if (S.head != null || !S.bow || !this.laws.bow) return S.head ?? S.yaw; const p = this.lamp(S) || S.guns[0], y = S.sees !== false && p ? S.yaw + this.off(S, p) : this.guess(S) ?? S.yaw; return this.room(S, y) < 0 ? S.yaw : y; }
  guess() { return null; }
  room() { return Infinity; }
  // later the bow follows the target of the first light gun with its usual turn. Without such a target it goes where an order to turn sends the ship, else to the place where it expects the enemy. It does not turn into a rock, and when the ship comes too near to one, the bow goes back to the heading of the rules, which is always free
  nose(S, h) {
    if (!S.bow || !this.laws.bow) return; const m = S.ship.fit.turn * this.agile(S) * h, was = S.head, now = this.room(S, was); if (now < 0) { const a = wrap(S.yaw - was); S.head += clamp(a, -4 * m, 4 * m); return; }
    const p = this.lamp(S), to = p ? null : S.want ?? this.guess(S), a = p ? this.off(S, p) : to != null ? wrap(to - was) : 0; if (!a) return; S.head += clamp(a, -m, m); const next = this.room(S, S.head); if (next < 0 && next < now) S.head = was;
  }
  hands(S) { return S.ship.ai !== false || S.flaks.some((p) => this.runs(S, p)) || this.led(S); } // sand and decoys: an AI throws them, or the crew of the flak or of the bridge
  led(S) { return this.some(S, S.bridges); }
  wit(S) { return this.led(S) ? S.skill : Math.min(S.skill, .1); }
  cap(S) { return sum(S.shields, (p) => (this.runs(S, p) ? p.T.store * p.share * (1 - p.hurt) : 0)) * MJ * (this.t < S.boostEnd ? 1 + S.boost : 1); }
  used(S) { return this.laws.store && S.cold && S.cold.p.ok ? 1 - S.cold.left / S.cold.full : 0; }
  rad(S) { return S.cold ? (!S.cold.p.ok ? 0 : S.wide ? Math.min(1, S.cold.glow / MJ / Math.max(1, sum(S.shields, (p) => p.T.cool * p.share))) : S.cold.left > 0 ? 1 : 0) : sum(S.rads, (p) => (p.ok ? p.share * (1 - p.hurt) : 0)) / Math.max(1e-9, sum(S.rads, (p) => p.share)); }
  cool(S) { return sum(S.shields, (p) => (p.ok ? p.T.cool * p.share * (1 - p.hurt) : 0)) * MJ * this.team(S, 'engineering') * this.rad(S) * (S.vented ? .7 : 1); }
  spread(S, p) { const l = p && this.laws.crew ? S.crew.filter((m) => m.at === p.i && !m.go && able(m)) : []; return this.exact ? 0 : (p?.T.spread ?? 1) * (1.5 - this.wit(S)) / Math.sqrt(p?.level || S.level) * (l.length ? Math.max(.6, 1.3 - .1 * Math.max(...l.map(craft))) : 1) * (this.t < S.rollEnd || this.t < S.dodge[1] || this.t < S.decoy ? 2 : 1) * (S.sensors.length && !S.sensors.some((p) => this.runs(S, p)) ? 2 : 1) * (S.anchored && S.anchored.by !== S.k ? TETHERS.jerk : 1) * (this.t < S.jamEnd ? JAMMING.selfSpread : 1) * (this.jammed(S, this.foe(S, p)) ? JAMMING.foeSpread : 1) * (1 - Math.max(-.1, Math.min(.1, S.ship.rivalSkill || 0))); } // sample: 1 m for a pilot of .5; twice as wide when the ship turns, or when it is silent behind decoys, or blind, or jammed
  push(S) { return S.batt > 0 || S.reactors.some((p) => p.ok) ? sum(S.drives, (p) => (this.runs(S, p) ? p.T.thrust * p.share * (1 - p.hurt) : 0)) * MJ / (S.ship.tonnes * 1000) * (this.used(S) > STORE.drives ? .5 : 1) : 0; } // law: force / mass
  agile(S) { const all = sum(S.drives, (p) => p.T.thrust * p.share); return all ? sum(S.drives, (p) => (this.runs(S, p) ? p.T.thrust * p.share * (1 - p.hurt) : 0)) / all : 0; } // 0..1: what the drives can still do for a turn or a step to the side
  // law: energy to start and to stop a turn, I w^2, with I of a rod (yaw) or of a cylinder (roll). It comes from the battery
  spinUp(S, w, long) { const m = S.ship.tonnes * 1000, I = long ? m * S.ship.len ** 2 / 12 : m * (S.ship.len / 12) ** 2 / 2, J = I * w * w / JETS.eff; if (!(w > 0) || S.batt < J) return false; S.batt -= J; S.outs += J * JETS.eff; S.T += J * (1 - JETS.eff) / S.C; return true; }
  close() { return -this.drift; }
  // can one of the weapons of weapons.js still do harm? One that no enemy is in reach of counts only when the ship can come nearer. A rock hits only what cannot step aside and has no railgun to break it. Plasma, wells, cables and noise only help other weapons: they beat no ship alone
  arms7(S) {
    if (this.fighters.some((w) => w.side === S.k && (w.state === 'out' || w.state === 'fight'))) return true; if (!(S.rocks > 0 || S.mines > 0 || S.fighters > 0)) return false; const has = Object.fromEntries(['rocks', 'mines', 'fighters'].map((w) => [w, this.has(S, w)]));
    const moves = S.dv > 0 && this.push(S) > 0, near = (F, m) => moves || this.away(S, F) <= m, pilots = !fighterPilotNeeded(S.ship.fleet) || S.crew.some(able);
    return this.foes(S).some((F) => has.rocks && near(F, ROCKS.range) && this.sits(F) && !F.guns.some((p) => p.arm === 'rail' && this.runs(F, p)) || has.mines && near(F, MINES.reach + Math.max(0, this.closing(S, F)) * 10) || has.fighters && pilots && near(F, FIGHTERS.range));
  }
  sits(F) { return !!F.anchored || !(this.push(F) > 0 && F.dv >= ROCKS.stepDv); } // a ship that cannot step aside
  armed(S) { if (S.lastStrike && !S.lastStrike.done) return true; if (this.arms7(S)) return true; const hand = S.crew.some(able), juice = S.batt > 0 || S.reactors.some((p) => p.ok); return S.P.some((p) => p.ok && (ARMS.has(p.arm) && !(p.arm === 'rail' && S.few && S.slugs < 1) && juice && (p.run !== 'inter' || hand) || p.stock > 0)); } // arms(S).length > 0, without the list
  arms(S) { const hand = S.crew.some(able), juice = S.batt > 0 || S.reactors.some((p) => p.ok); return S.P.filter((p) => p.ok && (ARMS.has(p.arm) && !(p.arm === 'rail' && S.few && S.slugs < 1) && juice && (p.run !== 'inter' || hand) || p.stock > 0)); }
  tell(kind, k, o, say) { const e = { t: this.t, kind, side: k, ...o }; if (say) e.say = say; if (say || this.record) this.log.push(e); return e; }
  gauss() { return this.exact ? 0 : (this.r() + this.r() + this.r() - 1.5) * 2; }
  // energy that a ship holds now
  energy(S) { return S.batt + S.Q + S.C * S.T + (S.cold ? -S.cold.left : 0) + sum(S.P, (p) => p.cap + p.store); }
  // (in - out - change of the store) / in. 0 = nothing was made and nothing was lost
  leak(k) { const S = this.sides[k]; return (S.ins - S.outs - (this.energy(S) - this.first[k])) / Math.max(1, S.ins); }

  // ---- damage
  lose(S, p, cause) { if (!p.ok) return; p.ok = false; p.hurt = 1; if (p.cap) { S.outs += p.cap; p.cap = 0; } if (p.store) { S.outs += p.store; p.store = 0; } if (p.kind === 'battery') { S.outs += S.batt; S.batt = 0; } if (p.kind === 'missiles') p.stock = 0; if (p.sim && S.sim) S.ruin?.push(p.sim); this.tell('lost', S.k, { part: p.i, cause: cause.id, by: cause.by }, `${p.name} lost: ${cause.text}`); }
  crewSay(S) { return (state, m, cause) => { if (state === 'walk') this.tell('walk', S.k, { who: m.id, to: m.go.to, t1: m.go.t }); else if (state === 'arrive' || state === 'up') this.tell(state, S.k, { who: m.id, part: m.at }); else this.tell('crew', S.k, { who: m.id, state, part: m.at, cause: cause.id, by: cause.by }, `${STAFF[S.ship.fleet]?.names?.[m.kind] || KINDS[m.kind].one} ${state === 'dead' ? 'down' : state /* who really died shows after the fight (after() in staff.js) */} in ${m.at < 0 ? 'the citadel' : S.P[m.at].name}: ${cause.text}`); }; }
  // everything on a line through p: parts and plates, the nearest first
  line(S, p, dir) {
    const l = [], P = S.P, [dx, dy, dz] = dir; for (let i = 0; i < P.length; i++) { const q = P[i]; if (q.kind === 'none') continue; const plate = q.plate, x = q.p[0] - p[0], y = q.p[1] - p[1], z = q.p[2] - p[2], a = x * dx + y * dy + z * dz, b2 = x * x + y * y + z * z - a * a, ball = b2 < q.r * q.r; if (!ball && !plate) continue; let box = null; if (plate) { let lo = -1e9, hi = 1e9, ax = 0; for (let k = 0; k < 3; k++) { const h = plate.half[k], n = dir[k], e = k === 0 ? x : k === 1 ? y : z; if (Math.abs(n) < 1e-9) { if (Math.abs(e) > h) lo = 1e9; continue; } const m = e / n, w = h / Math.abs(n); if (m - w > lo) { lo = m - w; ax = k; } hi = Math.min(hi, m + w); } if (lo < hi) { const u = (ax + 1) % 3, v = (ax + 2) % 3; box = { key: (((ax * 2 + (dir[ax] > 0 ? 1 : 0)) * 128 + Math.floor((p[u] + dir[u] * lo - q.p[u] + 200) / TILE.size)) * 128) + Math.floor((p[v] + dir[v] * lo - q.p[v] + 200) / TILE.size), t: plate.t / Math.abs(dir[ax]), a: lo }; } }
      if (ball || box) l.push({ q, ball, box, a: box ? box.a : a - Math.sqrt(q.r * q.r - b2) }); } return l.length > 1 ? l.sort((x, y) => x.a - y.a) : l;
  }
  tile(q, key) { return TILE.left[Math.min(q.tiles.get(key) || 0, TILE.left.length - 1)]; }
  crack(q, key) { if (this.laws.crack) q.tiles.set(key, (q.tiles.get(key) || 0) + 1); }
  // a slug or a jet goes in at p. deep: m of steel it can go through. Gives how it ended
  pierce(S, p, dir, J, deep, cause, stay = 1, jets = false) {
    const full = deep, joules = (x) => J * x / full; let left = deep, in0 = null, spent = 0, plates = 0, hit = 0; S.ruin = []; if (jets && S.belts.some((q) => this.runs(S, q)) && S.power > .5) left *= .2; // sample: the field of a powered belt breaks up a jet, and does nothing to a slug
    for (const { q, ball, box, a } of this.line(S, p, dir)) {
      let through = false; if (box) { const path = box.t * this.tile(q, box.key); this.crack(q, box.key); plates++; if (path >= left) { this.tell('plate', S.k, { part: q.i, cause: cause.id, need: r1(path * 100), had: r1(left * 100) }); left = 0; break; } left -= path; through = true; }
      if (!in0) in0 = p.map((x, k) => x + dir[k] * a); if (!ball) continue; const x = Math.min(left, q.kg / (q.area * STEEL)), e = joules(x), f = e * stay / (q.kg * SPOIL); left -= x; spent += e; hit++;
      const was = q.hurt; if (q.ok) { q.hurt = Math.min(1, q.hurt + f); this.tell('hit', S.k, { part: q.i, cause: cause.id, by: cause.by, J: e, p: q.p.map((v, k) => v), hurt: q.hurt }, `${q.name} hit (${Math.round(was * 100)} to ${Math.round(q.hurt * 100)}% damage): ${cause.text}`); } wound(S.crew, q.i, f, through, this.r, cause, this.crewSay(S)); if (q.ok && q.hurt >= 1) this.lose(S, q, cause); if (left <= 1e-6) break;
    }
    if (left > 0 && !hit) { in0 ??= p; spent += joules(Math.min(left, .05)); this.tell('hull', S.k, { cause: cause.id, p: in0 }); } // through the hull between the parts
    if (spent > 0 && S.sim && in0) S.sim.strike({ from: in0, dir, depth: S.ship.len * .1 }, spent, S.ruin); S.ruin = null; return { plates, hit, spent };
  }
  // what a live shield takes. True: it stopped here
  absorb(S, J, cause, salvo = false) { if (salvo) this.salvoAt(S, J); if (!S.on || S.open > this.t /* a hole for a boat (adrift.js) */) return false; S.Q += J; S.ins += J; const c = this.cap(S); if (S.Q >= c) { if (this.laws.limit) this.fail(S, cause); else { S.outs += S.Q - c; S.Q = c; } } return true; }
  // one missile of a salvo arrives, at a live shield or at an open one
  salvoAt(S, J) { const t = this.t; S.blow = (S.blow || []).filter((m) => t - m.t <= TIMED.sec); S.blow.push({ t, J, ripe: S.on ? S.Q >= TIMED.ripe * this.cap(S) : S.why === 'full' && S.burst }); if (!S.on && S.why === 'full') this.quench(S); }
  // the store of all emitters that are whole, also when a pulse put them to sleep. A shield that its captain dropped is not hot, so it does not count
  quench(S) { if (S.held > this.t) return; /* one time for each salvo */ const l = (S.blow || []).filter((m) => this.t - m.t <= TIMED.sec), c = sum(S.shields, (p) => (p.ok ? p.T.store * p.share * (1 - p.hurt) : 0)) * MJ; if (!l.length || !l[0].ripe || !(c > 0) || sum(l, (m) => m.J) < TIMED.blow * c) return; S.blow = []; S.held = this.t + TIMED.hold; this.tell('quench', S.k, { until: S.held }, 'A timed salvo: the shield stays off longer'); }
  fail(S, cause) { S.on = false; S.burst = true; if (!this.exact) for (const p of S.shields) if (p.ok) p.hurt = Math.max(p.hurt, 1 - (1 - p.hurt) * (1 - (p.T.wear ?? SHIELD.wear))); S.why = 'full'; S.back = this.t < S.boostEnd + 1e-9 || S.boostEnd === -2 ? SHIELD.late : Math.min(SHIELD.back, ...S.shields.map((p) => (p.ok && p.T.back) || 1)); this.tell('shield', S.k, { on: false, why: 'full', cause: cause?.id }, `The shield is full and goes off: ${cause?.text || 'the overcharge ends'}`); this.quench(S); }

  // ---- orders. A slow pilot acts late and gives fewer of them
  take(k, list) { const S = this.sides[k], w = this.wit(S), n = this.exact ? 99 : 3 + Math.round(8 * w); const out = (o) => o.do === 'pick' || o.do === 'shoot' /* a word to the boats or the flak: it costs no order and no dice */, all = (list || []).filter((o) => !out(o)), free = (o) => o.do === 'take'; S.orders = [...all.filter(free), ...all.filter((o) => !free(o)).slice(0, n)].map((o) => ({ ...o, t: this.turns * this.secs + clamp((o.t || 0) + (this.exact ? 0 : (1 - w) * 1.5 * this.r()), 0, this.secs - .01) })).concat(this.laws.spill ? (list || []).filter(out).map((o) => ({ ...o, t: this.turns * this.secs + clamp(o.t || 0, 0, this.secs - .01) })) : []).sort((a, b) => a.t - b.t); }
  target(F, at) { if (!Array.isArray(at)) return at >= F.P.length ? -1 : at; return at.find((i) => i < 0 || F.P[i]?.ok) ?? (at[0] < F.P.length ? at[0] : -1); } // a list can come from the ship that was the target before, with more parts
  // a pulse or a particle beam works down its list: past a machine that sleeps, past a crew that has had its dose or that does not feel this weapon. When nothing is left it begins again
  next(F, p) { const l = p.aim; if (!Array.isArray(l) || (p.arm !== 'emp' && p.arm !== 'beam')) return this.target(F, l); const todo = (i) => { if (i >= 0 && !F.P[i]?.ok) return false; const c = F.crew.filter((m) => m.at === i && !m.go && able(m)); if (p.arm === 'emp') return i < 0 || (F.P[i].run === 'ai' || F.P[i].kind === 'relay') && F.P[i].stun <= this.t || c.some(trips); return c.some((m) => soft(m) && m.dose < DOSED); }; return l.find(todo) ?? this.target(F, l); }
  obey(S, o) {
    const F = this.foe(S, o), t = this.t, own = (o) => S.P.filter((p) => (o.gun != null ? p.i === o.gun : p.arm === o.arm && ARMS.has(p.arm))), say = (x, y) => this.tell('order', S.k, { do: o.do, ...y }, x);
    switch (o.do) {
      case 'pick': case 'shoot': if (spill.order(this, S, o)) say(null, { whom: o.whom }); else say('Nobody sees people of the other ship', { failed: true, blind: true }); break;
      case 'fire': if (o.on != null && !this.hostile(S, this.sides[o.on])) { say('Cannot fire on a friendly ship', { failed: true }); break; } for (const p of own(o)) { if (this.laws.crew && !this.exact && (String(p.aim) !== String(o.at) || p.on !== o.on || (p.joint ?? null) !== (o.joint ?? null))) p.lock = t + WORK.lock / this.speed(S, p); p.aim = o.at; p.on = o.on; p.joint = o.joint ?? null; } say(null, { arm: o.arm, gun: o.gun, at: o.at, ...(o.on != null && { on: o.on }), ...(o.joint != null && { joint: o.joint }) }); break;
      case 'hold': for (const p of own(o)) { p.aim = null; p.joint = null; } say(null, { arm: o.arm, gun: o.gun }); break;
      case 'missiles': if (!F || (o.on != null && !this.hostile(S, F))) { say('Cannot fire missiles at a friendly ship', { failed: true }); break; } this.salvo(S, F, o); break;
      case 'board': { if (!F || (o.on != null && !this.hostile(S, F))) { say('Cannot board a friendly ship', { failed: true }); break; } if (o.hand && (this.away(S, F) > BOARD_LIMIT.near || Math.abs(this.closing(S, F)) > BOARD_LIMIT.fast)) { say('Too far or too fast to board', { failed: true }); break; } const n = Math.min(o.n ?? 99, S.pods); if (!n) break; S.pods -= n; for (let i = 0; i < n; i++) this.send(S, S.board.craft === 'miner' ? { kind: 'miner', to: F.k, at: Array.isArray(o.at) ? o.at[i % o.at.length] : o.at ?? -1, t1: t + podTime(this.away(S, F), this.closing(S, F)) + i * .3 } : S.board.craft === 'ram' ? { kind: 'ram', to: F.k, at: o.at ?? -1, t1: t + ramTime(this.away(S, F), this.closing(S, F)) + i * .1 } : { kind: 'pod', to: F.k, at: -1, t1: t + podTime(this.away(S, F), this.closing(S, F)) + i * .3 }); say(`${n} ${{ ram: 'rams', miner: 'mining craft' }[S.board.craft] || 'boarding craft'} leave`, { n }); break; }
      case 'overcharge': { if (!S.on || t < S.boostEnd) break; const have = sum(S.P, (p) => p.cap), need = SHIELD.more * this.cap(S) / HOLDS, take = Math.min(have, need); if (take < need * .1) break; { let left = take; for (const p of S.P.filter((p) => p.cap > 0).sort((a, b) => a.cap / a.need - b.cap / b.need)) { const x = Math.min(left, p.cap); p.cap -= x; left -= x; } } /* the guns that are far from ready give first, so the next shot still leaves */ S.T += take / S.C; S.boost = SHIELD.more * take / need; S.boostEnd = t + SHIELD.boost; say(`The guns give their charge to the shield: ${Math.round(S.boost * 100)}% more for ${SHIELD.boost} s`, { more: S.boost }); break; }
      case 'barrage': if (t < S.reload) break; S.barrage = t + FLAK.long; S.reload = this.laws.reload ? S.barrage + FLAK.reload / this.speed(S, ...S.flaks) : t; say('Flak barrage'); break;
      case 'sand': if (!S.sands || !this.hands(S)) break; S.sands--; S.sand = t + 8; say('A cloud of sand'); break;
      case 'decoy': if (S.decoys < 3 || !this.hands(S)) break; S.decoys -= 3; S.decoy = t + 6; say('Decoys out, and the guns go silent'); break;
      case 'roll': { const w = S.ship.fit.roll * this.agile(S); if (t > S.rollEnd + .5 && !this.spinUp(S, w, false)) { say('The ship cannot roll: no drive or no charge', { failed: true }); break; } S.rollEnd = t + (o.dur || 6); S.rate = w; say('The ship rolls'); break; }
      case 'dodge': { if (S.anchored) { say('The ship cannot dodge: anchored by cables', { failed: true }); break; } if (t < S.jets) { say('The side jets are still hot', { failed: true }); break; } const a = S.ship.fit.push * SHIFT.burst * this.agile(S); if (!a || S.dv <= 0) { say('The ship cannot dodge: no drive or no propellant', { failed: true }); break; } S.dodge = [t, t + Math.min(SHIFT.long, o.dur || SHIFT.long), a, this.exact ? 0 : this.r() * 6.28]; S.jets = S.dodge[1] + SHIFT.rest; say('The ship dodges'); break; }
      case 'turn': { const w = S.ship.fit.turn * this.agile(S); if (S.want == null && !this.spinUp(S, w, true)) { say('The ship cannot turn: no drive or no charge', { failed: true }); break; } S.want = o.yaw; S.swing = w; say(null, { yaw: o.yaw }); break; }
      case 'take': S.wants = o.what || 'ship'; say(o.what && o.what !== 'ship' ? null : 'We want that ship whole', { what: S.wants }); break; // ship | arms | kill
      case 'drop': if (S.on) { S.on = false; S.why = 'order'; say('The captain drops the shield to cool it', { Q: S.Q / Math.max(1, this.cap(S)) }); } break;
      case 'raise': if (!S.on && !this.jumps(S) && S.why === 'order' && S.shields.some((p) => p.ok)) { S.on = true; S.why = ''; say('The shield is up again'); } break;
      case 'vent': if (!S.vented) { S.vented = 1; const e = S.C * Math.max(0, S.T - S.T0) + S.Q * .7; S.outs += e; S.Q *= .3; S.T = Math.min(S.T, S.T0); const k = S.C * (1 - VENT.left) * S.T; S.C *= VENT.left; S.outs += k; S.hot = false; say('Coolant is thrown out. The ship is cold, one time only', { J: e }); } break;
      case 'shelter': S.shelter = true; say('All people go to the citadel'); break;
      case 'flee': { const no = this.stuck(S); if (no) { say(`The ship cannot jump: ${no}`, { failed: true }); break; } } if (!S.flee) { S.quick = this.share(S); S.ran = 0; } S.flee = 1; S.thrust = 1; say('The ship turns to run, and its Folder engine loads'); break;
      case 'burn': if (!(o.way > 0)) S.flee = 0; S.thrust = o.way < 0 ? -1 : o.way > 0 ? 1 : 0; say(null, { way: S.thrust }); break;
      case 'seal': S.sealed = true; say('All doors are shut'); break;
      case 'scan': S.scan = this.turns + 1; S.bright = t + 8; say('Active scan: we see more, and they see us'); break;
      case 'stations': S.shelter = false; say('Back to the stations'); break;
      case 'last': { if (S.ship.fleet !== 'asi' && !S.ship.lastStrike) { say('Only ASI ships perform a last strike', { failed: true }); break; } if (S.lastStrike) break; if (!F || F.end || !this.hostile(S, F)) { say('Cannot last strike a friendly ship', { failed: true }); break; } const mode = o.mode === 'blow' ? 'blow' : 'ram'; if (mode === 'ram' && !(this.push(S) > 0 && S.dv > 0)) { say('Cannot ram: no drive or propellant', { failed: true }); break; } if (mode === 'blow' && !S.reactors.some((p) => p.ok)) { say('Cannot blow reactor: no reactor works', { failed: true }); break; } const target = F.k; S.lastStrike = { mode, on: target, warnTurn: this.turns, done: false }; if (mode === 'ram') { S.flee = 0; S.go = null; S.dir = null; S.thrust = -1; } this.tell('last_warn', S.k, { mode, on: target }, mode === 'ram' ? `${S.ship.name} locks drives on a collision course` : `${S.ship.name}'s reactor spikes toward critical`); break; }
      case 'gravity': { if (!this.has(S, 'gravity') || t < S.gravNext) { say('Gravity well not ready', { failed: true }); break; } if (!F || F.end || !this.hostile(S, F) || this.away(S, F) > GRAVITY.range) { say('No hostile target in range of a gravity well', { failed: true }); break; } S.gravity--; S.gravNext = t + GRAVITY.reload; const e = GRAVITY.heat * MJ; S.T += e / S.C; S.ins += e; const id = ++this.ids; this.wells.push({ id, side: S.k, on: F.k, t0: t, t1: t + GRAVITY.duration, bent: 0, force: 1 + GRAVITY.vary * (2 * dice(this.seed * 6151 + id * 97)() - 1) /* no two wells are the same. Its own dice, so the rest of the fight keeps its order */, at: F.at ? [F.at[0], F.at[1], F.y || 0] : null }); this.tell('gravity', S.k, { id, on: F.k, t1: t + GRAVITY.duration }, `${S.ship.name} fires a gravity well`); break; }
      case 'folder': { if (o.on === false) { if (!S.folderOff) { S.folderOff = true; S.folderUp = Infinity; S.flee = 0; say('Folder engine shut down'); } } else if (S.folderOff) { S.folderOff = false; S.folderUp = t + GRAVITY.folderRestart; say(`Folder engine restarting (${GRAVITY.folderRestart} s)`); } break; }
      case 'mine': { if (!this.has(S, 'mines') || t < S.mineNext) { say('Mines not ready', { failed: true }); break; } const own = ownerOf(S.ship); if (!own) { say('Mine requires an owner', { failed: true }); break; } S.mines--; S.mineNext = t + MINES.reload; const e = MINES.heat * MJ; S.T += e / S.C; S.ins += e; const act = o.act || S.mineAct || 'fly'; for (let i = 0; i < MINES.batch; i++) { const off = (i - (MINES.batch - 1) / 2) * 500; if (this.placed && S.at) { const dx = F?.at ? F.at[0] - S.at[0] : Math.cos(S.yaw), dz = F?.at ? F.at[1] - S.at[1] : -Math.sin(S.yaw), dy = F?.at ? (F.y || 0) - (S.y || 0) : 0, dist = Math.hypot(dx, dz, dy) || 1, step = Math.min(dist * .45, MINES.layDist); const cx = S.at[0] + dx / dist * step - dz / dist * off, cz = S.at[1] + dz / dist * step + dx / dist * off, cy = (S.y || 0) + dy / dist * step; this.mines.push(makeMine({ c: [cx, cy, cz], own, act, by: S.k })); } else { const x = S.k === 0 ? Math.min(this.d * .5, MINES.layDist + i * 300) : Math.max(this.d * .5, this.d - MINES.layDist - i * 300); this.mines.push(makeMine({ x, own, act, by: S.k })); } } say(`${S.ship.name} lays ${MINES.batch} ${act} mines`, { act, n: MINES.batch }); break; }
      case 'tether': { if (!this.has(S, 'tethers') || t < S.tetherNext) { say('Anchors not ready', { failed: true }); break; } if (!F || F.end || !this.hostile(S, F) || this.away(S, F) > TETHERS.range) { say('Target out of anchor range', { failed: true }); break; } const sent = this.send(S, { kind: 'anchor', to: F.k, from: -1, at: -1, t1: t + this.away(S, F) / TETHERS.speed }); if (!sent) { say('Target not in sight for anchors', { failed: true }); break; } S.tethers--; S.tetherNext = t + TETHERS.reload; const e = TETHERS.heat * MJ; S.T += e / S.C; S.ins += e; say(`${S.ship.name} fires anchors`); break; }
      case 'cut_cables': { if (!S.anchored) { say('Not anchored', { failed: true }); break; } const tool = S.guns.some((p) => (p.arm === 'laser' || p.arm === 'lance') && this.runs(S, p)) || S.flaks.some((p) => this.runs(S, p)); if (!tool) { say('No laser or flak works to cut cables', { failed: true }); break; } S.cutAt = t + TETHERS.cutSecs; say('Cutting the anchor cables'); break; }
      case 'jam': { if (!this.has(S, 'jammer') || t < S.jamNext) { say('Jammer not ready', { failed: true }); break; } S.jammer--; S.jamEnd = t + JAMMING.duration; S.jamNext = t + JAMMING.reload; S.bright = Math.max(S.bright, S.jamEnd); const e = JAMMING.heat * MJ; S.T += e / S.C; S.ins += e; this.tell('jam', S.k, { until: S.jamEnd }, `${S.ship.name} broadcasts loud radio noise`); break; }
      case 'fighters': { if (!this.has(S, 'fighters') || t < S.fighterNext) { say('Fighters not ready', { failed: true }); break; } if (!F || F.end || !this.hostile(S, F) || this.away(S, F) > FIGHTERS.range) { say('No fighter target in range', { failed: true }); break; } let n = Math.min(o.n ?? FIGHTERS.maxLaunch, S.fighters), pilots = []; if (fighterPilotNeeded(S.ship.fleet)) { const free = S.crew.filter(able).sort((a, c) => (a.at >= 0) - (c.at >= 0)); /* the reserve flies first. Who has a post leaves it empty: able() in crew.js */ n = Math.min(n, free.length); if (!(n > 0)) { say('No live pilot available for fighters', { failed: true }); break; } pilots = free.slice(0, n); for (const m of pilots) m.flying = true; } S.fighters -= n; S.fighterNext = t + FIGHTERS.reload; const e = FIGHTERS.heat * MJ; S.T += e / S.C; S.ins += e; const id = ++this.ids; this.fighters.push({ id, side: S.k, on: F.k, n, state: 'out', d: this.away(S, F), speed: 0, propellant: FIGHTERS.dv, shots: FIGHTERS.shots, pilots, flakAt: 0, shotAt: 0 }); this.tell('fighters', S.k, { id, on: F.k, n }, `${S.ship.name} launches ${n} fighters`); break; }
      case 'recall': { let n = 0; for (const w of this.fighters) if (w.side === S.k && (w.state === 'out' || w.state === 'fight')) { w.state = w.propellant > w.speed ? 'return' : 'dry'; n += w.n; } say(n ? `Recalling ${n} fighters` : 'No fighters out to recall', { n }); break; }
      case 'plasma': { if (!this.has(S, 'plasma') || t < S.plasmaNext) { say('Plasma not ready', { failed: true }); break; } if (!F || F.end || !this.hostile(S, F)) { say('No hostile target for plasma', { failed: true }); break; } const d = this.away(S, F), sent = this.send(S, { kind: 'plasma', to: F.k, from: -1, at: -1, t1: t + d / Math.max(400, PLASMA.speed + this.closing(S, F)) }); if (!sent) { say('Target not in sight for plasma', { failed: true }); break; } S.plasma--; S.plasmaNext = t + PLASMA.reload; const e = PLASMA.heat * MJ; S.T += e / S.C; S.ins += e; say(`${S.ship.name} fires a plasma cloud`); break; }
      case 'rock': { if (!this.has(S, 'rocks') || t < S.rockNext) { say('No rock ready to throw', { failed: true }); break; } if (!F || F.end || !this.hostile(S, F) || this.away(S, F) > ROCKS.range) { say('Target out of rock throw range', { failed: true }); break; } const dv = rockRecoil(S.ship.tonnes), d = this.away(S, F), J = rockEnergy(), sent = this.send(S, { kind: 'rock', to: F.k, from: -1, at: -1, J, t1: t + d / Math.max(200, ROCKS.speed + this.closing(S, F)) }); if (!sent) { say('Target not in sight for rock', { failed: true }); break; } S.rocks--; S.rockNext = t + ROCKS.reload; const e = ROCKS.heat * MJ; S.T += e / S.C; S.ins += e; if (S.vel && F.at) { const dx = F.at[0] - S.at[0], dz = F.at[1] - S.at[1], dy = (F.y || 0) - (S.y || 0), len = Math.hypot(dx, dz, dy) || 1; S.vel[0] -= dx / len * dv; S.vel[1] -= dz / len * dv; if (S.vy != null) S.vy -= dy / len * dv; } else { this.drift = clamp(this.drift + dv, -2000, 2000); } say(`${S.ship.name} throws a rock`, { recoil: dv, J }); break; }
      case 'break_rock': { const rockM = this.fly.filter((m) => m.kind === 'rock' && m.to === S.k && !m.dead).sort((a, b) => a.t1 - b.t1)[0]; if (!rockM) { say('No incoming rock to break', { failed: true }); break; } if (S.hot || t < S.decoy || t < S.dodge[1]) { say('Railguns cannot fire now', { failed: true }); break; } const rail = S.guns.filter((p) => p.arm === 'rail' && this.runs(S, p)).sort((a, b) => b.cap - a.cap)[0]; if (!rail || (S.few && S.slugs < 1)) { say('No railgun works to break the rock', { failed: true }); break; } S.slugs = Math.max(0, S.slugs - 1); rail.cap = Math.max(0, rail.cap - (rail.need || 0) * ROCKS.breaks); const e = ROCKS.breakHeat * MJ; S.T += e / S.C; S.ins += e; rockM.dead = true; this.tell('stopped', S.k, { by: 'rail', what: 'rock', id: rockM.id }, 'Railguns shatter the thrown rock'); break; }
    }
  }
  send(S, o) { const to = o.to ?? this.mark(S)?.k ?? 1 - S.k, m = whole(o, { id: ++this.ids, side: S.k, to, t0: this.t, c: this.closing(S, this.foe(S, { on: to })), kind: o.kind, from: o.from, at: o.at, joint: o.joint ?? none, t1: o.t1, J: none, long: none, wide: none, burst: none, dead: none, late: none, jamSelf: o.jamSelf ?? none }); if (!this.laws.flight) m.t1 = this.t + .05; this.fly.push(m); this.tell('launch', S.k, { id: m.id, what: m.kind, from: m.from, at: m.at, t1: m.t1 }); return m; }
  salvo(S, F, o) { let n = o.n ?? 999, i = 0; const go = S.P.filter((p) => p.kind === 'missiles' && this.runs(S, p)), was = n, list = Array.isArray(o.at) ? o.at : [o.at], jamSelf = this.t < S.jamEnd; while (n > 0) { const p = go.filter((q) => q.stock > 0).sort((a, b) => b.stock - a.stock)[0]; if (!p) break; p.stock--; n--; const live = list.filter((q) => q < 0 || F.P[q].ok), l = live.length ? live : list.length ? list : [-1]; this.send(S, { kind: S.ship.cutters ? 'cutter' : 'missile', to: F.k, from: p.i, at: l[i % l.length], ...(o.joint != null && { joint: o.joint }), ...(jamSelf && { jamSelf: true }), t1: this.t + (S.ship.cutters ? this.away(S, F) / (CUTTER.speed + this.closing(S, F)) + 5 : flightTime(this.away(S, F), this.closing(S, F))) + (this.exact ? 0 : i * .02) }); i++; } if (was - n) this.tell('order', S.k, { do: 'missiles', n: was - n }, `${was - n} ${S.ship.cutters ? 'cutters' : 'missiles'} leave`); }

  // ---- one tick: power, heat, shield, guns, light
  engine(S, h) {
    if (S.bow && this.laws.bow) S.head ??= this.bearing(S); const t = this.t, w = [], live = (p) => this.runs(S, p); if (S.on && !this.some(S, S.shields)) { S.on = false; S.why = 'dead'; this.tell('shield', S.k, { on: false, why: 'dead' }); }
    let load = sum(S.reactors, (p) => p.T.out * p.share) * .03 * MJ + (S.on ? sum(S.shields, (p) => (p.ok ? p.mw : 0)) * MJ : 0) + sum(S.flaks, (p) => (p.ok ? p.mw : 0)) * MJ + sum(S.belts, (p) => (p.ok ? p.mw : 0)) * MJ; let drives = 0; const run = S.thrust || t < S.dodge[1] ? S.drives.filter(live) : []; if (run.length && S.dv > 0) { load += sum(run, (p) => p.mw) * MJ; drives = sum(run, (p) => p.T.heat * p.share) * MJ * (this.used(S) > STORE.drives ? .5 : 1); S.ins += drives * h; S.dv -= (S.thrust ? this.push(S) : 0) * h + (t < S.dodge[1] ? S.dodge[2] : 0) * h; if (S.dv <= 0) { S.dv = 0; S.thrust = 0; this.tell('order', S.k, { do: 'dry' }, 'No propellant left for the fight'); } } const base = load; // the drives burn their own fuel, and a part of that heat stays in the ship
    const slow = this.used(S) > STORE.guns ? .5 : 1, hush = t < S.decoy || t < S.dodge[1], gunners = this.team(S, 'gunnery'), crew = (p) => (p.run === 'inter' ? gunners : 1); /* decoys look like the ship only while it is silent: a shot or a beam gives it away, so for these seconds the guns load and wait */ for (const p of S.guns) { if (!p.ok || !live(p)) continue; if (p.arm === 'rail') { if (!S.hot && p.cap < p.need) { const x = Math.min(p.mw * MJ * h * slow * (1 - p.hurt) * crew(p), p.need - p.cap) / h; w.push(p, x); load += x; } } else if (p.aim != null && this.onTarget(p) && !S.hot && !hush && p.arm !== 'lance' && this.lined(S, p)) { const x = p.mw * MJ * slow * (1 - p.hurt) * crew(p); w.push(p, x); load += x; } }
    const most = sum(S.reactors, (p) => (live(p) ? p.T.out * p.share * (1 - p.hurt) : 0)) * MJ, waste = S.reactors[0] ? S.reactors[0].T.heat / S.reactors[0].T.out : 0, spare = most - load, room = sum(S.batts, (p) => (p.ok ? p.T.hold * p.share : 0)) * MJ - S.batt, fill = spare > 0 ? Math.min(spare, room / h, most * .2) : 0, out = Math.min(most, load + fill), need = Math.max(0, load - out), cell = Math.min(need, S.batt / h); S.batt += (fill - cell) * h;
    S.power = load > 0 ? (out + cell - fill) / load : 1; if (S.power > 1) S.power = 1; if (S.on && S.power < .2) { S.on = false; S.why = 'order'; this.tell('shield', S.k, { on: false, why: 'power' }, 'The shield has no power'); } let heat = out * waste + base * S.power + drives; S.ins += (out + out * waste) * h;
    for (let i = 0; i < w.length; i += 2) { const p = w[i], x = w[i + 1], e = x * S.power * h; if (p.arm === 'rail') p.cap += e; else { const light = e * p.light / p.mw; heat += (e - light) / h; S.outs += light; this.shine(S, this.foe(S, p), p, light, h); } }
    for (const p of S.guns) if (p.arm === 'lance' && p.aim != null && live(p) && !hush && this.lined(S, p)) this.lance(S, this.foe(S, p), p, h); else if (p.arm && p.arm !== 'rail' && (p.aim == null || !this.onTarget(p) || !live(p) || S.hot || hush || !this.lined(S, p))) this.dark(S, p);
    // the shield gives its heat to the coolant, the coolant to space (or to the ice)
    if (S.Q > 0) { const e = Math.min(S.Q, this.cool(S) * h); S.Q -= e; heat += e / h; } S.T += heat * h / S.C; const lost = Math.min(S.C * Math.max(0, S.T - S.T0), S.cold ? (S.cold.p.ok ? Math.min(S.cold.left, sum([S.cold.p], () => S.C * (this.laws.store ? STORE.flow : STORE.old) * Math.max(0, S.T - S.T0)) * h) : 0) : sum(S.rads, (p) => (p.ok ? p.T.shed * p.share * (1 - p.hurt) : 0)) * MJ * (S.T / S.K) ** 4 * (S.vented ? VENT.shed : 1) * this.team(S, 'engineering') * h); S.T -= lost / S.C; if (S.cold) S.cold.left -= lost; else S.outs += lost;
    if (S.cold && this.laws.store) { if (S.wide) { const e = Math.min(S.cold.glow * h, S.cold.full - S.cold.left); S.cold.left += e; S.outs += e; } const wide = S.cold.p.ok && (S.wide ? this.used(S) > STORE.until : S.cold.left <= S.cold.full * .001); if (wide !== S.wide) { S.wide = wide; this.tell('doors', S.k, { open: wide }, wide ? 'The cold store is full: the ship opens its doors to cool, and everybody sees it' : 'The doors are shut again'); } } // law: Stefan and Boltzmann, one side
    const hot = this.laws.heat && (S.hot ? S.T > S.Tmax - S.K * .05 : S.T > S.Tmax); if (hot !== S.hot) { S.hot = hot; this.tell('heat', S.k, { hot }, hot ? 'Too hot: the guns stop' : 'Cool enough: the guns run again'); }
    if (S.boostEnd > 0 && t >= S.boostEnd) { S.boostEnd = -2; if (S.on && S.Q >= this.cap(S) && this.laws.limit) this.fail(S, null); S.boostEnd = -1; S.boost = 0; }
    if (S.on && this.jumps(S)) { S.on = false; S.why = 'jump'; this.tell('shield', S.k, { on: false, why: 'jump' }, 'The shield goes down for the jump'); } if (S.why === 'jump' && !this.jumps(S) && this.cap(S) > 0 && S.power > .5) { S.on = true; S.why = ''; this.tell('shield', S.k, { on: true }, 'The shield is on again: the ship does not jump now'); } if (!S.on && !this.jumps(S) && S.why === 'full' && t >= S.held && this.cap(S) > 0 && S.Q <= S.back * this.cap(S) && S.power > .5) { S.on = true; S.why = ''; this.tell('shield', S.k, { on: true }, 'The shield is on again'); } if (S.why === 'dead' && this.cap(S) > 0) { S.why = 'full'; S.burst = false; /* it slept, and was not overloaded */ }
    // guns
    for (const p of S.guns) if (p.arm === 'rail' && p.aim != null && !(S.few && S.slugs < 1) && this.onTarget(p) && !hush && p.cap >= p.need - 1 && live(p)) { S.slugs = Math.max(0, S.slugs - 1); const F = this.foe(S, p), at = this.target(F, p.aim), c = this.closing(S, F); p.cap = 0; S.outs += p.shot.J; S.T += (p.need - p.shot.J) / S.C; this.send(S, { kind: 'slug', to: F.k, from: p.i, at, ...(p.joint != null && { joint: p.joint }), t1: t + slugTime(this.away(S, F), c), J: p.shot.J * ((GUN.speed + c) / GUN.speed) ** 2, long: p.shot.long * (p.T.punch ?? 1), wide: this.spread(S, p) * (t < F.bright && !(t < F.jamEnd) ? .7 : 1) }); }
    // attitude
    this.nose(S, h);
    if (t < S.rollEnd) { S.roll += S.rate * h; S.spin = S.rate; } else S.spin = 0; if (S.want != null) { const a = S.want - S.yaw, m = S.swing * h; S.yaw += clamp(a, -m, m); if (Math.abs(a) < m) S.want = null; }
  }
  los(S, from) { void from; return inShip(S, [S.k ? 1 : -1, 0, 0]); } // the way a shot flies when it comes in at S. Side 0 stands at the origin, side 1 at +x
  dark(S, p) { if (p.lit != null) { this.tell('beam', S.k, { gun: p.i, on: false }); p.lit = null; p.litOn = null; } }
  // a pulse through an open slit: it reaches the relays in its spot and nothing else
  seep(S, F, at, flux, cause) { if (at < 0) return; const dir = this.los(F, S), to = F.P[at].p; for (const q of F.relays) { const e = q.p.map((x, k) => x - to[k]), n = dot(e, dir); if (q.ok && q.stun <= this.t && dot(e, e) - n * n < (PULSE.wide * this.away(S, F) / 30000) ** 2 && (q.dose += flux) >= PULSE.trip) { q.dose = 0; q.stun = this.t + PULSE.sleep; this.tell('stun', F.k, { part: q.i, until: q.stun, cause: cause.id }, `${q.name} stops for ${PULSE.sleep} s: ${cause.text} through the open slit`); } } }
  lance(S, F, p, h) { const T = p.T, odd = !!T.breaks, full = T.cold * p.share * MJ, cold = odd ? 0 : 700 + 400 * p.store / full, share = odd ? .5 : lanceShare(S.T, cold), draw = Math.min(T.draw * p.share * MJ * h, S.C * Math.max(0, S.T - S.T0), odd ? Infinity : (full - p.store) / (1 - share)); if (draw <= 0 || share <= 0) return this.dark(S, p); S.T -= draw / S.C; if (odd) S.outs += draw * .5; else p.store += draw * (1 - share); S.outs += draw * share; this.shine(S, F, p, draw * share, h); }
  shine(S, F, p, J, h) {
    const d = this.away(S, F), at = this.next(F, p), cause = { id: `${S.k}:${p.i}`, by: p.i, text: p.arm === 'beam' ? 'dose from the particle beam' : p.arm === 'emp' ? 'electromagnetic pulse' : p.arm === 'lance' ? 'the heat lance' : `${p.name} burned through` }; if (p.lit !== at || p.litOn !== F.k) { this.dark(S, p); p.lit = at; p.litOn = F.k; this.tell('beam', S.k, { gun: p.i, arm: p.arm, at, on: true }); }
    const own = (S.sand > this.t ? PARTS.sand.weak : 1), light = p.arm === 'laser' || p.arm === 'lance'; if (light) J *= own * (F.sand > this.t ? PARTS.sand.weak : 1); if (F.on && p.arm === 'emp' && F.relays.length && this.laws.relay && F.mouth > this.t - .5) this.seep(S, F, at, J * RELAY.slit / (Math.PI * (PULSE.wide * d / 30000) ** 2), cause); if (p.arm !== 'emp') S.mouth = this.t; if (this.absorb(F, J, cause)) return; const dir = this.los(F, S), jt = light && p.joint != null && d <= JOINT.range && F.joints?.[p.joint]?.ok ? F.joints[p.joint] : null, to = jt ? jt.p : at < 0 ? F.ship.citadel : F.P[at].p, line = this.line(F, to, dir);
    // each tile keeps its own hole, and all beams work on the same one. Light goes on through a hole, and stops in the first plate that is whole or in the first machine
    if (light) { const s = spot(d) * (p.T.spread ?? 1); for (const { q, ball, box, a } of line) { if (jt && a > 0) break; /* nothing more in front of the joint */ if (box) { const key = box.key, need = box.t * this.tile(q, key); let b = q.burns.get(key); if (!b) q.burns.set(key, b = { deep: 0, cracked: false }); if (b.deep < need) { b.deep += J / (Math.PI / 4 * s * s * STEEL * LIGHT.boil) * s / (s + F.spin * q.plate.half[1] * LIGHT.sweep); if (!b.cracked && b.deep > .3 * q.plate.t) { b.cracked = true; this.crack(q, key); } return; } } // rolling turns the hole into a groove, and a groove takes longer
      if (jt || !ball || !q.ok) continue; q.hurt = Math.min(1, q.hurt + J * LIGHT.stay / (q.kg * SPOIL)); if (q.hurt - q.told > .25 || q.hurt >= 1) { wound(F.crew, q.i, Math.max(0, q.hurt - q.told), false, this.r, cause, this.crewSay(F)); q.told = q.hurt; this.tell('hit', F.k, { part: q.i, cause: cause.id, by: p.i, hurt: q.hurt }, `${q.name} hit (${Math.round(q.hurt * 100)}% damage): ${cause.text}`); } if (q.hurt >= 1) { F.ruin = []; this.lose(F, q, cause); F.sim?.strike({ from: q.p, dir, depth: q.r }, J, F.ruin); F.ruin = null; } return; } if (jt) this.hitJoint(F, jt.j, J * JOINT.laser * Math.min(1, (2 * neck(jt) / s) ** 2), cause); /* the share of the spot that is on it */ return; }
    const wide = Math.max(.3, d / 30000 * (p.T.spread ?? 1)); // law: a beam opens with the distance. The table gives the spot at 30 km
    const swept = Math.max(1, wide); // law: a section is 5 m wide or more. A beam that is narrower has to sweep over it, so all in it share the energy, and coming closer gives nothing more
    if (p.arm === 'beam') { const flux = J / h / (Math.PI * (BEAM.wide * swept) ** 2), rows = [], before = new Map(); let metal = SKIN.t * STEEL; for (const { q, box, ball } of line) { const plate = box ? box.t * STEEL : 0, bulk = ball ? q.kg / q.area : 0; before.set(q.i, metal + plate + bulk * .25); metal += plate + bulk; } // sample: a quarter of the machinery of a part stands before its crew
      for (const m of F.crew) { if (m.state === 'dead') continue; const e = m.p.map((x, k) => x - to[k]), a = dot(e, dir); if (dot(e, e) - a * a > (BEAM.wide * swept) ** 2) continue; const own = !m.go && m.at >= 0 ? before.get(m.at) : null; rows.push([m, own ?? sum(line.filter((q) => q.a < a), ({ q, box, ball }) => (box ? box.t * STEEL : 0) + (ball ? q.kg / q.area : 0)) + SKIN.t * STEEL]); } if (rows.length) radiate(F.crew, rows, flux, h, cause); return; }
    const flux = J / (Math.PI * (PULSE.wide * wide) ** 2), off = (a) => { const e = a.map((x, k) => x - to[k]), n = dot(e, dir); return dot(e, e) - n * n < (PULSE.wide * wide) ** 2; }; if (off(F.ship.citadel)) { F.pulse = (F.pulse || 0) + flux * PULSE.inside; if (F.pulse >= PULSE.trip) { F.pulse = 0; for (const m of F.crew) if (m.at === -1 && !m.go) stun(m, this.t, PULSE.sleep, cause, this.crewSay(F)); } } for (const q of F.P) if (q.ok && !((q.run === 'ai' || q.kind === 'relay') && q.stun > this.t) && off(q.p)) { /* a machine that is off cannot be put off */ q.dose += flux * (q.plate ? PULSE.inside : 1); if (q.dose >= PULSE.trip) { q.dose = 0; const until = this.t + PULSE.sleep; if (q.run === 'ai' || q.kind === 'relay') { if (q.stun <= this.t) this.tell('stun', F.k, { part: q.i, until, cause: cause.id }, `${q.name} stops for ${PULSE.sleep} s: ${cause.text}`); q.stun = until; } for (const m of F.crew) if (m.at === q.i && !m.go) stun(m, this.t, PULSE.sleep, cause, this.crewSay(F)); } }
  }
  // a shot at joint j: where it goes in, and if it finds the joint. dir: the way it flies, wide: m of its spread, deep: m of steel that it goes through. A joint that is out of range: null, and the shot goes at the part
  atJoint(S, A, jIdx, dir, wide, deep) {
    const j = jIdx != null && S.joints?.[jIdx]; if (!j?.ok || A && this.away(A, S) > JOINT.range) return null;
    const e = [0, 1, 2].map(() => this.gauss() * wide), along = e[0] * dir[0] + e[1] * dir[1] + e[2] * dir[2], off = Math.sqrt(Math.max(0, e[0] ** 2 + e[1] ** 2 + e[2] ** 2 - along ** 2)), p = j.p.map((x, i) => x + e[i]);
    return { p, hit: off <= neck(j) && this.shell(S, p, dir) <= deep };
  }
  shell(S, p, dir) { return sum(this.line(S, p, dir), ({ q, box }) => (box && box.a <= 0 ? box.t * this.tile(q, box.key) : 0)); } // m of plate in front of a point
  hitJoint(S, jIdx, J, cause) {
    const j = S.joints?.[jIdx]; if (!j || !j.ok) return false;
    const was = j.hurt; j.hurt = Math.min(1, j.hurt + J / j.need);
    if (Math.floor(was * 4) !== Math.floor(j.hurt * 4) || j.hurt >= 1) this.tell('joint', S.k, { joint: j.j, name: j.name, hurt: j.hurt, cause: cause.id }, `${j.name} joint hit (${Math.round(j.hurt * 100)}%): ${cause.text}`);
    if (j.hurt >= 1) this.breakJoint(S, j, cause);
    return true;
  }
  breakJoint(S, j, cause) {
    if (!j.ok) return;
    j.ok = false; j.hurt = 1;
    if (S.sim) { const sj = S.sim.joints.find((q) => q.u.id === j.unit && q.ok); if (sj) { S.sim.hits = (S.sim.hits || 0) + 1; S.sim.release(sj, 'break'); S.sim.split(j.p, { e: 1, r: j.r }); } }
    const why = { id: cause?.id || 'joint', by: cause?.by ?? -1, text: `${j.name} broke away` };
    let lostCrew = 0;
    for (const pi of j.parts) {
      const p = S.P[pi];
      if (p?.ok) this.lose(S, p, why);
      for (const m of S.crew) if (m.at === pi && m.state !== 'dead') { m.state = 'down'; m.wake = Infinity; m.go = null; m.detached = j.name; lostCrew++; }
    }
    const units = S.ship.spec?.units || [], tree = new Set([j.unit]);
    for (let pass = 0; pass < units.length; pass++) units.forEach((c, ci) => { if (c.parent != null && tree.has(c.parent)) tree.add(ci); });
    for (const c of S.joints) if (c !== j && c.ok && tree.has(c.unit)) { c.ok = false; c.hurt = 1; }
    S.detached.push({ j: j.j, unit: j.unit, name: j.name, parts: [...j.parts], cans: j.cans, crew: lostCrew });
    this.tell('detach', S.k, { joint: j.j, unit: j.unit, name: j.name, parts: j.parts, cans: j.cans, crew: lostCrew, cause: why.id }, `${j.name} breaks away with all that is in it`);
  }
  // ---- flak works on what is near. Each battery follows a limited number of targets, so a large salvo gets through
  flak(S, h) {
    if (this.laws.spill && spill.shooting(this, S)) return; if (!this.fly.length) return; const t = this.t, near = this.fly.filter((m) => this.against(S, m) && m.kind !== 'slug' && m.kind !== 'plasma' && m.kind !== 'rock' && !m.dead && (m.t1 - t) * ((COMES[m.kind] || MISSILE.push * MISSILE.burn) + m.c) < MISSILE.reach); if (!near.length) return; const big = t < S.barrage, guns = big || t >= S.reload ? sum(S.flaks, (p) => (this.runs(S, p) ? p.T.rate * p.share * (1 - p.hurt) : 0)) * S.power * (big ? FLAK.barrage : 1) : 0, max = this.laws.channels ? Math.round(guns * FLAK.each) : guns > .1 ? Infinity : 0; near.sort((a, b) => (b.burst != null) - (a.burst != null) || a.t1 - b.t1);
    near.forEach((m, i) => { if (i >= max) { m.burst = null; return; } m.burst ??= t + (this.exact ? FLAK.each / 2 : this.r() * FLAK.each); if (t + h > m.burst) { m.burst += FLAK.each; if (this.r() < ({ pod: FLAK.pod, miner: MINER.flak, ram: RAM.flak, cutter: CUTTER.kill, tendril: big ? MINES.tendrilBarrage : MINES.tendrilFlak, anchor: TETHERS.flak }[m.kind] ?? FLAK.kill)) { m.dead = true; this.tell('flak', S.k, { id: m.id, what: m.kind }); if (m.kind === 'tendril') this.tell('stopped', S.k, { by: 'flak', what: 'tendril', id: m.id }, 'Flak cuts the tendrils'); } } });
  }
  land(m) {
    const S = this.sides[m.to ?? 1 - m.side], A = this.sides[m.side], from = A?.P[m.from], t = this.t, gone = (kind, o) => this.tell(kind, S.k, { id: m.id, what: m.kind, ...o }); if (S.end || (this.many && !this.here().includes(S))) return void gone('miss', { by: 'gone' }); const dir = this.los(S, A), cause = { id: m.id, by: m.from, text: m.kind === 'slug' ? `a slug from ${from?.name || 'a mine'}` : m.kind === 'tendril' ? 'a living mine' : m.kind === 'plasma' ? 'a plasma cloud' : m.kind === 'rock' ? 'a thrown rock' : 'a missile' };
    if (m.kind === 'rock') { if (!this.sits(S) && (m.t1 - m.t0) >= ROCKS.minWarn) { S.dv = Math.max(0, S.dv - ROCKS.stepDv); return void gone('miss', { by: 'move', dv: ROCKS.stepDv }); } const hitJ = (m.J || rockEnergy()) * ROCKS.hitShare; if (this.absorb(S, hitJ, cause)) return void gone('stopped', { by: 'shield', J: hitJ }); const liveParts = S.P.filter((p) => p.ok && p.kind !== 'none').slice(0, 3); for (const q of liveParts) this.pierce(S, q.p, dir, hitJ / Math.max(1, liveParts.length), ROCKS.hitDeep, cause); this.tell('rock_hit', S.k, { id: m.id, J: hitJ }, 'The thrown rock smashes the ship'); return; }
    if (m.kind === 'plasma') { const d = A ? this.away(A, S) : this.d, sand = t < S.sand || (A && t < A.sand), flux = plasmaFlux(d, sand); if (flux < PLASMA.minFlux) return void gone('miss', { by: sand ? 'sand' : 'distance', d, flux }); const J = flux * Math.min(200, S.ship.len * .6); if (this.absorb(S, J, cause)) return void gone('stopped', { by: 'shield', J }); const dmg = Math.min(1, flux * PLASMA.bareScale); for (const p of S.P) if (p.ok && (p.kind === 'radiator' || p.kind === 'sensor' || p.kind === 'relay')) { p.hurt = Math.min(1, p.hurt + dmg); if (p.hurt >= 1) this.lose(S, p, cause); } this.tell('plasma', S.k, { id: m.id, d, flux, J }, 'Plasma strips bare parts'); return; }
    if (m.kind === 'anchor') { if (S.on) return void gone('stopped', { by: 'shield' }); if (A.end) return void gone('miss', { by: 'gone' }); if (A.anchored) this.unanchor(A, this.sides[A.anchored.with], 'reset'); if (S.anchored) this.unanchor(S, this.sides[S.anchored.with], 'reset'); const len = Math.max(TETHERS.minDist, Math.min(TETHERS.range, this.away(A, S))); A.anchored = { with: S.k, by: A.k, strain: 0, len }; S.anchored = { with: A.k, by: A.k, strain: 0, len }; A.flee = 0; S.flee = 0; A.dodge = [-9, -9, 0, 0]; S.dodge = [-9, -9, 0, 0]; this.tell('anchored', S.k, { with: A.k, by: A.k, len }, 'Anchors hold both ships together'); return; }
    if (m.kind === 'tendril') { this.tell('tendril', S.k, { id: m.id, burst: true }, 'Living mine tendrils pull in and burst'); this.pierce(S, this.aimAt(S, m.at, 1.5), dir, MINES.tendrilBurst, .35, cause, .6); return; }
    if (m.kind === 'ram') { const J = RAM.kg * RAM.hit ** 2 / 2, c = { id: m.id, by: -1, text: 'a boarding ram' }; if (this.absorb(S, J, c)) return void gone('stopped', { by: 'shield', J }); // slow, so it is only 72 MJ: a live shield holds it
      const p = this.aimAt(S, m.at, 3); let left = RAM.cut; for (const { q, box } of this.line(S, p, dir)) { if (!box || box.a > 0) continue; left -= box.t * this.tile(q, box.key); if (left < 0) { this.crack(q, box.key); return void gone('plate', { part: q.i }); } } /* every plate on the way counts */ this.pierce(S, p, dir, J, RAM.cut + .05, c); this.enter(S, A, m, p, 0, `${A.board.men} boarders come out of a ram inside the ship`); return; }
    if (m.kind === 'cutter') { if (S.on) return void gone('stopped', { by: 'shield', J: 0 }); gone('impact'); S.leech.push({ at: m.at, end: t + CUTTER.stay, id: m.id }); return; }
    // it holds on to the hull and cuts, also when the shield comes back over it. The part leaves with it
    if (m.kind === 'miner') { const q = S.P[m.at]; if (S.on && (m.late = (m.late || 0) + 1) <= MINER.wait) { m.t1 = t + 1; this.fly.push(m); return; } if (S.on) return void gone('stopped', { by: 'shield' }); if (!q?.ok) return void gone('miss', { by: 'empty' }); gone('grab', { part: m.at }); S.leech.push({ at: m.at, end: t + clamp(q.kg / 1e5 * MINER.cut, MINER.least, MINER.most), id: m.id, takes: A.k }); return; }
    if (m.kind === 'pod') { if (S.on) return void gone('stopped', { by: 'shield' }); this.enter(S, A, m, S.ship.citadel, 8, `${A.board.men} boarders are on the hull`); return; }
    if (m.kind === 'missile') { const J = jet(m.c); if (!m.mine && (m.jamSelf || (A && t < A.jamEnd)) && this.r() < JAMMING.selfMissileMiss) return void gone('miss', { by: 'jam_self' }); if (!m.mine && A && this.jammed(A, S) && this.r() < JAMMING.foeMissileMiss) return void gone('miss', { by: 'jam' }); if (t < S.decoy && this.r() < .5 + .3 * (this.wit(S) - .5)) return void gone('decoyed'); if (this.absorb(S, J.J + J.dust, cause, true)) return void gone('stopped', { by: 'shield', J: J.J + J.dust }); gone('impact'); const to = this.atJoint(S, A, m.joint, dir, 1.5, J.depth); if (to?.hit) { this.hitJoint(S, m.joint, J.J * .6, cause); return; } this.pierce(S, to?.p || this.aimAt(S, m.at, 1.5), dir, J.J, J.depth, cause, .6, true); return; }
    const lap = Math.max(0, Math.min(t, S.dodge[1]) - Math.max(m.t0, S.dodge[0])), rest = Math.max(0, t - Math.max(m.t0, S.dodge[0]) - lap), away = lap ? S.dodge[2] * lap * (lap / 2 + rest) : 0, shift = Math.max(0, away - SHIFT.jink); /* m from the aimed place: near by it still hits the ship, only not the part */ if (shift > S.ship.len / 12) return void gone('miss', { by: 'dodge', away });
    if (this.absorb(S, m.J, cause)) return void gone('stopped', { by: 'shield', J: m.J }); let deep = depth(m.long); if (m.long < SKIN.t * SKIN.breaks) deep *= SKIN.left; gone('impact', shift ? { shift } : {}); const to = shift ? null : this.atJoint(S, A, m.joint, dir, m.wide, deep); if (to?.hit) { this.hitJoint(S, m.joint, m.J, cause); return; } const p = to?.p || this.aimAt(S, m.at, m.wide); if (shift) { const u = Math.abs(dir[1]) < .9 ? [0, 1, 0] : [0, 0, 1], a = [u[1] * dir[2] - u[2] * dir[1], u[2] * dir[0] - u[0] * dir[2], u[0] * dir[1] - u[1] * dir[0]], l = Math.hypot(...a), e = a.map((x) => x / l), f = [e[1] * dir[2] - e[2] * dir[1], e[2] * dir[0] - e[0] * dir[2], e[0] * dir[1] - e[1] * dir[0]], c = Math.cos(S.dodge[3]), s = Math.sin(S.dodge[3]); for (let k = 0; k < 3; k++) p[k] += (e[k] * c + f[k] * s) * shift; } this.pierce(S, p, dir, m.J, deep, cause);
  }
  enter(S, A, m, p, wait, text) { if (S.party.n > 0 && S.party.by !== A.k) { const Q = (S.queue ??= []); let g = Q.find((x) => x.by === A.k); if (!g) Q.push(g = { n: 0, by: A.k, wait, x: p[0], dead: A.board.dead, robots: A.board.robots, takes: A.board.takes, alive: A.board.alive, caught: 0, far: S.ship.len / 6 }); g.n += A.board.men; this.tell('aboard', S.k, { id: m.id, p, waiting: true }, `${text} (waiting)`); return; } if (!(S.party.n > 0)) S.party = { n: 0, by: A.k, at: this.t + wait, x: p[0], dead: A.board.dead, robots: A.board.robots, takes: A.board.takes, alive: A.board.alive, caught: 0, lock: this.t + wait + LOCK, far: S.ship.len / 6 }; S.party.n += A.board.men; this.tell('aboard', S.k, { id: m.id, p }, text); }
  aimAt(S, at, wide) { const p = at < 0 ? S.ship.citadel : S.P[at].p; return [p[0] + this.gauss() * wide, p[1] + this.gauss() * wide, p[2] + this.gauss() * wide]; }

  runLastStrike(S) {
    const ls = S.lastStrike; if (!ls || ls.done) return;
    ls.done = true;
    const mode = ls.mode, target = this.sides[ls.on] && !this.sides[ls.on].end ? this.sides[ls.on] : this.mark(S);
    if (mode === 'ram') {
      if (!target || target.end || this.push(S) <= 0 || S.dv <= 0 || this.away(S, target) > LAST_STRIKE.ramRange) { this.tell('last_fail', S.k, { mode }, `${S.ship.name}'s ram fails to connect`); return; }
      const v = Math.max(LAST_STRIKE.ramSpeed, Math.abs(this.closing(S, target))), J = .5 * (S.ship.tonnes * 1000) * v * v * .05;
      const cause = { id: `last:${S.k}`, by: -1, text: `rammed by ${S.ship.name}` };
      if (!this.absorb(target, J, cause)) { const dir = this.los(target, S), liveParts = target.P.filter((p) => p.ok && p.kind !== 'none'); for (const q of liveParts.slice(0, 4)) this.pierce(target, q.p, dir, J / Math.max(1, Math.min(4, liveParts.length)), 1.2, cause); }
      this.tell('last_strike', S.k, { mode, to: target.k, J }, `${S.ship.name} rams ${target.ship.name}`);
      const selfCause = { id: `last:${S.k}`, by: -1, text: 'lost in ramming attack' };
      for (const p of S.P) if (p.ok) this.lose(S, p, selfCause);
      this.judge();
      if (!this.over && !S.end) this.beat(S, 'last_strike', `${S.ship.name} is destroyed in its last strike`, target.k);
      return;
    }
    if (!S.reactors.some((p) => p.ok)) { this.tell('last_fail', S.k, { mode }, `${S.ship.name}'s reactor fails to detonate`); return; }
    const hits = this.here().filter((F) => F !== S && !F.end && this.away(S, F) <= LAST_STRIKE.blowRange);
    for (const F of hits) {
      const d = Math.max(1000, this.away(S, F)), J = LAST_STRIKE.blowJ * (1000 / d) ** 2;
      const cause = { id: `last:${S.k}`, by: -1, text: `reactor detonation of ${S.ship.name}` };
      if (!this.absorb(F, J, cause)) { const dir = this.los(F, S), liveParts = F.P.filter((p) => p.ok && p.kind !== 'none'); for (const q of liveParts.slice(0, 5)) this.pierce(F, q.p, dir, J / Math.max(1, Math.min(5, liveParts.length)), .8, cause); }
    }
    this.tell('last_strike', S.k, { mode, to: target?.k ?? -1, hits: hits.map((F) => F.k) }, `${S.ship.name} blows its reactor`);
    const selfCause = { id: `last:${S.k}`, by: -1, text: 'reactor detonated' };
    for (const p of S.P) if (p.ok) this.lose(S, p, selfCause);
    this.judge();
    if (!this.over && !S.end) this.beat(S, 'last_strike', `${S.ship.name} blows its reactor`, target?.k ?? (1 - S.k));
  }

  // m from the well to a ship that it pulls, null when it does not. The ship that fired it, or that owns or laid its mine, feels nothing
  pulls(W, T) {
    if (T.end || T.k === W.side || T.k === W.by || W.own != null && ownerOf(T.ship) === W.own) return null; let dist;
    if (this.placed && W.at && T.at) dist = Math.hypot(T.at[0] - W.at[0], T.at[1] - W.at[1], (T.y || 0) - W.at[2]); else if (T.k !== W.on) return null; else dist = W.side < 0 ? Math.max(GRAVITY.minDist, W.d0 ?? this.d) : this.d;
    return dist > GRAVITY.range || this.behind(W, T) ? null : dist;
  }
  behind() { return false; } // a rock between a well and a ship: field-battle.js

  stepWells(h) {
    const t = this.t;
    for (const W of this.wells) {
      if (W.t1 <= t) continue;
      // Guided missiles carry a grain of nevenite: bent by the well (including shooter's own), capped at 40 per phase. Slugs and beams untouched.
      if (W.bent < GRAVITY.maxMissiles && this.fly.length) {
        for (const m of this.fly) {
          if (W.bent >= GRAVITY.maxMissiles) break;
          if (m.dead || m.kind !== 'missile') continue;
          let inRange = true;
          if (this.placed && W.at && this.where) {
            const p = this.where(m);
            inRange = Math.hypot(p[0] - W.at[0], p[2] - W.at[1], p[1] - W.at[2]) <= GRAVITY.range;
          } else if (W.side < 0) {
            inRange = !!this.sides[W.on] && (W.d0 ?? this.d) <= GRAVITY.range;
          } else {
            const S0 = this.sides[W.side], T0 = this.sides[W.on];
            inRange = S0 && T0 && this.away(S0, T0) <= GRAVITY.range;
          }
          if (!inRange) continue;
          m.dead = true; W.bent++;
          this.tell('stopped', m.side, { by: 'gravity', what: 'missile', id: m.id, well: W.id }, 'A gravity well bends the missile away');
        }
      }
      // Pull on ships: only on the mounts that carry nevenite
      for (const T of this.here()) {
        const dist = this.pulls(W, T); if (dist == null) continue;
        const field = W.field || GRAVITY.field;
        const cause = { id: `grav:${W.id}`, by: -1, text: 'torn loose by gravity well' };
        for (const p of T.P) {
          if (!p.ok || p.kind === 'none') continue;
          const nev = nevenOf(p, T.ship, T);
          if (!(nev > 0)) continue;
          const pull = gravityPull(nev, dist, T.on, field);
          if (!(pull > 0)) continue;
          p.hurt = Math.min(1, p.hurt + pull * GRAVITY.tear * (W.force ?? 1) * h);
          if (p.hurt >= 1) this.lose(T, p, cause);
        }
        const hNev = holdNevenOf(T.ship);
        if (hNev > 0 && !T.spilt) {
          const pull = gravityPull(hNev, dist, T.on, field);
          if (pull > 0) {
            const was = T.holdTear || 0;
            T.holdTear = Math.min(1, was + pull * GRAVITY.tear * h);
            if (Math.floor(was * 4) !== Math.floor(T.holdTear * 4)) this.tell('hit', T.k, { part: -1, cause: cause.id, hurt: T.holdTear }, `Nevenite in the hold strains the bulkhead (${Math.round(T.holdTear * 100)}%)`);
            if (T.holdTear >= 1) { T.spilt = hNev; this.tell('hold', T.k, { cause: cause.id, nevenite: hNev }, `The nevenite in the hold of ${T.ship.name} tears out through the hull`); } // told() in play-world.js takes it from the hold
          }
        }
      }
    }
    this.wells = this.wells.filter((w) => w.t1 > t + 1e-9);
  }

  wakeMine(q, S, dist, from, nearPart = -1) {
    q.live = false;
    const at = q.c ? [...q.c] : [q.x || 0, 0, 0];
    this.tell('mine', S.k, { at, own: q.own, act: q.act }, 'A mine wakes');
    const L = mineLaw(q), src = q.by ?? (from >= 0 ? from : (this.mark(S)?.k ?? (S.k === 0 ? 1 : 0)));
    if (q.act === 'pull') {
      const id = ++this.ids;
      this.wells.push({ id, side: -1, on: S.k, t0: this.t, t1: this.t + MINES.pullDuration, bent: 0, at: q.c ? [q.c[0], q.c[2], q.c[1]] : null, d0: dist, field: MINES.pullField, own: q.own, by: q.by });
      this.tell('gravity', src, { id, on: S.k, t1: this.t + MINES.pullDuration, mine: true }, 'A pull mine opens a gravity well');
      return;
    }
    if (q.act === 'tendrils') {
      const m = { id: ++this.ids, side: src, to: S.k, kind: 'tendril', mine: true, from: -1, at: nearPart, t0: this.t, t1: this.t + dist / MINES.tendrilSpeed + MINES.tendrilGrip, c: 0, o: q.c ? [...q.c] : null, goal: null, lead: null };
      this.fly.push(m);
      this.tell('launch', src, { id: m.id, what: 'tendril', from: -1, at: m.at, t1: m.t1, ...(m.o && { o: m.o }), mine: true });
      return;
    }
    for (let i = 0; i < L.flyLike; i++) {
      const m = { id: ++this.ids, side: src, to: S.k, kind: 'missile', mine: true, from: -1, at: nearPart, t0: this.t, t1: this.t + dist / L.flySpeed + L.arm + i * .05, c: 0, o: q.c ? [...q.c] : null, goal: null, lead: null };
      this.fly.push(m);
      this.tell('launch', src, { id: m.id, what: 'missile', from: -1, at: m.at, t1: m.t1, ...(m.o && { o: m.o }), mine: true });
    }
  }

  // the ships that fight beside the ship that laid it have its sign
  safe(q, S) { return q.by != null && !this.hostile(this.sides[q.by], S) || hasMineSign(S.ship, q.own, this.day); }
  gap(q, S) { return S.at && q.c ? Math.hypot(q.c[0] - S.at[0], q.c[1] - (S.y || 0), q.c[2] - S.at[1]) : Math.abs((S.k === 0 ? 0 : this.d) - (q.x ?? q.c?.[0] ?? 0)); } // m from a mine to the middle of a ship
  wakes(q, S, dist, pushing) { return !this.safe(q, S) && mineWakes(q, S, dist, pushing, this.day); }
  stepMines() {
    for (const q of this.mines) {
      if (!q.live || q.legacy) continue;
      for (const S of this.here()) {
        const dist = this.gap(q, S);
        const pushing = !!(S.thrust && S.dv > 0 && this.push(S) > 0);
        if (!this.wakes(q, S, dist, pushing)) continue;
        const nearP = S.P.find((p) => p.ok && p.kind !== 'none')?.i ?? -1;
        this.wakeMine(q, S, dist, 1 - S.k, nearP);
        break;
      }
    }
  }

  stepAnchors(h) {
    const seen = new Set();
    for (const A of this.sides) {
      if (!A.anchored || seen.has(A.k)) continue;
      const B = this.sides[A.anchored.with];
      seen.add(A.k); if (B) seen.add(B.k);
      if (!B || A.end || B.end) { this.unanchor(A, B, 'end'); continue; }
      if ((A.cutAt > 0 && this.t >= A.cutAt) || (B.cutAt > 0 && this.t >= B.cutAt)) { this.unanchor(A, B, 'cut'); continue; }
      let strain = A.anchored.strain || 0;
      for (const [S, O] of [[A, B], [B, A]]) {
        const pushing = !!(S.thrust && S.dv > 0 && this.push(S) > 0);
        if (pushing && S.ship.tonnes > TETHERS.massRatio * O.ship.tonnes) strain += h * 1.15;
        if (pushing && this.t < S.rollEnd) strain += h * 1.5;
      }
      A.anchored.strain = B.anchored.strain = strain;
      if (strain >= TETHERS.breakSecs) this.unanchor(A, B, 'strain');
    }
  }

  stepFighters(h) {
    const accel = FIGHTERS.driveThrust / (FIGHTERS.tonnes * 1000), t = this.t;
    for (const w of this.fighters) {
      if (w.state === 'lost' || w.state === 'dry' || w.state === 'landed') continue;
      const S = this.sides[w.side], F = this.sides[w.on];
      const dist0 = S && F ? this.away(S, F) : 20000;
      const hitFlak = () => {
        if (!F || F.end || w.n <= 0 || t < w.flakAt) return;
        const big = t < F.barrage, guns = big || t >= F.reload ? sum(F.flaks, (p) => (this.runs(F, p) ? p.T.rate * p.share * (1 - p.hurt) : 0)) * F.power * (big ? FLAK.barrage : 1) : 0;
        if (!(guns > .1)) return;
        w.flakAt = t + (big ? FLAK.each / FLAK.barrage : FLAK.each);
        const shots = Math.min(w.n, Math.max(1, Math.round(guns * FLAK.each)));
        const pKill = big ? FIGHTERS.barrageFlak : FIGHTERS.flak;
        for (let i = 0; i < shots && w.n > 0; i++) {
          if (this.r() < pKill) {
            w.n--;
            const pilot = w.pilots.pop();
            if (pilot) { pilot.state = 'dead'; pilot.flying = false; this.tell('crew', w.side, { who: pilot.id, state: 'dead', part: -1, cause: 'flak' }, 'A fighter pilot is lost to flak'); }
            this.tell('flak', F.k, { id: w.id, what: 'fighter' }, 'Flak shoots down a fighter');
          }
        }
        if (w.n <= 0) { w.state = 'lost'; this.tell('fighters_lost', w.side, { id: w.id }, 'Fighter wing destroyed'); }
      };
      const markDry = () => { w.state = 'dry'; for (const m of w.pilots) { m.flying = false; m.state = 'down'; m.wake = Infinity; } w.pilots = []; };
      if (w.state === 'out') {
        if (!F || F.end) { if (w.propellant > w.speed) w.state = 'return'; else markDry(); continue; }
        if (w.speed < FIGHTERS.cruise && w.propellant > 0) {
          const dv = Math.min(accel * h, FIGHTERS.cruise - w.speed, w.propellant);
          w.speed += dv; w.propellant -= dv;
        }
        w.d = Math.max(0, w.d - w.speed * h);
        if (w.d <= FIGHTERS.flakRange) hitFlak();
        if (w.state === 'out' && w.d <= FIGHTERS.passDist) { w.state = 'fight'; w.shotAt = t; }
        continue;
      }
      if (w.state === 'fight') {
        if (!F || F.end) { if (w.propellant > w.speed) w.state = 'return'; else markDry(); continue; }
        hitFlak();
        if (w.state !== 'fight' || w.n <= 0) continue;
        if (t >= w.shotAt) {
          w.shotAt = t + 1.0;
          w.shots--;
          const J = w.n * FIGHTERS.shotJ, cause = { id: `ftr:${w.id}`, by: -1, text: 'fighter guns' };
          if (!this.absorb(F, J, cause)) {
            const targetP = F.P.find((p) => p.ok && (p.kind === 'radiator' || p.kind === 'sensor' || p.kind === 'flak' || p.kind === 'gun')) || F.P.find((p) => p.ok && p.kind !== 'none');
            if (targetP) this.pierce(F, targetP.p, this.los(F, S), J, FIGHTERS.shotDeep, cause, .5);
            this.tell('fighter_hit', F.k, { id: w.id, n: w.n, J }, `${w.n} fighters strafe ${F.ship.name}`);
          } else {
            this.tell('stopped', F.k, { by: 'shield', what: 'fighter', id: w.id, J });
          }
        }
        if (w.shots <= 0) {
          const turn = Math.min(w.propellant, w.speed * 1.5);
          w.propellant -= turn;
          if (w.propellant > 0) w.state = 'return'; else markDry();
        }
        continue;
      }
      if (w.state === 'return') {
        if (w.speed < FIGHTERS.cruise && w.propellant > 0) {
          const dv = Math.min(accel * h, FIGHTERS.cruise - w.speed, w.propellant);
          w.speed += dv; w.propellant -= dv;
        }
        w.d += w.speed * h;
        if (w.d >= dist0) {
          w.propellant = Math.max(0, w.propellant - w.speed);
          if (S && !S.end && this.bayOk(S)) {
            S.fighters += w.n;
            for (const m of w.pilots) m.flying = false;
            w.pilots = [];
            w.state = 'landed';
            this.tell('fighters_return', S.k, { id: w.id, n: w.n }, `${w.n} fighters return to bay`);
          } else {
            markDry();
          }
        }
      }
    }
  }

  tick() {
    const h = TICK, end = this.t + h; for (const S of this.here()) while (S.orders.length && S.orders[0].t <= this.t + 1e-9) this.obey(S, S.orders.shift());
    for (const S of this.here()) this.engine(S, h); for (const S of this.here()) this.flak(S, h);
    if (!this.placed && this.mines.length && (this.n || 0) % 2 === 0) this.stepMines();
    if (this.wells.length) this.stepWells(h);
    if (this.sides.some((S) => S.anchored)) this.stepAnchors(h);
    if (this.fighters.length) this.stepFighters(h);
    if (this.fly.length) { const due = this.fly.filter((m) => m.dead || m.t1 <= end); if (due.length) { this.fly = this.fly.filter((m) => !m.dead && m.t1 > end); const t = this.t; for (const m of due.filter((q) => !q.dead).sort((a, b) => a.t1 - b.t1 || a.id - b.id)) { this.t = m.t1; this.land(m); } this.t = t; } } // swept: a slug lands at its own time, not at the end of a step
    for (const S of this.here()) if (S.thrust && S.dv > 0) this.drift = clamp(this.drift + S.thrust * this.push(S) * h, -2000, 2000);
    this.t = end; this.d += this.drift * h; const anc = this.anchoredPair(this.sides[0], this.sides[1]), floor = anc ? TETHERS.minDist : 3000; if (this.d < floor) { this.d = floor; this.drift = Math.max(0, this.drift); } if (anc && !this.placed && this.d > (this.sides[0].anchored.len || TETHERS.range)) { this.d = this.sides[0].anchored.len || TETHERS.range; this.drift = Math.min(0, this.drift); } this.n = (this.n || 0) + 1;
    for (const S of this.here()) { const say = S.say ??= this.crewSay(S); if (this.n % 5 === 0) this.link(S); if (this.n % 5 === 0) live(S.crew, end, h * 5, { jobs: S.jobs.filter((p) => p.ok).concat(this.mend(S, h * 5)), shelter: S.shelter, citadel: S.ship.citadel }, say); if (S.party.n > 0 && end > S.party.at) { if (S.only) this.lock(S, end); const x = brawl(S.crew, S.party, end, h, S.sealed, this.r, { id: 'boarding', text: 'fighting on board' }, say, this.laws.crew ? (m) => pace(m, this.fever(S)) : undefined); const up = S.crew.filter(able).length; if (S.party.caught > (S.party.told || 0)) { S.caught = (S.caught || 0) + S.party.caught - (S.party.told || 0); S.party.told = S.party.caught; this.tell('captive', S.k, { n: S.caught }, `${S.caught} of the crew ${S.caught > 1 ? 'are' : 'is'} taken alive`); } if (x === 'taken') { const own = this.keeps(S); this.beat(S, own ? 'capture' : 'crew', own ? `${S.ship.name} is taken` : `${S.ship.name} is out of the fight: its machines are down, and every door is shut`, S.party.by); } else if (x === 'fight' && !S.only && S.party.dead < 1 && end > S.party.at + 3 && S.party.n > up * (YIELD[S.ship.fleet] ?? 2)) this.beat(S, 'capture', `${S.ship.name} gives up: ${Math.round(S.party.n)} boarders against ${up}`, S.party.by); else if (x === 'lost') { const next = S.queue?.shift(); if (next) { S.party = { ...next, at: end + next.wait, lock: end + next.wait + LOCK }; this.tell('aboard', S.k, { lost: true, next: next.by }, 'The boarders are beaten; another group enters'); } else { S.party = { n: 0 }; this.tell('aboard', S.k, { lost: true }, 'The boarders are beaten'); } } } if (S.leech.length) this.leeches(S, h); if (S.home.length) this.hoard(S); if (S.sim) this.hull(S); }
    for (const S of this.here()) this.running(S, h); if (this.t >= (this.turns + 1) * this.secs - TICK / 2) for (const S of this.here()) { if (this.over || S.end) continue; if (S.lastStrike && !S.lastStrike.done && this.turns > S.lastStrike.warnTurn) this.runLastStrike(S); } if (this.n % 5 === 0) { if (this.laws.spill) spill.step(this); for (const S of this.here()) this.leave(S); this.judge(); if (this.record) this.frames.push(this.frame()); }
  }
  // what the ship brings from before. A part can have worn: 0 whole to 1 destroyed. ship.ammo { missiles, slugs }: pieces that are loaded, no number = full. S.slugs: what is left; only a given number can end
  worn(S) { const A = S.ship.ammo || {}, cells = S.P.filter((p) => p.stock > 0 && !(p.worn >= 1)); if (A.missiles != null) { let n = Math.max(0, Math.round(A.missiles)); const all = sum(cells, (p) => p.stock); cells.forEach((p, i) => { const k = i === cells.length - 1 ? n : Math.round(Math.min(n, A.missiles * p.stock / Math.max(1, all))), q = Math.min(p.stock, k); n -= q; p.stock = q; }); }
    S.few = A.slugs != null; S.slugs = A.slugs ?? SLUGS * S.P.filter((p) => p.arm === 'rail' && p.ok).length; let n = 0; for (const p of S.P) { if (!p.worn || p.kind === 'none') continue; n++; p.hurt = p.told = p.seen0 = Math.min(1, p.worn); if (p.worn < 1) continue; if (p.kind === 'battery') S.batt -= S.batt * p.T.hold * p.share / Math.max(1e-9, sum(S.batts.filter((q) => q.ok), (q) => q.T.hold * q.share)); p.ok = false; p.spilt = true; /* it opened before this fight */ p.cap = p.stock = 0; } if (n) S.on = S.shields.some((p) => p.ok); }
  // those who stand at a hurt part repair it. Gives the parts that wait for a hand; half of the reserve stays in the citadel, for stations and boarders
  mend(S, dt) { if (!this.laws.crew || this.exact) return []; const l = []; for (const p of S.P) { if (!p.ok || p.kind === 'none') continue; if (p.hurt > (p.seen0 ?? 0) + 1e-9) p.calm = this.t + WORK.calm; if (p.hurt > WORK.keep && this.t >= (p.calm || 0)) { const n = S.crew.filter((m) => m.at === p.i && !m.go && able(m)); if (n.length) { p.hurt = Math.max(WORK.keep, p.hurt - WORK.mend * dt * sum(n.slice(0, 2), (m) => pace(m, this.fever(S)))); if (p.told) p.told = Math.min(p.told, p.hurt); } else if (p.hurt > .2) l.push(p); } p.seen0 = p.hurt; } const spare = S.crew.filter((m) => m.at < 0 && !m.go && able(m)).length; S.spare ??= spare; return l.slice(0, Math.max(0, spare - Math.ceil(S.spare / 2))); }
  // each relay carries an equal share of the stations, the nearest ones and guns first, and of the reserve. The bodies at the mind core need none, because the mind is there
  link(S) { if (!S.relays.length || !this.laws.relay) return; const runs = S.relays.map((p) => p.ok && p.stun <= this.t), core = new Set(S.bridges.map((p) => p.i)); if (!S.lines) { const seat = [...new Set(S.crew.map((m) => m.job).filter((i) => i >= 0 && !core.has(i)))]; const most = Math.ceil(seat.length / S.relays.length), n0 = S.relays.map(() => 0); seat.sort((a, b) => (S.P[b].arm ? S.P[b].mw : 0) - (S.P[a].arm ? S.P[a].mw : 0)); S.lines = new Map(seat.map((i) => { const k = near(S.relays, S.P[i].p, (q, n) => n0[n] < most); n0[k]++; return [i, k]; })); let n = 0; for (const m of S.crew) if (m.job < 0) m.line = n++ % S.relays.length; S.taken = S.relays.map(() => -1e9); }
    const of = (m) => (core.has(m.job) ? -1 : S.lines.get(m.job) ?? m.line); for (const [k, up] of runs.entries()) { if (!up) { S.taken[k] = -1e9; continue; } if (runs.every(Boolean)) { S.taken[k] = this.t; continue; } if (S.taken[k] < 0) S.taken[k] = this.t; if (this.t - S.taken[k] < RELAY.take) continue; const lost = [...S.lines].find(([i, r]) => !runs[r] && S.P[i].ok); if (lost) { S.lines.set(lost[0], k); S.taken[k] = this.t; } }
    let off = 0; for (const m of S.crew) { const r = of(m); m.cut = r >= 0 && !runs[r]; if (m.cut) off++; } if (off !== (S.off || 0)) this.tell('relay', S.k, { off }, off ? `${off} bodies stand still: no relay carries their mind` : 'All bodies move again'); S.off = off; }
  leeches(S, h) { for (const c of S.leech) if (c.takes != null && c.end <= this.t) { const q = S.P[c.at], A = this.sides[c.takes]; if (!q.ok) continue; const cause = { id: c.id, by: -1, text: 'cut off and carried away' }; S.ruin = []; this.lose(S, q, cause); if (S.sim && S.ruin.length) S.sim.strike({ from: q.p, dir: [0, 1, 0], depth: q.r }, 1e6, S.ruin); S.ruin = null; wound(S.crew, q.i, .1, false, this.r, cause, S.say); A.home.push({ part: q.i, name: q.name, t: this.t + podTime(this.away(S, A)) }); } S.leech = S.leech.filter((c) => c.end > this.t); for (const c of S.leech) { if (c.takes != null) continue; const q = c.at >= 0 && S.P[c.at].ok ? S.P[c.at] : S.P.find((p) => p.ok && p.kind !== 'none'); if (!q) continue; const was = q.hurt, cause = { id: c.id, by: -1, text: 'a cutter on the hull' }; q.hurt = Math.min(1, q.hurt + CUTTER.rate * h * 1e5 / q.kg); if (Math.floor(was * 4) !== Math.floor(q.hurt * 4)) this.tell('hit', S.k, { part: q.i, cause: c.id, hurt: q.hurt }, `${q.name} hit (${Math.round(q.hurt * 100)}% damage): ${cause.text}`); if (q.hurt >= 1) { S.ruin = []; this.lose(S, q, cause); if (S.sim && S.ruin.length) S.sim.strike({ from: q.p, dir: [0, 1, 0], depth: q.r }, 1e6, S.ruin); S.ruin = null; } } }
  // boarders on a ship that only machines run: do they hold its bridge before the doors shut? A mind of The Congress needs no bridge, it enters the machines
  lock(S, end) { const P = S.party; if (P.holds || S.locked || P.takes === 'machine') return; const led = this.led(S), sleeps = S.crew.some((m) => m.state === 'down' && m.wake !== Infinity && S.bridges.some((p) => p.i === m.at)); P.led ??= led || sleeps; const works = S.bridges.filter((p) => p.ok); if (end > P.lock || !P.led || !works.length) { /* nobody can hold a bridge that is destroyed */ S.locked = true; this.tell('lock', S.k, {}, 'The machines shut every door: nobody takes this ship'); } else if (!led && !sleeps && works.some((p) => Math.abs(p.p[0] - P.x) < P.far / 2)) P.holds = true; }
  keeps(S) { return !S.only || S.party.takes === 'machine' || !!S.party.holds && S.bridges.some((p) => p.ok); }
  // the craft that carry a part come home
  hoard(S) { for (const c of S.home) if (c.t <= this.t) { S.loot.push(c.part); this.tell('loot', S.k, { part: c.part }, `${S.ship.name} has it on board: ${c.name}`); } S.home = S.home.filter((c) => c.t > this.t); }
  // has it what it came for? With no craft left and nothing on the way, one part is enough
  rich(S) { return this.laws.spill && spill.full(this, S) || S.board.craft === 'miner' && S.loot.length > 0 && (S.loot.length >= (S.board.want ?? MINER.want) || !S.pods && !S.home.length && !this.fly.some((m) => m.kind === 'miner' && m.side === S.k) && !this.sides.some((F) => F.leech.some((c) => c.takes === S.k))); }
  escape(S, text) { if (this.over) return; const rich = this.rich(S), fed = rich && S.board.craft !== 'miner'; this.beat(S, fed ? 'fed' : rich ? 'robbed' : 'leaves', fed ? `${S.ship.name} has enough. It is gone, with people of ${this.mark(S).ship.name} alive on board` : rich ? `${S.ship.name} is gone, with ${S.loot.length} part${S.loot.length > 1 ? 's' : ''} of ${this.mark(S).ship.name}` : text, rich ? S.k : undefined); if (this.over) this.over.gone = S.k; }
  // the hull model runs only while something in it can happen
  hull(S) {
    const s = S.sim; if (this.n % 5 === 0) s.people(folk(S.crew)); if (!s.hits || (!s.busy && s.quiet > 3)) { s.t += TICK; return; } const said = s.log.length; for (let i = 0; i < SUB; i++) s.step(); if (s.log.length > said) for (const e of s.log.slice(said)) this.tell('ship', S.k, { of: e.kind }, `${e.text}`);
    const why = s.log.findLast((e) => e.kind === 'blast' || e.kind === 'reactor' || e.kind === 'part')?.text || 'fire'; for (const p of S.P) { if (!p.ok || !p.sim) continue; const u = s.units[p.sim[0]], m = u.mods[p.sim[1]], o = u.own[m.cell], adrift = o >= 0 && s.chunks[o].body !== s.main; if (m.out || o < 0 || adrift) { const c = { id: 'hull', text: adrift ? `${u.name} broke away` : `${why[0].toLowerCase()}${why.slice(1)}` }; this.lose(S, p, c); wound(S.crew, p.i, adrift ? .3 : 1, false, this.r, c, this.crewSay(S)); } }
  }
  // what the crew knows about its own ship, as one number, with the words for it
  mood(S) {
    const l = [], put = (x, w) => { if (x > .05) l.push([x, w]); }, n = count(S.crew), lost = S.crew.filter((m) => m.out && m.out.is !== 'saved' && m.state === 'down').length /* who is outside or taken counts as lost */, all = S.crew.length || 1, power = S.reactors.some((p) => this.runs(S, p)), store = sum(S.P, (p) => (p.kind === 'battery' ? p.T.hold * p.share : 0)) * MJ;
    if (!power) put(LEAVE.dark, 'no reactor'); if (!power && S.batt < store * .1) put(LEAVE.flat, 'the batteries are low'); put(LEAVE.air * this.torn(S), 'air is lost'); put(LEAVE.people * (n.dead + (n.down - lost) * LEAVE.wait + lost) / all, 'too many dead and hurt');
    if (!this.armed(S)) put(LEAVE.arms, 'no weapon'); if (S.drives.length && !S.drives.some((p) => this.runs(S, p))) put(LEAVE.engine, 'no engine'); if (S.sim?.reactor.state === 'unstable') put(LEAVE.danger, 'the reactor is not stable'); return { sum: sum(l, (x) => x[0]), why: l.sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1]).join(', ') };
  }
  torn(S) { if (!S.sim) return 0; if (this.t < S.tornAt) return S.tornIs; S.tornAt = this.t + 2; let bad = 0, n = 0; for (const u of S.sim.units) if (u.crew) for (let i = 0; i < u.n; i++) { n++; const o = u.own[i]; if (o < 0 || u.dmg[i] > .5 || S.sim.chunks[o].body !== S.sim.main) bad++; } return S.tornIs = n ? bad / n : 0; } // looked at every 2 s: share of the crewed hull that is open or gone
  leave(S) { if (S.gone || S.ship.fleet === 'xft' || !S.crew.some(able)) return; const m = this.mood(S); if (m.sum < S.nerve) { S.doubt = 0; return; } S.doubt = (S.doubt || 0) + .5; if (S.doubt < LEAVE.stay) return; S.gone = true; S.sim?.abandon(); this.tell('leave', S.k, { mood: m.sum }, `The captain gives the ship up: ${m.why}`); }
  finish(winner, how, text) { if (!this.over) { this.over = { winner, how, t: this.t, turn: this.turns }; this.tell('over', winner ?? -1, { how }, text); } }
  // a ship without weapons is beaten, but the winner may want more: the ship itself (boarders are left), or everybody dead
  more(k) { const S = this.sides[k], F = this.sides[1 - k]; return S.wants === 'kill' ? this.armed(S) : S.wants === 'ship' && S.pods > 0 || F.party.n > 0 || this.fly.some((m) => (m.kind === 'pod' || m.kind === 'ram') && m.side === k); } // boarders on the way keep the fight open, whoever sent them
  // the one rule for a ship without a working weapon. While it can move and somebody on board can act it is not lost: it can run, ram or repair a gun
  lame(S) { return !this.armed(S) && !this.moves(S); }
  moves(S) { return S.dv > 0 && S.drives.some((p) => p.ok) && (S.batt > 0 || S.reactors.some((p) => p.ok)) && S.crew.some(able); } // as armed(): a drive that sleeps after a pulse, or whose hand is on the way, still counts
  // nobody has a weapon and nobody wants to board: the ships part, and no one is lost
  quiet(l) { return l.every((S) => !this.armed(S) && !S.gone && S.crew.some(able)) && !l.some((S) => S.party.n > 0 || S.wants === 'ship' && S.pods > 0) && !this.fly.length; }
  judge() { if (this.over) return; const out = this.sides.map((S) => (S.gone ? ((S.party.n > 0 ? this.keeps(S) : !S.only || this.sides[1 - S.k].board.takes === 'machine') && (S.party.n > 0 || this.sides[1 - S.k].wants === 'ship' && (this.sides[1 - S.k].pods > 0 || this.fly.some((m) => (m.kind === 'pod' || m.kind === 'ram') && m.side !== S.k))) ? 'capture' : 'abandoned') : /* an empty ship belongs to the boarders who are in it or can still come */ !S.crew.some(able) ? 'crew' : this.lame(S) ? 'arms' : '')); if (out[0] && out[1]) this.finish(null, 'both', 'Both ships are out of the fight'); else for (const k of [0, 1]) if (out[k] && !(out[k] === 'arms' && this.more(1 - k)) && !(out[k] === 'crew' && (this.sides[k].party.n > 0 || this.fly.some((m) => (m.kind === 'pod' || m.kind === 'ram') && m.side !== k)))) this.finish(1 - k, out[k], `${this.sides[k].ship.name} is out of the fight: ${{ abandoned: 'the crew leaves', capture: 'the crew leaves, and the boarders have the ship', crew: 'nobody on board can act', arms: 'no weapon works' }[out[k]]}`); if (!this.over && this.quiet(this.sides)) this.finish(null, 'quiet', 'No ship has a weapon that works. They part'); }

  // a side that cannot fill the shield of the other any more, and has no missiles, cannot win. When both are there, the fight ends, and the stronger one keeps the field. After LONG turns the ships have passed each other
  hopeless(k) { const S = this.sides[k], F = this.sides[1 - k]; return !(S.wants === 'ship' && S.pods > 0) && !S.P.some((p) => p.stock) && power(S) * MJ < this.cool(F) && F.shields.some((p) => p.ok) && !this.fly.some((m) => m.side === k && !HELPS.has(m.kind)) && !F.party.n; }
  // each second of running counts. A ship without a drive or a Folder engine does not get nearer to its jump
  running(S, h) { if (!S.flee || this.over) return; const no = this.stuck(S); if (no) { S.flee = 0; this.tell('order', S.k, { do: 'stay' }, `The ship cannot jump: ${no}`); return; } if (!this.runsFree(S)) return; S.ran += h * this.loads(S); if (S.ran >= this.leaves(S)) this.escape(S, `${S.ship.name} jumps away`); }
  field() { if (this.over || this.turns < 3) return; for (const S of this.sides) { S.full0 ??= power({ P: S.P.map((p) => ({ ...p, ok: p.kind !== 'none', hurt: 0 })) }); if (S.leaves && power(S) < S.full0 * S.leaves) return this.escape(S, `${S.ship.name} breaks off and leaves`); } for (const S of this.sides) { S.vain = this.hopeless(S.k) && !this.hopeless(1 - S.k) ? (S.vain || 0) + 1 : 0; const F = this.sides[1 - S.k], held = S.party.n > 0 || this.fly.some((m) => m.side === F.k && (m.kind === 'pod' || m.kind === 'ram')) || F.wants === 'ship' && F.pods > 0 && this.push(F) > 0; if (S.quits && S.vain >= 3 && !held) return this.finish(1 - S.k, 'breaks off', `${S.ship.name} breaks off: its guns cannot fill the other shield`); } /* one side alone without hope: a planned captain leaves after three turns, a player decides alone. held: nobody gets away from a hunter that has its engine and its boarders */ const long = this.turns >= this.long && (!this.sides.some((S) => S.party.n > 0) || this.turns >= this.long + 6), h = [long || this.hopeless(0), long || this.hopeless(1)], w = this.sides.map((S) => sum(S.guns, (p) => (this.runs(S, p) ? power({ P: [p] }) : 0))), text = (k) => `${this.sides[k].ship.name} breaks off: ${long ? 'the ships have passed each other' : 'its guns cannot fill the other shield'}`; if (h[0] && h[1]) { const k = w[0] > w[1] * 1.5 ? 0 : w[1] > w[0] * 1.5 ? 1 : null; this.finish(k, 'breaks off', k == null ? 'Both ships break off' : text(1 - k)); } }

  turn(orders = [[], []]) { const from = this.log.length, t0 = this.t; this.frames = []; for (const S of this.here()) this.take(S.k, orders[S.k]); if (this.record) this.frames.push(this.frame()); const n = Math.round(this.secs / TICK); for (let i = 0; i < n && !this.over; i++) this.tick(); this.turns++; this.field(); return { t0, t1: this.t, events: this.log.slice(from), frames: this.frames, over: this.over, state: this.state() }; }
  // what a film needs twice a second: everything between two frames is in the events
  frame() { return { t: r1(this.t), d: Math.round(this.d), s: this.sides.map((S) => ({ yaw: S.yaw, roll: S.roll, on: S.on, fill: S.Q / Math.max(1, this.cap(S)), T: Math.round(S.T), hot: S.hot, batt: S.batt, parts: S.P.map((p) => (p.ok ? (p.stun > this.t ? -1 : Math.round(p.hurt * 100) / 100) : 1)), charge: S.P.filter((p) => p.need).map((p) => Math.round(p.cap / p.need * 100) / 100), crew: S.crew.map((m) => m.state[0] + m.state[1]).join(''), stock: sum(S.P, (p) => p.stock) })) }; }
  state() { return { t: this.t, turn: this.turns, d: this.d, over: this.over, sides: this.sides.map((S) => ({ name: S.ship.name, parts: S.P.filter((p) => p.kind !== 'none').map((p) => ({ i: p.i, name: p.name, kind: p.kind, ok: p.ok, hurt: p.hurt, runs: this.runs(S, p) })), whole: sum(S.P, (p) => (p.ok && p.kind !== 'none' ? 1 : 0)) / sum(S.P, (p) => (p.kind !== 'none' ? 1 : 0)), crew: count(S.crew), shield: { on: S.on, fill: S.Q / Math.max(1, this.cap(S)) }, T: S.T, batt: S.batt, stock: sum(S.P, (p) => p.stock), hull: S.sim ? S.sim.main.m / S.sim.whole : 1 })) }; }
}
export const HELPS = new Set(['slug', 'plasma', 'anchor', 'rock']); // what flies and gives a captain without other weapons no hope
export const power = (S) => sum(S.P, (p) => (p.ok && ARMS.has(p.arm) ? (p.shot ? p.shot.J / p.shot.sec / MJ : p.light) * (1 - p.hurt) : 0)); // MW that still reach the enemy

// ---- what one side can see. Launches, a shield that glows and guns that turn are plain to see. The rest depends on the sensor and on the pilot. plan: the orders of the other side, of which only a part leaks out
// one noise for each turn: to look twice shows the same, so nobody can take a mean
// a thing that breaks a known law: a part of the Xenoforms, or made from one
export const alien = (p, fleet) => fleet === 'xft' || !!p.T?.breaks || p.part === 'scales';
// an advanced part. The Folder engine is one too, but every ship has it, so it is nothing special
export const special = (p) => p.T?.tier === 'advanced' && p.kind !== 'folder';
// what No More Beyond calls interesting (the Administrator, 2026-12-23): Xenoform technology, a special module (advanced tier, with nevenite in it), special crew (ship.notable), and the rare ships: Xenoforms, ASI, The Congress and the Reach
const RARE = new Set(['xft', 'asi', 'cng', 'mma']);
export const worth = (foe) => RARE.has(foe.fleet) || foe.notable || foe.parts.some((p) => p.ok && (p.alien || p.special));
// when a faction dares to board. v: what it sees, left: people who can still act, n: how many it calls few. flak: share of the other flak that is out, guns: share of the other guns that still works
export const DARES = {
  calm: (v, q) => q.left <= q.n || q.quiet && q.flak >= .5,                                       // the old rule: few people are left, or silent guns and half of the flak out
  safe: (v, q) => q.left <= q.n || q.quiet && q.flak >= .25 || q.flak >= .5 || !v.foe.bridge && q.guns < .92,   // the Union: it waits until its people arrive alive, or nobody leads the other ship and some of its guns are out
  chance: (v, q) => q.left <= q.n || q.quiet || q.flak >= .25 || v.foe.hot || !v.foe.bridge || v.foe.shield.stun > 10, // the Federation: one sign of weakness is enough
  worth: (v, q) => worth(v.foe) && DARES.safe(v, q),
  bridge: (v) => !v.foe.bridge || v.foe.only,                                                       // The Congress: nobody leads the ship any more, or it is a drone: only machines run it
  part: (v) => v.d < MINER.near,                                                                    // a craft that only wants a part comes in an open window, from close by: a short flight ends before the shield is back
};
export function look(b, k, plan = null, F = b.mark(b.sides[k])) { // F: the ship that it looks at
  const S = b.sides[k], r = dice(b.seed * 6151 + b.turns * 389 + k * 97 + 11 + (b.many ? F.k * 7919 : 0)), w = b.wit(S), eye0 = S.scan >= b.turns && S.sensors.some((p) => b.runs(S, p)) ? 1.2 : !S.sensors.length ? .85 : S.sensors.some((p) => b.runs(S, p)) ? .9 : .2, eye = S.jamEnd > b.t ? .15 : b.jammed(S, F) ? eye0 * .4 : eye0, q = Math.min(1, eye * (.6 + .4 * w)), fog = (x, e) => clamp(x + (r() - .5) * 2 * e * (1 - q), 0, 1.5), full = sum(F.shields, (p) => (p.ok ? p.T.store * p.share * (1 - p.hurt) : 0)) * MJ;
  const missiles = b.fly.filter((m) => m.to === k && m.kind !== 'slug').map((m) => ({ kind: m.kind, eta: m.t1 - b.t })).sort((a, c) => a.eta - c.eta), leaks = (plan || []).filter(() => r() < .25 + .5 * q).map((o) => ({ do: o.do, arm: o.arm, n: o.n && Math.round(o.n * (.8 + .4 * r())), t: clamp((o.t || 0) + (r() - .5) * 3 * (1 - q), 0, 10) }));
  const way = b.los(F, S), clear = (p) => { let l = null; for (const x of b.line(F, p.p, way)) if (x.q.ok || x.box) { l = x; break; } return !l || l.q === p; }; // a part behind another part cannot be hit until one of the ships turns
  return { k, on: F.k, bare: !b.armed(S) && !(F.party.n > 0) && !b.fly.some((m) => (m.kind === 'pod' || m.kind === 'ram') && m.side === k) /* no weapon, and no people of it in the other ship or on the way there: time to run */, d: b.away(S, F), drift: -b.closing(S, F), c: b.closing(S, F), push: b.push(S), t: b.t, turn: b.turns, q, missiles, leaks, own: S, out: spill.outside(b, k), wells: b.wells.filter((W) => W.t1 > b.t).length, pulled: b.wells.some((W) => W.t1 > b.t && b.pulls(W, S) != null) || b.foes(S).some((E) => E.gravity > 0 && b.away(S, E) <= GRAVITY.range * (S.folderOff ? 1.15 : 1)) /* a well pulls it, or one can */, mines: b.mines.filter((m) => m.live && !b.safe(m, S)).length, mineNear: b.mines.some((m) => m.live && !b.safe(m, S) && b.gap(m, S) <= MINES.near), anchored: !!S.anchored, jamming: S.jamEnd > b.t, fighters: S.fighters || 0, fightersOut: b.fighters.filter((w) => w.side === k && (w.state === 'out' || w.state === 'fight' || w.state === 'return')).reduce((a, w) => a + w.n, 0), fightersIn: b.fighters.filter((w) => w.on === k && (w.state === 'out' || w.state === 'fight')).reduce((a, w) => a + w.n, 0), fightersNear: b.fighters.some((w) => w.on === k && (w.state === 'out' || w.state === 'fight') && w.d <= FIGHTERS.flakRange), foe: { fleet: F.ship.fleet, name: F.ship.name, tonnes: F.ship.tonnes, lastStrike: F.lastStrike && !F.lastStrike.done ? F.lastStrike.mode : null, gravity: F.gravity || 0, mines: F.mines || 0, tethers: F.tethers || 0, anchored: !!F.anchored, sits: b.sits(F), jammer: F.jammer || 0, jamming: F.jamEnd > b.t, fighters: F.fighters || 0, plasma: F.plasma || 0, rocks: F.rocks || 0, only: F.only, notable: F.crew.some((m) => m.notable && m.state !== 'dead'), flees: F.flee > 0 ? { bare: b.leaves(F) - b.bares(F) - F.ran, jump: b.leaves(F) - F.ran } : null, soft: F.crew.some(soft), trips: F.crew.some(trips), parts: F.P.filter((p) => p.kind !== 'none').map((p) => ({ i: p.i, kind: p.kind, arm: p.arm, name: p.name, p: p.p, seats: p.seats, run: p.run, open: p.ok && clear(p), plate: p.plate?.t || 0, mw: p.shot ? p.shot.J / p.shot.sec / MJ : p.light, kg: p.kg, ok: p.ok, hurt: Math.round(fog(p.hurt, .4) * 5) / 5, alien: alien(p, F.ship.fleet), special: special(p), people: q > .5 ? F.crew.filter((m) => m.at === p.i && able(m)).length : null })), joints: (F.joints || []).map((j) => ({ j: j.j, unit: j.unit, name: j.name, hold: j.hold, p: j.p, r: j.r, ok: j.ok, hurt: Math.round(j.hurt * 5) / 5, parts: j.parts, cans: j.cans })), bridge: F.bridges.some((p) => b.runs(F, p)), citadel: q > .5 ? F.crew.filter((m) => m.at < 0 && able(m)).length : null,
    shield: { has: full > 0, on: F.on, cap: full, Q: F.shields.length ? fog(F.Q / Math.max(1, full), .3) * full : 0, cool: sum(F.shields, (p) => (p.ok ? p.T.cool * p.share * (1 - p.hurt) : 0)) * MJ * b.rad(F), broke: F.why === 'full', stun: F.shields.some((p) => p.ok) ? Math.max(0, F.on ? 0 : F.held - b.t, Math.min(...F.shields.filter((p) => p.ok).map((p) => p.stun)) - b.t) : 0 }, hot: F.hot, wide: F.wide, flak: { barrage: Math.max(0, F.barrage - b.t), silent: Math.max(0, F.reload - Math.max(b.t, F.barrage)) } } }; // flak: seconds that its barrage still runs, and seconds of silence after it. A wall of muzzle flashes is plain to see
}
const wantLastStrike = (v) => {
  const S = v.own;
  if (S.ship.fleet !== 'asi' || S.lastStrike || S.flee || !(S.full0 > 0)) return null;
  if (power(S) > S.full0 * LAST_STRIKE.weakArms || S.P.some((p) => p.stock > 0)) return null;
  if ((v.foe.tonnes || 0) < S.ship.tonnes * LAST_STRIKE.worthMass) return null;
  if (v.d <= LAST_STRIKE.blowRange && S.reactors.some((p) => p.ok)) return 'blow';
  if (v.d <= LAST_STRIKE.ramRange && v.push > 0 && S.dv > 0) return 'ram';
  return null;
};
// when the shield of the other ship will be off, if my guns do what I plan: [[from, to], ...] in seconds from now. watts: what arrives
export function windows(v, watts, wait = 0) { const s = v.foe.shield, l = []; if (!s.has) return [[0, 1e9]]; let Q = s.Q, on = s.on, from = on ? null : 0; for (let t = 0; t < 90; t += .5) { Q = Math.max(0, Q + ((on && t > wait ? watts : 0) - s.cool) * .5); if (on && Q >= s.cap) { on = false; from = t; } else if (!on && Q <= SHIELD.back * s.cap && t >= (s.stun || 0)) { on = true; if (from != null) l.push([from, t]); from = null; } } if (from != null) l.push([from, 1e9]); return l; }
// ---- the weapons of weapons.js: one use and one answer, the same for plan() and auto()
// foe: the parts that still work. in0: the missiles that come
function strike7(v, foe, in0) {
  const S = v.own, on = v.on != null && { on: v.on }, l = [], full = S.P.some((p) => p.ok && p.stock > 0), ready = (n, next, far) => n > 0 && v.t >= (next || 0) && v.d <= far, bare = !v.foe.shield.on, say = (what, o) => l.push({ t: 0, do: what, ...o });
  if (ready(S.gravity, S.gravNext, GRAVITY.range) && !(v.wells > 0) && (in0.length >= 2 || !full && !v.mine.some((m) => m.kind === 'missile') && foe.some((p) => p.kind === 'folder' || p.kind === 'reactor'))) say('gravity', on);
  if (ready(S.mines, S.mineNext, MINES.reach + Math.max(0, v.c) * 10)) say('mine', { act: S.mineAct === 'pull' && in0.length < 2 && full ? 'fly' : S.mineAct, ...on }); // a well bends the missiles of both sides: a captain with full cells opens none
  if (ready(S.tethers, S.tetherNext, TETHERS.range) && !S.anchored && !S.flee && bare && (v.d <= TETHERS.speed * TETHERS.sure || !foe.some((p) => p.kind === 'shield'))) say('tether', on); // the cable must arrive before the other captain can raise the shield
  if (ready(S.jammer, S.jamNext, JAMMING.range) && v.d > JAMMING.burnThrough && (in0.length >= 2 || !S.on)) say('jam');
  if (ready(S.fighters, S.fighterNext, FIGHTERS.range) && !(v.foe.flak?.barrage > 0)) say('fighters', on);
  if (ready(S.plasma, S.plasmaNext, PLASMA.range) && bare) say('plasma', on);
  if (ready(S.rocks, S.rockNext, ROCKS.range) && v.foe.sits) say('rock', on);
  return l;
}
// say: takes an order. go: changes the drive. Y: the plan. out: it wants to leave. A ship that flees keeps its drive and its Folder engine
function answer7(v, say, go, Y = {}, out = false) {
  const S = v.own, foe = v.foe, free = !S.flee && S.dv > 0;
  if (v.missiles.some((m) => m.kind === 'rock') && S.guns.some((p) => p.arm === 'rail' && p.ok)) say({ t: 0, do: 'break_rock' });
  if (foe.plasma > 0 && v.d <= PLASMA.range && !S.on) { /* a shield stops it. Without one: sand, and without sand more distance */ if (S.sands > 0) { if (!(S.sand > v.t)) say({ t: 0, do: 'sand' }); } else if (free) go(!S.hot && S.T < S.T0 + (S.Tmax - S.T0) * .55 && v.c > -80 ? 1 : 0); }
  else if (S.thrust === 1 && foe.plasma > 0 && !Y.away && !S.flee) go(0);
  if (foe.jamming && v.d > JAMMING.burnThrough) { if (free) go(v.c < 300 ? -1 : 0); } else if (S.thrust === -1 && v.d <= JAMMING.burnThrough && !Y.near && !S.flee) go(0);
  if (S.anchored && S.anchored.by !== S.k) /* who threw the cables keeps them */ { if (!(S.cutAt > 0) && (S.guns.some((p) => (p.arm === 'laser' || p.arm === 'lance') && p.ok) || S.flaks.some((p) => p.ok))) say({ t: 0, do: 'cut_cables' }); else { say({ t: 0, do: 'burn', way: 1 }); say({ t: 0, do: 'roll', dur: 10 }); } }
  if (S.folderOff) { if (out || !v.pulled) say({ t: 0, do: 'folder', on: true }); } else if (v.pulled && !out && !S.flee && S.P.some((p) => p.kind === 'folder' && p.ok)) say({ t: 0, do: 'folder', on: false });
}
// the order to run, over the orders l of a crew: nothing that stops the escape. An engine that is off starts again, and until it can jump the ship fights
const STAYS = new Set(['fire', 'missiles', 'board', 'take', 'last', 'go', 'cut', 'smash' /* a new place would stop the escape */, 'burn', 'tether']);
export function running(b, S, l) {
  const rest = l.filter((o) => o.do !== 'folder'); if (S.folderOff || S.folderUp > b.t) return [...(S.folderOff ? [{ t: 0, do: 'folder', on: true }] : []), ...rest];
  return b.stuck(S) ? l : [...(S.flee ? [] : [{ t: 0, do: 'flee' }]), ...rest.filter((o) => !STAYS.has(o.do))];
}
// ---- the plans that the enemy (and a test) can make. Each gives orders of the same kind as those of a player
export const STYLES = {
  atonce: { missiles: 'first', rail: 'arms', laser: 'arms' },               // everything lands in the same second
  now: { missiles: 'first', now: true, rail: 'arms', laser: 'arms' },             // everything as soon as it can fire, with no thought: the fair measure of what timing is worth
  stagger: { missiles: 'window', rail: 'arms', laser: 'arms' },             // guns fill the shield, missiles land when it is off
  shed: { missiles: 'window', rail: 'arms', laser: 'arms', shed: true },    // the same, and it drops its own shield early, so the other side finds no window
  feint: { missiles: 'feint', rail: 'arms', laser: 'arms', shed: true, guard: true }, // some missiles first, to empty the flak. The rest lands when the magazines are being filled
  vital: { missiles: 'feint', shots: 'heads', few: 3, rail: 'arms', laser: 'arms', beam: true, shed: true, guard: true }, // a small salvo draws the flak barrage, then all the others go to three parts while the shield is off: bridge, reactor, battery
  crew: { missiles: 'window', rail: 'arms', laser: 'arms', beam: true, shed: true, guard: true }, // the particle beam works on the people from the first window
  careful: { missiles: 'window', first: .8, rail: 'arms', laser: 'arms', beam: true, shed: true, guard: true, take: true, board: true }, // first every gun and its crew. When it is quiet: come close, no more slugs into the hull, the flak out, and boarders in the middle of the window behind the last missiles
  brutal: { missiles: 'window', shots: 'power', few: 5, rail: 'arms', laser: 'arms', shed: true, guard: true, wants: 'kill' }, // no power, no shield, no guns, and then nobody left
  // the answers to the habits of the factions (doctrine.js)
  screen: { missiles: 'window', shots: 'launchers', few: 4, rail: 'arms', laser: 'arms', shed: true, guard: true, roll: true }, // flak and decoys stop what flies in, and the first salvo goes to the cells that it comes from. It wants a ship with more flak (COUNTERS in doctrine.js)
  flank: { missiles: 'window', rail: 'arms', laser: 'arms', guard: true, shed: true, roll: true },                    // never the same tile twice for them
  outlast: { missiles: 'late', rail: 'arms', laser: 'arms', guard: true, shed: true, roll: true, away: true, store: true }, // far away, and the salvo only when their heat has nowhere to go. While the doors of a cold store are open, all guns aim at it
  swarm: { missiles: 'crumbs', rail: 'arms', laser: 'arms', guard: true, shed: true },                                 // many small salvos
  stop: { missiles: 'window', shots: 'drives', few: 6, rail: 'arms', laser: 'arms', beam: true, emp: 'arms', guard: true, shed: true, seal: true }, // its engines first, a pulse on its guns, and every door shut before its rams arrive
  away: { missiles: 'window', rail: 'arms', laser: 'arms', beam: true, guard: true, shed: true, away: true, seal: true },
  closein: { missiles: 'window', rail: 'arms', laser: 'arms', beam: true, near: 5000 },
  timed: { missiles: 'reload', rail: 'arms', laser: 'arms', shed: true, guard: true }, // attack the reload of the flak, not only the shield
  breaker: { missiles: 'window', rail: 'arms', laser: 'arms', shed: true, guard: true, emp: 'cores' }, // three steps: overload the shield, put its cores to sleep with the pulse, then the salvo has 30 s
  evade: { missiles: 'window', rail: 'arms', laser: 'arms', shed: true, guard: true, dodge: true }, // the usual enemy, and it jinks while its shield is off
  full: { missiles: 'window', rail: 'arms', laser: 'arms', shed: true, guard: true }, // stagger with every defence at its time: the usual enemy
};
export function plan(v, style = 'full', r = Math.random) {
  let Y = typeof style === 'string' ? STYLES[style] : style; if (Y.beam && v.foe.soft === false) Y = { ...Y, beam: false }; /* everybody knows who works for which faction: no particle beam at robots, no pulse at people */ const S = v.own, bite = sum(v.foe.parts, (p) => (p.ok && ARMS.has(p.arm) && p.arm !== 'beam' && p.arm !== 'emp' ? p.mw * (1 - p.hurt) : 0)), teeth = sum(v.foe.parts, (p) => (ARMS.has(p.arm) && p.arm !== 'beam' && p.arm !== 'emp' ? p.mw : 0)); S.quiet = bite < teeth * .35; // most of its guns are silent
  if (Y.take && S.quiet) Y = { ...Y, missiles: 'never', rail: S.guns.some((p) => p.arm === 'laser' && p.ok) ? 'machines' : 'flak', laser: 'flak', beam: true, save: true, near: 5000 }; // silent guns: now it is safe to come close, and boarders need seconds, not a minute
  if (Y.head && S.quiet) Y = { ...Y, laser: 'bridge' }; /* the guns are silent: now it takes away who leads */ const parts = S.board.craft === 'miner' ? v.foe.parts.filter((p) => p.ok && (S.board.alien ? p.alien : ['gun', 'shield', 'sensor', 'flak'].includes(p.kind))).sort((a, b) => a.kg - b.kg) : null, off = S.rich?.(), rip = v.out && Y.rip && v.d < Y.rip && !v.foe.shield.on; if (rip) Y = { ...Y, rail: 'crewed', laser: 'crewed' }; /* the Reach: near by, with the shield off, it opens the parts with the most people in them */ if (off) Y = { ...Y, near: 0, away: false, board: false }; /* it has what it came for */
  const chase = v.foe.flees && !Y.missiles?.startsWith('never'); if (chase) Y = { ...Y, missiles: 'never' };
  const l = [], say = (o) => l.push(o), foe = v.foe.parts.filter((p) => p.ok), has = (arm) => S.P.some((p) => p.arm === arm && p.ok), stock = sum(S.P, (p) => p.stock), slug = slugTime(v.d, v.c), fall = flightTime(v.d, v.c), shotsAt = Y.few || 8;
  const run = v.foe.flees || Y.wants !== 'kill' && !Y.board && !Y.take && S.wants !== 'ship' && !foe.some((p) => ARMS.has(p.arm) || p.kind === 'missiles') /* no weapon left, but it still moves */ ? foe.filter((p) => p.kind === 'folder' || p.kind === 'drive').sort((a, b) => a.plate - b.plate || (b.kind === 'folder') - (a.kind === 'folder')) : []; /* a ship that runs shows its stern: each lost drive or Folder engine makes the jump later. The part with the thinnest plate comes first */ const by = { crewed: () => foe.filter((p) => p.people > 0).sort((a, b) => b.people - a.people || a.plate - b.plate), arms: () => foe.filter((p) => ARMS.has(p.arm)).sort((a, b) => b.mw * (1 - b.hurt) - a.mw * (1 - a.hurt)), vital: () => ['missiles', 'reactor', 'bridge', 'battery'].flatMap((k) => foe.filter((p) => p.kind === k)), bridge: () => foe.filter((p) => p.kind === 'bridge'), power: () => ['reactor', 'battery', 'reactor', 'battery', 'reactor'].flatMap((k) => foe.filter((p) => p.kind === k)), heads: () => ['bridge', 'reactor', 'battery'].flatMap((k) => foe.filter((p) => p.kind === k)), flak: () => foe.filter((p) => p.kind === 'flak'), relays: () => { const g = by.arms()[0], l = foe.filter((p) => p.kind === 'relay'), k = g ? near(l, g.p) : 0; return [...l.slice(k), ...l.slice(0, k), ...by.cores()]; }, /* first the relay behind the strongest gun: with the other one out, that gun only gets more cold and power */ cores: () => [...foe.filter((p) => p.kind === 'shield'), ...foe.filter((p) => p.kind === 'flak')], guns: () => foe.filter((p) => p.arm === 'rail'), machines: () => foe.filter((p) => p.arm && p.run === 'ai'), launchers: () => foe.filter((p) => p.kind === 'missiles'), drives: () => foe.filter((p) => p.kind === 'drive') }, front = (l) => [...l.filter((p) => p.open), ...l.filter((p) => !p.open)], aim = (k) => { const store = Y.store && v.foe.wide ? (foe.some((p) => p.kind === 'cold') ? foe.filter((p) => p.kind === 'cold') : !foe.some((p) => p.kind === 'radiator') ? foe.filter((p) => p.kind === 'sink') : []) : [], first = store.length ? store : k === 'cores' ? by.cores() : front(by[k]?.() || []); /* a pulse is wide: it needs no clear line */ if (run.length && k !== 'flak' && k !== 'cores' && k !== 'relays') return [...front(run), ...first, ...by.arms()].map((p) => p.i); if (!Y.take) return [...first, ...by.arms(), ...by.vital(), ...foe].map((p) => p.i);
    const l = [...first, ...by.arms(), ...by.flak()], wreck = v.foe.parts.filter((p) => !p.ok && p.arm); return (l.length ? l : wreck.length ? wreck : foe).map((p) => p.i); }; // who wants the ship shoots at guns and flak, never at the magazine, the reactor or the bridge. With nothing left to shoot at, a wrecked gun takes the shots
  const watts = sum(S.P, (p) => (p.ok && p.shot ? p.shot.J / p.shot.sec * (1 - p.hurt) : p.ok && ((p.arm === 'laser' && Y.laser) || (p.arm === 'beam' && Y.beam)) ? p.light * MJ : 0)), W = windows(v, watts, slug), fits = (fly) => { for (const [a, z] of W) { const t = Math.max(0, a + 1 - fly); if (t < 10 && t + fly > a && t + fly < Math.min(z - 1, a + 9)) return t; if (z > 1e8 && t < 10) return Math.max(0, t); } return null; };
  if (chase && stock) { const t = v.foe.flees.bare + .7 - fall; if (t < 10) say({ t: Math.max(0, t), do: 'missiles', at: run.filter((p) => p.kind === (run[0]?.kind)).map((p) => p.i).slice(0, 4) }); } // the whole salvo goes to the drives or the Folder engine, and lands when the shield is down for the jump
  if (has('rail')) { const wait = Y.missiles === 'first' && !Y.now && stock > 0 ? fall - slug : 0, t0 = Y.missiles === 'first' && (v.turn === 0 || S.waiting > v.t) ? (S.waiting ??= v.t + wait) - v.t : 0; if (t0 > 0) say({ t: 0, do: 'hold', arm: 'rail' }); if (t0 < 10) { if (Y.save) { const few = Y.rail === 'machines' ? by.machines() : by.arms().filter((p) => p.arm !== 'beam'), rest = few.length ? aim(Y.rail) : [v.foe.parts.find((p) => !p.ok && p.plate)?.i ?? aim('arms')[0]]; /* no gun left: the slugs only fill the shield, so they go at a wreck */ const open = W[0] && W[0][0] < 10 ? W[0] : null; if (Y.rail === 'flak' && by.flak().length > 1) say({ t: 0, do: 'fire', arm: 'rail', at: aim('flak') }); else { if (!open || open[0] > 0) say({ t: 0, do: 'fire', arm: 'rail', at: rest }); if (open) { say({ t: Math.max(0, open[0] - slug), do: 'hold', arm: 'rail' }); if (open[1] < 10) say({ t: open[1], do: 'fire', arm: 'rail', at: rest }); } } } else say({ t: Math.max(0, t0), do: 'fire', arm: 'rail', at: aim(Y.rail) }); } }
  const holdForWell = (v.wells || 0) > 0 && stock <= GRAVITY.maxMissiles || v.jamming;
  if (Y.missiles === 'first' && v.turn === 0 && stock && !holdForWell) say({ t: 0, do: 'missiles', at: aim(Y.shots || Y.rail).slice(0, shotsAt) }); const window = Y.missiles === 'window' || (Y.missiles === 'feint' && S.feint); if (Y.missiles === 'feint' && !S.feint && stock && !holdForWell) { S.feint = 1; say({ t: 0, do: 'missiles', n: Math.min(8, Math.ceil(stock * .27)), at: aim(Y.shots || Y.rail).slice(0, 4) }); }
  if (window && stock && !holdForWell) { const t = fits(fall); if (t != null) say({ t, do: 'missiles', n: Y.take ? Math.ceil(stock * (Y.first ?? 1)) : undefined, at: aim(Y.shots || Y.rail).slice(0, shotsAt) }); }
  if (Y.laser && has('laser')) say({ t: 0, do: 'fire', arm: 'laser', at: aim(Y.laser) });
  if (has('lance')) { if (S.T > S.T0 + (S.Tmax - S.T0) * .5) say({ t: 0, do: 'fire', arm: 'lance', at: aim('arms') }); else say({ t: 0, do: 'hold', arm: 'lance' }); }
  if (Y.beam && has('beam')) { // the crews of the guns first, the strongest gun first, then the other stations, then the reserve. For a prize the reserve comes first: it is what meets the boarders. The beam goes on by itself when a crew has had its dose
    const q = foe.filter((p) => p.seats && p.people !== 0).sort((a, b) => (b.arm === 'rail') - (a.arm === 'rail') || !!b.arm - !!a.arm || b.mw - a.mw || a.plate - b.plate).map((p) => p.i), all = Y.take ? [-1, ...q] : Y.head && S.quiet ? [...by.bridge().filter((p) => p.people !== 0).map((p) => p.i), ...q, -1] : [...q, -1]; say({ t: 0, do: 'fire', arm: 'beam', at: all }); }
  // attack the reload of the flak: a few missiles draw the barrage. It starts 5 s before they land and runs for FLAK.long, then the guns are silent for FLAK.reload. The others land in that silence, and while the shield is off
  if (Y.missiles === 'reload' && stock && !holdForWell) { const f = v.foe.flak, some = Math.min(stock, 12); // 12: a captain keeps the barrage for more than 10
    if (S.drawn == null) { const t = clamp(16 - fall, 0, 9); /* on a short way they leave later: the other captain must see them on his next turn */ S.drawn = v.t + t + fall; say({ t, do: 'missiles', n: some, at: aim(Y.shots || Y.rail).slice(0, 4) }); }
    else { const seen = f.barrage + f.silent > 0, a = seen ? f.barrage : S.drawn + 1 - v.t, z = seen ? f.barrage + f.silent : a + FLAK.reload, w = W.find(([x, y]) => Math.min(y, z) - Math.max(x, a) > 2), t = w ? Math.max(0, Math.max(w[0], a) + 1 - fall) : null; if (t != null && t + fall < Math.min(w[1], z) - 1) { if (t < 10) say({ t, do: 'missiles', at: aim(Y.shots || Y.rail).slice(0, shotsAt) }); } else if (!seen && v.t > S.drawn + 2) S.drawn = null; } } // no barrage came, or the moment is over: draw it again
  if (Y.missiles === 'waves' && stock && !holdForWell && v.t >= (S.wave || 0)) { S.wave = v.t + 20; say({ t: 0, do: 'missiles', n: 40, at: aim(Y.shots || Y.rail).slice(0, 8) }); } // a wall of missiles every 20 s, whatever the shield does
  if (Y.missiles === 'crumbs' && stock && !holdForWell) for (const t of [0, 5]) say({ t, do: 'missiles', n: 5, at: aim(Y.rail).slice(0, 5) });
  if (Y.missiles === 'late' && stock && !holdForWell && (v.foe.hot || v.t > 60)) { const t = fits(fall); if (t != null) say({ t, do: 'missiles', at: aim(Y.rail).slice(0, 8) }); }
  const go = (way) => { if (v.out && Y.home && S.dv < (S.ship.fit.dv ?? 600) * Y.home) way = 0; if (way !== (S.thrust || 0)) say({ t: 0, do: 'burn', way }); }; // only a change: a pilot has few orders, and a useless one pushes out the salvo
  if (Y.near) { const push = Math.max(.1, v.push), stop = v.c > 0 ? v.c ** 2 / (2 * push) : 0, fast = Y.fast || 400; go(v.d - stop < Y.near ? (v.c > 20 ? 1 : 0) : v.c < fast ? -1 : 0); } /* burn, coast, brake in time: a drive that never stops cooks its own ship */ if (Y.away) go(v.d < 60000 && v.c > -(Y.fast || 300) ? 1 : v.d >= 60000 && v.c < -20 ? -1 : 0); if (Y.dodge && !S.on && !(S.jets > v.t)) say({ t: 0, do: 'dodge', dur: 10 }); if (Y.roll) { if (!S.on) say({ t: 0, do: 'roll', dur: 10 }); } if (Y.seal && v.missiles.some((m) => m.kind === 'ram' || m.kind === 'pod') && !S.sealed) say({ t: 0, do: 'seal' }); if (Y.face != null && v.turn === 0) say({ t: 0, do: 'turn', yaw: Y.face + (v.k ? Math.PI : 0) });
  if (has('emp') && Y.emp !== false && (v.foe.trips !== false || foe.some((p) => p.run === 'ai'))) say({ t: 0, do: 'fire', arm: 'emp', at: aim(foe.some((p) => p.kind === 'relay') ? 'relays' : Y.emp || 'flak') }); // before the overload it only helps to fill the shield. After it, cores: no shield for 30 s
  S.leaves = Y.leaves || 0; S.quits = Y.wants !== 'kill' || Y.quits; if ((off || v.bare) && !S.flee && S.dv > 0) say({ t: 0, do: 'flee' }); const dare = DARES[S.board.dares] || DARES.calm, no = S.board.dares === 'worth' && !worth(v.foe), what = no ? 'arms' : Y.wants || (Y.board ? 'ship' : 'arms'); if ((S.wants || 'arms') !== what) say({ t: 0, do: 'take', what }); const left = v.foe.citadel == null ? 99 : v.foe.citadel + sum(v.foe.parts, (p) => p.people || 0); const guns = v.foe.parts.filter((p) => p.kind === 'flak'); if (Y.board && S.pods && !no && (!parts || parts.length) && (Y.dash ? v.d < Y.dash : dare(v, { left, n: S.board.when ?? 12, quiet: S.quiet, guns: bite / Math.max(1e-9, teeth), flak: guns.length ? guns.filter((p) => !p.ok).length / guns.length : 1 }))) { const fly = S.board.craft === 'ram' ? ramTime(v.d, v.c) : podTime(v.d, v.c), mid = () => { for (const [a, z] of W) { const t = Math.max(0, a + Math.min(5, (z - a) * .4) - fly); if (t < 10 && t + fly > a && t + fly < z - 2) return t; } return null; }, t = mid(); /* aim at the middle of the window: a craft that comes 1 s early is lost */ if (t != null && stock && !holdForWell) { const lead = fly - fall - 1; if (t + lead < 10) say({ t: Math.max(0, t + lead), do: 'missiles', at: aim('flak').slice(0, 6) }); else S.cover = v.t + t + lead; } // missiles at the flak, so that it has no time for the craft
    if (t != null) say({ t, do: 'board', at: parts ? parts.slice(0, S.pods).map((p) => p.i) : S.board.at === 'bridge' ? foe.find((p) => p.kind === 'bridge')?.i : undefined }); }
  if (S.cover && S.cover < v.t + 10) { if (stock && !holdForWell) say({ t: Math.max(0, S.cover - v.t), do: 'missiles', at: aim('flak').slice(0, 6) }); S.cover = 0; }
  // ---- defence. Each measure has a price, so it waits for the attack that it is made for
  const cap = sum(S.shields, (p) => (p.ok ? p.T.store * p.share : 0)) * MJ, in0 = v.missiles.filter((m) => m.kind === 'missile'), inT = v.missiles.filter((m) => m.kind === 'tendril'), eta = in0[0]?.eta ?? 1e9, cool = sum(S.shields, (p) => (p.ok ? p.T.cool * p.share : 0)) * MJ;
  const gravThreat = v.pulled && v.wells > 0, mineThreat = !!v.mineNear, tetherThreat = v.missiles.some((m) => m.kind === 'anchor'), fighterThreat = v.fightersIn > 0; // a shield that never cools is a price too: only for a threat that is here
  l.push(...strike7(v, foe, in0)); answer7(v, say, go, Y, !!off);
  if ((inT.length && inT[0].eta < 12) || (v.fightersNear && in0.length <= 3)) say({ t: 0, do: 'barrage' });
  if ((v.mines > 0 || v.foe.mines > 0) && S.scan < v.turn && S.sensors.some((p) => p.ok) && v.turn === 0) say({ t: 0, do: 'scan' });
  if (cap && (Y.shed || Y.guard)) { const late = eta < 10; if (S.why === 'order' && tetherThreat) say({ t: 0, do: 'raise' }); else if (S.why === 'order') { const t = S.Q > .15 * cap ? (S.Q - .15 * cap) / cool : 0, up = Math.min(t, Math.max(0, eta - 1.5)); if (up < 10) say({ t: up, do: 'raise' }); } else if (S.on && S.Q > .6 * cap && eta > 12 && !gravThreat && !mineThreat && !tetherThreat && !fighterThreat) { const t = (S.Q - .15 * cap) / cool, up = Math.min(t, Math.max(0, eta - 1.5)); say({ t: 0, do: 'drop' }); if (up < 9.9) say({ t: up, do: 'raise' }); } if (Y.guard && late && S.on && S.Q + in0.length * .6 * (jet().J + jet().dust) > cap * .95) say({ t: Math.max(0, eta - .6), do: 'overcharge' }); }
  if (Y.guard) { /* a barrage empties the magazines, so it waits for a real salvo. A few missiles are work for the flak as it is */ if (in0.length > 10 && eta < 14.5) say({ t: clamp(eta - 5, 0, 9.9), do: 'barrage' }); if (in0.length > 3 && eta < 11) say({ t: Math.max(0, eta - 1.6), do: 'decoy' }); if (S.hot && !S.vented) say({ t: 0, do: 'vent' }); if (!S.on && S.why === 'full' && by.arms().some((p) => p.arm === 'laser') && S.sands > 0 && !Y.laser) say({ t: 0, do: 'sand' }); }
  const ls = wantLastStrike(v); if (ls) { for (let i = l.length - 1; i >= 0; i--) if (l[i].do === 'flee' || l[i].do === 'burn') l.splice(i, 1); l.unshift({ t: 0, do: 'last', mode: ls }); }
  l.push(...spill.wishes(v)); return l.sort((a, b) => a.t - b.t);
}
// ---- the player's ship without its captain. The same ship, the same laws and the same dice as with one: this crew only gives fewer orders, at random parts, and in the first turn none. It never waits for a window, does not look who the enemy is, and answers what it saw one turn ago. Only for the player's side: every enemy uses plan()
// orders: how many it gives in one turn. think: turns between two looks at its targets. start: the first turn in which it shoots, it waits for a word that does not come. salvo: share of the missiles that leaves each time. eye: chance that it picks a gun, else any part of the ship. late: s that flak and decoys come after the right moment (all samples)
export const AUTO = { orders: 5, think: 3, salvo: 1, eye: .35, late: .2, start: 1 };
// the Administrator, 2026-12-24: auto shows what the captain and the crew are worth, and it is always open. lead: 0 for a crew and a captain at the start (the numbers above), 1 for masters (ship.lead, from staff.js). All samples
export const MASTER = { orders: 8, think: 1, salvo: 1, eye: .9, late: 0, start: 0 }, led = (lead = 0) => { const k = clamp(lead || 0, 0, 1); return k ? Object.fromEntries(Object.keys(AUTO).map((q) => { const n = AUTO[q] + (MASTER[q] - AUTO[q]) * k; return [q, ['orders', 'think', 'start'].includes(q) ? Math.round(n) : n]; })) : AUTO; };
export function auto(v, r = Math.random) {
  const S = v.own, A = led(S.ship?.lead), M = (S.alone ??= { at: null, saw: [] }), foe = v.foe.parts.filter((p) => p.ok), l = [], saw = M.saw, stock = sum(S.P, (p) => p.stock); M.saw = []; const need = (o) => M.saw.push({ t: r() * 4, ...o }), in0 = v.missiles.filter((m) => m.kind === 'missile'), inT = v.missiles.filter((m) => m.kind === 'tendril');
  if (S.hot && !S.vented) need({ do: 'vent' }); const eta = in0[0]?.eta ?? 99; if (in0.length > 10 && eta < 14) l.push({ t: clamp(eta - 5 + A.late, 0, 9.9), do: 'barrage' }); if ((inT.length && inT[0].eta < 12) || (v.fightersNear && in0.length <= 3)) l.push({ t: 0, do: 'barrage' }); if (in0.length > 8 && eta < 10 && S.on) l.push({ t: clamp(eta - .6, 0, 9.9), do: 'overcharge' }); if (in0.length > 3 && eta < 10) l.push({ t: clamp(eta - 1.6 + A.late, 0, 9.9), do: 'decoy' }); if (v.missiles.some((m) => m.kind === 'ram' || m.kind === 'pod') && !S.sealed) need({ do: 'seal' }); l.push(...saw); // what it saw a turn ago
  if (v.bare && !S.flee && S.dv > 0) l.push({ t: 0, do: 'flee' }); const more = (o) => { if (l.length < A.orders) l.push(o); }; strike7(v, foe, in0).forEach(more); answer7(v, more, (way) => { if (way !== (S.thrust || 0)) more({ t: 0, do: 'burn', way }); });
  if (v.turn % A.think === A.start % A.think || M.at && !M.at?.some((i) => foe.some((p) => p.i === i))) { const q = [...foe], at = []; while (q.length) { const g = q.filter((p) => p.arm), x = g.length && r() < A.eye ? g[Math.floor(r() * g.length)] : q[Math.floor(r() * q.length)]; q.splice(q.indexOf(x), 1); at.push(x.i); } M.at = at; const bestJ = !v.foe.shield.on && v.d <= JOINT.range && (v.seen == null || v.seen === 'now') && v.foe.joints?.length ? v.foe.joints.filter((j) => j.ok && (j.parts.length > 0 || j.cans > 0)).sort((a, q0) => (q0.parts.length + q0.cans) - (a.parts.length + a.cans))[0] : null; const jAt = bestJ ? (bestJ.parts.length ? [...bestJ.parts, ...at.filter((i) => !bestJ.parts.includes(i))] : at.length ? at : [-1]) : at; for (const arm of new Set(S.guns.filter((p) => p.ok).map((p) => p.arm))) if (arm !== 'beam' && arm !== 'emp') l.push({ t: r() * 3, do: 'fire', arm, at: jAt, ...(bestJ && { joint: bestJ.j }) }); } // the guns: at the whole ship, at what comes into view first, because nobody names a target. A weapon against people or machines waits for the word of a captain
  if (stock && v.turn % A.think === (A.start + 1) % A.think && !((v.wells || 0) > 0 && stock <= GRAVITY.maxMissiles) && !v.jamming) l.push({ t: r() * 9, do: 'missiles', n: Math.max(4, Math.ceil(stock * A.salvo)), at: (M.at || [-1]).slice(0, 6) });
  if (S.pods > 0 && S.board.men > 0 && S.board.craft !== 'miner' && (v.seen == null || v.seen === 'now') && v.d <= BOARD_LIMIT.near && Math.abs(v.c) <= BOARD_LIMIT.fast && !v.foe.shield.on && !v.foe.only && v.foe.citadel != null && (v.foe.citadel + sum(v.foe.parts, (p) => p.people || 0)) <= Math.max(4, S.pods * S.board.men * .75) && foe.filter((p) => p.arm).length <= 1 && l.length <= A.orders - 2) l.push({ t: 0, do: 'take', what: 'ship' }, { t: .5, do: 'board', hand: true, ...(v.on != null && { on: v.on }) });
  const ls = wantLastStrike(v); if (ls && l.length < A.orders) l.push({ t: 0, do: 'last', mode: ls, ...(v.on != null && { on: v.on }) });
  else if (v.foe.lastStrike && !S.flee && l.length < A.orders) l.push({ t: 0, do: 'burn', way: 1 });
  return l.slice(0, A.orders).sort((a, b) => a.t - b.t);
}
// before a fight, for the page. A: my ship, B: the other one, as armed() gives it, each with .fleet. habitB: the plan of B, a function of dice. n fights with the light model (about 40 ms each)
const share = (k, n) => { const p = k / n, z = 1.28, m = (p + z * z / 2 / n) / (1 + z * z / n), d = z / (1 + z * z / n) * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n); return [Math.max(0, m - d), Math.min(1, m + d)]; }; // law: Wilson's interval, 80%
const tries = (A, B, n, { seed = 1, d = 30000, habitB = () => STYLES.full, ...o }, orders) => Array.from({ length: n }, (_, i) => { const b = new Battle([A, B], { seed: seed + i, d, sims: false, record: false, ...o }), h = habitB(dice((seed + i) * 77 + 9)); while (!b.over && b.turns < 25) b.turn([orders(b, look(b, 0)), plan(look(b, 1), h, b.mind[1])]); return b; });
// the chance that the crew wins alone: { win: [low, high], n }
export function odds(A, B, n = 16, o = {}) { const L = tries(A, B, n, o, (b, v) => auto(v, b.mind[0])); return { win: share(L.filter((b) => b.over?.winner === 0).length, n), n }; }
// the chance to get away and what it costs: { away: [low, high], crew: share that is dead or down, parts: share that is lost, turns }. LEAVE_IN seconds of running, with drives and a Folder engine that work and no boarders inside, and no shield in the last seconds

export function flee(A, B, n = 16, o = {}) { const orders = (b, v) => running(b, b.sides[0], auto(v, b.mind[0])), L = tries(A, B, n, o, orders), mean = (f) => sum(L, f) / n, parts = (S, ok) => S.P.filter((p) => p.kind !== 'none' && (!ok || !p.ok)).length;
  return { away: share(L.filter((b) => b.over?.how === 'leaves' && b.over.winner === 1).length, n), crew: mean(({ sides: [S] }) => S.crew.filter((m) => m.state === 'dead' || m.state === 'down').length / S.crew.length), parts: mean(({ sides: [S] }) => parts(S, true) / parts(S)), turns: mean((b) => b.turns), n }; }
// the plan of a faction: its habit in most fights, the usual plan in the others. An unknown one draws its habit again for each fight
export function habit(D, r) { if (!D || r() >= D.share) return STYLES.full; const more = D.any ? D.any.plan[Math.floor(r() * D.any.plan.length)] : {}; return { board: D.wants === 'ship', ...D.plan, ...more, wants: D.wants, leaves: D.leaves }; }
// what a side has shown until now, only what the player can see: launches, beams, the distance and how the ship stands (frames of turn()). For the test that a habit shows in two turns
export function signs(log, k, frames = [], t = 20) { const n = (f) => log.filter((e) => e.t <= t && e.side === k && f(e)).length, shot = (w) => n((e) => e.kind === 'launch' && e.what === w), lit = (a) => n((e) => e.kind === 'beam' && e.on && e.arm === a), F = frames.filter((f) => f.t <= t), a = F[0], z = F.at(-1);
  return { missiles: shot('missile'), cutters: shot('cutter'), slugs: shot('slug'), light: lit('laser'), dose: lit('beam'), pulse: lit('emp'), lance: lit('lance'), closing: a ? (a.d - z.d) / 100 : 0, nose: z ? Math.round(Math.abs(Math.cos(z.s[k].yaw)) * 10) : 0 }; }
// two planners fight ('auto': the crew without its captain). They read the state of the other ship, but no leaked orders: for a player, call look(b, 0, plan of the enemy) and show its leaks
export function duel(A, B, styles, o = {}) { const b = new Battle([A, B], { record: false, ...o }), n = o.turns ?? 25; while (!b.over && b.turns < n) b.turn([0, 1].map((k) => (styles[k] === 'auto' ? auto(look(b, k), b.mind[k]) : plan(look(b, k), styles[k], b.mind[k])))); return b; }

// ---- how well did side k play? Pure: it reads only the log of a fight that was made with record: true. Each skill: { score 0..1, t: the second that proves it, why }. Null time: no proof
export function grade(log, k) {
  const mine = log.filter((e) => e.side === k), theirs = log.filter((e) => e.side === 1 - k), of = (l, kind, f = () => true) => l.filter((e) => e.kind === kind && f(e)), orders = (...names) => of(mine, 'order', (e) => names.includes(e.do)), G = {}, put = (name, score, t, why) => { G[name] = { score: Math.round(clamp(score, 0, 1) * 100) / 100, t: t ?? null, why }; };
  const miss = of(mine, 'miss', (e) => e.by === 'dodge'), turned = orders('roll', 'turn'), saved = of(mine, 'plate', (e) => turned.some((o) => e.t > o.t && e.t < o.t + 10)); put('flight', miss.length / 3 + (saved.length ? .5 : 0), miss[0]?.t ?? saved[0]?.t, miss.length ? `${miss.length} slugs missed because the ship moved` : saved.length ? `${saved.length} shots stopped in plate after a turn` : 'No move that changed a shot');
  const lost = of(theirs, 'lost', (e) => e.cause !== 'hull'), scan = orders('scan').find((o) => lost.some((e) => e.t > o.t && e.t < o.t + 40)); put('scan', scan ? 1 : orders('scan').length ? .3 : 0, scan?.t, scan ? 'A scan, and then a part was lost' : 'No scan that led to a hit');
  const hits = new Map(); for (const e of of(theirs, 'hit')) hits.set(e.part, (hits.get(e.part) || 0) + 1); const all = [...hits.values()].reduce((a, b) => a + b, 0), one = lost.filter((e) => hits.get(e.part) >= 2 || hits.get(e.part) === all).sort((a, b) => hits.get(b.part) - hits.get(a.part))[0]; put('target', one ? .5 + hits.get(one.part) / all : 0, one?.t, one ? `${one.say.split(':')[0]} after ${hits.get(one.part)} hits` : 'No part got enough hits');
  const off = of(theirs, 'shield', (e) => !e.on && e.why === 'full'), on = of(theirs, 'shield', (e) => e.on), open = (t) => off.some((e) => t >= e.t && !on.some((o) => o.t > e.t && o.t < t)), came = [...of(theirs, 'impact'), ...of(theirs, 'stopped', (e) => e.by === 'shield')].filter((e) => e.what === 'missile'), through = came.filter((e) => e.kind === 'impact' && open(e.t)); put('window', came.length ? through.length / came.length : 0, through[0]?.t, `${through.length} of ${came.length} missiles came when their shield was off`);
  const good = []; for (const o of orders('barrage', 'decoy', 'overcharge', 'drop', 'sand', 'vent')) { const during = (l, kind, sec, f) => of(l, kind, (e) => e.t >= o.t && e.t <= o.t + sec && (!f || f(e))); const ok = o.do === 'barrage' ? during(mine, 'flak', 6.5).length > 1 : o.do === 'decoy' ? during(mine, 'decoyed', 6.5).length : o.do === 'overcharge' ? during(mine, 'stopped', 5).length && !during(mine, 'shield', 5, (e) => !e.on).length : o.do === 'drop' ? during(mine, 'order', 25, (e) => e.do === 'raise').length && !during(mine, 'impact', 10, (e) => e.what === 'missile').length : o.do === 'vent' ? of(mine, 'heat', (e) => e.hot && e.t <= o.t && e.t > o.t - 12).length : of(theirs, 'beam', (e) => e.on && e.t < o.t + 8).length; if (ok) good.push(o); } const n = orders('barrage', 'decoy', 'overcharge', 'drop', 'sand', 'vent').length; put('defense', n ? good.length / n * Math.min(1, .5 + good.length * .25) : 0, good[0]?.t, `${good.length} of ${n} measures came at the right time`);
  const end = log.find((e) => e.kind === 'over'), won = end?.side === k; put('capture', won && end.how === 'capture' ? 1 : won && end.how === 'crew' ? .7 : 0, (won && /capture|crew/.test(end.how) ? end.t : null), won ? `Won: ${end.how}` : 'Not won');
  const crew = of(mine, 'start')[0]?.crew || 1, dead = of(mine, 'crew', (e) => e.state === 'dead'); put('crew', 1 - dead.length / crew, end?.t ?? log.at(-1)?.t, `${crew - dead.length} of ${crew} alive`);
  return { ...G, total: Math.round(Object.values(G).reduce((a, g) => a + g.score, 0) / Object.keys(G).length * 100) / 100 };
}
