// What the Music and Sounds tabs of the shipyard show, in which order. Data and two small functions, no page in here, so that a test can read it (sound-yard.test.mjs).
// New sounds: rows of audio/pack.json with the group 'new' (tools/music/westerlund_yard.py). A mark on a new sound has a key of its own, sfx-new-<sound>; the old keys stay as they are.
const TEN = [['exu', 'Extrasolar Union'], ['jsn', 'Jovian Systems Navy'], ['spc', 'Spacers Guild'], ['nmb', 'No More Beyond'], ['uic', 'UIC'], ['gfd', 'Golden Federation'], ['mma', 'Perdition’s Reach'], ['cng', 'The Congress'], ['asi', 'ASI'], ['xft', 'Xenoforms']];
const GUN = { std: 'The standard weapon that any yard sells.', exu: 'Four barrels fire together. Long echo.', jsn: 'The gun door opens, one deep dry shot, the door closes.', spc: 'Uneven and rough. The gun frame creaks.', nmb: 'A rising charge, then the shot, then a second lower tone.', uic: 'Short and exact, with a high crackle after it.', gfd: 'Each shot sounds twice, and metal rings after it.', mma: 'An organic roar, close and wet, with breaking bone.', cng: 'Five emitters as one tone. It stops at once.', asi: 'No charge sound. Fast and sharp, with a changing rhythm.', xft: 'The echo comes before the shot, and the rhythm is uneven.' };
// a sound of the fight that has a name of its own (NAMED in lock-ears.js)
const NAMED = { 'beam-exu-M': 'beam-exu', 'beam-exu-L': 'great-exu', 'beam-cng-S': 'beam-cng', 'beam-cng-M': 'heavy-cng', 'rail-exu-M': 'slug-exu', 'rail-exu-L': 'siege-exu', 'missiles-exu-M': 'missile-exu' };
const KEPT = 'You kept these on December 28.', FRESH = 'New since December 28. You have not judged these yet.', MORE = 'Each press plays the next version.';
const guns = (kind) => [['std', 'Standard'], ...TEN].map(([m, name]) => [`${kind}-${m}`, name, /rail|gun/.test(kind) ? GUN[m] : '', ...[['S', 'Small'], ['M', 'Medium'], ['L', 'Large']].map(([z, t]) => [t, NAMED[`${kind}-${m}-${z}`] || `${kind}-${m}-${z}`])]);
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
  ['Ships that die', `${FRESH} ${MORE}`, [...each('death'), ['scream', 'Perdition’s Reach: death cry', 'By the size of the ship.', ['Small', 'scream-s'], ['Medium', 'scream-m'], ['Large', 'scream-l']], ['cry', 'Perdition’s Reach: cry of pain', 'A part of the ship breaks.', ['Play', 'cry']]]],
  ['Your own ship in a fight', KEPT, [
    ['own-gun', 'Autocannon', 'Close to the gun, far from it, and through the hull.', ['Union', 'gun-exu'], ['Close', 'gun-a'], ['Far', 'gun-b'], ['Through the hull', 'gun-c']],
    ['own-rail', 'Great railgun', 'You chose version 1.', ['Version 1', 'lance'], ['Version 2, electric', 'lance-a'], ['Version 3, deep', 'lance-b']],
    ['own-load', 'The great railgun loads', 'Plays while you aim and stops with the shot.', ['Version 1', 'breath'], ['Version 2, electric', 'creep'], ['Version 3, deep', 'load']],
    ['own-echo', 'Echo of the autocannons', 'Plays after the last shot.', ['Low rumble', 'growl'], ['Echo', 'roll-exu']],
    ['own-missile', 'Missile', 'One missile. A salvo is many of them, close together.', ['Union', 'missile-exu'], ['Hot launch', 'missile-a'], ['Cold launch', 'missile-b'], ['Loud launch', 'missile-c']],
    ['own-beam', 'Beam', '', ['Union', 'beam-exu'], ['Plasma cutter', 'beam-a'], ['Waterjet', 'beam-b'], ['Heavy beam', 'beam-c'], ['Cut along a line', 'cut']],
    ['own-shield', 'Your shield takes a hit', '', ['Wind', 'wall'], ['Ice', 'ice'], ['Electric field', 'field']],
    ['own-broken', 'Your shield breaks', '', ['Wind', 'tear'], ['Ice', 'ice-breaks'], ['Electric field', 'field-breaks']],
    ['own-hull', 'Rounds on your hull', 'Many small hits on metal.', ['Thin plate', 'roof'], ['Armor', 'armour'], ['Through the armor', 'pierced']],
    ['own-bite', 'Your rounds land', 'One heavy hit, small hits after it, and a part that breaks off.', ['Heavy hit', 'bite'], ['Small hits', 'patter'], ['A part breaks off', 'piece']],
    ['own-death', 'A ship dies', '', ['Explosion', 'death'], ['Hull breaks', 'keel'], ['Silence, then explosion', 'silence']],
    ['own-engine', 'Your engines', '', ['Boost', 'boost'], ['Emergency burn', 'burn']]]],
  ['The great gun, the ring and the lock', 'These came into the fight on December 28 and 29. You have not judged them one by one.', [
    ['great-gun', 'The great gun', 'It draws power from the ship, a short silence, the shot, and the cut through the target.', ['Charge', 'gathers'], ['Shot', 'cannon'], ['Hit', 'cleaves']],
    ['lock-on', 'Lock on a ship', 'The lock closes, or it is lost.', ['Lock', 'holds'], ['Lock lost', 'looses']],
    ['ring-chain', 'The kill chain', 'Each hit sounds heavier than the one before.', ['Start', 'opens'], ['Hits 1 to 6', 'lock'], ['Tension', 'strain'], ['Missed', 'slip']],
    ['ring-shot', 'The firing window', 'Mechanical sounds of the gun, no music.', ['Tick', 'tick'], ['Good', 'tock'], ['Perfect', 'solved'], ['Nothing loaded', 'dry']],
    ['ring-time', 'Slow time and warnings', '', ['Time slows', 'slows'], ['Normal time', 'snap'], ['An enemy will fire', 'flare']]]],
];
const letter = (f) => f.split('/')[1].replace(/\.mp3$/, '').replace(/-\d+$/, '');
// X: the rows of audio/pack.json. Gives [{ head, note, open, rows: [{ key, name, idea, now: [[button, [file, …]]], old: null }] }]; a button without a file does not show
export function newTable(X) {
  const has = new Map(); for (const x of X) if (x.group === 'new' && !x.made) { const n = letter(x.file); if (!has.has(n)) has.set(n, []); has.get(n).push(x.file); }
  return NEW.map(([head, note, rows], i) => ({ head, note, open: !i, rows: rows.map(([k, name, idea, ...b]) => ({ key: `sfx-new-${k}`, name, idea, now: b.filter(([, s]) => has.has(s)).map(([t, s]) => [t, has.get(s)]), old: null })).filter((r) => r.now.length) })).filter((q) => q.rows.length);
}

