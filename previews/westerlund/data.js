// Names and words for the comparison page.
// The factions, with two design languages each. The models live in fleet-*.js. The last value: this fleet has no port and no module guide
export const FLEETS = [
  ['f2-spc', 'Spacers Guild', 'Nomads who never set foot on a world. They trade, salvage and sell information. Peaceful, until somebody provokes them.', 'spc'],
  ['f2-exu', 'Extrasolar Union', '“The Union”. In their own eyes, the rightful rulers of Sol and of all that is beyond it. Everybody else is a pretender.', 'exu'],
  ['f2-jsn', 'Jovian Systems Navy', '“Jupes” to their enemies. Diplomats who build alliances. Their weapons stay behind doors until talk has failed.', 'jsn'],
  ['f2-nmb', 'No More Beyond Corp.', 'Xenohumans without a world, with a trace of Xenoform DNA. They sell what others dare not collect. Few ships, small ships, terrible power.', 'nmb'],
  ['f2-uic', 'Ultramarine Interstellar Combine', '“The UIC”. A research corporation that wants the secrets of the Xenoforms and gives all that it learns to every human being. It takes people of every kind, but no robots and no AI. Peaceful, until somebody provokes them.', 'uic'],
  ['f2-gfd', 'Golden Federation', '“Feddies” to their enemies. An empire on Saturn, rich from its rings and moons. You are a friend or an enemy, and nothing else.', 'gfd'],
  ['f2-mma', 'Perdition’s Reach', '“Reachers”. Metahumans who believe that only submission to the Xenoforms can save mankind, so they destroy human fleets and colonies.', 'mma'],
  ['f2-cng', 'The Congress', 'Digital humans. One mind lives in many machine bodies, and makes no copies of itself. Polite, but they convert. Their ships stand upright and have no human crew.', 'cng'],
  ['f2-xft', 'Xenoform Threats', 'Crews say that they guard the nevenite. Nobody knows what they are, or what they want.', 'xft', true],
];
export const KINDS = [['ship', 'Ships'], ['struct', 'Structures'], ['port', 'Port'], ['mod', 'Module guide']];
// The class above capital. most: how many a faction can have at one time. war: it only fights, so it never hauls, trades or docks
export const SOVEREIGN = { n: '4', most: 1, war: true, text: 'Sovereign class: each faction has only one at a time. It is built only for war and never hauls, trades or docks at a port.' };
export const PORTS = ['Outpost', 'Base', 'City'];
// How many extra ships (set C), shipyards and defenses each fleet has now. A fleet that is not here has none yet
export const WORKS = { exu: { more: 1, def: 1 }, jsn: { def: 1 } };
// New designs of each faction, the newest first: [set, model, label]. Set P comes from new-<fleet>.js, set S (mining and boarding rigs) from rig-<fleet>.js; both wait for a Yes; every other set is already part of the fleet, so its pick is the pick of that model
export const NEWS = {
  cng: [['O', 'ship1', 'Small'], ['A', 'ship1', 'Small'], ['O', 'ship2', 'Cruiser'], ['A', 'ship2', 'Cruiser'], ['O', 'ship5', 'Large'], ['C', 'ship1', 'Large'], ['O', 'ship3', 'Capital'], ['A', 'ship3', 'Capital'], ['O', 'ship4', 'Sovereign'], ['A', 'ship4', 'Sovereign'], ['O', 'carrier1', 'Carrier'], ['C', 'carrier1', 'Carrier'], ['O', 'fighter1', 'Fighter'], ['C', 'fighter1', 'Fighter'], ['O', 'role6', 'Freighter'], ['R', 'role6', 'Freighter'], ['O', 'role9', 'Salvage ship'], ['R', 'role9', 'Salvage ship'], ['O', 'role13', 'Probe'], ['R', 'role13', 'Probe'], ['O', 'craft1', 'Shuttle'], ['R', 'craft1', 'Shuttle'], ['O', 'craft3', 'Tug'], ['R', 'craft3', 'Tug'], ['O', 'role2', 'Radiation ship'], ['R', 'role2', 'Radiation ship'], ['O', 'role8', 'Siege ship'], ['R', 'role8', 'Siege ship'], ['O', 'role11', 'Drones'], ['R', 'role11', 'Drones'], ['O', 'craft2', 'Mining ship'], ['R', 'craft2', 'Mining ship'], ['K', 'colony1', 'Capital colony'], ['K', 'colony2', 'Colony'], ['K', 'colony3', 'New colony'], ['P', 'station1', 'Station'], ['P', 'station2', 'Station'], ['P', 'station3', 'Station'], ['P', 'station4', 'Outpost'], ['S', 'rig1', 'Mining rig'], ['S', 'rig2', 'Boarding rig']],
  nmb: [['P', 'fighter1', 'Fighter'], ['P', 'drone1', 'Escort robot'], ['P', 'carrier1', 'Carrier'], ['P', 'ship1', 'Small'], ['P', 'ship2', 'Large'], ['P', 'ship4', 'Capital'], ['P', 'ship3', 'Sovereign'], ['P', 'role1', 'Gunboat'], ['P', 'role2', 'Gunship'], ['P', 'role3', 'Frigate'], ['P', 'role4', 'Missile ship'], ['P', 'role5', 'Cruiser'], ['P', 'role6', 'Freighter'], ['P', 'role8', 'Siege ship'], ['P', 'role9', 'Salvage ship'], ['P', 'role10', 'Sovereign'], ['P', 'role11', 'Attack drones'], ['P', 'role13', 'Probe'], ['P', 'craft1', 'Crew shuttle'], ['P', 'craft2', 'Mining ship'], ['P', 'craft3', 'Tug'], ['S', 'rig1', 'Mining rig'], ['S', 'rig2', 'Boarding rig']],
  mma: [['P', 'fighter1', 'Fighter'], ['P', 'carrier1', 'Carrier'], ['P', 'taker1', 'Taker'], ['P', 'ship1', 'Small'], ['P', 'ship2', 'Large'], ['P', 'ship3', 'Capital'], ['P', 'ship4', 'Sovereign'], ['P', 'ship5', 'Small B'], ['P', 'ship6', 'Large B'], ['P', 'ship7', 'Capital B'], ['P', 'ship8', 'Sovereign B'], ['P', 'role1', 'Gunboat'], ['P', 'role2', 'Gunship'], ['P', 'role3', 'Frigate'], ['P', 'role4', 'Missile ship'], ['P', 'role5', 'Cruiser'], ['P', 'role6', 'Freighter'], ['P', 'role8', 'Siege ship'], ['P', 'role10', 'Sovereign C'], ['P', 'role9', 'Salvage ship'], ['P', 'role11', 'Drones'], ['P', 'role13', 'Probe'], ['P', 'craft1', 'Mind ferry'], ['P', 'craft2', 'Mining ship'], ['P', 'craft3', 'Tug'], ['S', 'rig1', 'Mining rig'], ['S', 'rig2', 'Boarding rig'], ['P', 'station1', 'Outpost'], ['P', 'station2', 'Base'], ['P', 'station3', 'City']],
  exu: [['P', 'ship1', 'Patrol ship'], ['P', 'ship2', 'Cruiser'], ['P', 'ship3', 'Flagship'], ['P', 'ship4', 'Sovereign'], ['P', 'ship5', 'Sovereign'], ['P', 'carrier1', 'Carrier'], ['P', 'fighter1', 'Fighter'], ['P', 'role7', 'Fighter carrier'], ['Y', 'yard3', 'Shipyard'], ['P', 'role11', 'Attack boats'], ['P', 'role10', 'Sovereign'], ['P', 'role1', 'Gunboat'], ['P', 'role3', 'Frigate'], ['P', 'role4', 'Missile ship'], ['P', 'role5', 'Cruiser'], ['P', 'role6', 'Freighter'], ['P', 'role8', 'Siege ship'], ['P', 'role9', 'Salvage ship'], ['P', 'craft1', 'Crew shuttle'], ['P', 'craft2', 'Mining ship'], ['P', 'craft3', 'Tug'], ['P', 'craft4', 'Cargo tender'], ['P', 'role13', 'Probe'], ['S', 'rig1', 'Mining rig'], ['S', 'rig2', 'Boarding rig']],
  gfd: [['B', 'fighter1', 'Fighter'], ['B', 'fighter2', 'Robot fighter'], ['B', 'carrier1', 'Carrier'], ['A', 'ship1', 'Small'], ['A', 'ship2', 'Large'], ['A', 'ship3', 'Capital'], ['A', 'ship4', 'Sovereign'], ['B', 'ship1', 'Small'], ['B', 'ship2', 'Large'], ['B', 'ship3', 'Capital'], ['B', 'ship4', 'Sovereign'], ['R', 'role3', 'Frigate'], ['R', 'role4', 'Missile ship'], ['R', 'role5', 'Cruiser'], ['R', 'role8', 'Siege ship'], ['R', 'role10', 'Sovereign'], ['R', 'role1', 'Gunboat'], ['R', 'role2', 'Gunship'], ['R', 'role6', 'Freighter'], ['R', 'role7', 'Escort carrier'], ['R', 'role9', 'Salvage ship'], ['R', 'role13', 'Probe'], ['A', 'craft1', 'Crew shuttle'], ['A', 'craft2', 'Mining ship'], ['A', 'craft3', 'Tug'], ['B', 'craft1', 'Crew shuttle'], ['B', 'craft2', 'Mining ship'], ['B', 'craft3', 'Tug'], ['S', 'rig1', 'Mining rig'], ['S', 'rig2', 'Boarding rig']],
  jsn: [['P', 'fighter1', 'Fighter'], ['P', 'carrier1', 'Carrier'], ['P', 'ship1', 'Small'], ['P', 'ship2', 'Large'], ['P', 'ship3', 'Capital'], ['P', 'ship4', 'Sovereign'], ['D', 'def1', 'Defense'], ['S', 'rig1', 'Mining rig'], ['S', 'rig2', 'Boarding rig']],
  spc: [['P', 'fighter1', 'Fighter'], ['P', 'ship1', 'Small'], ['P', 'ship2', 'Large'], ['P', 'ship3', 'Capital'], ['P', 'ship4', 'Sovereign'], ['P', 'carrier1', 'Carrier'], ['P', 'role1', 'Gunboat'], ['P', 'role2', 'Gunship'], ['P', 'role3', 'Frigate'], ['P', 'role4', 'Missile ship'], ['P', 'role5', 'Cruiser'], ['P', 'role6', 'Freighter'], ['P', 'role7', 'Home ship'], ['P', 'role8', 'Siege ship'], ['P', 'role9', 'Salvage ship'], ['P', 'role10', 'Sovereign'], ['P', 'role13', 'Probe'], ['P', 'craft1', 'Crew shuttle'], ['P', 'craft3', 'Tug'], ['P', 'craft4', 'Cargo tender'], ['S', 'rig1', 'Mining rig'], ['S', 'rig2', 'Boarding rig'], ['K', 'colony1', 'Capital colony'], ['K', 'colony2', 'Colony']],
};
// ---------- the catalog: every model of a faction, by size, then type, then variant
export const SHELVES = { ship: ['Craft', 'Small', 'Large', 'Capital', 'Sovereign'], struct: ['Small', 'Medium', 'Large', 'Huge'] };
const KIND = { // key -> [size, type]. ship1..4 and the roles are the two older series; a line in OTHER wins
  ship1: ['Small', 'Patrol ship'], ship2: ['Large', 'Cruiser'], ship3: ['Capital', 'Flagship'], ship4: ['Sovereign', 'Sovereign'],
  role1: ['Small', 'Gunboat'], role2: ['Small', 'Gunship'], role3: ['Small', 'Frigate'], role4: ['Large', 'Missile ship'], role5: ['Large', 'Cruiser'], role6: ['Large', 'Freighter'], role7: ['Capital', 'Carrier'], role8: ['Capital', 'Siege ship'], role9: ['Large', 'Salvage ship'], role10: ['Sovereign', 'Sovereign'],
  fighter1: ['Craft', 'Fighter'], fighter2: ['Craft', 'Fighter'], drone1: ['Craft', 'Drones'], role11: ['Craft', 'Drones'], role13: ['Craft', 'Probe'], craft1: ['Craft', 'Shuttle'], craft2: ['Craft', 'Mining ship'], craft3: ['Craft', 'Tug'], craft4: ['Craft', 'Cargo tender'], rig1: ['Craft', 'Mining suit'], rig2: ['Craft', 'Boarding suit'], role12: ['Craft', 'Mining suit'], carrier1: ['Large', 'Carrier'], taker1: ['Craft', 'Boarding ship'],
  station1: ['Small', 'Outpost'], station2: ['Medium', 'Base'], station3: ['Large', 'City'], colony1: ['Huge', 'Capital colony'], colony2: ['Huge', 'Colony'], colony3: ['Huge', 'Colony under construction'],
  yard1: ['Small', 'Shipyard'], yard2: ['Medium', 'Shipyard'], yard3: ['Large', 'Shipyard'], yard4: ['Huge', 'Shipyard'], def1: ['Medium', 'Defense'], def2: ['Medium', 'Defense'], def3: ['Medium', 'Defense'], def4: ['Medium', 'Defense'],
};
const OTHER = {
  'spc-A-ship1': ['Small', 'Salvage ship'], 'spc-B-ship1': ['Small', 'Trader'], 'spc-P-ship1': ['Small', 'Trader'], 'spc-A-ship2': ['Large', 'Freighter'], 'spc-B-ship2': ['Large', 'Freighter'], 'spc-P-ship2': ['Large', 'Freighter'], 'spc-A-ship3': ['Capital', 'Clan ship'], 'spc-B-ship3': ['Capital', 'Clan ship'], 'spc-P-ship3': ['Capital', 'Clan ship'],
  'exu-A-ship3': ['Capital', 'Carrier'], 'exu-C-ship3': ['Capital', 'Siege ship'], 'exu-P-role11': ['Craft', 'Attack boats'], 'exu-P-ship5': ['Sovereign', 'Sovereign'], 'exu-P-carrier1': ['Large', 'Carrier'],
  'uic-A-ship3': ['Large', 'Freighter'], 'uic-B-ship2': ['Large', 'Freighter'], 'uic-B-ship3': ['Large', 'Freighter'], 'uic-R-role11': ['Craft', 'Remote probes'],
  'nmb-P-ship3': ['Sovereign', 'Sovereign'], 'nmb-P-ship4': ['Capital', 'Flagship'], 'nmb-P-carrier1': ['Small', 'Carrier'],
  'gfd-B-carrier1': ['Capital', 'Carrier'], 'cng-C-carrier1': ['Capital', 'Carrier'], 'mma-P-carrier1': ['Capital', 'Carrier'],
  'mma-P-ship5': ['Small', 'Patrol ship'], 'mma-P-ship6': ['Large', 'Cruiser'], 'mma-P-ship7': ['Capital', 'Flagship'], 'mma-P-ship8': ['Sovereign', 'Sovereign'],
  'cng-O-ship5': ['Large', 'Cruiser'], 'cng-O-carrier1': ['Capital', 'Carrier'], 'cng-O-role2': ['Small', 'Radiation ship'], 'cng-O-role6': ['Large', 'Tender'], 'cng-O-role9': ['Large', 'Boarding ship'], 'cng-O-craft1': ['Craft', 'Guest shuttle'],
  'cng-C-ship1': ['Large', 'Cruiser'], 'cng-R-role2': ['Small', 'Radiation ship'], 'cng-R-role6': ['Large', 'Tender'], 'cng-R-role9': ['Large', 'Boarding ship'], 'cng-R-craft1': ['Craft', 'Guest shuttle'],
  'cng-P-station1': ['Huge', 'Shipyard and station'], 'spc-P-role7': ['Capital', 'Home ship'], 'cng-P-station2': ['Large', 'Station'], 'cng-P-station3': ['Large', 'Station'], 'cng-P-station4': ['Small', 'Outpost'],
};
const ARCHIVE = { nmb: /^[ABR](ship|craft|role)/, mma: /^[ABR](ship|craft|role)/, exu: /^[ABCR](ship|craft|role)/ }; // old ships that the owner took off the page. The models stay in their files
// Ships that went to another faction: the pick of the new key starts as the pick of the old one. The white ships of No More Beyond belong to the UIC now
export const wasKey = (k) => (/^fleet2-uic-[ABR]-(ship|craft|role)/.test(k) ? k.replace('-uic-', '-nmb-') : '');
export const NEW_ONLY = ['cng']; // a faction that has only new designs
const seq = (set, key, n) => Array.from({ length: n }, (_, i) => [set, `${key}${i + 1}`]), shelf = {};
// [{ set, key, sec: ship | struct, size, type, fresh, no: number of the variant in its type }], the new designs first
export function catalog(f) { if (shelf[f]) return shelf[f]; const fresh = (NEWS[f] || []).map(([s, k]) => [s, k, 1]), have = new Set(fresh.map((q) => `${q[0]}${q[1]}`)), w = WORKS[f] || {};
  const old = NEW_ONLY.includes(f) ? [] : [...['A', 'B'].flatMap((s) => [...seq(s, 'ship', 4), ...seq(s, 'craft', 3), ...seq(s, 'station', 3)]), ...(w.more ? [['C', 'ship3']] : []), ...seq('R', 'role', f === 'xft' ? 10 : 13), ...seq('K', 'colony', f === 'xft' ? 0 : 3), ...seq('Y', 'yard', w.yard || 0), ...seq('D', 'def', w.def || 0)];
  const rank = Object.values(KIND).concat(Object.values(OTHER)).map((q) => q[1]), n = {}, list = [...fresh, ...old.filter(([s, k]) => !have.has(s + k) && !ARCHIVE[f]?.test(s + k))].map(([set, key, isNew]) => { const [size, type] = OTHER[`${f}-${set}-${key}`] || KIND[key], sec = /^(station|colony|yard|def)/.test(key) ? 'struct' : 'ship'; return { set, key, sec, size, type: f === 'xft' ? 'Form' : type, fresh: !!isNew }; });
  list.sort((a, b) => (a.sec > b.sec) - (a.sec < b.sec) || SHELVES[a.sec].indexOf(a.size) - SHELVES[b.sec].indexOf(b.size) || rank.indexOf(a.type) - rank.indexOf(b.type)); for (const q of list) { const k = q.sec + q.size + q.type; q.no = n[k] = (n[k] || 0) + 1; } return shelf[f] = list; }
