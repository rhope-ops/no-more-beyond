// Numbers and styles for intel.js. Data only. Every number is a sample, if the line does not say law.
import { HABITS } from './doctrine.js';
import { HULLS as REAL } from './intel-hulls.js';

export const HABIT = HABITS;

const own = (f, ids) => ids.map((k) => { const s = REAL.find((h) => h.id === `jsn-${k}`); return { ...s, id: `${f}-${k}`, fleet: f, name: 'Unknown shape', borrowed: true }; });
// any: what a staff plans against when it has no report: a ship with the usual fit of parts.js and the usual plan
// shipdata.js does not know the modules of the Xenoforms, so they borrow hulls of the Navy
export const HULLS = Object.fromEntries([...REAL.filter((h) => !['jsn-B-ship1', 'jsn-B-ship2'].includes(h.id)), ...own('xft', ['B-ship2', 'B-ship3']), ...['P-role1', 'P-role5', 'P-role7'].map((k, c) => ({ ...REAL.find((h) => h.id === `exu-${k}`), id: `any-${c}`, fleet: 'any', name: 'Nobody knows' }))].map((h) => [h.id, h]));

// What a yard can make of a ship in one refit: a doctrine, that is more of one kind of part and the plan that uses it (words of STYLES in battle.js). A ship has room for one
// more: times the share that the ship has of this part, or times 0.7 of the usual share when its people do not carry it. It comes on top of all the rest, so the ship gets heavier and costs more: flak helps only against what flies, and is dead weight against light. least: the smallest size at which it does something
// Measured with the combat rules of 2026-12-22 (class of 600 m, seeds for the choice and for the judgement apart): no refit wins 0.50, the best one for all enemies 0.70, the best one for the enemy that comes 0.73. Refits that only move the mix, with the same mass of arms, gave 0.59 and 0.60: then it is worth nothing to know the enemy
export const PACKS = {
  salvo: { name: 'Missile salvos', more: { missiles: 4.2 }, plan: { missiles: 'waves', rail: 'arms', laser: 'arms', guard: true } },
  screen: { name: 'Flak and decoys', more: { flak: 4.2 }, decoy: 14, plan: { missiles: 'window', shots: 'launchers', few: 4, rail: 'arms', laser: 'arms', shed: true, guard: true, roll: true } },
  spine: { name: 'Great guns', more: { rail: 2.5 }, plan: { missiles: 'never', rail: 'vital', laser: 'vital', guard: true, face: 0 } },
  light: { name: 'Lasers from far away', more: { laser: 3.1 }, least: 1, plan: { missiles: 'late', rail: 'arms', laser: 'arms', guard: true, shed: true, roll: true, away: true } },
  dose: { name: 'Particle beams', more: { beam: 4.2 }, plan: { missiles: 'window', rail: 'arms', laser: 'arms', beam: true, shed: true, guard: true } },
  pulse: { name: 'Pulse, then the salvo', more: {}, add: 'emp', least: 1, plan: { missiles: 'window', rail: 'arms', laser: 'arms', shed: true, guard: true, emp: 'cores' } },
  wall: { name: 'Great shield', more: { shield: 2.5 }, least: 1, plan: { missiles: 'window', rail: 'arms', laser: 'arms', shed: true, guard: true } },
  chase: { name: 'Fast attack', more: { drive: 2.7, radiator: 2.7 }, plan: { missiles: 'window', shots: 'drives', few: 6, rail: 'arms', laser: 'arms', beam: true, near: 6000, guard: true, shed: true, seal: true } },
};
// fleet: ships in one fleet, least and most: a stronger faction has a smaller fleet (the Administrator, 2026-12-22), so that fleets of two factions are about equal. The Congress is inside the 2 to 5 of the Administrator, and the Reach medium to large is the Administrator's too. sizes: how it likes to build (small, medium, large). likes: what its builders reach for first (0..1). never: what it does not build
// courage: the believed chance at which it dares.
// trust: how much one report counts against what everybody knows (high: it learns fast and learns too much). relay: chance that a dying ship gets a message out. slips, fast: yards, and speed of the work. mask: how often a fleet hides its size with holograms. price: what a report costs (it sells), pays: it buys
export const STYLE = {
  gfd: { fleet: [4, 6], sizes: [.5, .4, .1], likes: { screen: .6, chase: .3, wall: .4, spine: .3, dose: .2 }, never: ['pulse', 'salvo'], courage: .6, trust: 1, relay: .5, slips: 4, fast: 1, mask: 0, pays: 2 },
  exu: { fleet: [4, 7], sizes: [.4, .45, .15], likes: { screen: .4, chase: .1, wall: .5, light: .4 }, never: ['salvo', 'pulse', 'spine'], courage: .55, trust: .5, relay: .4, slips: 3, fast: .8, mask: 0 },
  jsn: { fleet: [3, 5], sizes: [.4, .4, .2], likes: { screen: .5, spine: .5, chase: .4, wall: .2 }, never: ['dose', 'light', 'salvo'], courage: .7, trust: 1.2, relay: .9, slips: 3, fast: 1, mask: .35, shares: true },
  nmb: { fleet: [2, 3], sizes: [.4, .5, .1], likes: { wall: .7, light: .5, pulse: .5, spine: .3, screen: .3, dose: .2 }, never: ['salvo'], courage: .75, trust: 1.5, relay: .6, slips: 2, fast: 1.2, mask: .1, pays: 3 },
  spc: { fleet: [7, 11], sizes: [.55, .4, .05], likes: { screen: .7, chase: .5, salvo: .4 }, never: ['pulse', 'dose', 'light', 'wall'], courage: .65, trust: 1, relay: .5, slips: 2, fast: 1.1, mask: .3, price: 40 },
  mma: { fleet: [6, 9], sizes: [0, .85, .15], likes: { dose: .7, chase: .7, wall: .4, salvo: .2 }, never: ['pulse', 'light', 'screen'], courage: .45, trust: 2, relay: .2, slips: 4, fast: 1, mask: 0 },
  cng: { fleet: [2, 4], sizes: [0, .85, .15], likes: { light: .6, dose: .5, wall: .5, screen: .3, chase: .3 }, never: ['salvo', 'pulse'], courage: .6, trust: 1.5, relay: .7, slips: 2, fast: 2, mask: .15 },
  // peace: it never raids, and it hunts only who has attacked it in the last PROVOKED days. shares: its friends get what it sees. fickle: it chooses its enemies again and again (turn() in intel-run.js). one: it builds each ship for one enemy, the way its fits are made (HABITS), so its answers differ more than those of a staff that plans against all
  uic: { fleet: [2, 3], sizes: [.4, .45, .15], likes: { wall: .8, screen: .7, light: .4, pulse: .3 }, never: ['salvo', 'dose'], courage: .8, trust: 1.3, relay: .8, slips: 2, fast: 1.1, mask: .1, peace: true, shares: true },
  // the ASI: its fit against each enemy brings the missiles already (HABITS), so more of them is no answer of its yards
  asi: { fleet: [2, 4], sizes: [.4, .5, .1], likes: {}, never: ['salvo'], courage: .5, trust: 3, relay: .8, slips: 4, fast: 1.5, mask: .5, pays: 5, fickle: true, tries: 8, one: true },
  xft: { fleet: [1, 2], sizes: [0, .7, .3], likes: {}, never: Object.keys(PACKS), courage: 0, trust: 0, relay: 0, slips: 0, fast: 0, mask: 0 },
};
export const NAMES = { gfd: 'Golden Federation', exu: 'Extrasolar Union', jsn: 'Jovian Systems Navy', nmb: 'No More Beyond Corporation', spc: 'Spacers Guild', mma: 'Perdition’s Reach', cng: 'The Congress', uic: 'Ultramarine Interstellar Combine', asi: 'Aggregated Synthetic Intelligence', xft: 'Xenoform Threats' };
export const FOLLOW = .85;                       // share of its fights in which a ship follows the plan of its doctrine; in the others the habit of its people wins
export const HALF = 30;                          // days after which a report counts half
export const COST = { ship: 60, arms: 8.3, nev: 1 / 60000, hop: 8, refit: .25, build: [14, 26, 48, 90], work: [4, 7, 12, 22], heal: .5 }; // metal for a large Union ship; other ships cost what they are worth (might() in intel.js), so equal metal gives equal strength; arms: what a doctrine adds to the price, times its share of the tonnes; nevenite for a tonne and a hop (HOP of the system map: 8 for a ship of 60,000 t); share of the price of a ship that a refit costs; days for a new ship and for a refit, by size; days of repair for each size step and full damage
export const HOPDAYS = 2;                        // days for one hop, the time that the Folder engine cools at a stop (the system map uses the same)
export const LOOK = { near: 25000, warm: 3e8, drones: 6 }; // m at which a watcher can tell weapons apart. W of heat for which the range in parts.js holds
// the places of the sample war: name, x, y (1 = the outer edge), owner, metal and nevenite for each day, rocks and dust that a watcher has in its way, station: sensor of the owner
// Capitals sit around the rim (r ~ 0.78..0.95); richer Nevenite and contested sites lie closer to the core.
export const SITES = [
  ['Calder', -.78, .36, 'exu', 14, .2, 1, 0], ['Meridian', -.62, .24, 'exu', 20, .3, 0, .1], ['Vane', -.56, .42, 'exu', 9, 0, 2, 0], ['North Shoal', .42, -.76, 'spc', 28, .4, 9, .3], ['South Shoal', -.48, -.74, 'nmb', 14, .9, 8, .3], ['Ostrava', -.82, -.34, 'gfd', 24, .35, 1, .2], ['Tern', .06, -.88, 'jsn', 12, .25, 1, 0], ['Sable', -.68, -.52, 'gfd', 14, .2, 2, 0], ['Corrie', .22, -.72, 'jsn', 16, .4, 1, .1], ['Lantern', .92, .12, 'mma', 38, .6, 4, .5], ['Quiet Reach', .68, .62, 'cng', 16, .5, 3, .2], ['The Narrows', .06, .08, null, 24, 1.15, 7, .6], ['West Drift', -.14, .88, 'uic', 18, .45, 5, .4], ['Cold Lane', .74, -.52, 'asi', 38, .55, 3, .2],
];
// Region topology: rim home systems (one per faction, on the outer edge) pushing inward through mid-ring hubs into the dense Nevenite & XFT core.
export const REGION = {
  core: [
    { key: 'core', name: 'Westerlund', rank: 'great', coreDepth: 1, pos: [0, 0, 0] },
  ],
  mid: [
    { key: 'mid_w', name: 'Cairn', rank: 'rich', coreDepth: .62, pos: [-1.4e16, 0, .6e16] },
    { key: 'mid_e', name: 'Harrow', rank: 'rich', coreDepth: .62, pos: [1.5e16, 0, -.5e16] },
  ],
  homes: {
    exu: { name: 'Tarn', angle: 2.71, radius: .92, hub: 'mid_w', rank: 'fair' },
    gfd: { name: 'Marl', angle: 3.52, radius: .95, hub: 'mid_w', rank: 'fair' },
    nmb: { name: 'Nadir', angle: 4.12, radius: .94, hub: 'mid_w', rank: 'fair' },
    jsn: { name: 'Orrery', angle: 4.78, radius: .91, hub: 'mid_e', rank: 'fair' },
    spc: { name: 'Keel', angle: 5.24, radius: .9, hub: 'mid_e', rank: 'fair' },
    asi: { name: 'Quill', angle: 5.76, radius: .96, hub: 'mid_e', rank: 'fair' },
    mma: { name: 'Rime', angle: .13, radius: .96, hub: 'mid_e', rank: 'fair' },
    cng: { name: 'Vigil', angle: .74, radius: .92, hub: 'mid_e', rank: 'fair' },
    uic: { name: 'Umber', angle: 1.73, radius: .92, hub: 'mid_w', rank: 'fair' },
  },
  coreSites: [
    { name: 'The Narrows', metal: 28, nev: 1.25, dust: .55, sys: 'core' },
    { name: 'Deep Lode', metal: 34, nev: 1.4, dust: .4, sys: 'core' },
    { name: 'Inner Drift', metal: 24, nev: 1.05, dust: .35, sys: 'core' },
    { name: 'Crown Belt', metal: 22, nev: .9, dust: .25, sys: 'core' },
    { name: 'Red Seam', metal: 26, nev: .85, dust: .3, sys: 'mid_w' },
    { name: 'Broken Spur', metal: 22, nev: .78, dust: .3, sys: 'mid_e' },
  ],
};
export const WAR = [['gfd', 'exu'], ['mma', 'gfd'], ['mma', 'exu'], ['mma', 'jsn'], ['mma', 'spc'], ['mma', 'nmb'], ['mma', 'cng'], ['mma', 'uic'], ['asi', 'mma']];
export const PROVOKED = 30, TURN = 15; // days that a peaceful faction remembers an attack; days between two decisions of a fickle one // who always fights whom. The seed adds more
