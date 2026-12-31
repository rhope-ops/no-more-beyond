# Westerlund: speed of a massive fleet battle

Goal (the Administrator, 2026-12-22): massive fleet battles with debris and explosions, ultrasmooth at 100 FPS (10 ms a frame, up to 4K), with the photoreal look kept. Budgets for 60 ships, 10 breaking: script 4 ms median, 7 ms at 99 %, 300 draw calls or fewer, no frame over 16 ms, no memory growth in 5 minutes. Numbers of each step: `docs/reviews/westerlund-speed.md`.

**Problem, measured** (60 ships, `fleet-bench.mjs`; script only, no graphics card here): median 40 ms, 99 % 194 ms, worst 10.2 s; 2,757 to 4,473 draw calls; 15 to 23 million triangles; 4.7 MB of new memory a frame; 1.6 GB in use.

| Where | Mean ms a frame | Cause |
|---|---|---|
| Flying plates against ships (`Solids.meet`) | 19 | each plate asks every ship, and sorts its bodies each time |
| Other ships as balls (`Solids.others`) | 17, once 10 s | each ship with each other ship, whatever the distance |
| Draw | 21 | one mesh for each part, three passes, no levels of detail, nothing shared between two ships of a class |
| `pose()` and the rest of `yard.js` | 9 | every part and piece, each frame, also far away; new objects each time |
| Damage and collisions | 6 | falls on one frame in three, for all ships at once; hits cost 5 to 50 ms each |

**Designs**
1. Repair in place: distance checks, no work for ships at rest, reused objects. Small, but about 2,700 draw calls and the hits stay on the frame: about 25 ms (estimate). Not enough alone.
2. A fleet path in new files. `assemble()` builds one ship for each class (the mould), so later changes to the ships carry over. All parts of a class become one geometry; each ship is one draw with its own materials (marks, paint, power stay plain uniforms) and its own piece table (`skin.js`). Guns and wheels are pieces too. At most 60 x 3 passes = 180 draws.
3. As 2, but one instanced draw for a class. The review refused it: 60 ships have 26 classes, so it saves little, and it loses the level, the culling and the paint of each ship.

**Choice: 2, with the damage simulation (`sim.js`, `collide.js`, unchanged) in Workers.** One commit and one table row for each step:
- A. Effects: a plate asks only the ships that its line comes near; balls only for near ships, made once for each class. In `fx-bounce.js` itself, so all films get it.
- B. Merged class geometry, one draw for each ship, culling for each ship and for the shadow. One pool each for flames, torn frames and pods. `yard.js` gives `motionTo()`.
- C. Levels of detail. Measured: sorting by the size of small solids saves almost nothing, because the large hull never goes away. So a whole ship draws the hull before it was cut into cells (a third of the triangles), and far ships draw copies whose corners are joined in boxes of 1/320 and 1/110 of the length. No first pass for far ships.
- D. Workers. Up: `cleanSpec` once for each class, neighbour balls, hits as "ship, random number, direction, step". Down: who holds each cell, piece states, power, lost modules by number, burning cells with places, torn frames, pods. The Worker picks the cell, so delay does not change the events. The page shows the state between the last two steps, one step late (33 ms), so motion is smooth at 100 FPS. New file in place of `FX.follow/hook/ship/meet`.
- E. Card time: a timer query, a fixed-size target with a changing view inside it (no new memory when the resolution changes), and one governor that also owns `LEVEL` and `EASE`. It lowers first what nobody sees, last the resolution. All programs are compiled before the fight.

**What can go wrong**
- The near picture changes: pictures of old and new path from one place, with two ships of one class that differ in paint, damage and power.
- Shader text of others changes: order is `hotHull`, then the fleet patch; one shared position function for all passes; a test looks for the near detail and the fire text in the result.
- No Worker allowed: the same code runs on the page, at most one hit a picture. It then misses the 16 ms rule, because one hit costs 5 to 50 ms and cannot be cut.
- Missile doors stay shut in the fleet path (they are in the shared mesh) until each door is a piece.
- Long runs break wrecks, not ships: the benchmark puts a new ship in the place of a broken one, which also tests that places are used again.

**Test**: `fleet.test.mjs` fails on counts: draws, triangles, bytes, programs made in the fight, new memory a picture, memory after a long run, same events with messages 0, 1 and 3 steps late. Script time (median, 99 %, worst in the waves) and Worker backlog are in the runner report, not in the test, because the clock flickers. "100 FPS at 4K" stays NOT PROVED until the owner runs `fleet-bench.html`.

## Round 3: a broken ship draws only the cells that it still has (2026-12-23)

**Problem, measured** (owner's test 4, and the same setup here: 60 ships, 4 threads, 1859 x 935). Two causes of the growth are repaired: the upload of the tables (Firefox copied up to 51 MB a picture) and the wrong distance to a ship in pieces. What stays: a ship that nobody hit draws the hull before the cut. From its first hit on it draws the hull cut into cells, 2 to 3 times the triangles. Cells that are gone go to the card too, and the corner program throws them away. The median hit ship has lost 45 % of its cells after 10 s and 74 % after 22 s.

**Designs** (thousand triangles of the visible hulls after 6 / 14 / 26 s, counted by the plan review in the real battle; today 1,621 / 2,112 / 2,428)
1. Coarser copies for far broken ships. Tried (ae61e88): they lost 7 to 85 % of their outline. No.
2. The uncut hull where all its cells still belong to the largest piece of the unit, the cut one elsewhere: 1,572 / 2,112 / 2,428. My first plan. The review refused it: the ships here break too much.
3. The cut hull without the cells that are gone: 1,288 / 1,146 / 885. The picture is the same by construction, because these triangles had no area. **Choice.**
4. As 3, with uncut triangles where all cells share one piece: 711 / 743 / 647. More gain, but two surfaces meet (cracks), and new corners. Only if 3 is not enough on the laptop.

**How**
- `fleet-live.js` (new, no three.js, tested in Node): the triangles of a cut hull lie in the order of their cells, so each cell is one run in the index list. `runs()` finds the runs; `live()` copies those whose cell is still there. Guns and wheels have such a number too, so they go in the same way.
- `fleet-draw.js`: a ship gets such a list for each level that it uses (picture, shadow) when at least 12 % of what it draws is gone. Cells never come back, so an old list is never wrong: no wait, no swap in a break.
- A list goes to the card in parts of at most 256 KB a picture into a new buffer, and the ship changes to it when it is complete. The corners stay shared; a list is freed without them.
- Depth pass and picture pass always take the same list.

**Test**: random damage: each triangle of a cell that is there is in the list one time, none of a cell that is gone. Picture pairs with and without lists: equal. Counts of the battle before and after; upload under 1,024 KB; memory.

**Then**: the governor drives the battle (so far only the films have one). At the light level 30 pictures a second are good enough: it does not give up resolution to chase 60. Replayed with the owner's numbers in `fleet.test.mjs`. Speed test 5: each part starts from the same moment of the same fight, and one run shows what the governor does.
