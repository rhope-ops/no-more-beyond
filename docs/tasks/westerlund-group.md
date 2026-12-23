# Captains in a fight: each ship of a group has its own plan

**Order.** The Maintainer, 2026-12-23, answer 26: "The player commands the own ship by hand and gives each captain a target and a style each turn". The coordinator, 2026-12-23: each ship of a group follows the style and target of its captain, in the form of `inFight()` in `captains.js` of `claude/westerlund-crew`: `{ style, at, late, listens }`, or nothing when no captain can lead.

**Problem.** `battle.js` knows two sides. `join()` in `shipdata.js` makes one ship of a group: one list of parts, one shield store, one heat, one distance, one plan. No part knows its ship, so no order can go to one ship.

**Designs.**
1. *An own plan for each ship inside the joined side.* Each part gets the number of its ship. `plan()` runs one time for each ship, with only its guns and missiles in view. Shield, heat, flight and defense stay common and follow the flagship. Small: one new file and about 4 lines in `battle.js`.
2. *A battle with n ships.* Each ship has its own shield, heat and place. It is right, but it is a new `battle.js`, and all levels and odds must be counted again.
3. *Many duels.* Each ship fights one enemy ship. Simple, but two ships can never fire at one target, and that is the reason to have a group.

**Choice: 1.** It gives the owner's answer (target and style) with the numbers of today. Design 2 stays open; the form of the orders does not change then.

**Form.** New file `play-group.js`, pure:
- `group(ships)`: `join()`, and `ship: k` on each part, by the count of parts of each ship. `shipdata.js` does not change (the intelligence session has it).
- `lead(b, side, v, says)`: the orders of the other ships for this turn. `says[k]`: the answer of `inFight()` for ship k; 0 is the flagship and gets no order here: a person or `plan()` leads it, with its own guns only. `target`: number of an enemy ship, when the enemy is a group.
- For each ship: a view with only its own guns and missiles, and a memory of its own (`plan()` keeps notes such as `feint` and `waiting`). `style` picks from `STYLES`. `at` replaces the aim of rails, lasers and missiles. `target` leaves only the parts of that enemy ship; when none works any more, it sees all again. `late` moves each order back by so many seconds, at most to the end of the turn.
- Only `fire`, `hold` and `missiles` of a captain count. Shield, dodge, roll, flight, flak and boarding belong to the common hull, so the flagship decides.
- No captain (`null`): the guns of that ship keep their last aim, and no new salvo leaves.

`battle.js`: `fire`, `hold` and `missiles` take `ship: k` (only the parts of that ship); `take()` counts the limit of orders for each ship alone; `plan()` adds the power of the other ships (`S.mates`) when it guesses the end of the enemy shield. An order without `ship` works as today.

**What can go wrong.**
- The flagship aims the guns of all: its orders without `ship` would undo the captains. So `flag(orders)` adds `ship: 0` to its fire orders when the side is a group.
- All existing fights must give the same result for the same seed. No order without `ship` may change, and no dice may move.
- One dead ship of a group: its parts are out, but the shared shield still covers the others. This is a limit of design 1. The text says it; the page must not show a shield for each ship.
- A better style can make a group stronger than its level says. The fleet war does not use this file, so its odds stay.
- The boarding and crew branches change `battle.js` too: keep the lines few, and merge theirs when the coordinator says so.

**Test.** (1) 200 old fights, before and after: equal logs. (2) By hand: two ships, captain 1 aims at `drives`, ship 0 at `arms`: each gun has the right first target. (3) Target: all shots of ship 1 go to enemy ship 1 while it works. (4) `late: 3` moves the salvo by 3 s. (5) Salvo of ship 1 takes missiles only from ship 1. (6) `null`: no salvo. (7) Six captains give orders: none is cut by the limit of one crew. (8) Measured, 300 fights, two against two: one target for all against spread targets, and `full` against `atonce`; both sets must give different results, or the order has no worth. Report the numbers, no limit yet.

**Not in this step.** The panel for the orders, the film of several ships, own shields. Then come the timed abilities.
