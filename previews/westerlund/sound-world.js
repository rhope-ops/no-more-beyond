// The sounds of the seven elements that had none (sky, planets, endless space, hex grid, system map, Ship Hub, station dock) and of The Congress. Data and one small helper.
// The files: tools/music/westerlund_sfx_world.py (list audio/sfx-new.json). sound-cues.js takes WORLD, WORLD_FILMS, WORLD_LEAD and WORLD_SHIPS into its own lists; the words of a line are explained there.
// Each film has its own sound, with the name of the film: sky-c1, hex-a3. A bed lies under it. '~': heard inside the hull.
// A film whose clock can jump (a click sets it back) cannot use seconds from the start, so it says itself what happens: ear() for the clock of the film.
import { ARMS, FLEETS } from './sound-bus.js';
import { MORE, MORE_NAMES } from './sound-heavy.js';

const ELEMENTS = ['sky', 'planets', 'wild', 'hex', 'map', 'hub', 'dock'], NINE = ['c1', 'c2', 'c3', 'l1', 'l2', 'l3', 'a1', 'a2', 'a3'];
const BEDS = { cab: 'bed-ship', con: 'bed-console', far: 'bed-far' };

// name -> [sound.version, level]
// The Congress (tools/music/westerlund_congress.py). cng-weapon is the whole act: it fills at 0, the slit opens at 1.35, the shot is at 2.62, it is shut at 5.0 seconds. A third value: seconds of one beat
const CONGRESS = {
  'cng-weapon': ['congress-weapon.1'], 'cng-weapon2': ['congress-weapon.2'], 'cng-weapon3': ['congress-weapon.3'], 'cng-charge': ['congress-charge.1'], 'cng-charge2': ['congress-charge.2'], 'cng-charge3': ['congress-charge.3'],
  'cng-open': ['congress-slit.1'], 'cng-shut': ['congress-slit.2'], 'cng-mouth': ['congress-slit.3'], 'cng-shot': ['congress-shot.1'], 'cng-slug': ['congress-shot.2'], 'cng-rays': ['congress-shot.3'],
  'cng-pulse': ['congress-pulse.1'], 'cng-pulse2': ['congress-pulse.2'], 'cng-pulse3': ['congress-pulse.3'], 'cng-relay': ['congress-relay.1'], 'cng-pass': ['congress-relay.2'], 'cng-limp': ['congress-relay.3'],
  'cng-drive': ['congress-drive.1', .8], 'cng-tower': ['congress-drive.2', .8], 'cng-sprint': ['congress-drive.3', .8], 'cng-march': ['congress-bodies.1', 1, .8], 'cng-wake': ['congress-bodies.2'], 'cng-turn': ['congress-bodies.3'],
  'cng-dock': ['congress-dock.1'], 'cng-cross': ['congress-dock.2'], 'cng-leave': ['congress-dock.3'], heavy: ['armor-hit-new.1'],
};
// Fighters, machines and the lids of the Navy (tools/music/westerlund_sfx_crews.py). fly-launch1: 1 a pilot (Union, Navy, Spacers), 2 robots (Golden Federation), 3 bodies (The Congress), 4 a brood (Perdition's Reach). NMB flies all of them
const CREWS = {
  ...Object.fromEntries(['launch', 'pass', 'swarm', 'land'].flatMap((k) => [1, 2, 3, 4].map((i) => [`fly-${k}${i}`, [`fighter-${k === 'land' ? 'landing' : k}.${i}`]]))),
  'grip-rock': ['legs-grip.1'], 'grip-hull': ['legs-grip.2'], 'grip-flesh': ['legs-grip.3'], 'cut-rock': ['crew-laser.1', .8], 'cut-plate': ['crew-laser.2', .8], 'cut-pack': ['crew-laser.3', .8], 'torn-pulled': ['module-torn.1'], 'torn-cut': ['module-torn.2'], 'torn-eaten': ['module-torn.3'],
  'jsn-lid': ['navy-lid-open.1'], 'jsn-slit': ['navy-lid-open.2'], 'jsn-open': ['navy-lid-open.3'], 'jsn-lid-shut': ['navy-lid-shut.1'], 'jsn-slit-shut': ['navy-lid-shut.2'], 'jsn-shut': ['navy-lid-shut.3'],
};
// The playable fight, own guns, debris, intelligence, screens, UIC and ASI (tools/music/westerlund_sfx_orders.py)
const nine = (sound, names) => names.split(' ').map((n, i) => [n, [`${sound}.${i + 1}`]]);
const ORDERS = Object.fromEntries([
  ...nine('defense-order', 'order-dodge order-roll order-overcharge order-barrage order-decoy order-sand order-vent order-drop order-raise order-seal'), ...nine('fight-state', 'go-fight go-auto go-flee time-runs time-stops victory defeat in-sight'),
  ...nine('gun-load', 'load-rail load-laser load-spine load-beam'), ...nine('debris-bounce', 'bounce-plate bounce-frame bounce-pipe bounce-large'), ...nine('intel-desk', 'intel-report intel-refit intel-hunt intel-lie'), ...nine('screen-tap', 'tap-build tap-research tap-crew tap-fleet tap-menu tap-flight tap-combat'),
  ...nine('uic-weapon', 'uic-pulse uic-lance uic-rail'), ...nine('uic-engine', 'uic-idle uic-burn uic-survey'), ...nine('uic-arms', 'uic-beam uic-spine uic-cells uic-guard uic-cutter'), ...nine('uic-drive', 'uic-jump uic-probe'), ...nine('uic-alarm', 'uic-attention uic-danger uic-clear'), ...nine('asi-weapon', 'asi-needle asi-cut asi-volley asi-strike'), ...nine('asi-engine', 'asi-idle asi-turn asi-near'), ...nine('asi-alarm', 'asi-offer asi-target asi-verdict'),
]);
// The heavy set (tools/music/westerlund_heavy.py; the page picks version and distance in sound-bus.js). It takes the place of the old files under the same names. Third value: seconds of one beat of the loop
const HEAVY = {
  ...Object.fromEntries(Object.entries({ rail: 'rail rail2 rail3', spine: 'spine', siege: 'particle particle2 heat', laser: 'laser', launch: 'launch volley', pd: 'pd pop pop2', shield: 'shield shield2', hull: 'hit heavy', impact: 'boom boom2 inside', death: 'broken chain', reactor: 'reactor', charge: 'charge',
    tear: 'shear snap buckle', vent: 'vent', poweroff: 'power power2 seize', ram: 'ram ram2', hatch: 'hatch', fall: 'down down2', glance: 'glance', rock: 'rock rockcrack', keel: 'bendhull', jump: 'jump jump1 jumpbig', plasma: 'plasma plasma2', gravity: 'gfire gfire2', line: 'cut cut2', clamp: 'clamp', unclamp: 'clampoff', plate: 'plate', uiselect: 'select', uiconfirm: 'ack', uicannot: 'cannot', uiwarning: 'warn' }).flatMap(([f, l]) => l.split(' ').map((n) => [n, [`heavy-${f}.1`]]))),
  ...Object.fromEntries(FLEETS.flatMap((f) => Object.keys(ARMS).map((k) => [`${f}-${k}`, [`heavy-${f}${k}.1`]]))), // exu-rail: the railgun of the Union
  ...Object.fromEntries(FLEETS.map((f) => [`${f}-drive`, [`heavy-${f}drive.1`]])), thunk: ['heavy-clamp.1', .6], notch: ['heavy-plate.1', .6],
  flak: ['heavy-flak.1', .8, 1.3333], flak2: ['heavy-flak.1', .8, 1.3333], slab: ['heavy-hull.1', .8], laser: ['heavy-laser.1', .8], pop: ['heavy-pd.1', .8], pop2: ['heavy-pd.1', .8], heat: ['heavy-siege.1', .8],
};
// the hidden weapons of The Congress and of the Navy in the Ships tab: [name, level, shortest pause in seconds]
export const WORLD_SHIPS = { 'cng-mouth': ['cng-mouth', .9, .5], 'cng-shut': ['cng-shut', .9, .5], 'jsn-open': ['jsn-open', .9, .5], 'jsn-shut': ['jsn-shut', .9, .5] };
export const WORLD = Object.fromEntries([...ELEMENTS.flatMap((e) => NINE.map((v, i) => [`${e}-${v}`, [`${e}.${i + 1}`]])), ...Object.entries(BEDS).flatMap(([k, f]) => ['c', 'l', 'a'].map((d, i) => [k + d, [`${f}.${i + 1}`, .8]])), ...Object.entries(CONGRESS), ...Object.entries(CREWS), ...Object.entries(ORDERS), ...Object.entries(HEAVY), ...Object.entries(MORE_NAMES)]); // the heavy sounds come last, so they win; the lists above stay for an old file that somebody picks
export const WORLD_LEAD = { ...Object.fromEntries(Object.entries(MORE).filter(([, q]) => q[5]).map(([k, q]) => [`heavy-${k}.1`, q[5]])), 'heavy-reactor.1': .52, 'heavy-jump.1': .7, 'planets.6': .5, 'sky.8': .7, 'wild.7': 1.9, 'sky.5': 1.5 };

