# Westerlund: ships and structures at the level of the skies (plan, 2026-12-22)

**Outcome.** A still of any ship beside the skies and explosions of this game does not look like a cheaper game. Done = before and after pictures of 4 ships, then all; counts of draw calls, triangles, texture reads; tests, `clip.mjs` and `connect.mjs` as before.

**Causes, worst first** (13 models rendered large, near and far, beside the stills of blasts, gates, skies and planets)
1. Seams are dark lines painted on a flat face. No depth, so they react to no light. On gold they are bright. Small hulls show brick patterns.
2. Two fill lights (1.5 and .75 against a sun of 4.1) light every shadow. A shadow side reads as gray plastic. The skies are black and hard.
3. Each edge is a mathematical line. No bevel catches the sun, and no edge shows wear.
4. One large face is one mirror: the sun makes one white cloud on it (Navy, Union). Real plates are never in one plane.
5. No true scale: panel size follows ship length, and nothing of 0.1 to 2 m exists. A 17 m fighter and a 1.4 km ship show the same plate.
6. Paint and metal are mixed (metalness .35 to .55), so hulls look like gray plastic. White hulls are clean paper.
7. The hull does not know its own drives, lamps and guns: no light, soot or heat tint near them. Contact shadow is coarse (15 m cells on a 1.4 km ship).
8. Shape: thick boxes in rows, few small parts, no machinery in gaps (Union cruiser, Spacer cargo, Xenoform fingers). The Congress has one plain face over 700 m.

**Designs**
- A. More computed detail in the hull shader. Simple, but each octave costs hashes for each pixel, and lines shimmer.
- B. One picture of real plating, made one time at load (1024 x 1024: slope x, slope y, cavity, plate tone), read by true position. Mipmaps fade it, so no shimmer. It replaces the loop of three panel sizes, so the cost stays near today.
- C. New geometry for each ship. It is needed for cause 8 only, and costs triangles in all fleets.
**Choice: B for causes 1, 4, 5, 6; vertex data for 3; the present volume for 7; new lights for 2; then C for the worst models only.**

**Build** (new module `plating.js`; stage.js only calls it, so the pearl hull of the other agent stays separate)
1. Plating: uneven plates, seams with a slope, fasteners, hatches, vents. Two reads: true size (tile 8 m on a fighter to 32 m on a capital ship) and large armour blocks by ship size. Each block takes its own window and turn of the picture, so nothing repeats. Each plate leans a little.
2. Edges: at build time each triangle gets the distance to its sharp edges and a rounded normal. The shader bends the normal inside the bevel (a few cm to 1 m) and wears the paint off outer edges. No new triangles.
3. Volume: 160 x 64 x 64 with 4 channels: solid, drive heat, lamp light, soot. The present reads give all four, so no new read.
4. Material: paint is not metal, bare metal is. Streaks and dust by faction (`look`), The Congress and the Navy stay smooth.
5. Light: fill down to a weak bounce, sun up. Check all places that call `addLights`.
6. Geometry of the worst models, after a ranking of all. Not: bridges, tugs, miners, ASI, UIC, archived sets.

**What can go wrong**
- Other files patch the shader text by anchors (`fx-fire`, `fx-hull`, `fleet-cng`, `station-cng`, `states-body`, `show-*`): keep the anchors, run a page check of all of them for shader errors.
- Destruction cuts and sorts triangles: the new vertex data must go through `dice`, `sortCells`, `carve`, lids and cargo doors. A mesh without the data must look as today.
- Black ships vanish without fill: the Navy keeps its rim light.
- Memory: 28 bytes more for each vertex (52 today), at most 2.6 MB for each volume. Measure on the largest model (536,000 triangles).
- This computer has no graphics card: I report counts and software times before and after, not a frame rate.

**Changes after the fresh review.** Edge data is made in `geo()` of yard.js, after all cuts, so `carve` and `unfinished` need nothing; the other copies (`launch`, `states-body`, `build-view`, `show-*`) get it or show no bevel: zero means "no data". A face that goes on over a diagonal uses the edges of its neighbour. Doors get no bevel, because they turn. `fx-hull.js` (near plates for films) skips a hull that has the new plating: one home. Drive and lamp light follow the power of the piece. A check fails when an anchor text of a patch is gone. Sun, fill and sky light are tested one by one.

