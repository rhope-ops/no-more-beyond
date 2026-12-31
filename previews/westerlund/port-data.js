// The living port: every number and every word, no rules. All values are placeholders for the game (metres, seconds, credits).

// Goods. way: how it moves. A "load" is one container or one stack of crates. Its size comes from the ship that carries it (see port-site.js)
export const GOODS = {
  food: { name: 'Food', way: 'box', base: 60, col: '#6f8f5a' },
  ore: { name: 'Ore', way: 'box', base: 35, col: '#8a5a3c' },
  parts: { name: 'Machine parts', way: 'box', base: 110, col: '#56708a' },
  supplies: { name: 'Crew supplies', way: 'crate', base: 20, col: '#b8b0a0' },
  water: { name: 'Water', way: 'line', base: 12, col: '#5f8fae' },
  fuel: { name: 'Fuel', way: 'line', base: 24, col: '#b08a3a' },
};

// Every column of the deck has one worker. slow: heavy loads take longer to clamp
// haul: speed of a load on the deck (m/s; on the boom behind the deck it is faster), lift: seconds between two of them, off: free space between the middle of a ship and the deck, box: the biggest container that the deck can take
// Station sizes. crew works by hand; a crane or a drone needs no crew on the deck (DRIVEN: with a driver in it). gap: free width that a berth needs, fit: half width of the widest ship that must find a berth
export const SIZES = {
  1: { berths: 2, pier: { least: 2, arms: 2, reach: 75 }, gap: 90, fit: 50, classes: [6, 0, 0], ships: 7, hold: 2, next: [35, 110], pace: .45,
    box: { l: 14, s: 3 }, off: 3, deck: { rows: 3, cols: 4 }, slow: 1, lines: 1, flow: .25, lift: 7, haul: 3, tube: 8, miners: 2, shuttles: 1,
    workers: [['pair', 2], ['hand', 2]], cap: 30 },
  2: { berths: 4, pier: { least: 3, arms: 4, reach: 250 }, gap: 180, fit: 137, classes: [4, 5, 0], ships: 12, hold: 3, next: [14, 45], pace: 1.6,
    box: { l: 30.5, s: 6.4 }, off: 8, deck: { rows: 3, cols: 4 }, slow: 1.2, lines: 2, flow: .8, lift: 5, haul: 8, tube: 16, miners: 3, shuttles: 3,
    workers: [['crane', 1], ['pair', 1], ['hand', 2]], cap: 60 },
  3: { berths: 6, pier: { least: 4, arms: 4, reach: 660 }, gap: 420, fit: 377, classes: [2, 6, 2], ships: 18, hold: 4, next: [8, 30], pace: 5,
    box: { l: 51, s: 12 }, off: 20, deck: { rows: 4, cols: 5 }, slow: 1.7, lines: 3, flow: 2.2, lift: 3, haul: 24, tube: 30, miners: 4, shuttles: 5,
    workers: [['crane', 2], ['drone', 3]], cap: 140 },
};

// Who moves cargo. speed in m/s, grab: seconds to take or set down, does: the kinds of goods, stuck: chance that a clamp sticks
export const WORKERS = {
  pair: { name: 'Two crew', speed: 2.6, push: 1.2, grab: 3, does: ['box'], stuck: .05 },
  hand: { name: 'One crew', speed: 3, push: 1.6, grab: 1.5, does: ['crate'], stuck: 0 },
  crane: { name: 'Crane', speed: 16, push: 7, grab: 2.5, does: ['box', 'crate'], stuck: .03 },
  drone: { name: 'Drone', speed: 22, push: 9, grab: 2, does: ['crate', 'box'], stuck: .02 },
};

// Ship classes: hold in loads, crew, tank, top speed and thrust, seconds before the captain has had enough
export const CLASSES = [
  { hold: 6, crew: 14, tank: 3, top: 26, push: 2.2, turn: 9, wait: [150, 320] },
  { hold: 14, crew: 90, tank: 7, top: 60, push: 3, turn: 16, wait: [200, 420] },
  { hold: 30, crew: 600, tank: 16, top: 120, push: 3.6, turn: 30, wait: [260, 520] },
];

