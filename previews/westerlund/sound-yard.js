// What the Music and Sounds tabs of the shipyard show, in which order. Data and two small functions, no page in here, so that a test can read it (sound-yard.test.mjs).
// New sounds: rows of audio/pack.json with the group 'new' (tools/music/westerlund_yard.py). A mark on a new sound has a key of its own, sfx-new-<sound>; the old keys stay as they are.
const TEN = [['exu', 'Extrasolar Union'], ['jsn', 'Jovian Systems Navy'], ['spc', 'Spacers Guild'], ['nmb', 'No More Beyond'], ['uic', 'UIC'], ['gfd', 'Golden Federation'], ['mma', 'Perdition’s Reach'], ['cng', 'The Congress'], ['asi', 'ASI'], ['xft', 'Xenoforms']];
const GUN = { std: 'The plain weapon, as any yard would sell it.', exu: 'Four barrels fire as a bundle, and the echo is as large as a state.', jsn: 'A door opens, a dark dry blow, the door shuts.', spc: 'Made from what there was: uneven, torn, and the frame groans.', nmb: 'Air is sucked in, the scream climbs, and something answers.', uic: 'Exact as an instrument. Cracks run away like through clear ice.', gfd: 'Everything twice, like an order and its echo. Bronze rings on.', mma: 'A throat opens. It roars, wet and close, and bones crack.', cng: 'Five tips, one thought. It stops as if cut with a knife.', asi: 'No warning. A razor that changes its own rhythm, then the floor drops.', xft: 'You hear it before it happens. The rhythm is wrong, and the air bends.' };
// a sound of the fight that has a name of its own (NAMED in lock-ears.js)
const NAMED = { 'beam-exu-M': 'beam-exu', 'beam-exu-L': 'great-exu', 'beam-cng-S': 'beam-cng', 'beam-cng-M': 'heavy-cng', 'rail-exu-M': 'slug-exu', 'rail-exu-L': 'siege-exu', 'missiles-exu-M': 'missile-exu' };
const KEPT = 'You kept these on December 28.', FRESH = 'New since December 28. You have not judged these yet.', MORE = 'Each press plays the next version.';
const guns = (kind) => [['std', 'Standard'], ...TEN].map(([m, name]) => [`${kind}-${m}`, name, GUN[m], ...[['S', 'Small'], ['M', 'Medium'], ['L', 'Large']].map(([z, t]) => [t, NAMED[`${kind}-${m}-${z}`] || `${kind}-${m}-${z}`])]);
const each = (kind) => TEN.map(([m, name]) => [`${kind}-${m}`, name, '', ['Play', `${kind}-${m}`]]);
// [heading, one line, rows: [end of the key, name, one line, ...[button, sound]]]
export const NEW = [
  ['Railguns', `${KEPT} Three sizes for each maker. ${MORE}`, guns('rail')],
  ['Autocannons', `${KEPT} The squeak in the Union’s guns is gone. ${MORE}`, guns('gun')],
  ['Missiles', `${KEPT} ${MORE}`, guns('missiles')],
  ['Beams', `${KEPT} ${MORE}`, guns('beam')],
  ['Shields that take a hit', `${FRESH} Each maker has its own. ${MORE}`, each('shield')],
  ['Shields that break', `${FRESH} ${MORE}`, each('broken')],
  ['Hulls that take a hit', `${FRESH} The Reach has the version without the bubbling. ${MORE}`, each('hull')],
  ['Ships that die', `${FRESH} ${MORE}`, [...each('death'), ['scream', 'Perdition’s Reach: it screams', 'By the size of what dies.', ['Small', 'scream-s'], ['Medium', 'scream-m'], ['Large', 'scream-l']], ['cry', 'Perdition’s Reach: it cries out', 'A part of it breaks.', ['Play', 'cry']]]],
  ['Your own ship in a fight', KEPT, [
    ['own-gun', 'Autocannon', 'Beside the barrels, down range, and through a hull that howls.', ['Union', 'gun-exu'], ['Beside the barrels', 'gun-a'], ['Down range', 'gun-b'], ['The hull howls', 'gun-c']],
    ['own-rail', 'Great railgun', 'Held breath is your pick.', ['Held breath', 'lance'], ['Lightning', 'lance-a'], ['The keel', 'lance-b']],
    ['own-load', 'The great railgun loads', 'While you aim. It stops when the gun speaks.', ['Held breath', 'breath'], ['Lightning', 'creep'], ['The keel', 'load']],
    ['own-echo', 'What comes back from far away', 'After the autocannons.', ['The growl', 'growl'], ['The echo', 'roll-exu']],
    ['own-missile', 'Missile', 'One missile. A salvo is many of them, close together.', ['Union', 'missile-exu'], ['Hot launch', 'missile-a'], ['Cold launch', 'missile-b'], ['Howlers', 'missile-c']],
    ['own-beam', 'Beam', '', ['Union', 'beam-exu'], ['Plasma cutter', 'beam-a'], ['Waterjet', 'beam-b'], ['Lance', 'beam-c'], ['Along a painted line', 'cut']],
    ['own-shield', 'Your shield takes a hit', '', ['Storm wall', 'wall'], ['Lake of ice', 'ice'], ['Overloaded field', 'field']],
    ['own-broken', 'Your shield breaks', '', ['Storm wall', 'tear'], ['Lake of ice', 'ice-breaks'], ['Overloaded field', 'field-breaks']],
    ['own-hull', 'Rounds on your hull', 'Rain on a metal roof.', ['Tin roof', 'roof'], ['Armour', 'armour'], ['Pierced', 'pierced']],
    ['own-bite', 'Your rounds land', 'A blow, the small ones after it, and a part that breaks off.', ['A blow', 'bite'], ['Small hits', 'patter'], ['A part breaks off', 'piece']],
    ['own-death', 'A ship dies', '', ['Storm', 'death'], ['Along the keel', 'keel'], ['Silence first', 'silence']],
    ['own-engine', 'Your engines', '', ['Boost', 'boost'], ['Emergency burn', 'burn']]]],
  ['The great gun, the ring and the lock', 'These came into the fight on December 28 and 29. You have not judged them one by one.', [
    ['great-gun', 'The great gun', 'It drinks the ship, a short silence, the shot, and the cut through the target.', ['It gathers', 'gathers'], ['The shot', 'cannon'], ['The cut', 'cleaves']],
    ['lock-on', 'Lock on a ship', 'Four jaws close, or let go.', ['Holds', 'holds'], ['Lets go', 'looses']],
    ['ring-chain', 'The kill chain', 'Each lock is heavier than the one before.', ['It opens', 'opens'], ['Six locks', 'lock'], ['Steel under load', 'strain'], ['It slips', 'slip']],
    ['ring-shot', 'The firing window', 'Bolts and breeches, no notes.', ['Tick', 'tick'], ['Good', 'tock'], ['Perfect', 'solved'], ['Nothing loaded', 'dry']],
    ['ring-time', 'Slow time and warnings', '', ['Time slows', 'slows'], ['It comes back', 'snap'], ['An enemy will fire', 'flare']]]],
];
const letter = (f) => f.split('/')[1].replace(/\.mp3$/, '').replace(/-\d+$/, '');
// X: the rows of audio/pack.json. Gives [{ head, note, open, rows: [{ key, name, idea, now: [[button, [file, …]]], old: null }] }]; a button without a file does not show
export function newTable(X) {
  const has = new Map(); for (const x of X) if (x.group === 'new' && !x.made) { const n = letter(x.file); if (!has.has(n)) has.set(n, []); has.get(n).push(x.file); }
  return NEW.map(([head, note, rows], i) => ({ head, note, open: !i, rows: rows.map(([k, name, idea, ...b]) => ({ key: `sfx-new-${k}`, name, idea, now: b.filter(([, s]) => has.has(s)).map(([t, s]) => [t, has.get(s)]), old: null })).filter((r) => r.now.length) })).filter((q) => q.rows.length);
}