**State 2026-12-22, step c.** Built: plating, edges, volume, material, light, sun at a new place (it stood behind the default camera, so every hull was lit flat). Pictures: `previews/westerlund/stills/fidelity/first-four.jpg`. Counts: draw calls and triangles do not change; 2 new pictures of 1024 x 1024 for all ships together. Texture reads on a plated pixel: 9 (before 7), and the loop of panel sizes with its hashes is gone. Time in software, near view: x 1.07 to x 1.60 (about half of it is the slanted filter, which a graphics card does in hardware). A frame rate on a graphics card is NOT MEASURED.

**Ranking of all 342 models** (step d; pictures with colors: `previews/westerlund/stills/fidelity/rank-<fleet>.jpg`). My own judgment from one far and one near picture of each model with the new shader. Other agent: tugs, miners, suits, white ships for the UIC.

| Fleet | Keep | Shader is enough | New geometry | Other agent |
|---|---|---|---|---|
| xft | 8 | 5 | 13 | 4 |
| exu | 8 | 7 | 10 | 4 |
| spc | 16 | 28 | 6 | 8 |
| jsn | 5 | 27 | 6 | 7 |
| gfd | 8 | 19 | 7 | 7 |
| cng | 10 | 22 | 3 | 6 |
| mma | 26 | 6 | 3 | 4 |
| nmb | 19 | 3 | 0 | 37 |

1. xft: A-craft1, A-ship1, R-role1, R-role3, A-ship2, R-role5, R-role6, A-ship3, R-role7, A-ship4, A-station1, A-station2, A-station3. rows of plain cubes and square plates; all are made from the same three parts.
2. exu: P-fighter1, P-role13, P-craft1, P-craft4, A-station1, B-station1, A-station2, B-station2, A-station3, B-station3. craft: closed blocks with no machinery and huge numbers. Stations: drums and boxes in a row.
3. spc: P-role13, R-role13, P-craft1, A-craft1, B-craft1, P-craft4. barrels with an emblem, no gaps, no machinery.
4. jsn: P-fighter1, R-role13, A-craft1, A-ship1, R-role1, R-role6. one closed box; needs deep slots so that the size can be read.
5. gfd: R-role7, A-station1, B-station1, A-station2, B-station2, A-station3, B-station3. stations: rows of equal lit blocks.
6. cng: P-station4, P-station2, P-station3. almost black and thin; the light and the scale are missing.
7. mma: B-station1, B-station2, B-station3. barrel with four posts.

**State 2026-12-22, step d, first part.** Pictures: `previews/westerlund/stills/fidelity/second-four.jpg`.
- Built: Xenoform set A (13 models) from leaning blades and lapped plates (`arms-xft.js`); windows as rooms (`M.room`); gold as metal, not neon; smaller letters and emblems on small craft; `fit-out.js`: covers, pipes, tanks, fins, hatches and masts on 9 Union ships, 6 Union stations and 6 Federation stations.
- Known limits: a room behind a window looks like patchwork from very near. The parts do not help small craft, so craft do not get them.
- Next, worst first: Union shuttle, tender, fighter and probe (new hull shapes); Spacer shuttles and probes; Navy small boxes (deep slots); Congress stations 2 to 4 (light and scale); Reach stations of set B.
- Fresh review of the code done: 2 MAJOR findings (parts missing on some stations, parts in parked fighters) repaired. The repairs have only a self-review.

**State 2026-12-22, speed and repairs.** Pictures: `stills/fidelity/pearl.jpg`.
- No More Beyond is dark violet, teal and blue again at all distances: the mirror light of the pearl has the color of the film.
- The Congress: the dark skin of its own session is in force, no crystal. Mean color of a face under this light 67/85/95, in the approved commit ce2f929 71/89/99, so it did not get lighter.
- Containers: `mat.w = 6` in `hull()` is pressed steel (from the port session). `can()` in yard.js does not use it yet.
- Detail stops when a plate is under 2 pixels: no read of the two pictures, no bevel.
- Cost, software, middle of 5 frames, Union cruiser. 60 ships far away: 1309 ms before the fidelity work, 1381 ms with its first part, 1119 ms now (x 0.85). One ship near: x 1.46 (Navy capital x 1.38). A graphics card is NOT MEASURED.

