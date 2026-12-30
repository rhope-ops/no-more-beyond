// The Innumerable Vanguard, the alien faction that hears its own thoughts: the looks of 2026-12-29 as pictures. The Maintainer chose C, Empty middle (9:30 PM Central); A, B, D and E are in the archive (show-groups.js).
// Each one is a still picture of a real 3D model, no film: nothing of it is in the game yet.
const picture = (file, alt) => () => { const el = document.createElement('div'), img = document.createElement('img'); Object.assign(img, { src: `stills/vanguard/${file}.jpg`, alt, draggable: false }); Object.assign(img.style, { width: '1920px', height: '1080px', display: 'block' }); el.append(img); return img.decode().catch(() => {}).then(() => ({ el, loop: 0, still: 0, step() {}, dispose() {} })); };
const SHIP = 'One large warship, a picture of the model.';
export const vanguard = { id: 'vanguard', group: 'world', name: 'Their look', brief: 'They think together, without words. You chose Empty middle: towers in an open frame, and all of them lean to one dark, empty place where they think. It’s a picture so far, and nothing of it is in the game.', dirs: { c: 'Your pick', l: 'An option' }, versions: {
  c1: ['Empty middle', `The look that you chose. ${SHIP}`, picture('empty-middle', 'A dark green ship like two open shells. Rows of towers inside lean to one empty point')],
  l1: ['Empty middle, straight towers', 'The same ship, but its towers stand straight like a city, so that they look less like teeth.', picture('straight-towers', 'The same green ship. The towers inside stand straight, like a city')],
} };
export const vanguardOld = { id: 'vanguard-old', group: 'world', name: 'The other looks of December 29', brief: 'You chose Empty middle, so these four are out. They’re pictures, not films.', dirs: { c: 'Not chosen', l: 'Not chosen', a: 'Not chosen' }, versions: {
  c1: ['Rank', 'Many thin prows in rows, like a wall of shields, in red lacquer and black.', picture('rank', 'A red ship made of rows of thin prows')],
  l1: ['No front', 'A long blade that is the same at both ends and never turns round.', picture('no-front', 'A long white blade with the same point at both ends')],
  a1: ['Shared skin', 'The pattern on the hull runs on from ship to ship. It’s only whole in formation.', picture('shared-skin', 'Three gray ships side by side with one pattern of gold lines across all of them')],
  c2: ['Rank with a shared skin', 'The rows of prows, with one pattern across all of them.', picture('rank-shared-skin', 'The red ship with rows of prows, and gold lines run over all of them')],
} };
