# Plan: the ships that are far from their size, second part (2026-12-23, second form after two reviews)

**Order (coordinator, 2026-12-23, after the Maintainer's "I change the ships and fleets until both checks pass as they are").** Repair Long Parade against State Salute, the small ships far from their size, and Ganymede against Aitne. No limit or seed of a test changes. Outlines, `worth`, MATCH and the start ship `nmb-P-role5` stay. Rules: `claude/westerlund-boarding` bbcb0844 (stronger beam). An open fight counts half.

**Faults that were found first, and moved all small levels.**
- Small Navy and ASI ships had no cooling: their heat sinks had the kind `sink`, and `battle.js` looks for `cold`. Repaired in `shipFrom()`. Their levels fall from 2.65 to 1.56 and from 3.1 to 2.25.
- ASI ships had no Folder engine: now hidden inside (1, 2, 6, 24 by size). Small Union ships could not lift their own mass: 2 and 3 engines. Table `ENGINES`.
- Inner parts stood in the open: 5 of Ganymede in the window of its frame, and both inner guns of Syrtis Major. `solid.mjs` counts by rays how many solids hold a point. `intel-hulls.mjs` refuses a part that is not in metal with its middle and six points on its sides, and `SOLID` in `intel-hulls.js` lists the places for the test.

**Method.** The weak ship takes ONE group of parts from its sister, 48 fights. One group in each pair changed the result clearly. Then the cause was looked for in the ship.

| Weak ship, sister | Before | Cause | Repair (share of the mass inside) | Now (96 fights) |
|---|---|---|---|---|
| State Salute, Long Parade | .06 | 3 guns against 15: a few hits end its fire. The number counts, not the place | .7 of the railguns in 4 | .61 |
| Stylus, Colour Party (Federation) | .13 | 1 gun against 7 | .7 in 6 | .49 |
| Tranquility, Jackal (Union) | .16 | 2 guns, the great one at the bow, against 3 | .5 in 2 | .61, 69 open |
| Not Today, Loud Uncle (Spacers) | .28 | 1 gun against 6 | .75 in 3 | .51 |
| Small Print, Penalty Clause (No More Beyond) | .19 | the lance that `armed()` adds stands in the open. The sensor of 7 m of the sister covers hers | `MOUNT`: beside the reactor, under its plate | .52 (64), nearly all open, as for the sister against herself |
| Ganymede, Aitne (Navy) | .13 | its laser stands open at the bow and is always lost | .8 of the laser in 2, and its magazines in the solid ends | .45 |
| Syrtis Major against No More Beyond, 3 to 1 | .13 | guns in the open | the 2 inner guns stand beside the Folder engines and under their plate, like the only gun of Baikonur. In metal without that plate: .10 to .12 | .41 (72) |

**What the plate does.** Each part has its own box of plate, and these boxes stop shots for what is behind them. The mass of the boxes is not in the mass of the ship: for a large ship 52,000 to 675,000 t, the ship 60,000 t. A limit for the plate of the magazines changed no pair of sisters by more than .03, so it is not built.

**Measured again after it:** arms of No More Beyond .72 to .73 (auto wins 27% against it, before 37%), arms of the UIC 1.31 to 1.34 (the counter plan 69%, the wrong one 38%, 48 fights), all levels, SIZE of small ships 1.42 to 1.3. The staff counts 16 fights for a second ship in place of 8.

**Not even at equal worth between two factions, reported:** levels are measured only against the Union. Small No More Beyond wins .96 against small Federation ships of equal worth, and its sister the same (review). To repair that is a change of the styles, not of a ship.

**Tests.** `fitout.test.mjs`: mass of each kind, places in metal, engines and cooling, each repaired ship .25 to .75 against its sister (64 fights).