**State 2026-12-22, evening.** The owner tests on a laptop with integrated graphics, so each surface now states its cost. Texture reads in the hull for each pixel (each program, without livery, shadow map and surroundings): before this work 7; near now 7; `FAR` 6; `LITE` 1, and that program has no noise, no shadow map, no surroundings and no livery picture. Time in software, one near Union cruiser: near x 1.04 of the old shader, `LITE` x 0.42. 60 far cruisers: near x 0.86, `FAR` x 0.80, `LITE` x 0.80 (there the draws and the corners cost most). A graphics card is NOT MEASURED. Pictures: `previews/westerlund/stills/fidelity/lite.jpg` (left the near hull, right `LITE`).

**Triangle limits for the small craft:** 10,000 (Union, Navy, Spacers), probes 5,000. `fit-out.js` puts its counts in `k.fitted` [placed, asked].

**Hulls, group by group.** Pictures in `stills/fidelity/` (before, after, before near, after near): `hulls-union-craft.jpg`, `hulls-navy-small.jpg`, `hulls-spacers-craft.jpg`, `hulls-reach-and-carrier.jpg`. Draw calls and texture reads do not change.

Rule: a hull gets no heavier far away. Each added small part carries a mark in its detail code (`small.js`: a quarter more), and the far levels leave it out. The table counts with the rule of `weld()` in `fleet-class.js` plus this mark. Set B stations differ by up to 3 % both ways, because the parts change the length that sets the grid.

| Model | Near: before, after | Level 1 (ship under 320 pixels) | Level 2 (under 110 pixels) |
|---|---|---|---|
| `exu-P-fighter1` | 3,612, 8,668 | 3,158, 3,158 | 2,460, 2,460 |
| `exu-P-craft1` | 5,434, 9,034 | 4,166, 4,166 | 2,732, 2,732 |
| `exu-P-craft4` | 6,274, 8,362 | 5,008, 5,008 | 3,032, 3,032 |
| `exu-P-role13` | 3,204, 4,200 | 2,964, 2,964 | 2,402, 2,402 |
| `jsn-P-fighter1` | 1,544, 3,856 | 1,512, 1,120 | 1,140, 924 |
| `jsn-R-role13` | 2,752, 4,904 | 1,892, 1,864 | 1,127, 1,025 |
| `jsn-A-craft1` | 3,008, 6,872 | 1,730, 1,674 | 1,072, 1,048 |
| `jsn-A-ship1` | 10,636, 16,444 | 4,528, 4,472 | 2,334, 2,334 |
| `jsn-R-role1` | 15,660, 29,220 | 7,420, 7,308 | 3,584, 3,584 |
| `jsn-R-role6` | 22,160, 28,360 | 9,612, 9,500 | 6,216, 6,200 |
| `spc-P-craft1` | 21,808, 24,248 | 16,040, 16,040 | 8,992, 8,992 |
| `spc-A-craft1` | 29,512, 31,824 | 21,080, 21,080 | 11,244, 11,244 |
| `spc-B-craft1` | 25,288, 28,160 | 20,592, 20,592 | 12,508, 12,508 |
| `spc-P-role13` | 13,448, 14,632 | 10,172, 10,172 | 6,240, 6,240 |
| `spc-R-role13` | 15,516, 15,940 | 13,414, 13,414 | 8,801, 8,801 |
| `spc-P-craft4` | 23,928, 28,028 | 15,884, 15,884 | 7,978, 7,978 |

Reach stations of set B and the Federation escort carrier: no new geometry. The new light and surface repaired the stations, and the carrier got a new hull from another session. A trial with small parts cost 5,000 to 13,000 triangles and did not show, so it is out. The Spacers craft were over the craft limit before this work; `lean()` lowers them.

The Navy keeps its black slab: `slab-jsn.js` builds it from armour blocks round a dark core, with two trenches on each long face.
