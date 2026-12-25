// The playable fight as sound: it turns what the rules report (battle.js, tell()) and what the player orders into names of sounds. No drawing, no rules.
//   const ear = new FightEar();  view.heard = ear.heard
//   ear.log(entry)      each entry of the log of the fight, at the moment when the picture shows it
//   ear.order(k, q)     each order of the player: 'choose', 'fight' or 'guard', 'dodge'
//   ear.mode(name)      'film': time runs. 'plan': time stands still
//   ear.end(win)        true, false, or null for no winner
// One sound stands for a whole salvo: each name has a shortest pause, so that many shots never become a rattle. Side 0 is the player: it is loud and near. Side 1 is far.
// Also here: what the weapons of the ship in view do (own-fire.js), and the pieces that bounce (fx-core.js)
import { ARMS, FLEETS } from './sound-bus.js';

const REST = { 'surge-fire': 3, 'surge-fire2': 3, 'surge-bite': 2, 'surge-strain2': 2, 'surge-cool': 8, rail: .5, launch: 1.4, pop: .6, pop2: .6, beam: 2.4, particle2: 2.4, heat: 2.4, shield: .45, shield2: .45, slab: .5, glance: .5, hit: .6, rock: .8, laser: 2.4, emp: 1.2, warn: 6, shear: .6, snap: .6, broken: 1, ram: 1, bendhull: 1.6, power: .8, power2: .8, down: .6, back: .6 };
const ORDER = new Set(['dodge', 'roll', 'overcharge', 'barrage', 'decoy', 'sand', 'vent', 'drop', 'raise', 'seal']), now = () => performance.now() / 1000;
const BEAM = { laser: ['laser', .7], lance: ['heat', .8], beam: ['particle2', .8], emp: ['emp', .8] };

export class FightEar {
  // the files that the page loads before the fight starts, so that no first shot is silent
  static names = ['surge-strain2', 'surge-fire', 'surge-fire2', 'surge-bite', 'surge-cool', 'rail', 'launch', 'pop', 'pop2', 'shield', 'shield2', 'slab', 'glance', 'hit', 'shear', 'snap', 'down', 'back', 'laser', 'heat', 'particle2', 'emp', 'rock', 'bendhull', 'broken', 'ram', 'power', 'power2', 'warn', 'in-sight', 'time-runs', 'time-stops', 'go-fight', 'go-auto', 'go-flee', 'tap-combat', 'victory', 'defeat', ...[...ORDER].map((k) => `order-${k}`)];
  // the same with the guns of the two factions that meet
  static namesOf = (...fleets) => [...FightEar.names, ...fleets.filter((f) => FLEETS.includes(f)).flatMap((f) => ['rail', 'laser', 'beam', 'cells'].map((k) => `${f}-${k}`))];
  constructor(clock = now) { this.heard = []; this.last = new Map(); this.arms = new Map(); this.dim = new Map(); this.clock = clock; }
  say(name, level = 1, pan = 0, dist) { const t = this.clock(), k = /^[a-z]{3}-(rail|laser|beam|cells)$/.exec(name)?.[1]; if (t - (this.last.get(name) ?? -99) < (REST[k === 'cells' ? 'launch' : k || name] ?? .25)) return; this.last.set(name, t); this.heard.push([name, level, pan, dist]); if (this.heard.length > 8) this.heard.shift(); }
  // fleet: the faction of the ship that does it; its guns have their own sound
  log(e, fleet) {
    const mine = e.side === 0, near = mine ? 1 : .7, pan = mine ? -.15 : .3, far = mine ? 0 : .5; // the enemy is some kilometres away: darker and a little late
    const say = (n, v, p) => this.say(n, v, p, far), gun = (kind, q) => { const [n, v] = own(kind, fleet, q); say(n, v * near, pan); };
    if (e.kind === 'launch') e.what === 'slug' ? gun('rail', ['rail', .8]) : gun('cells', ['launch', .75]);
    else if (e.kind === 'flak') say('pop', .5 * near, pan); else if (e.kind === 'decoyed') say('pop2', .5 * near, pan);
    else if (e.kind === 'stopped') say(mine ? 'shield' : 'shield2', .8 * near, pan); else if (e.kind === 'plate') say(mine ? 'slab' : 'glance', .7 * near, pan); else if (e.kind === 'hit') say('hit', .8 * near, pan); else if (e.kind === 'rock') say('rock', .4, pan);
    else if (e.kind === 'lost' && this.arms.get(e.cause) === 'lance') say('surge-bite', .9 * near, pan);
    else if (e.kind === 'lost') say(mine ? 'shear' : 'snap', mine ? .9 : .6, pan); else if (e.kind === 'hull') say('bendhull', .5 * near, pan); else if (e.kind === 'ship') say('broken', near, pan);
    else if (e.kind === 'shield') say(e.on ? 'back' : e.why === 'full' ? 'down' : 'power', near * .9, pan);
    else if (e.kind === 'order' && e.do === 'fire' && e.arm === 'beam') { if (mine && !e.failed && ![...this.arms].some(([k, a]) => a === 'beam' && k.startsWith('0:'))) say('surge-strain2', .6, pan); }
    else if (e.kind === 'beam' && !e.on) { const g = `${e.side}:${e.gun}`; if (this.arms.delete(g)) { this.dim.set(g, this.clock()); say('surge-cool', .4 * near, pan); } }
    else if (e.kind === 'beam' && (e.arm === 'lance' || e.arm === 'beam')) { const g = `${e.side}:${e.gun}`; this.arms.set(g, e.arm); if (this.clock() - (this.dim.get(g) ?? -99) > 2.5) say(e.arm === 'lance' ? 'surge-fire' : 'surge-fire2', .8 * near, pan); gun('beam', BEAM[e.arm]); }
    else if (e.kind === 'beam' && e.on) gun(e.arm === 'laser' || e.arm === 'beam' ? e.arm : e.arm === 'lance' ? 'beam' : '', BEAM[e.arm] || BEAM.laser);
    else if (e.kind === 'heat' && e.hot && mine) say('warn', .6); else if (e.kind === 'stun') say('power2', .6 * near, pan); else if (e.kind === 'aboard' && !e.lost) say('ram', near, pan);
    else if (e.kind === 'sight' && e.on && mine) say('in-sight', .8); else if (e.kind === 'order' && ORDER.has(e.do) && !e.failed) say(`order-${e.do}`, mine ? 1 : .3, pan);
  }
  order(k, q) { if (k === 'choose') this.say(`go-${q}`, .9); else if (k === 'go') return; else if (k === 'move' && q === 'flee') this.say('go-flee', .8); else this.say('tap-combat', k === 'guard' ? .9 : .7); }
  mode(m) { if (m === 'film') this.say('time-runs', .8); else if (m === 'plan' && !['go-fight', 'go-auto', 'go-flee'].some((n) => this.clock() - (this.last.get(n) ?? -99) < 1)) this.say('time-stops', .8); }
  end(win) { this.say(win ? 'victory' : win === false ? 'defeat' : 'time-stops', .9); }
}

