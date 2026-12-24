// The tab "Pending Approval": each design and each question that waits for the Maintainer, with its picture and the answers. This file is the list and the page of the tab.
// An answer is a pick like all others on this page (app.js saves it): key pend-<id>, r = y, m, n for a design, or the letter of the option (x = none of them).
// A question leaves this list when its answer stands in docs/specs/westerlund-decisions.md. Pictures: stills/pending/. Models with a draft: pending-drafts.js.
import { DRAFTS, ALSO } from './pending-drafts.js';
import { CONTENT } from './content.js';
const DIR = 'stills/pending/', FACTION = { nmb: 'No More Beyond', gfd: 'Golden Federation', exu: 'Extrasolar Union', jsn: 'Jovian Systems Navy', uic: 'UIC', asi: 'ASI', cng: 'The Congress', spc: 'Spacers Guild', mma: 'Perdition’s Reach', xft: 'Xenoforms' };
const MAIN = [['y', 'Yes'], ['m', 'Maybe'], ['n', 'No']], NONE = ['x', 'X None'];
// g: group, id, t: title, w: what it is, p: pictures [file, words], o: options (none: Yes, Maybe, No), rec: the option that Claude would take, more: a tab of this page to open
const q = (g, id, t, w, p = [], o = null, rec = 'y', more = null) => ({ g, id, t, w, p: p.map((x) => (typeof x === 'string' ? [x, ''] : x)), o: o ? [...o] : MAIN, rec, more });
const Y = 'Stations and yards', K = 'Kilo structures', D = 'Demiurges', I = 'Interface and hub', W = 'Sky and battlefields', R = 'Rules and story', S = 'Sounds', M = 'Mines and neven weapons';
const yard = (id, f, t, w, rec) => q(Y, `yard-${id}`, `${FACTION[f]}: shipyard “${t}”`, `${w} You can say Yes to more than one.`, [`yard-${id}`], null, rec);
const kilo = (id, f, near, t, w, o, rec) => q(K, `kilo-${id}`, `${FACTION[f]}: ${t}`, w, [[`kilo-${id}`, 'Both forms, from far and from near'], [`kilo-${near}`, 'The form that Claude would take']], [...o, NONE], rec);
const LOOK = ['One line', 'The sill', 'In the place'], SCREEN = [['map', 'star system'], ['world', 'world'], ['ship', 'ship and crew'], ['talk-xft', 'talk with a Xenoform'], ['fight', 'fight']];

