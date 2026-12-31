# Plan: the fight, with facing, heat and three choices a turn

Date: 2026-12-26 · State: sixth version, built and measured; two fresh reviewers found 14 faults in it, all repaired. The numbers stand in `previews/westerlund/duel-law.js`; this page says what they are for · It obeys `docs/specs/westerlund-decisions.md`, "Movement" and "Facing, arcs and shields"

**Problem.** The Administrator on the first fight: "a lot of clunkiness and overall boring, disconnected ideas". A ship moved, shot and cooled in the same turn, and none of the three cost the others anything. Facing counted for nothing.

**The pair.** *Resolution*, a line cruiser of the Extrasolar Union (great railgun along the spine, a battery on each side, missiles, pulse heads, an arc shield, people in cradles), against *Casting Vote*, a cruiser of The Congress (beams, a bubble shield, no people, so it turns and burns harder; it cools badly and a pulse stops its guns).

**A turn is 60 s. Both sides plan, then both plans run at once, second by second, in 3D.**

| Choice | Law | What it costs |
|---|---|---|
| 1 Where to go | Speed carries over. Gentle thrust reaches 9 km, a hard burn about 35. A burn turns the nose along the way | In a hard burn the crew lies in cradles: loaded guns fire, nobody reloads, radiators are closed, heat rises |
| 2 Which way to face | Any angle. *Resolution* turns 2.5 degrees a second, *Casting Vote* 4 | The nose has the great gun and the shield, and what the shield stops heats the ship. A side has the battery, the strongest guns up to about 100 km, and no shield. The stern has the engines and hardly any armor. Armor wears away where it is hit, each side has its own |
| 3 What to fire, and when | The crew works out the best second for each large gun from the way that the ship flies, or the player orders: at once, after 20 or after 40 seconds | Heat. A ship over 70 reloads slowly; over 100 at the end of a turn parts burn |

| Thing | Law | It punishes |
|---|---|---|
| Slug | 8 km/s. It goes where the target will be if it goes on as now. A hard burn makes it miss only when it flies long enough: no fixed distance, the page says in words if a dodge can work | Ships that hold still, and ships that are near |
| Beam | At once, never misses, loses power with distance, makes the most heat | Ships that dodge, and open sides |
| Missiles, pulse, chaff | They look for heat. Chaff draws them away, badly when the ship itself is hot. A pulse stops the guns of machines for some seconds | Hot ships; machines |
| Arc shield | 50 degrees to each side of the nose, holds 60, heats its ship for each hit. No gap: it stops what comes in and lets out what the ship fires | |
| Bubble shield | All round, holds 36, heats a little all the time | |
| Fold | Two turns to charge, seen by all, not where to. Behind the enemy it happens at second 30 and sets the ship down with its nose where the order wants it. No shield for 20 s, much heat, and no large gun fires in that turn | A ship that turns slowly, or holds still |
| Rock | Three in each fight. It stops sight, shots and folds. A fold through one destroys the ship one time in two | Who does not look at the way |
| Dock | Before the fight: shield in front or all round, great gun fixed or on a turret | |
| Cold and silent | Nobody sees it beyond 140 km. After 3 such turns it is away; the other one keeps the place | |
| End | The hull, the bridge, the engines, all guns or half of the crew are gone, or less than 15 % of the hull is left while the other has more than twice that. After 8 turns without a shot both go their way | |

**Results, 2026-12-26, version 6: facing is a choice.** Before, the nose had the great gun, the best armor and the shield at one time, so nose first was right in 92 to 99 % of the turns. Three laws changed. (1) Each side has its own armor (nose 36, left and right 30, stern 8), and each point of damage takes .6 of a point away there, so who is hit at one place again and again gets thin and shows a fresher side. (2) The battery of a side does more than the great gun up to about 100 km (at 50 km twice as much) and little from 150 km on; small ships have their light guns along the sides, and *Casting Vote* has its railguns there. (3) The arc shield turns .85 of what it stops into heat (.65 before). A hit on one side cannot reach the battery on the other side.