// the ship in view fires (own-fire.js): what: 'load', 'shot', 'open' or 'shut' (a slit), 'doors' (all doors), kind: rail, laser, spine, beam or cell
const LOAD = { rail: 'load-rail', laser: 'load-laser', spine: 'load-spine', beam: 'load-beam' }, SHOT = { rail: ['rail', .9], laser: ['laser', .8], spine: ['spine', 1], beam: ['particle2', .9], cell: ['volley', .85] };
const PAUSE = { cell: 2.6, rail: .55, laser: 1.2, spine: 1, beam: 1.2, open: 1.5, shut: 1.5, doors: 3 }, went = new Map(); // seconds: one sound for a whole salvo
// the gun of this faction, or the common sound
const own = (kind, fleet, q) => (FLEETS.includes(fleet) && ARMS[kind] ? [`${fleet}-${kind}`, q[1]] : q);
export function gunSound(what, kind, fleet, t = now()) {
  const id = what === 'load' ? `load-${kind}` : what === 'shot' ? kind : what; if (t - (went.get(id) ?? -99) < (what === 'load' ? 1 : PAUSE[id] ?? .5) && t >= (went.get(id) ?? 0)) return null; went.set(id, t);
  if (what === 'doors') return fleet === 'jsn' ? ['jsn-open', .8] : fleet === 'cng' ? ['cng-mouth', .8] : null; if (what === 'open' || what === 'shut') return [`cng-${what}`, .7]; if (what === 'load') return LOAD[kind] ? [LOAD[kind], .8] : null;
  return own(kind === 'cell' ? 'cells' : kind, fleet, SHOT[kind]);
}

// flying pieces that touch a hull. bounced(): fx-core.js tells the second of its own clock and the size in metres. touches(t): that clock goes on. fallen(): what has touched since the last call. A large piece at most each 1.8 s, a small one each 2.6 s and never two of the same kind in a row: more would be a rattle
const DUE = [], OUT = [], SMALL = ['bounce-plate', 'bounce-frame', 'bounce-pipe']; let rest = -9, kind = 0;
export const bounced = (t, size) => { if (size < .6) return; DUE.push([t, size]); if (DUE.length > 60) DUE.shift(); };
export const touches = (t) => { if (t < rest - 1) rest = -9; for (let i = DUE.length - 1; i >= 0; i--) { const [s, size] = DUE[i]; if (s > t) { if (s > t + 60) DUE.splice(i, 1); continue; } DUE.splice(i, 1); if (t - s < .2 && t - rest > (size > 6 ? 1.8 : 2.6)) { rest = t; if (OUT.length < 4) OUT.push([size > 6 ? 'bounce-large' : SMALL[kind = (kind + 1) % 3], size > 6 ? .55 : .3, (s * 13 % 1) - .5]); } } };
export const fallen = () => OUT.splice(0);
export const clearTouches = () => { DUE.length = OUT.length = 0; rest = -9; };