// the same words again every `step` seconds, for a film without an end (ten minutes)
const every = (step, from, words, to = 600) => { const l = []; for (let t = from; t < to; t += step) l.push(`${t.toFixed(2)} ${words}`); return l.join('; '); };
const bed = (n, v) => `0-99999 ${n} ${v}`, line = (...l) => l.filter(Boolean).join('; ');

export const WORLD_FILMS = {
  // ---------- skies: 60 s, the ship cruises. l1 to a3: what the sky does
  'sky-c1': '0-60 cabc~ .6; 5 sky-c1 .8; 27 sky-c1 .6 -.3; 47 sky-c1 .7 .2',
  'sky-c2': '0-60 cabc~ .6; 4 sky-c2 .9; 22 sky-c2 .7; 41 sky-c2 .8',
  'sky-c3': '0-60 farc .5; 6 sky-c3 .8 .1; 21 sky-c3 .7; 40 clampoff~ .3; 44 sky-c3 .7 -.1',
  'sky-l1': '0-60 cabl~ .7; 6 sky-l1 .8; 26 sky-l1 .7; 45 sky-l1 .8',
  'sky-l2': '0-60 cabl~ .6; 6 sky-l2 1; 30 sky-l2 .7 .3; 50 sky-l2 .8 -.2',
  'sky-l3': '0-60 cabl~ .6; 3 sky-l3 .9; 22 sky-l3 .8; 42 sky-l3 .9',
  'sky-a1': '0-60 caba~ .6; 10 sky-a1 .6; 25 sky-a1 .8; 39 sky-a1 1',
  'sky-a2': '0-60 caba~ .5; 5 sky-a2 .45 .2; 10 sky-a2 .9; 15 sky-a2 .45 .2; 20 sky-a2 .9; 25 sky-a2 .45 .2; 30 sky-a2 .9; 35 sky-a2 .45 .2; 40 sky-a2 .9; 45 sky-a2 .45 .2; 50 sky-a2 .9; 55 sky-a2 .45 .2', // the star turns once in ten seconds: a strong beam, then a weak one
  'sky-a3': '0-60 fara .5; 7 sky-a3 .8 -.2; 26 sky-a3 .7 .2; 45 sky-a3 .8',
  // ---------- planets and moons
  'planets-c1': '0-60 cabc~ .5; 5 planets-c1 .8; 24 planets-c1 .6 .3; 43 planets-c1 .7 -.2',
  'planets-c2': '0-60 cabc~ .5; 4 planets-c2 .8 .1; 19 planets-c2 .6 -.4; 33 planets-c2 .8; 49 planets-c2 .6 .4',
  'planets-c3': '0-60 cabc~ .6; 5 planets-c3~ .8 .2; 12.6 planets-c3~ .5 -.4; 19.7 planets-c3~ .7; 29 planets-c3~ .6 .5; 36.8 planets-c3~ .8 -.2; 45.5 planets-c3~ .5 .3; 53.7 planets-c3~ .7',
  'planets-l1': '0-60 cabl~ .6; 3.6 planets-l1 .8 -.3; 14.4 planets-l1 .6 .2; 26.1 planets-l1 .8 -.4; 37.8 planets-l1 .6; 48.6 planets-l1 .8 -.2', // the lightning flashes each 0.9 s: one roll stands for many
  'planets-l2': '0-60 farl .5; 5 planets-l2 .8; 27 planets-l2 .7; 47 planets-l2 .8',
  'planets-l3': '0-60 cabl~ .6; 1 planets-l3 .8; 7 planets-l3 .7 -.3; 13 planets-l3 .8 .3; 19 planets-l3 .7; 25 planets-l3 .8 -.1; 31 planets-l3 .7 .1; 37 planets-l3 .8 -.3; 43 planets-l3 .7 .3; 49 planets-l3 .8; 55 planets-l3 .7 -.1',
  'planets-a1': '0-60 caba~ .5; 4 planets-a1 .8 .2; 16 planets-a1 .7; 29 planets-a1 .9 .2; 43 planets-a1 .8',
  'planets-a2': '0-60 fara .4; 26 planets-a2 .7; 33 planets-a2 .9; 48 planets-a2 .6', // the seams open from 26 to 40 and close from 48 to 58
  'planets-a3': '0-54 caba~ .5; 2 planets-a3 .8; 10.98 planets-a3 .8; 19.95 planets-a3 .8; 28.93 planets-a3 .8; 37.9 planets-a3 .8; 46.88 planets-a3 .8', // one wave of light in 8.98 s
  // ---------- endless space: no end, and a new place at any time
  'wild-c1': line(bed('cabc~', .6), every(17, 4, 'wild-c1~ .8')), 'wild-l1': line(bed('cabl~', .6), every(21, 5, 'wild-l1 .8')), 'wild-a1': line(bed('caba~', .5), every(14.14, 6, 'wild-a1 .9')), // the star of place 22 turns once in 14.14 s
  'wild-c2': line(bed('farc', .4), every(18, 5, 'wild-c2 .7')), 'wild-l2': line(bed('cabl~', .5), every(19, 4, 'wild-l2 .8')), 'wild-a2': line(bed('fara', .4), every(22, 5, 'wild-a2 .8')),
  'wild-c3': line(bed('cabc~', .5), every(17, 5, 'wild-c3 .7')), 'wild-l3': line(bed('cabl~', .5), every(11, 4, 'wild-l3 .8')), 'wild-a3': line(bed('caba~', .5), every(16, 4, 'wild-a3~ .8')),
  // ---------- screens and maps that say themselves what happens: only the bed. The ship builder has none: "a weird horrible background sound" (the Administrator, 2026-12-24). field: the fight (sound-fight.js)
  ...Object.fromEntries(['field-c1 conc', 'field-l1 conl', 'field-a1 cona', 'intel-c1 conc', 'intel-l1 conl', 'intel-a1 cona', 'works-c1 cabc~', 'works-l1 cabl~', 'works-a1 cabc~', 'research-c1 conc', 'research-l1 conl', 'research-a1 cona', 'crew-c1 cabl~', 'fleet-l1 conl', ...NINE.flatMap((v) => [`menu-${v} far${v[0]}`, `flight-${v} cab${v[0]}~`, `combat-${v} con${v[0]}`])].map((x) => x.split(' ')).map(([k, b]) => [k, bed(b, .4)])),
  // ---------- charts and screens: here only the bed, and in the hub and the dock the part that is shown first. The rest comes from the film itself
  ...Object.fromEntries(['hex', 'map'].flatMap((e) => NINE.map((v) => [`${e}-${v}`, bed(`con${v[0]}`, .5)]))),
  ...Object.fromEntries(['hub', 'dock'].flatMap((e) => NINE.map((v) => [`${e}-${v}`, line(bed(`con${v[0]}`, .4), `.8 ${e}-${v} .7`)]))),
};

