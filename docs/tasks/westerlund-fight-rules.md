# Westerlund: fight rules after the owner's answers (2026-12-23)

**Status:** built on `claude/westerlund-boarding`. Plan reviewed (8 MAJOR, worked in), code reviewed five times; the last review (beam, `ship.notable`) found no MAJOR. Three MINOR repairs after it have no review.

**Problem.** The Administrator answered the open questions of `westerlund-red-tests.md`; words: `docs/specs/westerlund-decisions.md`, "Open questions of all sessions, answered". The engine did something else. No hull data, no fight length and no strength number changed.

**Design.** One word for each faction in `HABITS` (`dares`: when it boards) and one new craft in the engine. Refused: only new numbers (no number makes a crew cut off a part and flee), and a boarding module for each faction (a second engine).

| Point | Rule (every number is a sample) |
|---|---|
| Federation | Rams. One sign of weakness is enough: silent or hot guns, a quarter of the flak out, no bridge, a shield that stays off |
| Union | Rams. Few people left, half of the flak out, or no bridge and some guns out |
| No More Beyond | 2 ordinary shuttles, only for something interesting (the Administrator, 2026-12-23): Xenoform technology, a special module (advanced tier; not the Folder engine, because every ship has one), special crew, or a ship of the Xenoforms, ASI, The Congress or the Reach. Every capital ship and Sovereign has a special module (20 of 20), no smaller ship has one (0 of 38). `ship.notable` = `[{ name, kind, at }]` (kind of `KINDS`, at = index of the part, or nothing for the reserve): the crew system fills it, the people come in addition to `ship.crew`, and they are taken alive |
| Spacers | Craft `miner`: comes with cold engines from nearer than 15 km, cuts one part off, flies home. With 2 parts (or 1 and no craft left) the ship runs. If it jumps, it wins: `robbed` |
| ASI | The same craft, only for Xenoform technology, 1 part. Nothing else is boarded |
| The Congress | Goes for the bridge when the guns are silent, and boards a ship without a bridge or a ship that only machines run. Beaten machines fight for it |
| The Reach | Xenohumans, metahumans of others and people one step of skill above their kind are taken alive (event `captive`). The others die, and new fighters grow from them, as before (assumption, medium) |
| Navy, UIC | No craft |
| Prize | A capture wins at any condition of the ship. This was true in the engine; only the test asks for more |
| Shield | `TIMED`: missiles worth 30% of the store within 4 s, at a shield that is 60% full or open, keep it off for 36 s or more. A looser rule gave timing nothing |
| Beam | `HARM` 2: twice the effect of a dose on people, none on machines |
| Machine ship | Never gives up. `LOCK`: only boarders who hold its bridge within 10 s take it. The Congress is the exception |

**Measured** (light model, seeds from 201, before and after):

| | Before | After |
|---|---|---|
| Machine ships taken, plan careful | 26% (400 fights) | 4% (1,200) |
| Beam plan, wins against people minus against machines | 17 points (400 fights); hull model 14 (400) | 21 points (1,200); hull model 17 (400), the goal is 20 |
| Plan timed against a hasty ship that defends, wins | 87% (400) | 91% (1,200) |
| Auto battle, mean of nine factions | 26.3% | 25.8% (22 to 31%) |
| Union sends boarders against auto | 1 of 100 | 101 of 300 |
| Strength table, large ships (goal 50%) | not run with this count | 42 to 63% |

**Tests, last run with the stronger beam (`cf34d0f9`).** Long (`balance.hand.mjs`): 22 pass, 5 red; before all this work 16 and 10. The beam is green (71% against people, 45% against machines). Red: "nobody defends" (11 won, 25 lost); fight length (117 of 292; the Administrator plays first); "no plan above 65%" (`full` wins 12 of 16 against No More Beyond); and two that the stronger beam turned red: UIC (`closein` wins 11 of 16, as many as the counter `swarm`) and auto against No More Beyond (36.75%, the limit is 35). Those two belong to the new measurement of `mass`, `level` and `COUNTERS` after the intelligence merge. Short tests without the campaign files: all pass. `intel*.test.mjs`: not run with the stronger beam; they need new films and odds.

**New test texts** (`balance.hand.mjs`, allowed by the Administrator on 2026-12-23, no limit changed): 3 compares `timed`; its second half (nobody defends) is a test of its own with the old text, still red; 8 without "80% of the other parts are whole"; 10 with 400 fights; 25 with a special person on board for No More Beyond. Before that 16, 17 and 24.

**The beam, stronger** (the Administrator, 2026-12-23: "strengthen the beam"). 20% more light for all three sizes, with as much less heat; power and mass stay. Gap between people and machines, hull model, 400 fights for each number, goal 20:

| Light of the large beam | Seeds 9001 (long test) | 201 | 40001 | Mean |
|---|---|---|---|---|
| 40 MW, before | 16.8 | 12.8 | 14.3 | 14.6 |
| 46 MW | 20.8 | 12.5 | not run | |
| **48 MW, now** | 26.0 | 21.3 | 18.3 | 21.9 |
| 50 MW | 29.5 | 17.3 | 19.3 | 22.0 |
| 54 MW | 32.0 | 24.2 | not run | |

More dose on each person (`HARM` 3 and 6) and an earlier change of the crew (`DOSED` 75 to 150) did almost nothing: the gun crews sit behind 0.36 m of steel.

**Open for the crew system.** A special person who is hurt or dead in a fight must be carried to the next one: `wear` in `intel.js` does not hold them yet.

**Found.** The nevenite lance: the test ship with one lance wins 100 of 100 close fights against No More Beyond, without it 1 of 100. Nothing changed there.

**Open.** After the merge of `claude/westerlund-intelligence`: write `intel-film.js` and `intel-odds.js` again, and measure `strength.js` one time. `raid-c1` (the Navy boards) is out of the list; its code stays in `show-arms-raid.js`, `ARCHIVED`. The picture sheet `stills/sheets/raid.jpg` must be written again (`sheets.py`).
