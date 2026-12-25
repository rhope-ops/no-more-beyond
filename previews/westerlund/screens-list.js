// The 32 screens in their groups: [id, name, file]. A screen without a file is not built yet. Pure: the page (screens.js), the kit and the test read it
const T = (id, name, file) => ({ id, name, file });
export const GROUPS = [
  ['Start', [T('title', 'Title', 'title'), T('begin', 'New game', 'begin'), T('saves', 'Saved games and settings', 'saves')]],
  ['Maps', [T('systems', 'All star systems', 'systems'), T('system', 'One star system', 'system'), T('world', 'A world and its hexes', 'globe'), T('field', 'A field of rocks', 'field')]],
  ['Travel', [T('trip', 'Plan of a trip', 'trip'), T('way', 'On the way', 'way'), T('stop', 'A stop on the way', 'stop')]],
  ['Port', [T('trade', 'Trade', 'trade'), T('stores', 'Ship and stores', 'stores'), T('crew', 'Crew', 'crew'), T('law', 'Law', 'law'), T('yard', 'Yard and ship builder', 'yard'), T('lab', 'Laboratory', 'lab'), T('work', 'Work', 'work'), T('powers', 'Factions and leaders', 'powers'), T('holdings', 'Holdings', 'holdings')]],
  ['Found', [T('search', 'Search', 'search'), T('wrecks', 'Wrecks and salvage', 'wrecks'), T('works', 'Structures', 'works'), T('rescue', 'Pod, rescue and tow', 'rescue')]],
  ['Talk', [T('talk', 'A deal', 'talk'), T('xeno', 'A Xenoform', 'xeno')]],
  ['Ship', [T('hub', 'Your ship', 'hub'), T('room', 'One room', 'room')]],
  ['Fight', [T('before', 'Before the fight', 'before'), T('plan', 'Fight plan', 'plan'), T('large', 'A large battle', 'large'), T('film', 'Ten seconds run', 'film'), T('after', 'After the fight', 'after')]],
];
export const ALL = GROUPS.flatMap(([, l]) => l); ALL.forEach((q, i) => { q.n = i + 1; });
export const by = (id) => ALL.find((q) => q.id === id);