// what a chart does, by its own clock: [seconds of one round (0: the clock does it), line]
const CLOCKS = {
  'hex-c1': [18, '1 hex-c1 .8; 5 select .5; 5.1 hex-c1 .5; 8 push~ .5; 14.5 ack .4'],
  'hex-c2': [21.6, '1.8 hex-c2 .9; 4.4 hex-c2 .9; 7 hex-c2 .9; 9.6 hex-c2 .9; 12.2 hex-c2 .9; 14.8 hex-c2 .9; 16.2 clamp~ .4'],
  'hex-c3': [0, '.8 hex-c3 .9; 5 hex-c3 .6; 7 push~ .5; 9.5 hex-c3 .9; 12 ack .3'],
  'hex-l1': [0, '.8 hex-l1 .8; 5 hex-l1 .6 .3; 7 push~ .5; 12 ack .3'],
  'hex-l2': [0, '3 select .4; 7 hex-l2 .9; 8.67 hex-l2 .8; 10.33 hex-l2 .8; 12 ack .3'],
  'hex-l3': [0, '3 select .4; 7 push~ .5; 7.6 hex-l3 1'],
  'hex-a1': [0, '3.5 hex-a1 .9; 7 push~ .5; 9.85 hex-a1 .7'],
  'hex-a2': [0, '3 select .3; 7 push~ .5; 8.93 hex-a2 .8; 10.07 hex-a2 .9; 12 hex-a2 1'],
  'hex-a3': [0, '3 select .3; 7 push~ .4; 8.95 hex-a3 .9'],
  'map-c3': [27, '2.2 map-c3 .8; 7.6 map-c3 .9; 23 map-c3 .6'],
};
// the hop on each map where you travel, by the class name of the map
export const HOP_SOUND = { row: 'map-c2', light: 'map-a1', back: 'map-c2', land: 'map-l2', rings: 'map-a3' };
// ear(key)(t, heard): call it on each picture with the clock of the film. It puts what happened since the last picture into heard. A jump of the clock plays nothing
export const ear = (key) => {
  const [round, text] = CLOCKS[key] || [0, ''], l = text.split(';').filter((x) => x.trim()).map((x) => { const [s, n, v, p = 0] = x.trim().split(/\s+/); return [+s, n, +v, +p]; }); let was = -1;
  return (t0, heard) => { const t = round ? t0 % round : t0; if (t < was) was = -1; if (t - was < 1.2) for (const [s, ...q] of l) if (s > was && s <= t) heard.push(q); was = t; };
};
