# Plan: the ships that are far from their size, second part (2026-12-23)

**Order (coordinator, 2026-12-23 14:25Z, after the Maintainer's "I change the ships and fleets until both checks pass as they are").** Repair Long Parade against State Salute, the small ships far from their size, and Ganymede against Aitne. No test changes. Outlines, `worth`, MATCH and the start ship `nmb-P-role5` stay. All numbers here: rules of `claude/westerlund-boarding`, one ship against its sister at the same level, share of wins of the first ship, an open fight counts half.

**Method.** The weak ship takes ONE group of parts from its sister, 48 fights (mass of each kind is equal in both). Only one group in each pair changed the result clearly. Then the cause was looked for in the ship, a repair was tried, and tried again with 64 to 128 fights and other seeds.

| Weak ship, sister | Now | With the group of the sister | Cause | Repair (share of the mass inside, places) | Then |
|---|---|---|---|---|---|
| State Salute, Long Parade | .02 to .09 | railguns .58 | 3 great guns against 15: few hits end its fire | .7 of the rail mass in 4 inner guns amidships | .51 |
| Stylus, Colour Party (Federation, small) | .20 | railguns .56 | 1 gun against 7 | .6 in 4 inner guns | .51 |
| Tranquility, Jackal (Union, small) | .11 | railguns .47 | 2 guns against 3, the great one at the bow | .5 in 2 inner guns | .59, 90 of 128 open |
| Not Today, Loud Uncle (Spacers, small) | .31 | railguns .54 | 1 gun against 6 | .75 in 3 inner guns | .50 |
| Small Print, Penalty Clause (No More Beyond, small) | .17 to .23 | sensor .49 | the lance that `armed()` adds stands at the place of the sensor, without plate | the sensor stands in the bridge, under its plate | .52, 123 of 128 open |
| Ganymede, Aitne (Navy, large) | .08 to .16 | bridge .42 | the laser stands open at the bow and is lost in 98% of the fights. The bridge of the sister stands beside its laser, and its plate covers it | .8 of the laser mass in 3 inner lasers at (95, 0, -14), (-30, 0, 0) and (-115, -12, 0) | .41 |

For Ganymede places inside the plate of a magazine gave more (.46), but two parts cannot stand in one place. ASI small is .52 under the new rules: no repair. Five other places for the sensor under plate gave .50 to .52, places without plate .05 to .18: so it is the plate, not a lucky place.

**Code.** Six lines in `FITOUT` (`shipdata.js`). One addition in `inside()`: with a share of 1 the part of the model moves, because a ship has one sensor. `intel-hulls.js` is written again; copies in `play-ships.js` and `battle-ships.js` only for the ships of this table that they hold.

**After it.** Levels of all factions for small and large ships, SIZE for the step small to large (the Union is the measure of all), each with 192 fights. Then `intel-odds.js`, films, stills, all tests, long hand tests.

**Mass of the plate boxes.** Not counted: the boxes of a large ship weigh 52,000 to 675,000 t, the ship 60,000 t. A limit for the plate of the magazines (136,000 or 60,000 t for each large ship) changed no pair of sisters by more than .03. So it repairs nothing; it stays an open choice.

**What can go wrong.** (1) A repair that fits only the sister: so each repaired ship also fights two ships of other factions, before and after, and must not leave .15 to .85 at equal worth. (2) Many open fights look even: the table says how many. (3) The Union is stronger, so all levels move and `intel-pair` can turn red: then the ship is looked at again, never the test. (4) The first fights of the playable part have some of these ships: the playable session gets the list before the merge.

**Tests.** `fitout.test.mjs`: each new line keeps the mass of its kind and sits inside; each repaired ship wins .25 to .75 against its sister in 64 fights with fresh seeds.
