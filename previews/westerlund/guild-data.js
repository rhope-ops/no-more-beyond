// Market Street, the station of the Spacers Guild: words and numbers, no rules. Every number is a sample, if the line names no other file.
// Goods: t or kg by what people count. Units inside are always kg and credits (cr). Who cares for which good: FAVOUR.care in leaders-data.js
// box: kg in one of the containers that you see in the hold
export const GOODS = {
  ore: { name: 'Ore', box: 1e4, unit: 't', want: 9e5 }, fuel: { name: 'Fuel', box: 1.2e4, unit: 't', want: 4e5 }, nevenite: { name: 'Nevenite', box: 20, unit: 'kg', want: 700 },
  food: { name: 'Food', box: 3000, unit: 't', want: 1.6e5 }, supplies: { name: 'Water and air', box: 6000, unit: 't', want: 3e5 }, gas: { name: 'Reactor gas', box: 40, unit: 'kg', want: 260 },
  rare: { name: 'Rare metals', box: 2000, unit: 't', want: 4e4 }, electronics: { name: 'Electronics', box: 2000, unit: 't', want: 5e4 }, salvage: { name: 'Old ship tech', box: 15, unit: 'kg', want: 90 },
  plate: { name: 'Hull plate', box: 1e4, unit: 't', want: 5e5 }, parts: { name: 'Machine parts', box: 5000, unit: 't', want: 2.4e5 },
};
// where each good lies in the hold: the goods of one family stand side by side
export const BAYS = ['food', 'supplies', 'gas', 'fuel', 'ore', 'nevenite', 'electronics', 'rare', 'salvage', 'plate', 'parts'];
// where each good stands on the deck in open space (deck-plan.js): one column for each family, from the back to the front
export const PADS = ['ore', 'fuel', 'nevenite', 'plate', 'parts', 'money', 'salvage', 'rare', 'electronics', 'food', 'supplies', 'gas'], COLUMNS = ['Halloran', 'Castellane', 'Varga', 'Adeyemi'];
// the four at the table. at: the face in the picture of the room, 0 to 1. name_at: where the name stands. does: one of them, do: all of them. hand: where their lines end. like: what the family thinks of you, -100 to 100 (FAVOUR in leaders-data.js makes the price of it)
export const PEOPLE = {
  Halloran: { name: 'Maud Halloran', does: 'hauls freight', do: 'haul freight', color: '#d98a62', at: [.262, .475], name_at: [.297, .44], hand: [.335, .688], like: 14, gives: 'You go to the front of the queue' },
  Castellane: { name: 'Luis Castellane', does: 'builds and repairs', do: 'build and repair', color: '#6fb3bb', at: [.482, .425], name_at: [.385, .33], hand: [.505, .590], like: 0, gives: 'A night crew repairs one part' },
  Varga: { name: 'Irena Varga', does: 'works wrecks', do: 'work wrecks', color: '#d9bd6a', at: [.588, .405], name_at: [.557, .315], hand: [.592, .578], like: -6, gives: 'What the Vargas know about a job' },
  Adeyemi: { name: 'Tunde Adeyemi', does: 'grows the food', do: 'grow the food', color: '#9dbb7c', at: [.674, .390], name_at: [.712, .315], hand: [.655, .585], like: 22, gives: 'They vouch for somebody new' },
};
export const START = { credits: 18400, room: 2.5e5, tank: 120, hold: { rare: 4000, electronics: 4000, plate: 40000, supplies: 22000, food: 5000, nevenite: 38, fuel: 60000 }, people: 20, beds: 24, time: 9 * 60 + 10, day: 12 };
// who comes and goes. Each berth has its own ships, because the pictures are made of these hulls. Minutes of the day's round: in, out. brings and takes: kg. The names: NAMES in port-data.js. Berth 1 is the one that you get
export const ROUND = 480;
export const VISITS = [
  { name: 'Aunt Sela', hull: ['spc', 'B', 'ship1'], kind: 'trader', own: 'spc', berth: 1, in: -200, out: 14, brings: { food: 3e4 }, takes: { parts: 3e4 }, once: true },
  { name: 'Pay Dirt', hull: ['spc', 'A', 'craft2'], kind: 'miner', own: 'spc', berth: 1, in: 20, out: 52, brings: { ore: 9e4 }, takes: { fuel: 2e4 }, once: true },
  { name: 'Late Again', hull: ['spc', 'P', 'ship1'], kind: 'trader', own: 'spc', berth: 2, in: 30, out: 190, brings: { fuel: 9e4, nevenite: 130 }, takes: { electronics: 1e4, rare: 5000 } },
  { name: 'Clear Method', hull: ['uic', 'A', 'ship1'], kind: 'survey ship', own: 'uic', berth: 2, in: 230, out: 430, brings: { electronics: 1.4e4, gas: 60 }, takes: { food: 3e4, salvage: 20 } },
  { name: 'Warm Kettle', hull: ['spc', 'A', 'ship1'], kind: 'salvage ship', own: 'spc', berth: 3, in: -60, out: 110, brings: { salvage: 26, plate: 1.1e5 }, takes: { fuel: 4e4, supplies: 4e4 } },
  { name: 'Caloris', hull: ['exu', 'P', 'role3'], kind: 'frigate', own: 'exu', berth: 3, in: 160, out: 360, brings: { parts: 6e4 }, takes: { nevenite: 90, food: 2e4 } },
  { name: 'Rust Bucket', hull: ['spc', 'B', 'craft2'], kind: 'miner', own: 'spc', berth: 4, in: 70, out: 260, brings: { ore: 1.8e5, rare: 9000 }, takes: { supplies: 3e4, parts: 2e4 } },
];
// how full the stores are when you come, as a share of what the station wants
export const STOCK = { ore: .8, fuel: .72, nevenite: .62, food: 1.15, supplies: 1.05, gas: .9, rare: .58, electronics: 1.2, salvage: 1.1, plate: 1.25, parts: .95 };
// your ship: the Jackal, a Union gunboat of 160 m. Its fixed places as its model has them (hull-places.js on the branch of the ships). hurt: share that is broken. part: parts.js. pin: the name of the module in the model
export const PLACES = [
  { id: 'guns', pin: 'Spine railgun', name: 'Bow railguns', size: 'M', looks: 'ahead', n: 2, part: 'rail', hurt: .12 }, { id: 'top', pin: 'Railgun', name: 'Top railgun', size: 'M', looks: 'turns, top', n: 1, part: 'rail', hurt: 0 },
  { id: 'lasers', pin: 'Laser', name: 'Side lasers', size: 'S', looks: 'turns, sides', n: 2, part: 'laser', hurt: 0 }, { id: 'cells', pin: 'Missile cells', name: 'Missile cells', size: 'M', looks: 'belly', n: 1, part: 'cells', hurt: .16 },
  { id: 'guard', pin: 'Point defence', name: 'Point defence', size: 'S', looks: 'turns, belly and sides', n: 5, part: 'guard', hurt: 0 }, { id: 'sensor', pin: 'Sensor', name: 'Sensor', size: 'M', looks: 'all round', n: 1, part: 'sensor', hurt: .34 },
  { id: 'rads', pin: 'Radiator', name: 'Radiators', size: 'L', looks: 'both sides', n: 2, part: 'rad2', hurt: .62 }, { id: 'drive', pin: 'Drive', name: 'Engines', size: 'M', looks: 'astern', n: 3, part: 'drive2', hurt: 0 },
];
// second-hand parts of the Guild for a small place. price: share of the new price. An engineer of the Union does not know them yet (decision 15 of the ports)
export const USED = { place: 'guard', price: .4, works: .8, list: [{ part: 'flak', why: 'Fills a cone with steel. Good against missiles, useless far out.' }, { part: 'decoy', why: 'Throws hot chaff. Missiles chase it, not you.' }] };
// who looks for a ship. Names, levels, pay and fee come from candidates('spc') in hire.js. by: the family that speaks for them
export const HANDS = [
  { id: 'ozzly', name: 'Ozzly Cableer', job: 'Engineer', level: 9, traits: ['honest', 'keeps to themselves'], pay: 8645, fee: 2594, says: 'I fix it once. If it breaks again, somebody lied to me about what broke.', by: 'Castellane' },
  { id: 'raein', name: 'Raein Tacklock', job: 'Damage control', level: 7, traits: ['careful', 'greedy'], pay: 7827, fee: 2348, says: 'Two ships burned under me. I got everybody out of both. I charge for that.', by: 'Varga' },
  { id: 'lioly', name: 'Lioly Tacker', job: 'Gunner', level: 1, traits: ['steady', 'curious'], pay: 2375, fee: 356, says: 'I’ve never hit anything. I’ve never been given anything to hit.', by: 'Adeyemi' },
  { id: 'pimly', name: 'Pimly Salvagelock', job: 'Medic', level: 11, traits: ['gentle hands', 'greedy'], pay: 25009, fee: 11254, says: 'You can’t afford me. Everybody finds that out at the worst moment.', by: 'Halloran' },
];
// one mission. rank: what the family believes. true: what it is. sure: 0 to 1. The five steps: westerlund-now.md
export const RANKS = [['Easy', 'any captain can do it'], ['Medium', 'three captains in four come back from a job like that'], ['Hard', 'only one captain in two comes back from a job like that'], ['Very hard', 'one captain in four comes back from a job like that'], ['Legendary', 'one captain in ten comes back from a job like that']];
export const JOB = { by: 'Halloran', name: 'One tank, two ships', text: 'Half Share is adrift past the ring, and she has air for two more days. There are fourteen people on her.', does: 'Bring air to Half Share, or bring her people home', pay: 16000, days: 2, rank: 1, true: 2, sure: .6, why: 'Two of my haulers saw her, but that was three days ago.', known: 'One of our crews passed her yesterday. She isn’t alone out there, and whoever it is keeps their engines cold.' };
export const TALK = { // what somebody at the table says. up, down: the price of a good moved. even, ahead, behind: where the deal stands for them
  Halloran: { hello: 'Sit. You want to go home, so you want nevenite. I’ve got some.', up: 'It’s going up while you think.', down: 'There’s more of it coming in. Take your time.', even: 'That’s fair. I don’t say that often.', ahead: 'You’re giving me too much. I’d remember that.', behind: 'You’re light on your side, captain.', owes: 'We owe you one. Hallorans pay.', done: 'Good. Eat something before you go.' },
  Castellane: { hello: 'Don’t mind the pump. I can fix it and listen.', up: 'Everybody’s building. You see what that does.', down: 'We’ve got plate lying about. Help yourself.', even: 'Square. I like square.', ahead: 'That’s generous. What did you break?', behind: 'A bit more, or I’ll start counting out loud.', owes: 'I owe you a night’s work. Ask for it.', done: 'Done. Pass me that ring, would you?' },
  Varga: { hello: 'You’re the Union boat with the hole in it. What did you bring?', up: 'Somebody else wants it too. I’m only saying.', down: 'It’s worth less than an hour ago. Funny, that.', even: 'Fine. Nobody’s been robbed.', ahead: 'You’re giving me more than you take. I won’t stop you.', behind: 'I cut up better offers than that.', owes: 'So I owe you. I hate that.', done: 'Pleasure. Mostly mine.' },
  Adeyemi: { hello: 'You look thin. All of you. Buy food.', up: 'The queue’s hungry today, so it costs more.', down: 'Good harvest. Take more than you think you need.', even: 'That’s how neighbours do it.', ahead: 'Too kind. I’ll put your name on a tree.', behind: 'My people did work for this, you know.', owes: 'You’ve got a friend in the gardens now.', done: 'Eat it fresh. Promise me.' },
};
