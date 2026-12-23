# Westerlund: fight rules after the owner's answers (2026-12-23)

**Status:** draft, in fresh review. Not built.

**Problem.** The Maintainer answered the open questions of `westerlund-red-tests.md`; words: `docs/specs/westerlund-decisions.md`, "Open questions of all sessions, answered". The engine (`battle.js`, `crew.js`, `doctrine.js`) does something else in five points. No hull data and no fight length changes here.

**Designs.** A: only new numbers in `HABITS`. Simplest, but no number makes a crew cut off a part and flee, or a machine ship lock itself. B: one word per faction in `HABITS` (`dares`, when it boards) and one new craft in the engine. C: a boarding module for each faction. **Choice: B.** One planner and one engine stay, and the faction differences stay data.

| Point | Rule to build (every number is a sample) |
|---|---|
| Union, Federation | Rams with soldiers, as now. `dares: 'safe'` (Union): an open shield, and half of the flak out or most guns silent. `dares: 'chance'` (Federation): an open shield, and the flak silent, hot guns or a quarter of the flak out |
| No More Beyond | `dares: 'worth'`: only when the other ship has something interesting (a part that breaks a known law, a part of the advanced tier other than the Folder engine, or `ship.prize`), then as the Union. Ordinary shuttles, 2 and not 3: no special craft |
| Spacers | New craft `miner`: lands while the shield is off, cuts one part off (time from its mass), flies home with it. With 2 parts home, or no miner left and 1 part home, the ship runs. If it jumps: the Spacers win, `how: 'robbed'`. Stop its engines and it stays |
| ASI | The same craft, only for a part that breaks a known law; 1 part, then it runs. No boarders and no rams at other ships |
| The Congress | `dares: 'bridge'`: only when the bridge is out. Its minds enter machines: a beaten machine fights for it 20 s later (the rule that the Reach has for people) |
| The Reach | Boards as now. Valuable people (xenohuman, metahuman, or skill 5 and more) are not killed: they are captives, counted in the result. The others die, as now |
| Navy, UIC | 0 craft, no boarding order |
| Prize | A capture is a win at any condition (true in the engine today); only words and the test change |
| Shield | Hits that land while the shield is off heat its coils: `SHIELD.soak` of their energy goes into the store that must cool, up to a limit. So a salvo in the window keeps it open longer; the same salvo into a full shield does not |
| Beam | A narrower spot (`BEAM.wide`), so more dose for people. Machines bear 5,000 Gy, so nothing changes for them |
| Machine ship | Crew of machines only: it never gives up or leaves, and it locks itself `LOCK` seconds after the first boarder is in. Only boarders who clear the bridge before that take it. Later the ship is beaten, but not taken. The Congress is the exception |

**What can go wrong.** (1) A shield that never comes back: the limit, and a test by hand. (2) The strengths move: only `mass` in `HABITS` is tuned (auto 15 to 35% for each faction); `strength.js` is measured one time after the merge of `claude/westerlund-intelligence`. (3) `robbed` is new for the campaign: every reader of `over.how` is checked. (4) Tuning on the test seeds: tune on seeds 201 to 600 only.

**Tests.** New short tests by hand: the soak limit; a miner takes a part and energy still adds up; each faction boards or not as in the table; the lock; captives. Then all short tests, and `balance.hand.mjs` before and after.

**Tests that change.** Allowed now: ASI (flank against careful), The Congress (outlast against careful), test 24 (No More Beyond in place of the Federation). Proposed later with numbers, not changed before the coordinator's yes: the 15% boarding test (No More Beyond only against ships with something interesting) and the 80% prize test (that part goes).

**Films.** `raid-c3` shows the Spacers' raid already. `raid-a3` and `raid-l2`: the Reach takes one valuable person apart from the others; no wound in view. `raid-c1` shows the Navy boarding, against the new words: the coordinator decides.

**Steps.** 1 engine and short tests. 2 tune, long tests. 3 films. 4 fresh review, report. Branch: `claude/westerlund-boarding` (the only one this session may push).