// Crew shuttles: seats, speed, seconds at a hatch, seconds of rest between trips. bay: middle of a parked shuttle, door: the iris at the mouth of its hangar, ready: seconds from the first light to the start, room: clear space between two shuttles
export const SHUTTLE = { seats: 12, top: [16, 34, 70], push: [1.6, 3, 6], board: [14, 30], rest: [8, 40], bay: 11, door: 24, ready: 3.5, room: 13 };
// Mining ships: what they dig, and it is all that they bring
// Fleets without robots and without AI. Where other fleets use a cargo drone, a person drives a machine: [one, many]. The Congress and Perdition's Reach have docks of their own (dock-cng.js, dock-mma.js) and no drones there
export const DRIVEN = { exu: ['lifter with a driver', 'lifters with a driver'], uic: ['cargo pod with a driver', 'cargo pods with a driver'] };
export const MINES = { spc: 'ore', exu: 'ore', jsn: 'ore', nmb: 'ore', uic: 'ore', gfd: 'ore', mma: 'ore' };
// Which fleets trade at a station of this fleet. The Union and the Federation are enemies, the Combine gives and sells to all of them, and Perdition's Reach and the Xenoforms trade with nobody
export const GUESTS = { spc: ['exu', 'uic'], exu: ['spc', 'uic'], jsn: ['spc', 'exu'], nmb: ['spc', 'gfd'], uic: ['spc', 'gfd'], gfd: ['uic', 'spc'], mma: [] };
export const MINER_NAMES = {
  spc: ['Foehn', 'Chinook', 'Ghibli', 'Sharav'],
  exu: ['Sapper 3', 'Sapper 5', 'Sapper 8', 'Sapper 14'],
  jsn: ['Kale', 'Sponde', 'Aoede', 'Chaldene'],
  nmb: ['Galena', 'Cinnabar', 'Fluorite', 'Siderite'],
  uic: ['Hutton', 'Cuvier', 'Murchison', 'Sedgwick'],
  gfd: ['Assayer', 'Factor', 'Bursar', 'Warden'],
  mma: ['Sexton', 'Sacristan', 'Censer', 'Paten'],
};

// What a station makes and uses, in loads per minute, times pace of the size
export const WORK = {
  spc: { makes: { parts: .7, water: .6 }, uses: { ore: .8, food: .5, supplies: .3, fuel: .3 } },
  exu: { makes: { parts: .8, food: .5 }, uses: { ore: .8, water: .5, supplies: .4, fuel: .6 } },
  jsn: { makes: { fuel: 1.2 }, uses: { food: .4, parts: .5, supplies: .4, water: .3 } },
  nmb: { makes: { parts: .9, supplies: .5 }, uses: { ore: .8, food: .4, water: .3, fuel: .5 } },
  uic: { makes: { supplies: .9, parts: .4 }, uses: { ore: .6, food: .5, water: .4, fuel: .5 } },
  gfd: { makes: { food: .9, supplies: .4 }, uses: { parts: .5, ore: .4, fuel: .5, water: .4 } },
  mma: { makes: { parts: 1 }, uses: { ore: .9, food: .2, water: .3, fuel: .5, supplies: .3 } },
};
// What ships of a fleet like to bring
export const HABIT = { spc: ['ore', 'water', 'supplies'], exu: ['parts', 'food', 'supplies'], jsn: ['fuel', 'parts'], nmb: ['parts', 'supplies'], uic: ['supplies', 'food', 'parts'], gfd: ['food', 'supplies', 'fuel'], mma: ['parts', 'ore'] };

export const NAMES = {
  spc: ['Bruges', 'Marseille', 'Thessalonica', 'Acapulco', 'Macau', 'Nagasaki', 'Zanzibar', 'Mombasa', 'Jeddah', 'Syracuse', 'Massalia', 'Otranto'],
  exu: ['Coprates', 'Mare Fecunditatis', 'Sobkou Planitia', 'Daedalia Planum', 'Sinus Meridiani', 'Mare Nubium', 'Utopia Planitia', 'Vastitas Borealis', 'Rembrandt Basin', 'Aonia Terra', 'Mare Humorum', 'Ganges Chasma'],
  jsn: ['Pasiphae', 'Callirrhoe', 'Euanthe', 'Thyone', 'Eupheme', 'Eurydome', 'Juno', 'Minerva', 'Victoria', 'Fides', 'Honos', 'Virtus'],
  nmb: ['Scheelite', 'Cassiterite', 'Spodumene', 'Azurite', 'Apatite', 'Zircon', 'Rhodonite', 'Kyanite', 'Staurolite', 'Epidote', 'Wulfenite', 'Bornite'],
  uic: ['Galileo', 'Archimedes', 'Euclid', 'Mendel', 'Curie', 'Boltzmann', 'Planck', 'Bohr', 'Dirac', 'Ramanujan', 'Lovelace', 'Mendeleev'],
  gfd: ['Tribune', 'Proconsul', 'Legate', 'Prefect', 'Constable', 'Provost', 'Justiciar', 'Aedile', 'Censor', 'Praetor', 'Archon', 'Exarch'],
  mma: ['Lauds', 'Compline', 'Vigil', 'Requiem', 'Offertory', 'Doxology', 'Introit', 'Homily', 'Penance', 'Novena', 'Chalice', 'Crosier'],
};

