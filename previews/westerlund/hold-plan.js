// The hold of a ship as a picture: where its bays are, metres. The scene (hold-scene.js) and the screen (ff-hold.js) read the same numbers. The camera looks straight at the opened side, so 1 m is 50 px at 1920 x 1080 and no line leans
// n bays on each of two decks. x0: the left end. step: from one bay to the next, wide: its free width. floors: the height of the two decks. high: from the deck to its ceiling
export const BAY = { n: 7, x0: -18.375, step: 5.25, wide: 4.85, floors: [2.75, -4.35], high: 4.5, eye: [0, 0, 60], fov: 2 * Math.atan(10.8 / 60) * 180 / Math.PI };
export const FULL = 6; // containers in a full bay. How much is in one of them: box in guild-data.js
// the same camera as numbers, for the time before the picture is made: projection x inverse world, column by column
export const lens = () => { const f = 60 / 10.8, a = 16 / 9, n = 10, r = 3e5, z = (r + n) / (n - r), w = 2 * r * n / (n - r); return [f / a, 0, 0, 0, 0, f, 0, 0, 0, 0, z, -1, 0, 0, -60 * z + w, 60]; };
export const corners = () => Object.fromEntries(Array.from({ length: BAY.n * 2 }, (_, i) => [`b${i}`, [BAY.x0 + (i % BAY.n) * BAY.step + (BAY.step - BAY.wide) / 2, BAY.floors[Math.floor(i / BAY.n)], 0, BAY.wide, BAY.high]]));
