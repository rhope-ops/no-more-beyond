# Firing solution 18: they press harder, missiles have types, the spinal gun is earned
Words of the Maintainer (2026-12-29): "it needs to be harder. enemies need to attack more often, a missed dodge needs to be more punishing" · "I want spinal weapons to require a "perfect lock" … I like the idea of the player doing something 3 or more times in a row to achieve it" · "the damage should be extreme, then. I like the idea of being able to quickly end fights through perfect gameplay. the entire combat system needs to keep that at its core" · "spinal guns only exist in large ships".

## Rules (all numbers in lock-ships.js: PRESS, SPINE, MISSILES, NEAR)
- **Pressure.** They solve faster and pause less: 18 to 20 warnings a minute, before 7 to 11. A hit costs 1.7 times as much, shakes every solution and often breaks a part. No ordinary shot takes more than half of a whole ship. The enemy ships did not get more hull.
- **Fair.** Two shots arrive as one (.25 s) or so far apart that both can be dodged (.55 s, a heavy ship 1.3 s). What counts is when they arrive, not when they are announced.
- **Distance.** Close by both sides solve faster and hit harder. Who backs off has 7 s, then they have caught up, and for 12 s the engines cannot do it again.
- **Missiles.** R: one at once, held: a row (7.7 a second). 1 to 4 or the wheel: Salvo, Torpedo, Pulse, Gravity. Six of a salvo on the bare hull break a part. A list beside the small ship: number, name, count.
- **Spinal gun.** Cruiser and capital ship only. Three perfect hits in a row on one ship fill three marks, hits of a chain count. Then the bow comes round, and the space bar fires it once the ship is solved. It cannot miss. A ship up to 1.05 times our length is gone, a bigger one keeps 30 % of its hull and no engines. The left click never fires it.
- **What keeps the row.** A perfect dodge keeps the marks and fills none. A missed dodge, a shot that is not perfect and a change of target empty them. A kill hands them to the next ship. Each perfect moment makes the solution 25 % faster, up to three times: a green glint runs round the circle.
- **Theirs.** Each shot of a cruiser that is not dodged perfectly fills one of three red marks. Then all its beams fire at once: 70 % of a whole ship, a warning 1.4 times as long, and never the end of a ship that nothing hit. One perfect dodge or a Pulse empties them.

## Measured with test players (24 to 40 fights each, cruiser)
| Fight, distance, hand | 17: won, s, hits taken, munitions used | 18 |
|---|---|---|
| Three ships, close, average | 88 %, 38, 2.4, 26 % | 75 %, 24, 3.4, 21 % |
| Three ships, middle, average | 100 %, 48, 1.6, 38 % | 90 %, 30, 3.0, 26 % |
| Three ships, far, average | 100 %, 57, 0.8, 45 % | 70 %, 33, 3.8, 24 % |
| Five ships, close / middle / far, average | – / 100 %, 66, 2.9, 54 % / – | 33 %, 40, 4.8, 27 % / 48 %, 50, 6.2, 31 % / 55 %, 57, 5.8, 34 % |
| Three ships, slugs only, close / middle / far | – / 100 %, 55, 0.9, 49 % / – | 89 %, 23 / 86 %, 29 / 89 %, 36 |
| Three ships, beams only, close / middle / far | – / 100 %, 51, 1.8, 50 % / – | 75 %, 28 / 71 %, 40 / 75 %, 40 |
| Three ships, good hand, close / middle / far | – | 100 %, 20 / 100 %, 21 / 100 %, 23 |

All fights with three and five ships together: the average hand wins 62 %, the good one 100 %. The spinal gun is ready in 5 of 10 fights for the average hand, 8 to 9 of 10 for the good one.

## Open
One on one: the lone enemy holds its shield against the first perfect shot and burns away up to three times. Before, two perfect shots ended it in 11 s, now it takes three or four (14 s of the fight, scenes not counted). The good hand still wins every fight, also five ships and the battle line (28 s): a harder fight is missing. An ear and a real graphics chip have not tried it. Next: ships that are too big to roll harden their shield where the shot lands.
