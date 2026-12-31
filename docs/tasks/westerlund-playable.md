# Plan: a fight that you play, and a builder with real numbers (ordered by the Administrator, 2026-12-22)

Status: reviewed on 2026-12-23 (9 MAJOR, 3 MINOR, all accepted). "After the review" at the end wins over the text before it. Paths are in `previews/westerlund/`. Rules of the fight: `docs/tasks/westerlund-battle.md`.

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

## After the review (this part wins)

1. *One fight, not two.* Version c1 is on the page already (`show-weapons.js`). B makes the element `field` better, in `show-field.js` and `show-field-view.js`: c1 in the open (long lens), l1 between the rocks (firing order), a1 the ambush (what you know). No new element, no line in `show.js`.
2. *Forecast.* `forecast()` in `sight.js` counts the particle beam and the pulse too, because they fill a live shield. Hits to break a part are a range (10% to 90%), from samples of the spread with a separate random source. Test: the range holds the true number in 70% of 40 seeds or more, for bridge, reactor and gun.
3. *One filter, `known()`,* for parts, shield, crew, words of the film and the end panel. A remembered part keeps its last look. The store and the cooling of a shield stay as first seen, until a scan. `captain()` gets the filtered view; an unknown crew is null, never 0.
4. *Orders.* Each strike shows its cost in orders and the charge time of its guns. Rails and laser together are two orders.
5. *Builder.* A table says for each field: from `parts.js`, renamed (`crew` is `seats`), or stays with the builder (`need`, places). The research screen reads the same table, so it is in the test. Limits, each with a test: frame by reactor, modules by bridge, power, heat, beds, and *new* Folder lift against mass (a ship without one does not travel). Four example ships to load. Start ships get weapons; the yard does not send an unarmed ship into a fight.
6. *Built ship in the fight.* An adapter gives the stage what a page model gives. `fit` comes from the ship: turn and push from thrust and mass, coolant from mass, propellant from tanks. A damage range becomes its middle value.
7. *Groups are a design of their own*, after step 5: one distance and two sides are deep in `battle.js`, `field-battle.js` and `sight.js`.
8. *Timing test:* same salvo at second 0 and at the best second, enemy without orders, 40 seeds: at least 20 points more of the missiles land with the shield off.

## State, 2026-12-23

Steps 1 to 5 are built. Step 6 (groups) waits for its own design. Code: `play-plan.js`, `yard-life.js`, `yard-ship.js`, `show-field*.js`, `show-panels-build.js`; tests: `play.test.mjs`, `yard.test.mjs`. The code review of commit 557d02d found 4 MAJOR and 7 MINOR; all are fixed, and the fixes have no fresh review yet. Not measured: the frame rate on a graphics card.

Added on 2026-12-23 (the owner's order of 2026-12-22, relayed): Fight, Auto or Flee before the battle, with numbers from small fights with the real rules (`play-choice.js`, a stand-in until `battle.js` has `auto`, `odds` and `flee`); the page fills in no winning plan any more; ten defenses in one group with their prices. Reviews 2 (1 MAJOR, 4 MINOR) and 3 (6 MAJOR, 2 MINOR) are worked in.

Rules of 2026-12-23 (order of the coordinator, all in `battle.js`; `play-choice.js` uses its `auto()`, and the stand-in is gone):

- *Dodge* (`SHIFT`): a jink of 4 s at most, at 8 times the usual side push. Slugs land beside the aimed part from about 5 km on. The own guns wait, propellant is spent, and the jets rest 20 s. One jink at the right second, 150 salvos: 0.75 lost parts become 0.50 at 13 km and 0.39 at 16 km. A jink each time the jets are cold gives nothing sure (50 to 53% against the same plan without it, 400 fights): the moment decides.
- *Escape* (`LEAVE_IN`, `BARE`): 20 s, and the shield is off for the last 5 s. Each damaged or lost drive or Folder engine makes it later; without one of the two kinds, or without propellant, it stops and the shield comes back. The other captain aims at the drives and times the salvo for the bare seconds. Mean of all factions: it works in 20, 69 and 94% at 10, 16 and 45 km, so distance decides. The page places have their own times (`jump` in `field-data.js`), because these hulls carry armor over two Folder engines. The numbers of each place are in the table below.
- *Page places*, the same technology on both sides, the ships of 2026-12-23 (`nmb-P-role5` against `exu-P-role5`, `spc-B-ship2`, `jsn-A-ship2`; the yard ships against `exu-P-role1` and `exu-P-role5`). Light model, three sets of 300 fights with the ships of 570fe468 (l1: older count, 80 fights); goal: by hand about 75%, auto 25 to 30%:

| Place | By hand | Auto | Escape |
|---|---|---|---|
| open (c1), Dec 31 | mean 78% | mean 38% | mean 44% |
| rocks (l1), Dec 31 | 100% | mean 20 to 26% | mean 85% |
| ambush (a1), Dec 31 | mean 91% | mean 35% | mean 38% |
| start ship (yard1) | 76 to 81% | 24 to 28%, mean 25% | about 58% |
| large ship (yard2) | 78 to 83%, mean 81% | 26 to 34%, mean 31% | about 50% |

The three rows of Dec 31, 2026 are new counts with many sets of 20 to 40 fights (c1 by hand and l1 escape: 960 fights each, a1 by hand 200; the rows without a date are the older, larger count). One set of 40 lies up to 15 points beside the mean. `nmb-P-role5` was redrawn, its three engines lie open to the side, and the old numbers of the places did not hold any more. By hand, l1 and a1 are now easier than the goal; c1 and a1 are a little kinder to auto than the goal.

The start ship has one laser and, since 2026-12-23, a small shield. Its first enemy has a fifth of the usual arms, aims at the drives, sends no boarders and leaves early (`RAIDER`). Before the shield no enemy gave both goals. The enemy of yard2 flies the same way since `exu-P-role5` has two inner guns; it has 40% of the usual arms and leaves when a tenth of its power is gone. In a1 many fights that auto does not win are draws. The numbers of the shield, and why auto in yard2 was at 15 to 18% before, are in `westerlund-small-shield.md`. In the open and in both yard places the start distance changes by up to 25% (yard1 and yard2: 40%) from game to game (`vary`; the first game has the distance of the place), and the choice screen counts its trials at the distance of the fight that it shows. Reason: without it a small change of the enemy flipped most fights. It helps, but it does not cure: in c1 the result by hand fell from 85 to 58% between a mass of 1.18 and 1.22 (the places before Dec 31), so count again after each change of a rule. At one fixed distance an escape is often all or nothing.
- Price: the usual plan of a good captain wins 85% against the Federation and 81% against the Reach (47 and 53% before). Their own habits must get stronger, not their mass.

Not done: small groups, the frame rate on a graphics card, a test with a person.

Known: a ship from the yard with one Folder engine and thin armor often cannot escape (the large ship in about half of the fights), and a better one always can: the design decides, and the card shows it. Red: `intel.test.mjs` 7 (a true report must win .05 more than no report). With 96 fights for each pair it was .04 and .05 with the old rules, and it is .02 and .04 now, so its margin was luck; it needs its owner.
