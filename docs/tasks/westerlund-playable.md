# Plan: a fight that you play, and a builder with real numbers (ordered by the Maintainer, 2026-12-22)

Status: plan, waits for its review. Paths are in `previews/westerlund/`. Rules of the fight: `docs/tasks/westerlund-battle.md`.

**Outcome.** A person plays a whole fight on the page: aim each weapon at a part of the 3D ship, set its second, see what the sensors allow, watch the turn. The same person builds a ship, sees what each part costs, and takes that ship into the fight. **Done:** tests E pass, and a scripted browser plays both screens to the end with the mouse, and again with the keys only.

**What exists.** `show-field.js` plays a duel with rocks on the real rules, but it is not on the page, and it has one order for each *kind* of weapon, no particle beam or pulse, one salvo, and it lists every part of the enemy. `show-panels-build.js` has three builders on the page, with a second table of numbers that differs from `parts.js` (laser 16 or 20 MW, battery 45,000 or 4,000 MJ, shield 300 or 200 MJ).

**Designs.** (1) New screens from zero: slow, and a second home for each rule. (2) Extend both: a pure plan layer and a new panel on the film, stage and turn of `show-field.js`; the builder reads `parts.js`. (3) Change `battle.js` for the screen: it is in the hands of another worker. **Choice: 2.**

**A. The plan layer, `play-plan.js` (pure, tested).**
- *Strike* = weapons + target + second. All guns of one kind are one strike and one order. The player can split them, down to one gun; then each gun is one order (`fire { gun, at }`). Missiles: up to 3 salvos. Also: hold, scan, defence, move.
- *Pilot:* `take()` keeps 3 + 8 × skill orders and starts each up to (1 − skill) × 1.5 s late. The screen shows "Orders 5 of 9" and a late band on each mark. An order that did not change costs nothing, because guns keep their aim.
- *What you know:* a part is shown when it is on the skin and on the side that you see. Parts inside (bridge, reactor, battery, Folder engine) and on the far side show only after an active scan, or when they were seen before. A scan lights up your own ship (`scan` in `battle.js`). The crew's own plan uses only known parts.
- *Forecast for each strike*, from the public laws (`forecast`, `gunShot`, `depth`, `TILE`, `SPOIL`): "on the shield", "stops in plate, goes through at hit 3", "breaks it at hit 2", "puts 4 people out", "stops it for 30 s". It says "about" when the plate is only an estimate. It never reads the other side directly.

**B. The screen, `show-play.js` and `show-play-view.js`.** One engine, three layouts and three enemies:
- *c "The long lens"* (first, complete): the telescope, thin lines from parts to names, a time line with one row for each strike, numbers in the order of landing. Enemy: a Union cruiser.
- *l "Firing order"*: the strikes are a written list, sorted by landing; the ship stands large on the right. Enemy: a Federation or Spacer cruiser.
- *a "What you know"*: almost dark; only parts that you sensed are drawn as points, and a scan fills the picture. Enemy: a ship of the Reach.
- Keys: 1 to 9 row, Up and Down row, Left and Right second, T next target, S split, G scan, Space on or off, Enter run. First turn: three short steps on the screen, each ends when it is done.

**C. The builder.**
- `show-panels-build.js` drops its own numbers and reads `parts.js` (places and shapes stay). The start ships and prizes are balanced again so that they fly.
- `yard-life.js` (pure): push (thrust / mass), turn time, jumps; heat with all guns and at rest, and seconds until the guns stop; battery seconds without reactor; crew: room for each person (empty core sections count), weight (wheel, or a field that costs power on a frame over 400 m), green and rest. They give *morale*, and morale moves the skill of the pilot by up to ±0.15 (sample). A machine crew needs no room, but it learns nothing and is slower.
- The screen shows for each part in the hand what changes: power, heat, mass, push, crew, morale, before you put it down.
- `yard-ship.js`: the built ship as plain data for `battle.js` (each part at its place, plate, crew). "Take it into a fight" opens B with it.

**D. Small groups.** `battle.js` finds the enemy as `sides[1 - S.k]` in many places. Needed there: one method `foe(S)`. I send that line to its worker. Two against two follows when it exists. Not promised before.

**E. Tests that can fail** (`play.test.mjs`, under 20 s): the orders of a plan do what the forecast says on an open field: shield off within 1 s, hits to a break within 1, in 80% of 40 seeds · no field of the screen changes when only an unknown part changes · more orders than the pilot has: the screen refuses the last one, `take()` drops none · timed plan beats the same strikes at second 0 · every number of the builder equals `parts.js` · START, LARGE and PRIZE fly; one ton more never gives more push; a built ship finishes a fight · browser: no error, 1080p and 4K pictures, script time for each frame ≤ 4 ms.

**What can go wrong.** The hint lies because flak or a roll came between (it says "if nothing stops it") · too many rows (default 6, split on demand) · balance moves under me (my tests use shapes, not win rates) · a built ship has no hull model for damage (the fight shows it as a whole ship, and the rules still count).

**Order.** 1 plan layer and test · 2 version c · 3 builder numbers and life · 4 built ship in the fight · 5 versions l and a · 6 groups. One line in `show.js` puts the element on the page. Push after each.