// ---------- music
const SAID = { kept: 'You kept it on December 28.', new: 'New. You have not judged it yet.', second: 'You liked Bombardment better.' };
const FAVOURITE = { 'song-no-quarter': 'Your favorite. The others are measured by it.', 'song-quorum': 'You called these the right direction.', 'song-the-ayes-have-it': 'You called these the right direction.', 'song-motion-to-adjourn': 'You called these the right direction.' };
// one line for the older pieces
const SUB = { 'last-beacon': 'Main menu and the edge of the map', 'knife-range': 'Fight of two ships', 'every-engine-lit': 'Large fight', 'no-carrier': 'After a defeat', 'theme-reach': 'Faction theme, second version', 'battle-two-factions': 'Full tracks, then the layers that the game mixes', 'battle-uic': 'Fight against the UIC', 'battle-asi': 'Fight against the ASI', 'exploration': 'Travel', 'turn-planning': 'Time has stopped', 'fleet-battle': 'Fleet fight', 'xenoform': 'A Xenoform is near' };
const PAST = ['knife-range', 'every-engine-lit', 'fleet-battle', 'battle-two-factions', 'battle-uic', 'battle-asi']; // the battle music from before December 28
const SHELVES = [
  ['any', 'Battle songs for any enemy', 'They play in a fight against a faction that has no songs of its own yet.'],
  ['congress', 'Battle songs: The Congress', 'One for the approach, one for the full fight, one for the end. Each starts on the beat of the last.'],
  ['asi', 'Battle songs: ASI', 'Built on a count of seven steps, each one shorter.'],
  ['navy', 'Battle songs: Jovian Systems Navy', 'Built on two hard blows and silence.'],
  ['union', 'Battle songs: Extrasolar Union', 'Marching drums and horns.'],
  ['flight', 'Flight music', 'Between fights.'],
];
// M: audio/music.json. CUES: data.js. Gives [{ head, text, open, cues: [[id, title, line]] }]. Every cue of CUES stands on exactly one shelf
export function musicShelves(M, CUES) {
  const song = (m) => [m.cue, m.title, FAVOURITE[m.cue] || SAID[m.said] || ''], old = (l) => CUES.filter(([id]) => PAST.includes(id) === l).map(([id, t, s]) => [id, t, SUB[id] ?? s]);
  return [...SHELVES.map(([k, head, text], i) => ({ head, text, open: i < 2, cues: M.filter((m) => m.shelf === k).map(song) })),
    { head: 'Themes, scenes and quiet music from before', text: 'They stay until the new orchestral music replaces them.', cues: old(false) },
    { head: 'Archive: battle music from before December 28', text: 'Replaced by the new battle songs. Your marks are still on them.', cues: [...M.filter((m) => m.shelf === 'archive').map(song), ...old(true)] }].filter((q) => q.cues.length);
}

