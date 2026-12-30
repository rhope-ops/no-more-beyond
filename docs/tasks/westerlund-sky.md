# Plan: the sky of every place, from its seed (order of the Administrator, 2026-12-23, through the coordinator)

Words of the Administrator: `docs/specs/westerlund-decisions.md`, "A place looks like what it is". Paths are in `previews/westerlund/`. **[S]** sample.

**Problem.** Five parts invent their own sky. The fight takes two colours from a random `place()`, and its light always comes from one fixed side. `hereView` puts the body at a random spot. The map draws the body from its own colour table. `scene()` makes words from a random place that has nothing to do with the body. So no picture matches its hex.
**Done.** One plain description, `skyOf(w, hex)`, is read by the map, the fight, the view from the ship and the words. A test proves the geometry, a fresh reviewer pairs at least 11 of 12 pictures, and the speed limits hold.

**Designs.** (1) Correct each view by hand: small, but five truths stay. (2) `skyOf` gives numbers, and a new renderer draws them: free, but it repeats the best planet and ring code that we have. (3) `skyOf` gives the numbers in the form that `space-gen.js` draws already (world, ring, moons, sun, sky); a small view draws them one time into a cube. **Choice: 3.** `space-gen.js` only exports its makers (dice, world, ring, field, sky); its places stay the same.

**Geometry** (`sky-of.js`, pure). Unit: one hex (1e8 m). Axes: those of the map, x right, z down, y up.
- *Body*: radius = what the map draws, `GROUND + .35` hexes, so the disc of the map and the ball in the sky are one thing. Half width = asin(R / distance). A giant fills 84 degrees at 5 hexes and 13 degrees at 30.
- *Height*: a hex is a column. Each hex has a height from its seed: 0 in the kind `ring`, else up to .45 hex over or under the plane [S]. So the ring is a line from inside, and an open band from outside.
- *Season*: the plane of the field is tilted to the orbit by 6 to 26 degrees for each body [S]. The star keeps its side of the map (its azimuth) and stands that much over or under the plane. Other bodies and the background turn with the same rotation, so all angles between them stay true.
- *Star*: direction from `sun(B)`, colour and size from its class, width from the true distance. *Phase*: angle star, body, eye. *Night*: the star is behind the body, tested with the same ball. *Shadow of the ring*: the line to the star crosses the band.
- *Moons*: the hexes of `plan()`, with a radius of .05 to .3 hex [S]. *Other bodies*: bright points at their true directions.
- *System*: background, dust, galaxy band and stars come only from the seed of the system. Neighbour systems stand as bright stars in the true direction of their `pos`.
- *Matter*: colours of rock, ice, dust and ring for this body, from its warmth. The map hex, the far ring and the near rocks all take these.

**Fight frame.** The rules look along x. `heading` turns the map to the fight: the body stands beside the enemy, and of the two sides the one with the star more behind the player wins. In eclipse the key light is weak and red, and the fill light keeps the ships readable.

**View** (`show-sky-of.js`). Layers: background cube 512 (soft, one for each system); body, ring and moons in a sharp cube, up to 2048 by picture size; stars, the sun and points stay live, because they are cheap and must be sharp. Work is cut in tiles with a time limit for each picture, the visible side first; a coarse version shows until the sharp one is ready. World maps are kept for each body, so the next hex of the same body is fast.
*Speed, measured here* (software renderer, 1859 x 935): the present sky, a cube of 1024 in half float with mipmaps, 33 ms a picture; a cube of 2048 in bytes 21 ms; a stored flat picture 6 to 7 ms; 5,000 stars 1.2 ms. The laptop of the Administrator has integrated AMD graphics (`docs/reviews/westerlund-speed.md`), so 2 ms can be true there, but nobody can prove it here. The limit for this session: at most two thirds of the time of the present sky, and one speed test for the laptop.
**Who draws what** (proposal to the movement session): they place and draw near rocks, ice, wrecks, clouds and the near ring sheet, and take colours, depth and the direction of the star from `skyOf`. I draw all that is farther than 100 km, and the light.

**What can go wrong.** A cube of 2048 costs 100 MB: size by the picture, and drop it when the place closes · a software renderer needs seconds for a world map: tiles, first coarse · one shader compile can take more than 50 ms: compile in parallel, measure it alone · the fight was tuned with light from behind: compare the readability of the enemy in 12 fights · new `scene()` words change quests: run their tests · `game-look.js` and `show-field*.js` belong to other sessions: only small calls there.

**Tests.** `sky-of.test.mjs`, 200 hexes of 20 seeds: direction, half width, phase, night and kind against a second calculation from `centre()` and `sun()` in metres, not from the code under test · angles between star and bodies by the law of cosines · all hexes of a system have one background; 24 systems differ in pairs in at least two of style, colours, star, axis · plain data (JSON there and back) · same input, same sky. Page: time of the sky with and without it at 1859 x 935 on the software renderer, longest pause while a place opens, three settings. A sheet of 12 fights and 12 hexes for a fresh reviewer.
**Order.** 1 `sky-of.js` and test · 2 view and speed · 3 fight, with the movement session · 4 map, ship view, station, words · 5 sheet and review.

