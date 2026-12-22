// Names and words for the comparison page. The ships live in ships-*.js.
export const FACTIONS = [
  ['nmb', 'NMB Corp', 'Corporate money and no visible effort: white ceramic, black glass, one saffron line.'],
  ['gfd', 'Golden Federation', 'An old state that still parades: midnight navy, aged brass, white enamel, spires.'],
  ['exu', 'Extrasolar Union', 'Raiders in other people’s ships: bare blackened steel, rams, chains, oxblood paint.'],
  ['spc', 'Spacers', 'Families who built their own fleet: faded containers, gold foil, patched cloth, ice.'],
  ['xft', 'Xenoforms', 'Grown machines. No windows, no engines, no guns, no front. Their parts drift.'],
];
// Second round: one language per faction, two to choose from. The models live in fleet-*.js. The last value: this fleet has no port and no module guide
export const FLEETS = [
  ['f2-spc', 'Spacers', 'Nomads who never set foot on a world. They trade, salvage and sell information. Peaceful, until somebody provokes them.', 'spc'],
  ['f2-exu', 'Extrasolar Union', '“The Union”. In their own eyes, the rightful rulers of Sol and of all that is beyond it. Everybody else is a pretender.', 'exu'],
  ['f2-jsn', 'Jovian Systems Navy', '“Jupes” to their enemies. Diplomats who build alliances. Their weapons stay behind doors until talk has failed.', 'jsn'],
  ['f2-nmb', 'No More Beyond Corp.', 'Xenohumans without a world, with a trace of Xenoform DNA. They sell what others dare not collect. Few ships, small ships, terrible power.', 'nmb'],
  ['f2-gfd', 'Golden Federation', '“Feddies” to their enemies. An empire on Saturn, rich from its rings and moons. You are a friend or an enemy, and nothing else.', 'gfd'],
  ['f2-mma', 'Perdition’s Reach', '“Reachers”. Metahumans who believe that only submission to the Xenoforms can save mankind, so they destroy human fleets and colonies.', 'mma'],
  ['f2-xft', 'Xenoform Threats', 'They guard the nevenite. Nobody knows what they are, or what they want.', 'xft', true],
];
export const KINDS = [['ship', 'Ships'], ['role', 'Roles'], ['craft', 'Small craft'], ['station', 'Stations'], ['colony', 'Colonies'], ['yard', 'Shipyards'], ['def', 'Defenses'], ['port', 'Port'], ['mod', 'Modules']];
// The class above capital. most: how many a faction can have at one time. war: it only fights, so it never hauls, trades or docks
export const SOVEREIGN = { n: '4', most: 1, war: true, text: 'Sovereign class: each faction has only one at a time. It is built only for war and never hauls, trades or docks at a port.' };
export const SIZES = { ship: ['Small', 'Large', 'Capital', 'Sovereign'], station: ['Outpost', 'Base', 'City'], port: ['Outpost', 'Base', 'City'], craft: ['Crew shuttle', 'Miner', 'Tug'], role: ['Gunboat', 'Gunship', 'Frigate', 'Missile ship', 'Cruiser', 'Freighter', 'Drone carrier', 'Siege ship', 'Salvage ship', 'Sovereign', 'Drones', 'Mining suit', 'Probe'], colony: ['Capital', 'Normal', 'Crescent'], yard: ['Small', 'Medium', 'Large', 'Sovereign'], def: ['Defense 1', 'Defense 2', 'Defense 3', 'Defense 4'] };
// How many shipyards and defenses each fleet has now (works-<fleet>.js). A fleet that is not here has none yet, and its buttons say so
export const WORKS = { exu: { yard: 1, def: 1 } };
export const MADE = (f, kind) => (kind === 'yard' || kind === 'def' ? WORKS[f.replace('f2-', '')]?.[kind] || 0 : Infinity);
// The sets of models of a kind, one letter each: A and B are the two languages, R the roles, K the colonies, Y the shipyards, D the defenses. Every set of a faction can appear in a game: a new game picks at random
export const SETS = (kind) => ({ role: ['R'], colony: ['K'], yard: ['Y'], def: ['D'] })[kind] || ['A', 'B'];
export const CLASSES = [['f', 'Frigate'], ['c', 'Cruiser'], ['b', 'Capital ship']];
export const DIRECTIONS = [
  ['c', 'Cold Frontier', 'Lonely, quiet, real'],
  ['l', 'Line of Battle', 'Heavy naval power'],
  ['a', 'The Aberrant', 'Alien dread'],
];
export const IDEAS = {
  c1: ['Long Haul', 'The crew lives far from everything that is hot.'],
  c2: ['Behind the Shield', 'A sacrificial face takes the dust; the ship hides behind it.'],
  c3: ['Wheelhouse', 'Gravity is a machine that turns, and people live in it.'],
  l1: ['Broadside', 'Slabs, belts and rows of guns.'],
  l2: ['Spinal Lance', 'The gun came first; the ship is built round it.'],
  l3: ['Citadel', 'A tower or a fortress under way.'],
  a1: ['Ribcage', 'An open skeleton round something that glows.'],
  a2: ['Absence', 'A black shape with a piece missing.'],
  a3: ['Bloom', 'One part repeated until it becomes a ship.'],
};
export const CUES = [
  ['theme-union', 'Extrasolar Union', 'New: faction theme'],
  ['theme-federation', 'Golden Federation', 'New: faction theme'],
  ['theme-navy', 'Jovian Systems Navy', 'New: faction theme'],
  ['theme-corporation', 'No More Beyond Corporation', 'New: faction theme'],
  ['theme-spacers', 'Spacers', 'New: faction theme'],
  ['theme-reach', 'Perdition’s Reach', 'New: faction theme'],
  ['theme-xenoform', 'Xenoform Threats', 'New: faction theme'],
  ['battle-two-factions', 'Battle of two factions', 'New: Federation against Union, a first test'],
  ['scene-gate', 'Precursor gate', 'New: scene, with three loops'],
  ['scene-capital', 'Capital', 'New: scene'],
  ['scene-boarding', 'Boarding', 'New: scene'],
  ['scene-hiding', 'Hiding', 'New: scene, with three layers to add'],
  ['perihelion', 'Perihelion', 'Track from the first game'], ['the-long-fall', 'The Long Fall', 'Track from the first game'],
  ['no-more-beyond', 'No More Beyond', 'Track from the first game'], ['syzygy', 'Syzygy', 'Track from the first game'],
  ['exploration', 'Exploration', 'New'], ['turn-planning', 'Turn planning', 'New: time has stopped'],
  ['fleet-battle', 'Fleet battle', 'New: combat'], ['xenoform', 'Xenoform encounter', 'New: dread'],
];
export const DIR_SLUG = { 'cold-frontier': 'c', 'line-of-battle': 'l', 'the-aberrant': 'a' };
// My view of AG's 20 elements: [group, element, verdict, what I would do]. Checked by running both files and reading their code.
export const TAKE = [
  ['Units', 'Ships', 'Rebuild', 'You were right. Four of the five factions use one hull at three sizes: ×0.78, ×1.04 and ×1.48. NMB has 676 triangles at every size. Only the Xenoforms add parts.'],
  ['Units', 'Stations', 'Rebuild', 'One mast with a ring, recoloured per faction. They should be places: a yard, a customs house, a town. In my test they also looked see-through.'],
  ['Units', 'Modules on the hull', 'Keep the idea', 'Eight real parts that fire, burn and break off is the best idea in the file. The parts are too small to read in a fight.'],
  ['Combat', 'Camera', 'Keep the idea', 'Cutting from the gun bay to the shot to the impact works. The wide shot leaves most of the screen empty.'],
  ['Combat', 'Railguns', 'Rework', 'A bright streak. The weight is missing: recoil, a long silent wait, then metal coming off the target.'],
  ['Combat', 'Lasers', 'Rework', 'Four coloured beams read as neon. In a vacuum you would see only the lens and the metal that boils where it lands.'],
  ['Combat', 'Missiles', 'Rework', 'The salvo reads well. Give each missile a burn, a coast and a last turn, and let point defence answer it.'],
  ['Combat', 'Shields', 'Rebuild', 'An egg of hexagons, always on, hides the ship. Show a shield only where and when something hits it.'],
  ['Combat', 'Damage', 'Keep and extend', 'Parts break off cleanly. You asked for slow and physical, so add bent frames, leaking air, fires that die, and wrecks that stay.'],
  ['Combat', 'Folder Drive breach', 'Rebuild', 'It fills the screen with white, so you see nothing. The rare huge event should bend the view, go quiet and leave a hole.'],
  ['World', 'Folder Gates', 'Rebuild', 'A tilted ring with blue jets is a familiar film gate. You want old, huge, still and wrong, so nothing should light up to welcome you.'],
  ['World', 'Planets and moons', 'Keep and improve', 'The scale beside the drydock is the strongest image in either file. The gas giant bands need weather.'],
  ['World', 'The hex plane', 'Keep', 'The angled grid under real bodies does what you asked. Thinner lines near the ship would help.'],
  ['World', 'System map', 'Keep the layout', 'Orbits, a list and a detail panel are clear. It could be any star; Westerlund 1 should glare.'],
  ['World', 'Nebula and stars', 'Rework', 'The same brown and blue cloud is behind everything, so no place has its own sky.'],
  ['Interface', 'Title screen', 'Rework', 'The opening text is good. Two of the four big buttons are locked, and the picture says nothing about the game.'],
  ['Interface', 'Flight display', 'Rework', 'Small spaced capitals and many boxes. You asked for a quiet instrument panel that shows detail when you select something.'],
  ['Interface', 'Dock and ship menus', 'Rework', 'Hexagon buttons take the space that prices and choices need. Large parts of the panel are empty.'],
  ['Sound', 'Music', 'Replace', 'Drone and pulse with no tune and no change. Your four tracks have real melodies, so I built on those.'],
  ['Sound', 'Sound effects', 'Replace', 'Short synth blips with no weight, room or distance.'],
];
// the size of each role, for the label in the grid
export const ROLE_SIZE = ['small', 'small', 'small', 'large', 'large', 'large', 'capital', 'capital', 'large', '', '', ''];
// Taken off the page: the Maintainer's No of 2026-12-22. The first part of the key, then the last parts
export const OUT = new Set(Object.entries({
  'ship-nmb': 'l1-f a1-f l3-f l3-c l3-b l1-b a2-f a3-b',
  'ship-exu': 'l3-f a3-f a1-f c3-f c2-c c3-c l3-c l2-c l1-c a3-c a2-c',
  'ship-spc': 'c1-b c2-b c3-b',
  'ship-xft': 'c1-b c3-b l3-b a2-b a3-b',
  'ship-gfd': 'l3-f c3-f c2-f c1-f a3-f l3-c a1-c a3-b',
  'music-perihelion': 'a c',
  'music-syzygy': 'a',
  'music-fleet-battle': 'a',
  'sfx-laser-beam': 'B1',
  'sfx-missile-launch': 'A2',
  'el-shields': 'c3 c1',
  'el-modules': 'a2',
  'el-blasts': 'a3',
  'el-camera': 'a3',
  'el-hub': 'c1 a1 c3',
  'el-dock': 'c3 l1 c2 a2',
  'el-gravity': 'a2',
  'el-scales': 'c2',
  'el-hold': 'a3',
  'el-smash': 'c3 l3',
  'el-board': 'c1',
}).flatMap(([k, v]) => v.split(' ').map((x) => `${k}-${x}`)));
// Made again after a pick: a pick older than this time is about the version before, so the page does not show it. The database keeps it
export const AGAIN = Object.fromEntries([['el-gates-l1 el-gates-l2 el-gates-l3 el-gates-c3 el-gates-a3', 1797952421000], ['el-gates-c1 el-gates-c2 el-gates-a1 el-gates-a2', 1797966547523], ['el-map-a1 el-map-a3 el-map-c2 el-map-c3 el-map-l2 el-hex-c1 el-hex-c2', 1797961814000], ['fleet2-spc-A-ship1 fleet2-spc-A-ship4 fleet2-spc-R-role12 fleet2-spc-A-craft3 fleet2-exu-R-role12 fleet2-exu-A-craft3 fleet2-jsn-R-role12 fleet2-jsn-A-craft3 fleet2-nmb-A-craft3 fleet2-gfd-A-craft3 fleet2-mma-R-role12', 1797962687180], ['el-disable-a1 el-disable-c2 el-disable-l3 el-smash-l1 el-board-a2 el-board-a3 fleet2-exu-Y-yard1', 1797968529015], ['sfx-xenoform-attack-A2 sfx-xenoform-attack-B2 sfx-ship-death-A2 sfx-ship-death-B2 sfx-autocannon-burst-A1 sfx-autocannon-burst-B1 sfx-autocannon-burst-A3 sfx-autocannon-burst-B3', 1797971050343]].flatMap(([l, t]) => l.split(' ').map((k) => [k, t])));