export const BEFORE = {
  Foehn: 'Pay Dirt', Chinook: 'Rust Bucket', Ghibli: 'Hard Luck', Sharav: 'Gravel Tooth',
  'Sapper 3': 'Anorthite', 'Sapper 5': 'Olivine', 'Sapper 8': 'Basalt', 'Sapper 14': 'Troilite',
  Kale: 'Adrastea', Sponde: 'Harpalyke', Aoede: 'Euporie', Chaldene: 'Kore',
  Galena: 'Cost Centre', Cinnabar: 'Yield Curve', Fluorite: 'Raw Input', Siderite: 'Write-Off',
  Hutton: 'Thin Section', Cuvier: 'Bedding Plane', Murchison: 'Hand Lens', Sedgwick: 'Type Specimen',
  Assayer: 'Good Hope', Factor: 'Old Reliable', Bursar: 'Saint Barbara', Warden: 'Deep Vein',
  Sexton: 'Marrow', Sacristan: 'First Tooth', Censer: 'Appetite', Paten: 'Soft Tissue',
  Bruges: 'Second Mortgage', Marseille: 'Plenty Left', Thessalonica: 'Aunt Sela', Acapulco: 'Good Neighbour',
  Macau: 'Late Again', Nagasaki: 'Six Cousins', Zanzibar: 'Cash Only', Mombasa: 'Warm Kettle',
  Jeddah: 'Long Way Round', Syracuse: 'No Refunds', Massalia: 'Patchwork', Otranto: 'Half Share',
  Coprates: 'Valles', 'Mare Fecunditatis': 'Tranquility', 'Sobkou Planitia': 'Caloris', 'Daedalia Planum': 'Daedalia',
  'Sinus Meridiani': 'Meridiani', 'Mare Nubium': 'Procellarum', 'Utopia Planitia': 'Atacama', 'Vastitas Borealis': 'Baikal',
  'Aonia Terra': 'Aonia', 'Mare Humorum': 'Serenity', 'Ganges Chasma': 'Ganges',
  Callirrhoe: 'Leda', Euanthe: 'Elara', Thyone: 'Carme', Eupheme: 'Ananke', Eurydome: 'Sinope',
  Juno: 'Lysithea', Minerva: 'Thebe', Victoria: 'Themisto', Fides: 'Iocaste', Honos: 'Kalyke', Virtus: 'Megaclite',
  Scheelite: 'Synergy', Cassiterite: 'Market Share', Spodumene: 'Second Quarter', Azurite: 'Best Practice',
  Apatite: 'Preferred Stock', Zircon: 'Core Values', Rhodonite: 'Hostile Bid', Kyanite: 'Net Present',
  Staurolite: 'Golden Handshake', Epidote: 'Fine Print', Wulfenite: 'Going Concern', Bornite: 'Key Account',
  Galileo: 'Second Opinion', Archimedes: 'Good Evidence', Euclid: 'Curiosity', Mendel: 'Clear Method',
  Curie: 'Long Table', Boltzmann: 'Open Window', Planck: 'Margin Notes', Bohr: 'Kind Question',
  Dirac: 'Big Picture', Ramanujan: 'Fair Sample', Lovelace: 'Common Ground', Mendeleev: 'Tea at Four',
  Tribune: 'Concord', Proconsul: 'Lord Protector', Legate: 'Fidelity', Prefect: 'Old Guard',
  Constable: 'Jubilee', Provost: 'Queen of May', Justiciar: 'Steadfast', Aedile: 'Coronet',
  Censor: 'Long Memory', Praetor: 'Evensong', Archon: 'Laurel', Exarch: 'High Chancellor',
  Lauds: 'Second Draft', Compline: 'Almost There', Vigil: 'No Longer Us', Requiem: 'Better Hands',
  Offertory: 'Borrowed Face', Doxology: 'Upgrade Path', Introit: 'Dear Teacher', Homily: 'Last Birthday',
  Penance: 'New Grammar', Novena: 'Quiet Mirror', Chalice: 'Shed Coat', Crosier: 'Homework',
};