**Open for the Administrator** (nobody asks now). 1 Bodies are drawn as large as on the map, about 5 times true size for a gas giant and more for small worlds: REC keep, the map and the sky agree. 2 Strength of the season tilt. 3 How dark a fight in eclipse may be.

## After the review (8 MAJOR, 3 MINOR, all accepted; this part wins)

1. *Ring from inside*: with the eye exactly in the plane nothing is drawn. The rules keep height 0; the picture lifts the eye by .04 hex to the side of the fight, so the ring runs from the horizon down, and the near sheet covers its near part.
2. *Moon hex*: the eye stands .45 hex beside the moon, and a moon has at most .25. In a fight the near field draws this moon, so the sky leaves it out there.
3. *Sharp*: a cube alone is too coarse, and the telescope enlarges up to 67 times. So: a small coarse cube, and over it one flat picture in screen size for each camera cut, made in tiles (the method of `show-place.js`).
4. *Drawing code*: `ball`, `planet` and `ringPicture` come out of `build()` as functions of their own. The old places must give the same pixels before and after. Moons 4 to 10 share three ground maps with another turn.
5. *The map wins*: the kind of the map sets the type, with warmth held in the range of that kind. Ring edges = the band of the map, half a hex wider on each side, so no ring has width 0.
6. *Light*: one direction and colour for each film. The shared `SUN` of `stage.js` does not change; every reader is on a list first. In the kind `sun` the rules, the shade rocks and the light take one direction. Contract with the movement session: its `field-body.js` owns matter, ring depth and heading; I fill in body, ring, star and moons.
7. *Budget*: background, body and ring go into one picture, drawn last behind the depth test, so it costs pixels only where the sky shows. The light map for the hulls is small and made in parts. Each part has its own limit and measure.
8. *Tests*: undo the tilt and compare with the map; tilt and height have tests of their own; ring place and shadow, moons and neighbours are tested. Some hexes are drawn, and the middle, the size and the lit side of the body are measured in pixels: this finds a mirror. The sheet holds at least 3 bodies with 3 or more hexes each, some of one system.
9. *Star in front of the player* in about a third of the hexes: a rule for fill and rim light by the angle of the star, tried in 12 such fights.
10. *`scene()`* keeps its form { seed, family, tags }, and `makeField` takes its sky from `skyOf`. The world has one system today, so neighbours are tested with a made world.

## State, 2026-12-23

- *One source*: `sight()` of the world session (`game-sight.js`) holds all positions and sizes. It uses true radii, and a hex is 2e7 m wide. So the parts *Body*, *Height* and *Season* of the first plan, with 1e8 m and `GROUND + .35`, are replaced. `sky-of.js` adds only looks: ground and colours, ring matter, one background for each star system.
- *Files*: `sky-of.js` (data), `show-sky-of.js` (picture), `sky-of.test.mjs` (200 hexes), `sky-check.mjs` (by hand, in a browser: size and lit side in pixels, memory, early close), `sky-bench.html` (speed test for the laptop).
- *Fight*: `game-serve.js` adds `field.content.view`; `field-make.js` takes heading, matter and light from it; `skyFor()` draws it. The far ring fades between .8 and 4 degrees under the horizon, and the near sheet goes on.
- *Code review*: 3 MAJOR (nothing was freed on a normal close, work went on after an early close, hidden finds reached the page), 6 MINOR. All repaired. *Review of the repairs*: 1 MAJOR (a fight in open space threw an error; repaired, with a test), 3 MINOR, repaired.
- *Longest pause*: 850 ms came from a new maker of light maps for each sky. Now one maker stays, and the same step takes 55 to 65 ms on the software renderer.
- *Gates*: `skyOf().gate` holds the colours and the star of the system behind, and the view from the ship shows them in the ring of the gate. A fight at a gate does not show the gate yet.
- *A Demiurge place as a body*: a body of the map can carry `work: 'hearth'` (kind `sea`, no ring of its own). Then its sky and its map show the ring of land of `home-demis.js` round a living world, with an outer side made here, in `stills/new/sky-hearth.jpg`. Nothing in the world has such a body yet: the code that makes the home star system must set `work`. Ruins on a body are not shown. Moons stand before and behind it, and its light has the colour of the star. *Reviews* of 90d4daef and 930cb02d: no MAJOR, 6 MINOR, repaired. *Not proved*: 2 ms and 50 ms on the laptop.
- *Pairing test*: 12 fights and 12 map hexes of 4 bodies in 2 star systems, 3 hexes each. A fresh reviewer paired 12 of 12, all with high confidence (limit: 11). Pictures: `stills/new/sky-pairs-fights.jpg`, `sky-pairs-map.jpg`. The order of both sheets: F1-M5, F2-M6, F3-M8, F4-M9, F5-M2, F6-M12, F7-M7, F8-M1, F9-M10, F10-M3, F11-M11, F12-M4. The hexes were named beforehand, and the test camera points at the world.
- *Dark ships* (Navy, ASI) in front of a bright giant and its ring: the outline is clear (`stills/new/sky-dark-ships.jpg`). Not tried: in front of a black sky or the dark side of a world.
- *Open points of the reviewer*, all in the near field or the heading of a fight (movement session): outside a ring the plane of the ring stands steep in the picture, while the map shows it level; the near sheet looks like a flat striped sheet; ice looks like snowballs.
