# Two hex maps to choose between (2026-12-27; the hybrid is chosen, 2026-12-28)

The Administrator, word for word: "it's like 2, 3, 7, and 9. XFTs distort space around them and the grid shows it. the hexes are also not big enough. they dont represent a single ship; they're supposed to be huge volumes of space. show me: 1. a hex system using the hybrid of the numbers above 2. a hex system like i imagine, where they're huge and meant to indicate a large volume of space". The numbers are pictures of "Angled hex views": 2 = l1, 3 = a1, 7 = c3, 9 = a3.

A preview: `previews/westerlund/hex-maps.html`. The game does not use it. Every number is a sample.

| | 1 Hybrid | 2 Huge hexes |
|---|---|---|
| One hex | 8,000 km across (a little narrower than the Earth) | 60,000 km across (more than four Earths side by side) |
| Hexes round the giant | about 3,500 | 84 |
| A place to go to | the middle of a hex | any place in a hex |
| What a hex says | reach of the guns with a chance (2), hexes that are left (3), height over the plane (7), where the Xenoform can be next (9) | who is in it, what space it is; it stands as a volume with walls |
| Near a Xenoform | the grid sinks and turns, and the count of hexes stops | the few hexes round it are pulled out of shape |

The same in both: the world, the ships, the camera (turns round anything, zooms at the cursor from the whole body to one hull) and the flight (one arc, over what stands in the way).

If the Administrator takes 2, the rule of 2026-12-23 on the number of hexes round a body (84 to 3,720) and the size of a hex in the game must change with it: a hex of the game is smaller than both.

**Decided by the Administrator, 2026-12-28:** "it's hybrid but the objects inside get a bit smaller." So map 1 is the one for the game. Its ships and the Xenoform are now drawn about a quarter smaller from far (`ships.size`), and the three moons are a quarter smaller in both maps. The giant, its ring and the ships from near keep their size.

Files: `hex-maps-law.js` (rules, no drawing; test `hex-maps.test.mjs`), `hex-maps-grid.js` (the bent plane, lines, walls of light), `hex-maps-world.js` (sky, giant, moons, ring), `hex-maps-ships.js` (hulls near, outlines far), `hex-maps.js` (camera, flight, words), `hex-maps.css`. The look of the words and buttons is that of "3 In the place" and `far-hex.css`.

Not proved: the speed on the Administrator's two computers. The page makes the picture coarser by itself when it is slow.
