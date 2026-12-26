# Plan: the fight, with facing, heat and three choices a turn

Date: 2026-12-26 · State: third version, built and measured. The numbers stand in `previews/westerlund/duel-law.js`; this page says what they are for · It obeys `docs/specs/westerlund-decisions.md`, "Movement" and "Facing, arcs and shields"

**Problem.** The Maintainer on the first fight: "a lot of clunkiness and overall boring, disconnected ideas". A ship moved, shot and cooled in the same turn, and none of the three cost the others anything. Facing counted for nothing.

**The pair.** *Resolution*, a line cruiser of the Extrasolar Union (great railgun along the spine, a battery on each side, missiles, pulse heads, an arc shield, people in cradles), against *Casting Vote*, a cruiser of The Congress (beams, a bubble shield, no people, so it turns and burns harder; it cools badly and a pulse stops its guns).

**A turn is 60 s. Both sides plan, then both plans run at once, second by second, in 3D.**

| Choice | Law | What it costs |
|---|---|---|
| 1 Where to go | Speed carries over. Gentle thrust reaches 9 km, a hard burn about 35. A burn turns the nose along the way | In a hard burn the crew lies in cradles: loaded guns fire, nobody reloads, radiators are closed, heat rises |
| 2 Which way to face | Any angle. *Resolution* turns 3 degrees a second, *Casting Vote* 5 | The nose has the great gun, the best armor and the shield. A side has the battery, thinner armor and no shield. The stern has the engines |
| 3 What to fire, and when | The crew picks the best second for each gun, or the player does: at once, after 20 or after 40 seconds | Heat. A ship over 70 reloads slowly; over 100 at the end of a turn parts burn |

| Thing | Law | It punishes |
|---|---|---|
| Slug | 8 km/s. It goes where the target will be if it goes on as now. A hard burn makes it miss only when it flies long enough: no fixed distance, the page says in words if a dodge can work | Ships that hold still, and ships that are near |
| Beam | At once, never misses, loses power with distance, makes the most heat | Ships that dodge, and open sides |
| Missiles, pulse, chaff | They look for heat. Chaff draws them away, badly when the ship itself is hot. A pulse stops the guns of machines for some seconds | Hot ships; machines |
| Arc shield | Half angle 50 degrees round the nose, holds 60, heats its ship for each hit. No gap: it stops what comes in and lets out what the ship fires | |
| Bubble shield | All round, holds 36, heats a little all the time | |
| Fold | Two turns to charge, seen by all, not where to. The ship lands behind the enemy, hot, with no shield for 20 s, and no large gun fires in that turn | |
| Cold and silent | Nobody sees it beyond 140 km. After 3 such turns it is away; the other one keeps the place | |
| End | The hull, the bridge, the engines, all guns or half of the crew are gone, or less than 15 % of the hull is left while the other has more than twice that. After 8 turns without a shot both go their way | |

**Results, 2026-12-26.** `node tools/duel_table.mjs 40 70000`: 1,440 fights, 40 for each pair of plans. Wins of *Resolution* in %, its plan in the row, the plan of *Casting Vote* in the column.

| | charge | circle | fold | kite | still | dodge | all |
|---|---|---|---|---|---|---|---|
| charge | 48 | 23 | 8 | 30 | 48 | 100 | 43 |
| circle | 48 | 45 | 35 | 25 | 80 | 100 | 55 |
| fold | 43 | 53 | 60 | 25 | 83 | 93 | 59 |
| kite | 45 | 50 | 48 | 8 | 88 | 83 | 53 |
| still | 23 | 50 | 18 | 15 | 65 | 95 | 44 |
| dodge | 50 | 65 | 70 | 35 | 70 | 95 | 64 |
| *Casting Vote*, all | 58 | 53 | 60 | 52 | 28 | 1 | 42 |

| Mark | Wanted | Measured | |
|---|---|---|---|
| Best plan | about 60 % at most | 64 % (dodge, *Resolution*); 60 % (fold, *Casting Vote*) | a little over |
| Worst plan | 35 % at least | 1 % and 28 % (dodge and still, *Casting Vote*) | **not met**: a ship of beams that only burns, or only waits, loses |
| Length | the middle half ends in turn 6 to 10 | 4 to 10, half of them by turn 6 | shorter than wanted |
| A winner | 85 % | 95 % | met |
| Captain against the six plans | 60 to 85 % | 58 % and 66 % | nearly |
| Only run, hide or hop | 20 % at most | 0 % | met |
| Two equal captains (240 fights) | about 50 % | 55 to 45 for *Resolution* | met |

What each choice is worth, 60 fights each as *Resolution* against the captain: the whole advice of the crew 67 % · nose always at the enemy 50 % · all weapons always 52 % · never a hard burn 42 % · always a side 32 % · hold the distance, nose on, fire all 28 % · charge 12 % · fold as soon as possible 2 % · never fire 0 %. One share is right to about 6 points.

**What the reviews found.** The first two versions lost to seven and twelve faults. The largest: firing everything beat every choice; the two ships did not see each other at the start and rushed blindly; a small ship that folded behind a slow one always won; a fight could go on for ever. All are repaired, each with a test in `duel.test.mjs`.

**What is not proved.** All shares come from computer captains, no person has measured them. A jump is worth it for a captain only now and then (0.1 a fight). The first order uses the player's own ship, against an escort that is made weaker: its shares stand in `own-ship.test.mjs`.

**Files.** `duel-law.js` numbers and geometry · `duel.js` state and one turn · `duel-mind.js` plans and captain · `duel-desk.js` choices and words · `duel-ships.js` the ships of the first order · `duel-reel.js`, `duel-stage.js`, `duel-fx.js`, `duel-marks.js` the film · `duel-page.js` the page · `tools/duel_table.mjs` the table.