const film = (id, t, w) => q(M, id, t, w, [id], null, 'y', ['combat', 'Open the films']);
const DESIGNS = [
  q(Y, 'nmb-stations', 'No More Beyond: the stations', 'Built by people. The pearl parts are captured Xenoform technology. A: decks like a keep, scales as armor. B: a captured ring holds ships without clamps. C: a lit street between two walls, and the roof opens for a ship.', ['nmb-stations'], [['a', 'A Keep'], ['b', 'B Work line'], ['c', 'C Lit street'], NONE], 'b'),
  q(Y, 'nmb-capital', 'No More Beyond: the capital colony', '21 to 27 km. A: one valley in a hull. B: five terraces on one mast. C: two walls of homes with a valley between them.', ['nmb-capital'], [['a', 'A Valley'], ['b', 'B Terraces'], ['c', 'C Two walls'], NONE], 'b'),
  q(Y, 'nmb-colony', 'No More Beyond: the normal colony', '12 km, whole and in construction. A: one terrace. B: five districts on one bridge.', ['nmb-colony'], [['a', 'A One terrace'], ['b', 'B Five districts'], NONE], 'b'),
  q(Y, 'nmb-yard-medium', 'No More Beyond: medium shipyard “Work in Progress”, new outline', 'You said that two yards looked too much like the others. This one now has three blades as steps.', ['nmb-yard-medium']),
  q(Y, 'nmb-yard-sovereign', 'No More Beyond: Sovereign shipyard “Critical Path”, new outline', 'Three blades open to the top, one much longer. The Sovereign leaves at the top.', ['nmb-yard-sovereign']),
  q(Y, 'navy-fort', 'Jovian Systems Navy: a fort that recalls Jupiter', 'A: the belts of Jupiter as square stones that part in a fight. B: the Great Red Spot as squares in squares, with the beam in its eye. C: four frames like the ways of the four great moons.', ['navy-fort'], [['a', 'A The belts'], ['b', 'B The storm'], ['c', 'C The orbits'], NONE], 'b'),
  yard('gfd-fleet-review', 'gfd', 'Fleet Review', 'Two walls of steps with sixteen capital ships in two ranks. Every bow looks at the avenue, and the avenue leads to the throne.', 'y'),
  yard('gfd-seat-of-power', 'gfd', 'Seat of Power', 'A star fort. Six bastions guard five basins, and every bow points to the throne.', 'y'),
  yard('gfd-royal-arsenal', 'gfd', 'Royal Arsenal', 'A palace with a gate, and three rows of open berths beside it.', 'm'),
  yard('spc-sunny-side', 'spc', 'Sunny Side', 'Half of an old hull stands open to the sun. A town goes up its inner side, and the ships lie flat in front of the houses.', 'y'),
  yard('spc-shade-tree', 'spc', 'Shade Tree', 'The ships lie flat now: twelve open berths on three levels, with houses on each limb.', 'y'),
  yard('spc-market-street', 'spc', 'Market Street', 'One street on two levels, ships at nine piers, patched sails for shade.', 'm'),
  kilo('gfd', 'gfd', 'gfdA-near', 'The Crown, a sensor array', 'A: one wall of receivers goes round one keep, 187 km. B: four walls of receivers on one spine, 264 km. Weak point of A: it can look a little like a stadium.', [['a', 'A One wall'], ['b', 'B Four walls']], 'a'),
  kilo('nmb', 'nmb', 'nmbA-near', 'The Due Date, a window to the past', 'A: two closed blades with the past sky between them, 190 km. B: two arms open like a compass, 193 km.', [['a', 'A Two blades'], ['b', 'B Compass']], 'a'),
  kilo('uic', 'uic', 'uicC-near', 'Open Question, a telescope for all', 'A: a white dish, 143 km. C: a lens as thin as film, 243 km, bends the light of a star to the house at its focus.', [['a', 'A Dish'], ['c', 'C Lens']], 'c'),
  kilo('jsn', 'jsn', 'jsnC-near', 'The Long Watch, it feels waves of gravity', 'A: two black beams at a right angle, 228 km each. C: two black slabs with three free masses in the gap, 280 km.', [['a', 'A Two beams'], ['c', 'C Two slabs']], 'c'),
  kilo('cng', 'cng', 'cngA-near', 'Quorum, a listening device', 'A: one tall, even diamond with four slits from tip to tip, 257 km. B: an inverted pyramid cut by fourteen slits, 150 km.', [['a', 'A Diamond'], ['b', 'B Pyramid']], 'a'),
  kilo('mma', 'mma', 'mmaC-near', 'First Nerve, a listening device that grows', 'B: a net of nerve that has split its rock, 218 km. C: a closed body of bone with hair cells in one long cleft, 266 km.', [['b', 'B Net'], ['c', 'C Closed body']], 'c'),
  q(K, 'kilo-exu', 'Extrasolar Union: The Meridian, a telescope', 'One armored hull with nine mirrors behind a sun shade, 250 km. People look through it; no machine decides. The other form did not pass the review.', ['kilo-exu', 'kilo-exuB-near']),
  q(K, 'kilo-states', 'How a kilo structure grows', 'Quorum as the example: a third is built, and it runs. The other six would show the same steps, and damage.', ['kilo-cng-states']),
  q(D, 'demi-bud', 'Demiurge ship: the bud', 'You asked for ships that recall the Xenoforms so much that nobody can be sure which came from which.', ['demi-model-bud', ['demi-ship-pairs', 'Each ship beside its Xenoform relative']]),
  q(D, 'demi-iris', 'Demiurge ship: the iris', 'Turning leaves around an open eye.', ['demi-model-iris', ['demi-ship-pairs', 'Each ship beside its Xenoform relative']]),
  q(D, 'demi-knot', 'Demiurge ship: the knot', 'The weakest of the three in the review.', ['demi-model-knot', ['demi-ship-pairs', 'Each ship beside its Xenoform relative']], null, 'm'),
  q(D, 'ruin-well', 'Demiurge ruin: the well', 'A shaft on a dead world. At its bottom is the sky of a million years ago.', ['demi-ruin-well']),
  q(D, 'ruin-sea', 'Demiurge ruin: the hanging sea', 'Water falls up into a sea under the roof.', ['demi-ruin-sea']),
  q(D, 'ruin-bridge', 'Demiurge ruin: the bridge', 'Stone leaves lie down in front of a person who walks.', ['demi-ruin-bridge']),
  q(D, 'ring', 'The home world: the Ring, from near', 'You chose the ring. These are the places on it: city, coast, the falls at the wall, the way in.', [['demi-home-ring', 'The ring'], ['demi-ring-city', 'City'], ['demi-ring-coast', 'Coast'], ['demi-ring-fall', 'Falls at the wall'], ['demi-ring-gate', 'The way in']]),
  q(D, 'ring-far', 'The home world from far: with leaves beside the ring?', 'The ring round an empty living planet, as the map and the sky of a fight show it. You said “Ring”, so Claude would keep the ring alone.', ['sky-hearth'], [['a', 'A The ring alone'], ['b', 'B With leaves']], 'a'),
  q(I, 'look', 'One interface for the whole game', '1: no panels, one line goes from your ship to what you touch, and the words hang on it. 2: you look through a window, and all instruments stand in its lower edge. 3: the words lie in the world itself. The same five screens for each.', LOOK.flatMap((n, i) => SCREEN.map(([s, t]) => [`ui-${i + 1}-${s}`, `${i + 1} ${n}: ${t}`])), [['1', '1 One line'], ['2', '2 The sill'], ['3', '3 In the place'], NONE], '1'),
  q(I, 'talks', 'A different way to negotiate with each faction', 'One grammar for all: what you give, what you get, and a living thing between them that shows how near you are. You liked the moving tether of the Xenoforms; here is one for each people.', [['ui-1-talk-xft', 'Xenoforms: a thread'], ['ui-1-talk-cng', 'The Congress: ships cross the line to your side'], ['ui-1-talk-spc', 'Spacers Guild: four families pull four cords'], ['ui-1-talk-gfd', 'Golden Federation: you go forward to the throne'], ['ui-1-talk-nmb', 'No More Beyond: an account, and the clock costs credits'], ['ui-1-talk-uic', 'UIC: an open line'], ['ui-1-talk-jsn', 'Navy: under their guns'], ['ui-1-talk-exu', 'Union: a writ that people sign'], ['ui-1-talk-mma', 'Perdition’s Reach: it holds your ship'], ['ui-1-talk-asi', 'ASI: it offers']]),
  q(I, 'hub', 'The hub: your ship from inside', 'Each kind of module as a real room, with the crew at work in real time. You drag a person to another post.', [['hub4-large', 'The ship and its rooms'], ['hub4-weapons', 'Weapons'], ['hub4-drive', 'Drives'], ['hub3-rooms', 'More rooms'], ['hub3-rooms-2', 'More rooms']]),
  q(W, 'ring-fight', 'A fight over the rings of a gas giant', 'The sky, the light and the rocks come from the hex on the map, so the place is the one that you flew to.', ['sky-ring-fight', ['sky-pairs-fights', 'Twelve places from one star system and its neighbors']]),
  q(W, 'ring-fields', 'Battlefields in the rings: ice, rust and rock', 'Three fields as they look in the playable fight.', [['field-ring-ice', 'Ice'], ['field-ring-rust', 'Rust'], ['field-ring-game', 'In the game']]),
  q(W, 'planet-size', 'Size of planets in the sky', 'A: as large as on the map, about 5 times their true size, so map and sky agree. B: true size, small in the sky.', ['sky-ring-fight'], [['a', 'A As on the map'], ['b', 'B True size']], 'a'),
  q('New alien faction', 'minds', 'Which people are they?', 'Six directions. All of them think from mind to mind, and people can beat them. Choir: one shell round one hall. Two bodies: halves that never touch. Loom: woven streets. Lantern: minds in lit resin. Herd: forty equal hulls. Deaf stone: a closed block that listens. The films are in the tab World.', [['minds-c1', 'Choir'], ['minds-l1', 'Two bodies'], ['minds-a1', 'Loom'], ['minds-c2', 'Lantern'], ['minds-l2', 'Herd'], ['minds-a2', 'Deaf stone']], [['a', 'A Choir'], ['b', 'B Two bodies'], ['c', 'C Loom'], ['d', 'D Lantern'], ['e', 'E Herd'], ['f', 'F Deaf stone'], NONE], 'd', ['world', 'Open the films']),
  film('mines-c1', 'Gravity well: Umbrella', 'The well is thrown in front of the ship. Guided missiles turn into it, a plain shell flies on.'),
  film('mines-c2', 'Gravity well: Heart failure', 'The well pulls the Folder engine out through the side of the ship.'),
  film('mines-c3', 'Gravity well: Toll', 'Three wells sleep, let an empty ship pass, and empty the racks of a ship that carries nevenite.'),
  film('mines-l1', 'Living mine: Embrace', 'It throws tendrils into the hull and pulls itself in.'),
  film('mines-l2', 'Living mine: Brood', 'Six mines on a dead ship take a salvage ship. Weak: busy, and the mines are small from far.'),
  film('mines-l3', 'Living mine: Cut it loose', 'Lasers cut the tendrils one by one. The last one holds.'),
  film('strike-c1', 'Extrasolar Union: Cold start', 'A cold cylinder wakes, goes through the plate and explodes inside.'),
  film('strike-c2', 'Golden Federation: Twelve lances', 'An armored case fires twelve lances. They explode in a row from stern to bow.'),
  film('strike-c3', 'No More Beyond: Slow drill', 'It lands softly, cuts a round hole, goes in, and the lamps go out.'),
  film('strike-l1', 'Spacers Guild: Anchors', 'Four anchors, four winches. The neck breaks and the frame takes the bow away.'),
  film('strike-l2', 'Jovian Systems Navy: Ball and chain', 'Two chains from a rock. The thrust of the ship tears it apart.'),
  film('strike-a1', 'ASI: Wreckage', 'Pieces of a dead ship join to one gun. Weak: the pieces hide part of the gun.'),
  film('anchors-c1', 'Extrasolar Union: Hull teams', 'Anchors, cables, and four teams that break a gun, a radiator and a sensor at one moment.'),
  film('anchors-c2', 'The answer: Shake them off', 'The ship rolls and cuts the cables. Weak: a white glare at 12 seconds and a stiff rescue.'),
  film('anchors-l1', 'Spacers Guild: One drum, please', 'Four thieves cut one module loose, and a crane takes it.'),
  film('anchors-l2', 'Pirates: Whatever comes off', 'Four welded winches. Two miss, one tears out, one holds.'),
  film('neven-c1', 'Shot: The wound that closes inward', 'The hull folds into the hole of the slug.'),
  film('neven-c2', 'Shot: Hanging iron', 'Splinters of flak stop and wait. Weak: they are small and dark.'),
  film('neven-l1', 'Warhead: Echo', 'The blast occurs again at the same place, three more times.'),
  film('neven-l2', 'Warhead: Inside out', 'The hull is pulled into one point, then it breaks.'),
  film('neven-a1', 'Light: Bent light', 'A laser beam goes around the armor.'),
  film('neven-a2', 'The price: The rack', 'A hit on a full store folds your own ship. Weak: the store looks like a box on the hull.'),
  q('Violent energy weapons', 'surge-c1', 'Great lance', 'Golden Federation. Rings of light run to the bow in step, until one ring is out of step.', ['surge-c1'], null, 'y', ['combat', 'Open the films']),
  q('Violent energy weapons', 'surge-c2', 'Heavy particle beam', 'No More Beyond. The gun takes all the power, and the lamps of its ship go out one after the other.', ['surge-c2'], null, 'y', ['combat', 'Open the films']),
  q('Violent energy weapons', 'surge-c3', 'Old heat lance', 'Extrasolar Union. An old gun fires far over its limit; vents open and plates bend.', ['surge-c3'], null, 'y', ['combat', 'Open the films']),
  q('Violent energy weapons', 'surge-l1', 'Plasma throat', 'Perdition’s Reach. Living muscle holds the throat of the gun, burns, and does not let go.', ['surge-l1'], null, 'y', ['combat', 'Open the films']),
  q('Violent energy weapons', 'surge-l2', 'Joined beam', 'ASI. Many small ships give their light to one line; those that give too much go out.', ['surge-l2'], null, 'y', ['combat', 'Open the films']),
  q('Violent energy weapons', 'surge-a1', 'Late light', 'No More Beyond, with nevenite. Space bends round a dark line, and the light arrives one second later.', ['surge-a1'], null, 'y', ['combat', 'Open the films']),
  q('Scenes', 'scenes', 'A wall of scales and the dock hall of the campaign, made again', 'Both looked like toys: equal squares, plain blocks and blank panes. Today beside the proposal.', ['scene-drafts']),
  q(S, 'sounds', 'Are the new sounds heavy enough?', 'Listen in the tab Sounds: New beside Old, and mark each row there. The free recordings are about 203 MB from two websites that you must allow.', [], [['a', 'A Good'], ['b', 'B Use free recordings'], NONE], 'a', ['sounds', 'Open Sounds']),
];
const r = (id, t, o, rec = 'a', w = '') => q(R, id, t, w, [], o.map((x, i) => ['abcd'[i], `${'ABCD'[i]}: ${x}`]), rec);
const RULES = [
  r('civilians', 'Some choices in the campaigns kill many civilians, above all in Perdition’s Reach (up to 3,000 people)', ['As written: the cost is shown, never enjoyed', 'Less explicit', 'Take these choices out']),
  r('sides', 'Changes of faction in one campaign', ['One', 'More than one']),
  r('lead-shown', 'Does the player see before a choice that it counts for leadership?', ['No, only after it', 'Yes, before']),
  r('hunt-end', 'The hunt for Demiurge things ends when the player gives the thing to one faction', ['Yes, and that faction becomes a friend', 'No']),
  r('retire', 'Can the player retire from a sandbox run before the home world is found?', ['Yes, but only the home world is the real ending', 'No']),
  r('demi-broken', 'A broken Demiurge piece on the ship', ['Gone for good', 'A rare quest repairs it']),
  r('gate-name', 'Name of the gates', ['Precursor Gates', 'Demiurge Gates']),
  r('demi-often', 'How often a star system holds one of their works', ['4 of 10 systems', '1 of 10']),
  r('battery', 'May the guns use the battery when the reactor is too small?', ['Yes, and the screen shows for how many seconds', 'No, the reactor must carry them']),
  r('rescue-pay', 'Rescue by friends: who pays?', ['No More Beyond takes a small fee, the ASI wants a favor, others are free', 'All friends are free']),
  r('tow', 'How heavy a ship can be towed', ['Up to 3 times the rated mass of the tug', '1.5 times', 'No limit']),
  r('caught', 'Caught by Perdition’s Reach after a lost fight', ['You fly for them for good, or try a hard break-out', 'Always their pilot', 'Never caught']),
  r('small-ship', 'The small ship after a total loss', ['On loan', 'Yours']),
  r('lead-asi', 'The player as leader of the ASI', ['Both ends are open: take its place, or stay apart', 'Only apart', 'Only take its place']),
  r('reach-treaty', 'Treaties with Perdition’s Reach', ['It signs none, also when you lead it', 'Only with The Congress', 'Free']),
  r('office', 'Fastest way to an office: now 80 to 140 days in the game, 1 to 2 hours of play', ['2 to 3 times longer', 'Keep', 'Decide after playing']),
  r('party-names', 'Names of the sides inside each faction (Party of Order, The Sword, The Envoys)', ['Keep for now', 'New names']),
  r('laws', 'The laws: 9 crimes for 9 factions. The Golden Federation does not punish holding people; the Spacers Guild does not punish smuggling', ['Accept as a start', 'Go through it row by row']),
  r('pirates', 'How many pirate ships in one star system', ['0 to 7, a handful', 'About twice as many', 'Fewer, a rare event']),
  r('lead-pirates', 'The player leads pirates', ['In the campaign and in the sandbox, as an outlaw', 'Only in the sandbox']),
  r('person', 'Pirates demand a person: who may go?', ['Only a volunteer', 'The player can order somebody, at a heavy price']),
  r('home-first', 'A faction finds the Demiurge home world before the player', ['It waits at the closed gate and wants your keys', 'The game ends for the player', 'It goes through and leaves the war']),
  r('kilo-keys', 'Can a kilo structure also find the keys to the last gate?', ['No, only knowledge', 'Yes, everything']),
  r('kilo-often', 'How often does a faction finish its structure in 20 years without the player?', ['A third to a half of the games', 'Almost always, a race against time', 'Almost never']),
  r('kilo-names', 'Names: The Crown, The Due Date, Open Question, The Long Watch, The Meridian, Quorum, First Nerve', ['As here', 'Other names']),
  r('kilo-campaign', 'A campaign takes about 400 days, a kilo structure over 1,400. What does the player see of it?', ['Only the building', 'The structures are years old at the start, so the player sees first light', 'Longer campaigns'], 'b'),
  r('faction-end', 'May a faction end for good in the great war?', ['Yes, but seldom, and never the one of your story', 'No, it always comes back', 'Yes, as the war goes']),
  r('lance', 'Nevenite lance: a large ship with one wins against each other ship of its size, also No More Beyond', ['Keep its force, make it rare and dear, show it in the forecast', 'Make it weaker']),
  r('bounty', 'Price on the head of the player', ['Starts at a middle guilt, grows by 9,000 credits a step', 'Sooner and higher']),
  r('votes', 'The Congress, the Union, the Navy and the UIC: who gives a leave in a talk?', ['All of them vote, more than half', 'One leader is enough']),
  r('family-price', 'A family of the Spacers Guild changes the price of its goods: up to 15 % less for a friend, up to 40 % more for one that it hates', ['Yes', 'No, only its cord shows it']),
  r('strange-goods', 'The Xenoform takes things that are not goods: days, a name, a memory', ['Keep, with a real effect for each', 'Only goods and days']),
  r('asi-price', 'The ASI: 45,000 credits for a part, each silence adds 22,500, then it takes nothing for 60 days', ['Yes', 'One fixed price']),
  r('growth', 'Price of growth in construction: 10.5 days of industry bring a city from 163 days down to 25', ['Keep the laws, set the price when the research tree is fixed', 'Set a price now']),
  r('mine-rating', 'Mining page: the rating stands below the text', ['Keep', 'Move it']),
  r('menus-move', 'The main menus move in the background all the time', ['Keep', 'Stand still']),
  r('reach-fleet', 'Largest fleet of Perdition’s Reach', ['6 ships', 'Larger']),
];
// the three bodies of Perdition's Reach have changed already: these have a picture only
const IN3D = (d) => !d.key.startsWith('mma-'), end = (t) => (/[.!?]$/.test(t) ? t : `${t}.`);
// models with no picture of their own that use the same parts as a draft of their faction: a yes can change them too
const NAME = new Map(CONTENT.map(([id, name]) => [id.replaceAll('/', '-'), name])), group = (d) => `Models: ${FACTION[d.faction] || d.faction}`, SHIP = /^[a-z]{3}-[A-Z]-/, also = (key) => ALSO.filter((k) => k.slice(0, 4) === key.slice(0, 4)).map((k) => NAME.get(k));
const REPAINT = { jsn: 'all other painted ships and stations of the Navy get the new paint', spc: 'the other ships with the leaves of the growers get the new paint' };
const SHARED = Object.fromEntries(DRAFTS.filter((d) => SHIP.test(d.key)).map((d) => { const l = also(d.key), t = REPAINT[d.key.slice(0, 3)]; return [group(d), [l.length && `models that use the same parts can change too: ${l.join(', ')}`, t].filter(Boolean).join('; ')]; }).filter(([, t]) => t));
const more = (d) => (SHIP.test(d.key) && IN3D(d) && SHARED[group(d)] ? `With a Yes in this group, ${SHARED[group(d)]}. These have no picture here.` : '');
const KEEP = new Set(['cng-P-station1', 'asi-A-station3']); // the change is small, and the look of today has a yes: Claude would keep it
const models = DRAFTS.map((d) => ({ ...q(group(d), `draft-${d.key}`, d.name, `Today: ${end(d.was)} Proposal: ${end(d.now)}${d.note ? ` ${d.note}` : ''}`, [[d.key, 'Left: today. Right: the proposal']], null, KEEP.has(d.key) ? 'n' : 'y'), key: IN3D(d) ? d.key : null, also: more(d) }));
export const PENDING = [...DESIGNS.filter((d) => ![R, S].includes(d.g)), ...models, ...DESIGNS.filter((d) => d.g === S), ...RULES];
export const drafted = new Set(DRAFTS.filter(IN3D).map((d) => d.key));

