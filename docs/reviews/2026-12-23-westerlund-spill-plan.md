# Plan: crew spill out of broken ships (the Maintainer, 2026-12-23)

Order: "when ships are broken open and modules cracked I want to see crew spill out into space".

1. Problem: a crewed part opens and nobody comes out. The 3D views (fleet battle, damage films) run sim.js. They have no crew roster.
2. Designs: (A) spawn from the `blast` effect events: simple, but guessed numbers and places. (B) a pure module on the sim cells.
   (C) draw from the battle.js log: no 3D view draws that log. Choice: B; a battle.js roster can set the counts later.
3. spill.js (pure, tested): aboard = FIT[class].crew. Spread over the cells of crewed units (hab, bridge, main hull).
   A crewed cell vents one time, when it is destroyed or gets an open side. Count by running remainder; same seed, same result.
4. Kinds from STAFF[fleet].crew: person, xeno, cyborg, machine, body (The Congress), tissue (the Reach, mma). asi, xft: nobody.
5. Start: the true cell. Speed = piece speed + spin x arm + air out of the open side. After that: drift and tumble only.
6. Alive: a sample share wears suits (air seconds, small light, slow arms, some hold a line). Reach: still, joined by threads.
   Machines: "alive" = still has power. The dead do not move their arms. No gore, plain low figure, no face.
7. spill-draw.js: one instanced mesh of figures (200), motion in the vertex shader from one time value (no work on the CPU);
   one Points for the far and the oldest (2000); one instanced mesh of cabin things; frost and sparks with the existing effects.
8. List for rescue: castaways(t) -> [{ who, where, alive, air }], all of them, also those that are not drawn.
9. Hooks: fleet-host.js adds a `spill` event (only for chunks in S.changed); fleet-draw.js reads it; show-damage-kit.js Actor does
   the same on the page. These two fleet files are the speed session's: keep the change to a few lines and tell it.
10. Can go wrong: cost in the worker step; draw calls (+3, limit 300); too many figures near one camera; a wreck vents twice.
11. Test: node test (numbers, one vent per cell, asi none, determinism); fleet-bench.mjs 60 ships before and after;
    three rounds of pictures, each with a fresh reviewer.

More (the Maintainer, 2026-12-23): "some factions can capture crew lost that way, for instance. I want the Reach to enjoy
ripping open ships to pull out crew for consumption." Collectors: nets and pods, robots, the bodies of The Congress; the Reach
opens a crew part with living limbs and hooks, holds the ship, draws the people in one by one, slowly. Far view only, no gore.
12. The boarding session owns the rules: spill-draw shows its list { who, by, fleet, t, take }. A taken person follows the line.

Review (fresh, 2026-12-23): 7 MAJOR, 6 MINOR. All taken. Changes to the plan above:
- 3: crew count = the count of staff() in shipdata.js, class from cls(len); a fighter has 1. Pods that left are subtracted;
  a ship that is 'gone' spills nobody. Kinds by fleet and kind: nmb keeps xeno at the bridge, machine at reactor and drive.
  uic 'tissue' is a metahuman, not the Reach. A broken joint also opens its crewed cells. A manned module knocked out
  (m.out) vents a share at its cell, also in a section.
- 5: speed is in the scene: ship matrix, plus the ship speed, plus the habitat wheel spin.
- 7: own dice. Spill pool stays when a ship leaves; reset and free() clear it. Near/far slots are given again each 20 pictures.
  The new materials are made in Fleet.warm(). Lite mode: points only.
- 9: page hook inside sync() of yard.js before it clears sim.changed (jump mode too). 'spill' events return early in
  fleet-draw and are applied at e.t. fleet-draw keeps the records; castaways(t) uses the same formula as the shader.
- 11: tests also: a torn joint, pods already gone, a turned and moving ship. CODEMAP row.

Result (2026-12-23). Built: spill.js, spill-draw.js; in the fleet battle and the damage films. Three looks by fresh reviewers,
findings taken, but the changes after look 3 had no new review. fleet-bench --mute --alone --budget, 60 ships: draws 162,
new programs 0, upload most 997 KB (limit 1024; 958 without the crew). Not measured: FPS on a real laptop without a graphics card.
Limits: far people are 2.5 to 4 point strokes, hard to see beside a large blast. A held line does not follow the spin of a
wreck, so it parts after 4 s. The crew count of a ship without AI does not add its extra hands. The boarding rules (battle.js)
have no 3D view yet, so SpillDraw.act() is not called by the page.
