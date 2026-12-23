# Westerlund: fight rules after the owner's answers (2026-12-23)

**Status:** built on `claude/westerlund-boarding`. Plan reviewed (8 MAJOR, worked in), code reviewed (2 MAJOR, repaired; the repairs had no second review).

**Problem.** The Maintainer answered the open questions of `westerlund-red-tests.md`; words: `docs/specs/westerlund-decisions.md`, "Open questions of all sessions, answered". The engine did something else. No hull data, no fight length and no strength number changed.

**Design.** One word for each faction in `HABITS` (`dares`: when it boards) and one new craft in the engine. Refused: only new numbers (no number makes a crew cut off a part and flee), and a boarding module for each faction (a second engine).

| Point | Rule (every number is a sample) |
|---|---|
| Federation | Rams. One sign of weakness is enough: silent or hot guns, a quarter of the flak out, no bridge, a shield that stays off |
| Union | Rams. Few people left, half of the flak out, or no bridge and some guns out |
| No More Beyond | 2 ordinary shuttles, only for something interesting: technology that breaks a known law, a ship of the Xenoforms, ASI, The Congress or the Reach (assumption, medium), or `ship.prize`, which a story can set |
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
| Machine ships taken, plan careful, of 400 | 103 | 0 |
| Beam plan, wins against people minus against machines | 17 points (400 fights) | 21 points (1,200) |
| Plan timed against a hasty ship that defends, wins of 400 | 349 | 360 |
| Auto battle, mean of nine factions | 26.3% | 25.6% (22 to 31%) |
| Union sends boarders against auto | 1 of 100 | 132 of 300 |
| Strength table, large ships (goal 50%) | not run with this count | 42 to 63% |

**Proposed test texts, not changed** (`balance.hand.mjs`):
1. Test 3, timing alone: compare `timed` with the hasty ship, not `full`. `full` is misled when the other ship drops its shield early, and flak stops 26 of its 30 missiles, so no shield rule reaches it.
2. Test 8, the prize: remove "80% of the other parts are whole", as the Maintainer's words say.
3. Test 25, boarding in 15% of fights: No More Beyond only against ships with something interesting; Union and Federation against auto and not against the best counter.

**Open.** After the merge of `claude/westerlund-intelligence`: write `intel-film.js` and `intel-odds.js` again, and measure `strength.js` one time. `raid-c1` shows the Navy boarding, against the new words: the coordinator decides.
