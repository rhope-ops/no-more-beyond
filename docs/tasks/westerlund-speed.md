# Westerlund: speed of a massive fleet battle

Goal (the Maintainer, 2026-12-22): massive fleet battles with debris and explosions, ultrasmooth at 100 FPS (10 ms a frame, up to 4K), with the photoreal look kept. Budgets for 60 ships, 10 breaking: script 4 ms median, 7 ms at 99 %, 300 draw calls or fewer, no frame over 16 ms, no memory growth in 5 minutes. Numbers of each step: `docs/reviews/westerlund-speed.md`.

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
- A. Effects: a plate asks only the ships that its line comes near; balls only for near ships, made once for each class. A subclass of `Solids` in a new file; the owner of `fx-bounce.js` can take it over.
- B. Merged class geometry, one draw for each ship, culling for each ship and for the shadow. One pool each for flames, torn frames and pods. `motion` is private in `yard.js`: I ask for its export after the merge; until then a copy, with a test that compares it with the poses of `assemble()`.
- C. Levels of detail: triangles sorted by the size of the small solid that they belong to; a far ship draws the first part (`drawRange`). First measure the share of each size for each class: the large hull never goes away. A whole far ship draws the hull before it was cut into cells. No first pass for far ships.
- D. Workers. Up: `cleanSpec` once for each class, neighbour balls, hits as "ship, random number, direction, step". Down: who holds each cell, piece states, power, lost modules by number, burning cells with places, torn frames, pods. The Worker picks the cell, so delay does not change the events. The page shows the state between the last two steps, one step late (33 ms), so motion is smooth at 100 FPS. New file in place of `FX.follow/hook/ship/meet`.
- E. Card time: a timer query, a fixed-size target with a changing view inside it (no new memory when the resolution changes), and one governor that also owns `LEVEL` and `EASE`. It lowers first what nobody sees, last the resolution. All programs are compiled before the fight.

**What can go wrong**
- The near picture changes: pictures of old and new path from one place, with two ships of one class that differ in paint, damage and power.
- Shader text of others changes: order is `hotHull`, then the fleet patch; one shared position function for all passes; a test looks for the near detail and the fire text in the result.
- No Worker allowed: the same code runs on the page, at most one hit a picture. It then misses the 16 ms rule, because one hit costs 5 to 50 ms and cannot be cut.
- Missile doors stay shut in the fleet path (they are in the shared mesh) until each door is a piece.
- Long runs break wrecks, not ships: the benchmark puts a new ship in the place of a broken one, which also tests that places are used again.

**Test**: `fleet.test.mjs` fails on counts: draws, triangles, bytes, programs made in the fight, new memory a picture, memory after a long run, same events with messages 0, 1 and 3 steps late. Script time (median, 99 %, worst in the waves) and Worker backlog are in the runner report, not in the test, because the clock flickers. "100 FPS at 4K" stays NOT PROVED until the owner runs `fleet-bench.html`.