// ---------- music
const SAID = { kept: 'You kept it on December 28', new: 'New: you have not judged it yet', second: 'You liked The Weight Comes Down better' };
const FAVOURITE = { 'song-no-quarter': 'Your favorite: the measure for all others', 'song-quorum': 'You called these the right direction', 'song-the-ayes-have-it': 'You called these the right direction', 'song-motion-to-adjourn': 'You called these the right direction' };
const PAST = ['knife-range', 'every-engine-lit', 'fleet-battle', 'battle-two-factions', 'battle-uic', 'battle-asi']; // the battle music from before December 28
const SHELVES = [
  ['any', 'Battle songs for any enemy', 'They play in a fight against a faction that has no songs of its own yet.'],
  ['congress', 'Battle songs: The Congress', 'While you stalk each other, the full fight, and the end. The next song comes in on the beat.'],
  ['asi', 'Battle songs: ASI', 'A count of seven steps, each one shorter, then a stop.'],
  ['navy', 'Battle songs: Jovian Systems Navy', 'A door slams twice, then real silence.'],
  ['union', 'Battle songs: Extrasolar Union', 'Snares, four ranks side by side, and horns on both sides of the road.'],
  ['flight', 'Flight music', 'For the quiet between fights.'],
];
// M: audio/music.json. CUES: data.js. Gives [{ head, text, open, cues: [[id, title, line]] }]. Every cue of CUES stands on exactly one shelf
export function musicShelves(M, CUES) {
  const song = (m) => [m.cue, m.title, FAVOURITE[m.cue] || SAID[m.said] || ''], old = (l) => CUES.filter(([id]) => PAST.includes(id) === l).map(([id, t, s]) => [id, t, s.replace(/^New: |^New$/, '')]);
  return [...SHELVES.map(([k, head, text], i) => ({ head, text, open: i < 2, cues: M.filter((m) => m.shelf === k).map(song) })),
    { head: 'Themes, scenes and quiet music from before', text: 'Still here until the new orchestral music takes their place.', cues: old(false) },
    { head: 'Archive: battle music from before December 28', text: 'The new battle songs take their place. Your marks are still on them.', cues: [...M.filter((m) => m.shelf === 'archive').map(song), ...old(true)] }].filter((q) => q.cues.length);
}