| Two captains, rocks in the space | Before (40 fights) | Now (48 fights) |
|---|---|---|
| *Second Watch* against *Point of Order* (first fight): nose / left / right / stern to the enemy, % of turns | 99 / 0 / 0 / 0 | 73 / 12 / 13 / 0 |
| *Point of Order* | 99 / 0 / 0 / 0 | 50 / 24 / 25 / 0 |
| *Resolution* against *Casting Vote* | 92 / 3 / 4 / 0 | 69 / 16 / 12 / 1 |
| *Casting Vote* | 99 / 0 / 0 / 0 | 54 / 25 / 19 / 0 |
| First fight, won with a good captain | 77 % | 83 % |
| First fight, won with the nose always at the enemy | 75 % | 39 % |
| *Resolution*, won with the nose always at the enemy | 50 % | 22 % |
| First fight, ends in turn 6 to 10 | 75 % | 62 %, half by turn 9 |
| Even fight, ends in turn 6 to 10 | 52 % | 43 %, half by turn 8 |

The table of the plans, `node tools/duel_table.mjs 5` with the first seeds 1, 1001 and so on to 7001: 1,440 fights, 40 for each pair. Wins of *Resolution* in %.

| | charge | circle | fold | kite | still | dodge | all |
|---|---|---|---|---|---|---|---|
| charge | 48 | 40 | 55 | 45 | 80 | 30 | 50 |
| circle | 65 | 32 | 38 | 42 | 75 | 28 | 47 |
| fold | 50 | 28 | 30 | 30 | 48 | 10 | 32 |
| kite | 30 | 45 | 38 | 15 | 60 | 12 | 33 |
| still | 65 | 55 | 40 | 48 | 65 | 10 | 47 |
| dodge | 60 | 30 | 38 | 32 | 58 | 22 | 40 |
| *Casting Vote*, all | 47 | 54 | 50 | 27 | 35 | 32 | 41 |

| Mark | Wanted | Measured | |
|---|---|---|---|
| Nose first, good captains | about 50 to 70 % of the turns | 69 to 73 % (the ships of the player), 50 to 54 % (the enemies) | nearly |
| Best plan | about 60 % at most | 54 % (circle, *Casting Vote*); 50 % (charge, *Resolution*) | met |
| Worst plan | 35 % at least | 27 % (kite, *Casting Vote*); 32 % (fold, *Resolution*) | **not met** |
| A winner after 25 turns | 85 % | 83 % (92 % before) | nearly: two stubborn plans can miss each other for long |
| Length of the plans | the middle half ends in turn 6 to 10 | 7 to 21, half by turn 12 | **not met**; two captains end sooner, see above |

Fixed plans never show a fresh side, so they say little about facing; the captains do. The captain against the six plans was not counted again for this version.

**Results, version 5, before facing was a choice.** `node tools/duel_table.mjs 24 101` and `16 701`: 1,440 fights, 40 for each pair of plans, with rocks. Wins of *Resolution* in %, its plan in the row, the plan of *Casting Vote* in the column. What changed: *Casting Vote* has one beam and one railgun that can turn, no second beam, because nobody can dodge a beam and so a dodge never paid; and the plan "dodge" flies at 100 to 130 km, where a slug takes long.

| | charge | circle | fold | kite | still | dodge | all |
|---|---|---|---|---|---|---|---|
| charge | 67 | 52 | 63 | 53 | 77 | 33 | 57 |
| circle | 63 | 68 | 52 | 25 | 65 | 17 | 48 |
| fold | 58 | 28 | 18 | 27 | 38 | 10 | 30 |
| kite | 58 | 42 | 50 | 18 | 55 | 13 | 39 |
| still | 58 | 57 | 40 | 38 | 70 | 27 | 48 |
| dodge | 75 | 38 | 45 | 35 | 70 | 10 | 46 |
| *Casting Vote*, all | 37 | 52 | 53 | 46 | 38 | 54 | 46 |

| Mark | Wanted | Measured | |
|---|---|---|---|
| Best plan | about 60 % at most | 57 % (charge, *Resolution*); 54 % (dodge, *Casting Vote*) | met |
| Worst plan | 35 % at least | 30 % (fold, *Resolution*); 37 % (charge, *Casting Vote*) | nearly |
| A winner | 85 % | 92 % | met |
| Captain against the six plans | 60 to 85 % | 49 % and 42 % (108 fights each) | **not met**, and lower than before: the advice of the crew is a fair order, not a good one. To let it think of the orders of "dodge" too changed nothing (72 fights each) |
| Length | the middle half ends in turn 6 to 10 | 5 to 15, half of them by turn 8 | the long ones are longer |

