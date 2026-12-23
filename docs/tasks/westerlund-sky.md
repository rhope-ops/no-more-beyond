# Plan (draft, in review): the sky of every place, from its seed (order of the Maintainer, 2026-12-23, through the coordinator)

Words of the Maintainer: `docs/specs/westerlund-decisions.md`, "A place looks like what it is". Paths are in `previews/westerlund/`. **[S]** sample.

**Problem.** Five parts invent their own sky. The fight takes two colours from a random `place()`, and its light always comes from one fixed side. `hereView` puts the body at a random spot. The map draws the body from its own colour table. `scene()` makes words from a random place that has nothing to do with the body. So no picture matches its hex.
**Done.** One plain description, `skyOf(w, hex)`, is read by the map, the fight, the view from the ship and the words. A test proves the geometry, a fresh reviewer pairs at least 11 of 12 pictures, and the speed limits hold.

**Designs.** (1) Correct each view by hand: small, but five truths stay. (2) `skyOf` gives numbers, and a new renderer draws them: free, but it repeats the best planet and ring code that we have. (3) `skyOf` gives the numbers in the form that `space-gen.js` draws already (world, ring, moons, sun, sky); a small view draws them one time into a cube. **Choice: 3.** `space-gen.js` only exports its makers (dice, world, ring, field, sky); its places stay the same.

**Geometry** (`sky-of.js`, pure). Unit: one hex (1e8 m). Axes: those of the map, x right, z down, y up.
- *Body*: radius = what the map draws, `GROUND + .35` hexes, so the disc of the map and the ball in the sky are one thing. Half width = asin(R / distance). A giant fills 84 degrees at 5 hexes and 13 degrees at 30.
- *Height*: a hex is a column. Each hex has a height from its seed: 0 in the kind `ring`, else up to .45 hex over or under the plane [S]. So the ring is a line from inside, and an open band from outside.
- *Season*: the plane of the field is tilted to the orbit by 4 to 27 degrees for each body [S]. The star keeps its side of the map (its azimuth) and stands that much over or under the plane. Other bodies and the background turn with the same rotation, so all angles between them stay true.
- *Star*: direction from `sun(B)`, colour and size from its class, width from the true distance. *Phase*: angle star, body, eye. *Night*: the star is behind the body, tested with the same ball. *Shadow of the ring*: the line to the star crosses the band.
- *Moons*: the hexes of `plan()`, with a radius of .05 to .3 hex [S]. *Other bodies*: bright points at their true directions.
- *System*: background, dust, galaxy band and stars come only from the seed of the system. Neighbour systems stand as bright stars in the true direction of their `pos`.
- *Matter*: colours of rock, ice, dust and ring for this body, from its warmth. The map hex, the far ring and the near rocks all take these.

**Fight frame.** The rules look along x. `heading` turns the map to the fight: the body stands beside the enemy, and of the two sides the one with the star more behind the player wins. In eclipse the key light is weak and red, and the fill light keeps the ships readable.

**View** (`show-sky-of.js`). Layers: background cube 512 (soft, one for each system); body, ring and moons in a sharp cube, up to 2048 by picture size; stars, the sun and points stay live, because they are cheap and must be sharp. Work is cut in tiles with a time limit for each picture, the visible side first; a coarse version shows until the sharp one is ready. World maps are kept for each body, so the next hex of the same body is fast.
*Speed, measured here* (software renderer, 1859 x 935): the present sky, a cube of 1024 in half float with mipmaps, 33 ms a picture; a cube of 2048 in bytes 21 ms; a stored flat picture 6 to 7 ms; 5,000 stars 1.2 ms. The laptop of the Maintainer has integrated AMD graphics (`docs/reviews/westerlund-speed.md`), so 2 ms can be true there, but nobody can prove it here. The limit for this session: at most two thirds of the time of the present sky, and one speed test for the laptop.
**Who draws what** (proposal to the movement session): they place and draw near rocks, ice, wrecks, clouds and the near ring sheet, and take colours, depth and the direction of the star from `skyOf`. I draw all that is farther than 100 km, and the light.

**What can go wrong.** A cube of 2048 costs 100 MB: size by the picture, and drop it when the place closes · a software renderer needs seconds for a world map: tiles, first coarse · one shader compile can take more than 50 ms: compile in parallel, measure it alone · the fight was tuned with light from behind: compare the readability of the enemy in 12 fights · new `scene()` words change quests: run their tests · `game-look.js` and `show-field*.js` belong to other sessions: only small calls there.

**Tests.** `sky-of.test.mjs`, 200 hexes of 20 seeds: direction, half width, phase, night and kind against a second calculation from `centre()` and `sun()` in metres, not from the code under test · angles between star and bodies by the law of cosines · all hexes of a system have one background; 24 systems differ in pairs in at least two of style, colours, star, axis · plain data (JSON there and back) · same input, same sky. Page: time of the sky with and without it at 1859 x 935 on the software renderer, longest pause while a place opens, three settings. A sheet of 12 fights and 12 hexes for a fresh reviewer.
**Order.** 1 `sky-of.js` and test · 2 view and speed · 3 fight, with the movement session · 4 map, ship view, station, words · 5 sheet and review.

**Open for the Maintainer** (nobody asks now). 1 Bodies are drawn as large as on the map, about 5 times true size for a gas giant and more for small worlds: REC keep, the map and the sky agree. 2 Strength of the season tilt. 3 How dark a fight in eclipse may be.
