# Plan: the map and flying as one piece (points 7 and 8)

**Problem.** The way to the wreck is a flat sheet of 20 hexes: click one, wait, read a text. Then a second page opens for "the hex". The Administrator wants the angled view with a major body, its hexes and the sky, a camera that turns round anything and zooms at the cursor, and a ship that really flies there in arcs, plans again when something unknown shows up, and gives time to stop, scan or react (points 7 and 8, 2026-12-27). He picked the hybrid map of `hex-maps.html`, with smaller objects in it (2026-12-28).

**What is there.** `claude/nmb-hex-map-views-d0afwi`: the world, the bent grid, silhouettes far and hulls near, the camera, arcs round the body, 11 rule tests. In the sandbox: `union-map.js` (what the 20 hexes hold), `hex-scene.js` and `hex-sense.js` (sensors in five steps, hiding, who hunts whom, choices on a thing), `visit.js`, `wreck-work.js`, the fight.

| Design | For | Against |
|---|---|---|
| A. The hybrid map takes the place of the flat sheet; the page of the hex stays | Small | The break stays: arrive, card, other page, other camera. Point 8 is not met |
| **B. One place, one page, one clock. The hybrid map carries the whole order from the relay to the wreck. The things of the hex page stand in its hexes. The fight, the wreck and the visitor open on top and give the ship back where it was** | Meets both points; the rules for sensors, hunters and choices stay as they are tested | Two sets of distances become one; saves of the old way end |
| C. Map and fight in one 3D scene | No change of picture at all | The fight has its own scale, light and clock. Months of repairs for one cut that a short approach can cover |

**Choice: B.** One hex is 8,000 km. The way is a real flight on one clock (minutes). `hex-scene.js` keeps its rules and gets its things from the hexes near the ship.

**How it plays.**
1. Zoomed in: the own hull in 3D, the flames, the body and the sky, and a thin line where the ship goes. Zoomed out: silhouettes over the grid. One wheel, no switch.
2. A click on a place, a hex or a thing: the ship turns and flies, in an arc. A new click bends the way at once. No question, no card.
3. Time runs fast on a quiet way (a long way takes about 15 seconds). It slows by itself when a sensor finds something new, when a way would cross it, or when somebody sees the ship. The crew says one line. The player can stop, scan, go dark, go round it or fly on. No answer means: the ship plans a way round danger and flies on. Is the danger at the goal, it stops outside of its sensors and waits.
4. Choices stand on the thing itself when the ship is near, as today.
5. The gun reach, the hexes left, the height and the Xenoform's next place show only when they matter: gun reach near an armed ship, the bent grid only after its first sign. The visitor of today is a countdown (`visit.js`); it gets a place on the map, and the countdown follows from its distance.

**Steps, each one playable or tested alone.** (0) Merge the map branch into the fight's branch. (1) `voyage.js`: it moves the ship in ticks of one minute through `Scene.pass`, which gets a place for each tick in place of its straight line. Sample speeds: the way from the relay to the wreck is about 30 hexes and takes about 13 hours of the clock (today: 12). A save is a snapshot of the ship, the clock and the things, not a list of acts. With "go dark" the ship coasts on its last course. Pure, with tests: no jump and no jerk in the way, never through a body, same seed gives the same trip. (2) The page: the hybrid map with the real ship of the player, all objects a quarter smaller than in the preview he saw (the map branch has it), and **a near range**: from 7,000 km down to 10 km the player can still zoom, pick a thing and fly to it, and things that lie close together stand apart in the picture. (3) Things, sensors and choices from `hex-scene.js`. (4) `union-mission.js` from "way" and "hex" to one place. A save at "way" or "hex" starts at the relay again and the page says so; one at "ask", "pay" or "end" goes on. (5) The flat sheet and the page of the hex leave the sandbox; their files stay until the Administrator says otherwise.

**What hangs on the 20 hexes today, and what takes its place.** A scan covers a round field and not one hex. Chart money: 2,500 credits for each field that was not scanned before, at most 8 fields. What the 20 hexes hold (`THINGS`, the finds, being loud, what the crew tells) moves to places along the way with the same seed, and comes when the ship is near. "Hexes to go" becomes the time to go.

**What can go wrong.** Speed on the laptop: the map makes its picture coarser by itself, and a run of his is the only proof. The map stands still under a fight. Browsers without 3D keep the list of today. Too much on the map at once: rule 5, and a fresh reader must say in one sentence what to do next. Slow time that annoys: at most one slow moment for each new thing, and a second click goes on. The balance of the fight: it takes only bearing and facing from the map and keeps its own start distance (150 km, 95 in an ambush); a short approach covers the change. Gun reach on the map is the 1,000 km of `HEX.fight`, not the 80,000 km of the preview.

**Test.** Rule tests; a browser test plays the first order from the relay to the reward with clicks on the map only; a film of the flight, looked at against his words; a fresh reviewer with his words, and one who gets no explanation.

**Left out now:** other bodies of the system, gates and folds between stars, a fleet that follows, trade on the way.

**Review:** a fresh reviewer (2026-12-28) found 4 MAJOR gaps in the first text (near range, flight and save, fight distance, rules of the 20 hexes). All 4 and the minor ones are in this text.