// ---------- the sounds of the films: one long list before, now by what they are. The first line that fits counts
export const KINDS = [
  ['Films: heat, plasma and gravity weapons', /^(heat|lance|pulse|gcharge|gpull|bend$|collapse|surge|fieldup|beamup|mine$|needles|load|push)/],
  ['Films: The Congress', /^cng/], ['Films: Jovian Systems Navy', /^jsn/], ['Films: UIC', /^uic/], ['Films: ASI', /^asi/],
  ['Films: Xenoforms and folded space', /^(xeno|xtake|take|strange|dark|swarm|mendx|seal|knockx|breach)/],
  ['Films: shields, scales, sand and decoys', /^(scale|sand|spray|bone$|overload|over$|back$|decoy|flares|falseecho)/],
  ['Films: boarding, cutting and tearing', /^(harpoon|spring|dart|strain|cord|spear|cut|bonecut|boot|fight|hatch|torn|grip)/],
  ['Films: fighters', /^fly/],
  ['Films: power, docks, gates and mining', /^(leak|collide|rain|frost|first|start|crank|emergency|weld|bay|crane|pods|foldfail|foldup|gate|pass|mlaser|handcut|bendrock|rumble|worldhit|bounce)/],
  ['Orders, time, victory and loss', /^(order|go(fight|auto|flee)|time|victory|defeat|insight|intel)/],
  ['Screens and buttons', /^(tap|fitted|removed|research)/],
  ['Places: ship hub and station dock', /^(hub|dock)/], ['Places: star map and hex grid', /^(map|hex)/], ['Places: sky, planets and open space', /^(sky|planets|wild)/], ['Quiet background of a room', /^(con|far|cab)/],
];
export const kindOf = (s) => (KINDS.find(([, r]) => r.test(s)) || ['Films: other sounds'])[0];
