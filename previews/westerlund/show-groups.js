// Where each film stands in the shipyard: tab -> [heading, the ids of its elements]. The files of the films keep their own group (combat, world, interface); only this list moves a film to the archive.
// Archive: the Administrator's yes of 2026-12-29, 9:00 PM Central. No key of a mark changes. A film that no line names stands at the end of its own tab, so that nothing can get lost
export const FILMS = {
  combat: [['Guns and missiles', 'guns missiles heat surge'], ['Shields', 'shields scales'], ['Gravity, neven and mines', 'gravity neven mines strike'], ['Disable or hold a ship', 'disable pulse hold anchors'], ['Destroy a ship', 'smash blasts modules'], ['Boarding and the Reach', 'board raid reach'], ['Camera', 'camera']],
  world: [['Space and planets', 'sky planets capital wild'], ['Demiurges', 'gates ring sleepers ruins dem-comet'], ['No More Beyond', 'nmb-ring nmb-outpost nmb-middle nmb-colony'], ['Innumerable Vanguard', 'vanguard'], ['Mining and building', 'mining dig works'], ['Maps and stories', 'map intel campaign']],
  interface: [['Start and flight', 'menu flight combat'], ['Your ship and crew', 'build research crew'], ['Your fleet', 'fleet choice']],
  archive: [['Innumerable Vanguard: refused designs', 'vanguard-old minds'], ['The old turn fight and the old flat grid', 'field hex'], ['First screens of the hub and the dock', 'hub dock'], ['Films with a thrown rock', 'rocks']],
};
const LIST = Object.fromEntries(Object.entries(FILMS).map(([t, l]) => [t, l.map(([h, ids]) => [h, ids.split(' ')])])), HOME = new Map(Object.entries(LIST).flatMap(([t, l]) => l.flatMap(([, ids]) => ids.map((i) => [i, t]))));
// e: an element { id, group }
export const tabOf = (e) => HOME.get(e.id) || e.group;
// a film by the end of its key, for example surge-c1, or an element: its tab, or null
export const tabOfFilm = (at) => HOME.get(at) || HOME.get(at.replace(/-[cla]\d$/, '')) || null;
// the elements of one tab under their headings: [[heading, elements]]
export function sorted(tab, all) {
  const here = all.filter((e) => tabOf(e) === tab), out = (LIST[tab] || []).map(([h, ids]) => [h, ids.map((i) => here.find((e) => e.id === i)).filter(Boolean)]), rest = here.filter((e) => !out.some(([, l]) => l.includes(e)));
  return [...out, ['More', rest]].filter(([, l]) => l.length);
}
