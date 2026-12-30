// The search at the top of the shipyard: a ship, a structure, a film or a song by its name of today or by the one before (names.js). Pure, so node can test it (names-yard.test.mjs); app.js draws the field and opens what is chosen
import { SHIPS, FILMS, SONGS } from './names.js';
const plain = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '');
// films: the names that the films had before, { 'surge-c3': 'Old heat lance' }, and songs the same by cue: they come with their modules. Gives [{ kind, key, name, was }]
export const list = (films = {}, songs = {}) => [...Object.entries(SHIPS).map(([key, [name, , was]]) => ({ kind: 'ship', key, name, was })), ...Object.entries(FILMS).filter(([key]) => /-[cla]\d$/.test(key)).map(([key, [name]]) => ({ kind: 'film', key, name, was: films[key] !== name ? films[key] : undefined })), ...Object.entries(SONGS).filter(([key, [name]]) => name && !key.includes('/')).map(([key, [name]]) => ({ kind: 'song', key, name, was: songs[key] !== name ? songs[key] : undefined }))];
// the best n: names that start with the words first, then names that hold them. A match in the old name counts as much as one in the new name
export function find(all, words, n = 10) {
  const w = plain(words.trim()); if (w.length < 2) return []; const at = (t) => { if (!t) return 9; const i = plain(t).indexOf(w); return i < 0 ? 9 : i === 0 ? 0 : plain(t)[i - 1] === ' ' ? 1 : 2; };
  return all.map((q) => [Math.min(at(q.name), at(q.was)), q]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0] || (a[1].name > b[1].name) - (a[1].name < b[1].name)).slice(0, n).map(([, q]) => q);
}