// New shapes: pictures of designs in work, for a Yes before a model changes. [key of the pick, name, what is different, picture]. The newest first; a new round of a design gets a new key.
export const FORMS = [
  ['form-exu-ship1-2', 'Extrasolar Union: Picket 14, frigate, 172 m', 'Left: now. Right: new. An arrowhead. The nose is sloped armor, and the missile drums sit behind it, out of the line of fire.', 'stills/new/exu-ship1-2.jpg'],
  ['form-exu-ship2-2', 'Extrasolar Union: Resolution, line cruiser, 586 m', 'Left: now. Right: new. A chisel around its railgun. The bow is closed except for the muzzle. Armored slats cover the crew drums, and only a few windows are lit.', 'stills/new/exu-ship2-2.jpg'],
  ['form-exu-ship3-2', 'Extrasolar Union: Inner Planets, carrier, 1,404 m', 'Left: now. Right: new. Long and flat. The hangars open to the side, behind the shoulder of the bow.', 'stills/new/exu-ship3-2.jpg'],
  ['form-exu-ship4-2', 'Extrasolar Union: Sol Invictus, Sovereign, 3,646 m', 'Left: now. Right: new. Three arrowheads. The two side hulls stand clear of the main hull, and the spine railgun ends in the bow.', 'stills/new/exu-ship4-2.jpg'],
  ['form-exu-role2-2', 'Extrasolar Union: Monitor 31, gunship, 159 m', 'Left: now. Right: new. One sloped plate covers the three drive tubes and carries all the guns.', 'stills/new/exu-role2-2.jpg'],
  ['form-exu-new-ship-2', 'Extrasolar Union, new ship: Meridian Line, siege ship, 1,690 m', 'A needle around one gun. The crew and the reactor sit at opposite ends of the barrel. This ship does not replace another one.', 'stills/new/exu-new-ship-2.jpg'],
  ['form-gfd-ship1-2', 'Golden Federation: Colour Party, frigate, 181 m', 'Left: now. Right: new. A tall blade. From ahead it is thin, so it is hard to hit. The missile rows are on both sides.', 'stills/new/gfd-ship1-2.jpg'],
  ['form-gfd-ship2-2', 'Golden Federation: Long Parade, line cruiser, 594 m', 'Left: now. Right: new. A tall blade with gun decks. Weak point: the bow is almost the same as on the frigate.', 'stills/new/gfd-ship2-2.jpg'],
  ['form-gfd-ship3-2', 'Golden Federation: Commonweal, carrier, 1,481 m', 'Left: now. Right: new. The crew drums sit between two keel beams, with buttresses outside. Weak point: its outline is still close to that of the cruiser.', 'stills/new/gfd-ship3-2.jpg'],
  ['form-gfd-ship4-2', 'Golden Federation: Perpetual Union, Sovereign, 3,042 m', 'Left: now. Right: new. Two blades with the crew between them. Weak point: the long side is still plain.', 'stills/new/gfd-ship4-2.jpg'],
];

// Groups of the Sounds tab in their order: [group in sfx.json, heading]. A group with no rows does not show
export const SOUNDS = [['weapons', 'New: weapons'], ['defenses', 'New: defenses'], ['boarding', 'New: boarding'], ['world', 'New: places'], ['interface', 'New: interface'], ['', 'First list']];