// ---------- the sounds of the films: one long list before, now by what they are. The first line that fits counts
export const KINDS = [
  ['Films: heat, plasma and gravity weapons', /^(heat|lance|pulse|gcharge|gpull|bend$|collapse|surge|fieldup|beamup|mine$|needles|load|push)/],
  ['Films: The Congress', /^cng/], ['Films: Jovian Systems Navy', /^jsn/], ['Films: UIC', /^uic/], ['Films: ASI', /^asi/],
  ['Films: Xenoforms and strange space', /^(xeno|xtake|take|strange|dark|swarm|mendx|seal|knockx|breach)/],
  ['Films: shields, scales, sand and decoys', /^(scale|sand|spray|bone$|overload|over$|back$|decoy|flares|falseecho)/],
  ['Films: boarding, cutting and tearing', /^(harpoon|spring|dart|strain|cord|spear|cut|bonecut|boot|fight|hatch|torn|grip)/],
  ['Films: fighters', /^fly/],
  ['Films: power, docks, gates and mining', /^(leak|collide|rain|frost|first|start|crank|emergency|weld|bay|crane|pods|foldfail|foldup|gate|pass|mlaser|handcut|bendrock|rumble|worldhit|bounce)/],
  ['Orders, time, victory and loss', /^(order|go(fight|auto|flee)|time|victory|defeat|insight|intel)/],
  ['Screens and buttons', /^(tap|fitted|removed|research)/],
  ['Places: ship hub and station dock', /^(hub|dock)/], ['Places: star map and hex grid', /^(map|hex)/], ['Places: sky, planets and open space', /^(sky|planets|wild)/], ['Quiet background of a room', /^(con|far|cab)/],
];
export const kindOf = (s) => (KINDS.find(([, r]) => r.test(s)) || ['Films: other sounds'])[0];
