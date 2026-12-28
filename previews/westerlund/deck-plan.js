// The trading deck of the Spacers Guild in open space: where its pads are, metres, and the camera that looks at it. The scene (deck-scene.js) and the screen (guild-deck-view.js) read the same numbers
// Four columns, one for each family, three pads in each. +x: right, +z: toward you. A pile is PILE wide, high and deep
export const DECK = { w: 46, d: 29, cols: [-17, -6, 5, 16], rows: [-9.0, -.2, 8.6], back: -14.5 }, PILE = [4.1, 4.15, 1.9];
// pitch: how far down it looks, degrees. off: the middle of the deck lies there in the picture of 1920 x 1080
export const EYE = { far: 94, pitch: 36, fov: 26, off: [692, 588] };
const f = 1 / Math.tan(EYE.fov * Math.PI / 360), P = EYE.pitch * Math.PI / 180, C = Math.cos(P), S = Math.sin(P);
export const eye = [0, EYE.far * S, EYE.far * C];
// projection x inverse world, column by column, with the picture moved so that the deck stands left of the middle
export const lens = () => { const a = 16 / 9, n = 5, r = 3e5, z = (r + n) / (n - r), w = 2 * r * n / (n - r), sx = (EYE.off[0] / 960 - 1), sy = (1 - EYE.off[1] / 540), V = [[1, 0, 0, 0], [0, C, -S, 0], [0, S, C, -EYE.far]], q = [[f / a, 0, -sx], [0, f, -sy], [0, 0, z]]; const row = (i) => [0, 1, 2, 3].map((c) => q[i].reduce((t, k, j) => t + k * V[j][c], 0) + (i === 2 && c === 3 ? w : 0)), R = [row(0), row(1), row(2), V[2].map((v) => -v)]; return [0, 1, 2, 3].flatMap((c) => R.map((l) => l[c])); };
// a point of the world that lies at x, y of the picture (1920 x 1080), so many metres before the camera
export const out = (x, y, far) => { const u = (x - EYE.off[0]) / 540 / f * far, v = -(y - EYE.off[1]) / 540 / f * far; return [u, eye[1] + v * C - far * S, eye[2] - v * S - far * C]; };
// the pads in the order of the goods: column by column, from the back to the front
export const pads = () => DECK.cols.flatMap((x) => DECK.rows.map((z) => [x, 0, z]));