The first fight of the game, *Second Watch* with the orders of its crew against *Point of Order*, 240 fights: 73 % end in 6 to 10 turns (40 % before), 15 % sooner, 13 % later; 69 % are won. The shield of *Point of Order* does not mend, it comes near after turn 4, and it gives up with two fifths of its hull. `own-ship.test.mjs` holds a part of this count.

How often two captains take each choice (72 fights, 526 turns, *Resolution*): no large gun in 26 % of the turns, mostly for the heat; under 60 km 36 %, 60 to 120 km 44 %, farther 21 %; missiles 27 %, pulse 13 %, hard burn 10 %. Hardly ever taken: a side to the enemy 6 % (more with a stronger battery, but not over 13 %), the folder in an even fight under 1 %, closed radiators 0 %. So heat and distance force a choice in many turns, **facing does not yet**: the nose has the great gun, the best armor and the shield at one time. The folder and the closed radiators are of use only to get away.

**Results, version 4, before that change.** `node tools/duel_table.mjs 40 70000`: 1,440 fights, 40 for each pair of plans, with rocks. Wins of *Resolution* in %, its plan in the row, the plan of *Casting Vote* in the column.

| | charge | circle | fold | kite | still | dodge | all |
|---|---|---|---|---|---|---|---|
| charge | 70 | 60 | 40 | 53 | 60 | 85 | 61 |
| circle | 80 | 43 | 38 | 30 | 53 | 63 | 51 |
| fold | 55 | 33 | 18 | 20 | 43 | 43 | 35 |
| kite | 55 | 35 | 43 | 25 | 63 | 45 | 44 |
| still | 73 | 53 | 43 | 53 | 70 | 70 | 60 |
| dodge | 70 | 40 | 35 | 23 | 30 | 53 | 42 |
| *Casting Vote*, all | 33 | 54 | 63 | 55 | 46 | 39 | 48 |

| Mark | Wanted | Measured | |
|---|---|---|---|
| Best plan | about 60 % at most | 63 % (fold, *Casting Vote*); 61 % (charge, *Resolution*) | a little over |
| Worst plan | 35 % at least | 33 % (charge, *Casting Vote*); 35 % (fold, *Resolution*) | nearly |
| Length | the middle half ends in turn 6 to 10 | 6 to 13, half of them by turn 9 | the long ones are longer |
| A winner | 85 % | 97 % | met |
| Captain against the six plans | 60 to 85 % | 58 % and 54 % | **not met**: the computer captain is hardly better than one good plan |
| Only run, hide or hop | 20 % at most | 0 % | met |

What each habit is worth, 60 fights each as *Resolution* on the page against the captain: close in and fire everything 58 % · never a hard burn 60 % · all weapons always 57 % · the whole advice of the crew 52 % · hold the distance, nose on 47 % · nose always at the enemy 42 % · fold as soon as possible 8 % · always a side 5 % · never fire 0 %. One share is right to about 6 points. So no habit wins always, and the advice of the crew is a fair order and not the best one. A script of the second reviewer that looked two turns ahead won 29 of 40.

The set moves (close in, round it, fall back) each won 11 to 16 of 24 fights with the advice for the rest. Before the last repair a player who only flew round the enemy lost each fight, because each such move was a hard burn.

**What the reviews found.** The first two versions lost to seven and twelve faults, the fourth passed after two more rounds (8 and 4 large ones). The largest: firing everything beat every choice; the two ships did not see each other at the start and rushed blindly; a small ship that folded behind a slow one always won; a fight could go on for ever. All are repaired, each with a test in `duel.test.mjs`.

**What is not proved.** All shares come from computer captains, no person has measured them. The computer captain folds only in some fights (0.3 a fight). After a fold behind it the enemy mostly shows its nose again before the large guns are ready, so a true shot into the stern stays rare. The first order uses the player's own ship, against an escort that is made weaker: its shares stand in `own-ship.test.mjs`.

**Files.** `duel-law.js` numbers and geometry · `duel.js` state and one turn · `duel-mind.js` plans and captain · `duel-desk.js` choices and words · `duel-ships.js` the ships of the first order · `duel-reel.js`, `duel-stage.js`, `duel-fx.js`, `duel-marks.js` the film · `duel-page.js` the page · `tools/duel_table.mjs` the table.