export const DIRECTIONS = [
  ['c', 'Cold Frontier', 'Lonely, quiet, real'],
  ['l', 'Line of Battle', 'Heavy naval power'],
  ['a', 'The Aberrant', 'Alien dread'],
];
export const CUES = [
  ['last-beacon', 'Last Beacon', 'New: main menu and the edge of the map'],
  ['knife-range', 'Knife Range', 'New: a duel'],
  ['every-engine-lit', 'Every Engine Lit', 'New: the great fight'],
  ['no-carrier', 'No Carrier', 'New: after a loss'],
  ['theme-union', 'Extrasolar Union', 'New: faction theme'],
  ['theme-federation', 'Golden Federation', 'New: faction theme'],
  ['theme-navy', 'Jovian Systems Navy', 'New: faction theme'],
  ['theme-corporation', 'No More Beyond Corporation', 'New: faction theme'],
  ['theme-spacers', 'Spacers Guild', 'New: faction theme'],
  ['theme-reach', 'Perdition’s Reach', 'New: made again after your No'],
  ['theme-congress', 'The Congress', 'New: faction theme'],
  ['theme-uic', 'Ultramarine Interstellar Combine', 'New: faction theme'],
  ['theme-asi', 'Aggregate Super Intelligence', 'New: faction theme'],
  ['theme-xenoform', 'Xenoform Threats', 'New: faction theme'],
  ['battle-two-factions', 'Battle of two factions', 'New: you hear who fights. Full tracks, then the layers that the game mixes'],
  ['battle-uic', 'Ultramarine, Provoked', 'New: combat, the Combine'],
  ['battle-asi', 'Optimal Strike', 'New: combat, the ASI'],
  ['scene-gate', 'Precursor gate', 'New: scene, with three loops'],
  ['scene-capital', 'Capital', 'New: scene'],
  ['scene-boarding', 'Boarding', 'New: scene'],
  ['scene-hiding', 'Hiding', 'New: scene, with three layers to add'],
  ['exploration', 'Exploration', 'New'], ['turn-planning', 'Turn planning', 'New: time has stopped'],
  ['fleet-battle', 'Fleet battle', 'New: combat'], ['xenoform', 'Xenoform encounter', 'New: dread'],
];
export const DIR_SLUG = { 'cold-frontier': 'c', 'line-of-battle': 'l', 'the-aberrant': 'a' };
// Taken off the page: the Maintainer's No of 2026-12-22. The first part of the key, then the last parts
export const OUT = new Set(Object.entries({
  'music-perihelion': 'a c',
  'music-syzygy': 'a',
  'music-fleet-battle': 'a',
  'sfx-laser-beam': 'B1',
  'sfx-missile-launch': 'A2',
  'el-shields': 'c3 c1',
  'el-modules': 'a2',
  'el-blasts': 'a3',
  'el-camera': 'a3',
  'el-hub': 'c1 c3',
  'el-dock': 'c3 l1 c2 a2',
  'el-gravity': 'a2',
  'el-scales': 'c2',
  'el-hold': 'a3',
  'el-smash': 'c3 l3',
  'el-board': 'c1',
}).flatMap(([k, v]) => v.split(' ').map((x) => `${k}-${x}`)));
// Made again after a pick: a pick older than this time is about the version before, so the page does not show it. The database keeps it
export const AGAIN = Object.fromEntries([['fleet2-cng-P-station1 fleet2-cng-P-station3 fleet2-spc-P-ship1 fleet2-spc-P-ship2 fleet2-spc-P-ship3 fleet2-spc-P-fighter1 fleet2-mma-P-craft2', 1797985000000], ['el-modules-a3 el-shields-a3 el-shields-c2', 1797983700000], ['fleet2-gfd-R-role1 fleet2-gfd-R-role2 fleet2-gfd-R-role6 fleet2-gfd-R-role7 fleet2-gfd-R-role9 fleet2-gfd-R-role13 fleet2-gfd-A-craft1 fleet2-gfd-A-craft2 fleet2-gfd-A-craft3 fleet2-gfd-B-craft1 fleet2-gfd-B-craft2 fleet2-gfd-B-craft3', 1797983500000], ['fleet2-cng-P-station1 fleet2-nmb-P-fighter1 fleet2-nmb-P-ship2 fleet2-nmb-P-ship4 fleet2-spc-P-fighter1 fleet2-jsn-P-fighter1', 1797982900000], ['music-theme-reach-full fleet2-gfd-A-ship1 fleet2-gfd-A-ship2 fleet2-gfd-A-ship3 fleet2-exu-P-role9', 1797981246474], ['fleet2-gfd-A-ship4 fleet2-gfd-B-ship1 fleet2-gfd-B-ship2 fleet2-gfd-B-ship3 fleet2-gfd-B-ship4 fleet2-jsn-P-ship2 fleet2-jsn-P-ship3 fleet2-jsn-P-ship4 el-planets-c1 el-planets-l1', 1797979460856], ['fleet2-cng-A-ship1 fleet2-cng-A-ship2 fleet2-cng-A-ship3 fleet2-cng-A-ship4 fleet2-cng-C-ship1', 1797978435000], ['fleet2-nmb-P-ship1 fleet2-nmb-P-ship3', 1797977297000], ['el-map-l1 el-map-l3 el-map-c1 el-hub-a2 el-hub-c2 el-hex-l3 el-sky-a2 el-sky-a3 el-sky-c3 el-planets-a3 el-planets-l3', 1797978065000], ['el-dock-c1 el-dock-l2 fleet2-spc-K-colony1 fleet2-spc-K-colony2 fleet2-exu-C-more1', 1797975680336], ['el-scales-l1 el-scales-l2 el-scales-l3 el-disable-a1 el-disable-c2 el-disable-l2 el-disable-l3 el-smash-l1 el-board-a2 el-board-a3', 1797975076331], ['fleet2-exu-A-ship1 fleet2-exu-A-ship2 fleet2-exu-A-ship3 fleet2-exu-A-ship4 fleet2-gfd-A-ship1 fleet2-gfd-A-ship2 fleet2-gfd-A-ship3 fleet2-gfd-A-ship4 fleet2-exu-R-role2', 1797974077346], ['el-gates-l1 el-gates-l2 el-gates-l3 el-gates-c3 el-gates-a3', 1797952421000], ['el-gates-c1 el-gates-c2 el-gates-a1 el-gates-a2', 1797966547523], ['el-map-a1 el-map-a3 el-map-c2 el-map-c3 el-map-l2 el-hex-c1 el-hex-c2', 1797961814000], ['fleet2-spc-A-ship1 fleet2-spc-A-ship4 fleet2-spc-R-role12 fleet2-spc-A-craft3 fleet2-exu-R-role12 fleet2-exu-A-craft3 fleet2-jsn-R-role12 fleet2-jsn-A-craft3 fleet2-nmb-A-craft3 fleet2-gfd-A-craft3 fleet2-mma-R-role12', 1797962687180], ['el-disable-a1 el-disable-c2 el-disable-l3 el-smash-l1 el-board-a2 el-board-a3 fleet2-exu-Y-yard1', 1797968529015], ['sfx-xenoform-attack-A2 sfx-xenoform-attack-B2 sfx-ship-death-A2 sfx-ship-death-B2 sfx-autocannon-burst-A1 sfx-autocannon-burst-B1 sfx-autocannon-burst-A3 sfx-autocannon-burst-B3', 1797971050343], ['el-gravity-a3 el-gravity-c1 el-gravity-c3 el-gravity-l1 el-gravity-l3 el-blasts-c3 el-blasts-l2', 1797972426838], ['fleet2-cng-A-ship1 fleet2-cng-A-ship2 fleet2-cng-A-ship3 fleet2-cng-A-ship4 fleet2-cng-C-ship1 fleet2-cng-C-carrier1 fleet2-cng-C-fighter1 fleet2-cng-R-role2 fleet2-cng-R-role6 fleet2-cng-R-role8 fleet2-cng-R-role9 fleet2-cng-R-role11 fleet2-cng-R-role13 fleet2-cng-R-craft1 fleet2-cng-R-craft2 fleet2-cng-R-craft3 fleet2-gfd-A-ship1 fleet2-gfd-A-ship2 fleet2-gfd-A-ship3 fleet2-gfd-A-ship4 fleet2-gfd-B-ship1 fleet2-gfd-B-ship2 fleet2-gfd-B-ship3 fleet2-gfd-B-ship4 fleet2-gfd-B-carrier1 fleet2-gfd-B-fighter1 fleet2-gfd-B-fighter2 fleet2-gfd-A-craft1 fleet2-gfd-A-craft2 fleet2-gfd-A-craft3 fleet2-gfd-B-craft1 fleet2-gfd-B-craft2 fleet2-gfd-B-craft3 fleet2-gfd-R-role1 fleet2-gfd-R-role2 fleet2-gfd-R-role3 fleet2-gfd-R-role4 fleet2-gfd-R-role5 fleet2-gfd-R-role6 fleet2-gfd-R-role7 fleet2-gfd-R-role8 fleet2-gfd-R-role9 fleet2-gfd-R-role10 fleet2-gfd-R-role11 fleet2-gfd-R-role13 el-menu-c1 el-menu-l1 el-menu-a1 el-menu-c2 el-menu-l2 el-menu-a2 el-menu-c3 el-menu-l3 el-menu-a3 el-research-c1 el-research-l1 el-research-a1 el-map-c1 el-map-l1 el-map-a1 el-map-c2 el-map-l2 el-map-a2 el-map-c3 el-map-l3 el-map-a3 el-hub-a1 el-combat-c2 el-flight-c1 el-flight-a3 el-dock-a1', 1797986984412], ['el-board-a3 el-combat-a3 el-combat-c3 el-combat-l1 el-combat-l3 el-flight-a1 el-flight-a2 el-flight-a3 el-flight-c1 el-flight-c2 el-flight-c3 el-flight-l1 el-flight-l2 el-flight-l3 el-hex-a1 el-hex-a2 el-hex-a3 el-hex-c1 el-hex-c2 el-hex-c3 el-hex-l1 el-hex-l2 el-hex-l3 el-map-a1 el-map-a2 el-map-a3 el-map-c1 el-map-c2 el-map-c3 el-map-l1 el-map-l2 el-map-l3 el-raid-a1 el-raid-a2 el-raid-a3 el-raid-l1 el-raid-l3', 1797995974332], ['fleet2-exu-P-craft3 fleet2-nmb-P-craft3 fleet2-gfd-A-craft3 fleet2-gfd-B-craft3 fleet2-jsn-A-craft3 fleet2-jsn-B-craft2 fleet2-jsn-B-craft3 fleet2-mma-P-craft2 fleet2-mma-P-craft3 fleet2-spc-P-craft3 fleet2-spc-A-craft2 fleet2-spc-A-craft3 fleet2-spc-B-craft2 fleet2-spc-B-craft3 fleet2-uic-A-craft2 fleet2-uic-A-craft3 fleet2-uic-B-craft2 fleet2-uic-B-craft3 fleet2-gfd-R-role1 fleet2-gfd-R-role2 fleet2-gfd-R-role3 fleet2-gfd-R-role5 fleet2-gfd-R-role7 fleet2-gfd-R-role8 fleet2-gfd-R-role10', 1797996924418], ['fleet2-cng-P-station1 fleet2-cng-P-station2 fleet2-cng-P-station3 fleet2-cng-P-station4 fleet2-cng-K-colony1 fleet2-cng-K-colony2 fleet2-cng-K-colony3', 1797993600000], ['el-combat-c1 el-combat-a1 el-flight-l1 el-flight-l3 el-hex-l1 el-hex-c2 el-hex-c3 el-map-c1 el-map-l1 el-map-a1 el-map-c2 el-map-l2 el-map-a2 el-map-c3 el-map-l3 el-map-a3', 1797997025773], ['el-combat-a2 el-build-l1 el-build-a1 el-build-c1 el-menu-l2 el-map-c1 el-map-l1 el-map-a1 el-map-c2 el-map-l2 el-map-a2 el-map-c3 el-map-l3 el-map-a3', 1797997368885], ['el-map-c1 el-map-a1 el-map-c2 el-map-l2 el-map-a2 el-map-c3 el-map-l3 el-map-a3 el-fleet-l1 el-research-c1 el-menu-a3 fleet2-cng-P-station1 fleet2-cng-P-station2 fleet2-cng-P-station3 fleet2-cng-P-station4', 1797998195514], ['el-combat-c1 el-combat-l1 el-combat-a1 el-combat-c2 el-combat-l2 el-combat-a2 el-combat-c3 el-combat-l3 el-combat-a3 el-map-a2', 1797999535768]].flatMap(([l, t]) => l.split(' ').map((k) => [k, t])));

// Groups of the Sounds tab in their order: [group in sfx.json, heading]. A group with no rows does not show
export const SOUNDS = [['weapons', 'New: weapons'], ['defenses', 'New: defenses'], ['boarding', 'New: boarding'], ['world', 'New: places'], ['interface', 'New: interface'], ['', 'First list']];