export class PendingPage {
  // el, pick(key), save(key, change), note(key, label), open(tab), turn(key): show this model in 3D, state: S, keep
  constructor(o) { Object.assign(this, o); this.S = o.state.pend ??= { g: '', open: true }; this.at = -1; this.build(); }
  key(d) { return `pend-${d.id}`; }
  // answers can come from the database or from another tab at any time: then the counts and the button for all must follow
  look() { const now = PENDING.map((d) => this.pick(this.key(d)) || '-').join('') + this.ready(); if (now === this.seen) return; this.seen = now; this.count(); this.told(this.left().length); }
  left(l = PENDING) { return l.filter((d) => !this.pick(this.key(d))); }
  build() {
    const { el } = this; this.bar = el('div', { className: 'p-bar' }); this.list = el('div', { className: 'p-list' });
    this.big = el('dialog', { className: 'p-big', attr: { 'aria-label': 'One at a time' } }); this.big.addEventListener('close', () => { const id = this.walk[this.at]?.id; this.at = -1; this.fill(); (this.list.querySelector(`[data-id="${id}"] button`) || this.bar.querySelector('.go:enabled') || this.bar.querySelector('button')).focus(); });
    this.big.addEventListener('keydown', (e) => this.press(e)); this.root.replaceChildren(el('div', { className: 'intro' }, el('h2', { textContent: 'Pending Approval' }), el('p', { textContent: 'Everything that waits for you, in one place. The live ships change only after your Yes. Each answer saves at once, and you can change it. A dot marks the one that Claude would take. In the large view, the letter of an answer (Y, M, N or A to D, X for none, or its number) also answers and goes on.' })), this.bar, this.list, this.big);
  }
  answers(d, after) { const { el } = this, k = this.key(d), w = el('div', { className: 'rate p-rate', attr: { role: 'group', 'aria-label': `Your answer for ${d.t}` } }); w.dataset.key = k;
    for (const [i, t] of d.o) w.append(el('button', { textContent: t, title: i === d.rec ? 'Claude would take this one' : '', className: i === d.rec ? 'rec' : '', onclick: () => { const was = this.pick(k); this.save(k, { r: was === i ? '' : i }); after?.(was !== i); }, attr: { 'data-r': i, 'aria-pressed': this.pick(k) === i } })); return w; }
  answerFor(key) { const d = PENDING.find((x) => x.key === key); return this.el('div', { className: 'row' }, this.el('span', { className: 'facts', textContent: 'The proposal' }), this.answers(d)); } // for the card of a model in 3D
  shown() { return PENDING.filter((d) => (!this.S.g || d.g === this.S.g) && (!this.S.open || !this.pick(this.key(d)) || this.fresh?.has(d.id))); }
  open() { this.fresh = new Set(); this.fill(); }
  count() { const { el } = this, held = [...this.bar.querySelectorAll('button')].indexOf(document.activeElement), groups = [...new Set(PENDING.map((d) => d.g))], b = (t, on, fn) => el('button', { textContent: t, onclick: fn, attr: { 'aria-pressed': on } }); if (this.S.g && !groups.includes(this.S.g)) this.S.g = '';
    const set = (c) => () => { Object.assign(this.S, c); this.keep(); this.fresh = new Set(); this.fill(); }, here = this.left(this.S.g ? PENDING.filter((d) => d.g === this.S.g) : PENDING);
    this.bar.replaceChildren(el('div', { className: 'row', attr: { role: 'group', 'aria-label': 'Group' } }, b(`All, ${this.left().length} open`, !this.S.g, set({ g: '' })), ...groups.map((g) => b(`${g}, ${this.left(PENDING.filter((d) => d.g === g)).length}`, this.S.g === g, set({ g })))),
      el('div', { className: 'row' }, el('button', { className: 'go', textContent: 'Go through them one at a time', disabled: !this.shown().length, onclick: () => this.step(0) }), b('Only open ones', this.S.open, set({ open: !this.S.open })),
        el('button', { textContent: `Take Claude’s pick for the ${here.length} open here`, disabled: !here.length || !this.ready(), onclick: () => { const l = here.filter((d) => !this.pick(this.key(d))); this.undo = l; for (const d of l) { this.fresh.add(d.id); this.save(this.key(d), { r: d.rec }); } this.fill(); } }), this.undo ? el('button', { textContent: 'Undo', onclick: () => { const l = this.undo.filter((d) => this.pick(this.key(d)) === d.rec); this.undo = null; for (const d of l) this.save(this.key(d), { r: '' }); this.fill(); } }) : ''));
    if (held >= 0) this.bar.querySelectorAll('button')[held]?.focus(); }
  fill() { const { el } = this, l = this.shown(); this.count(); let g = null; const out = [];
    for (const d of l) { if (d.g !== g) { g = d.g; out.push(el('h3', { className: 'p-group', textContent: g })); const n = l.find((x) => x.g === g && x.also); if (n) out.push(el('p', { className: 'p-shared', textContent: n.also })); } out.push(this.card(d)); }
    this.list.replaceChildren(...(out.length ? out : [el('p', { className: 'p-none', textContent: 'Nothing is open here. Press “Only open ones” to see your answers again.' })])); this.told?.(this.left().length); }
  pic(d, i, cls) { return this.el('img', { src: `${DIR}${d.p[i][0]}.jpg`, alt: d.p[i][1] || d.t, loading: 'lazy', decoding: 'async', className: cls }); }
  side(d) { const { el } = this; return [d.key ? el('button', { textContent: 'Turn it in 3D', onclick: () => { this.big.open && this.big.close(); this.turn(d.key); } }) : null, d.more ? el('button', { textContent: d.more[1], onclick: () => { this.big.open && this.big.close(); this.go(d.more[0]); } }) : null]; }
  card(d) { const { el } = this, c = el('article', { attr: { 'data-id': d.id }, className: `p-card${d.p.length ? '' : ' p-words'}${d.key ? ' p-half' : ''}` }), after = () => { this.fresh.add(d.id); this.count(); this.told?.(this.left().length); };
    if (d.p.length) c.append(el('button', { className: 'p-pic', onclick: () => { this.fresh.add(d.id); this.step(this.shown().indexOf(d)); }, attr: { 'aria-label': `Enlarge ${d.t}` } }, this.pic(d, 0), d.p.length > 1 ? el('span', { textContent: `${d.p.length} pictures` }) : null));
    c.append(el('div', { className: 'p-text' }, el('h4', { textContent: d.t }), d.w ? el('p', { textContent: d.w }) : null, this.answers(d, after), el('div', { className: 'row' }, ...this.side(d).filter(Boolean)), this.note(this.key(d), 'Note'))); return c; }
  // one at a time: the picture as large as the window, the answers below it. Keys: a letter answers and goes on, arrows move, Escape closes
  step(i, p = 0) { const l = this.at < 0 ? (this.walk = this.shown()) : this.walk; if (i >= l.length) { this.big.close(); return; } this.at = Math.max(0, i); const d = l[this.at], { el } = this; this.p = p; const next = el('button', { textContent: 'Next', onclick: () => this.step(this.at + 1) });
    const to = (yes) => { this.fresh.add(d.id); this.told?.(this.left().length); if (yes) this.step(this.at + 1); };
    this.big.replaceChildren(...[el('div', { className: 'p-view' }, d.p.length ? this.pic(d, p, '') : el('p', { className: 'p-ask', textContent: d.t })), d.p.length > 1 ? el('div', { className: 'p-thumbs', attr: { role: 'group', 'aria-label': 'Pictures' } }, ...d.p.map((x, j) => el('button', { onclick: () => this.step(this.at, j), attr: { 'aria-pressed': j === p, 'aria-label': x[1] || `Picture ${j + 1}` } }, this.pic(d, j)))) : null,
      el('div', { className: 'p-foot' }, el('div', { className: 'p-say' }, el('p', { className: 'p-n', textContent: `${this.at + 1} of ${l.length} · ${d.g}${d.p[p]?.[1] ? ` · ${d.p[p][1]}` : ''}` }), d.p.length ? el('h3', { textContent: d.t }) : null, d.w ? el('p', { textContent: d.w }) : null, d.also ? el('p', { className: 'facts', textContent: d.also }) : null), el('div', { className: 'p-do' }, this.answers(d, to), el('div', { className: 'row' }, el('button', { textContent: 'Previous', disabled: !this.at, onclick: () => this.step(this.at - 1) }), next, ...this.side(d).filter(Boolean), el('button', { textContent: 'Close', onclick: () => this.big.close() })), this.note(this.key(d), 'Note')))].filter(Boolean));
    if (!this.big.open) this.big.showModal(); next.focus({ preventScroll: true }); const n = l[this.at + 1]; if (n?.p[0]) new Image().src = `${DIR}${n.p[0][0]}.jpg`; }
  press(e) { if (e.repeat && !e.key.startsWith('Arrow') || e.target.matches('textarea') || e.ctrlKey || e.metaKey || e.altKey) return; const d = this.walk[this.at], k = e.key.toLowerCase(), o = d.o.find(([i]) => i === k);
    if (o) { this.save(this.key(d), { r: o[0] }); this.fresh.add(d.id); this.told?.(this.left().length); this.step(this.at + 1); } else if (k === 'arrowright') this.step(this.at + 1); else if (k === 'arrowleft') this.step(this.at - 1); else if (k === 'arrowdown' && d.p[this.p + 1]) this.step(this.at, this.p + 1); else if (k === 'arrowup' && this.p) this.step(this.at, this.p - 1); else return; e.preventDefault(); }
}
