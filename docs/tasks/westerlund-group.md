# Captains in a fight: each ship of a group has its own plan

**Order.** The Maintainer, 2026-12-23, answer 26: "The player commands the own ship by hand and gives each captain a target and a style each turn". The coordinator, 2026-12-23: each ship of a group follows the style and target of its captain, in the form of `inFight()` in `captains.js` (`claude/westerlund-crew`). Code starts only on the commit that has boarding, the new levels and the crew. Plan reviewed one time (5 MAJOR, 10 MINOR), all repairs are in this text.

**Problem.** `battle.js` knows two sides. `join()` in `shipdata.js` makes one ship of a group: one list of parts, one shield store, one heat, one distance, one plan. No part knows its ship, so no order can go to one ship.
**Designs.**
1. *An own plan for each ship inside the joined side.* Each part gets the number of its ship. `plan()` runs one time for each ship, with only its guns and missiles. Shield, heat, movement and defense stay common. One new file, few lines in `battle.js`.
2. *A battle with n ships*, each with its own shield, heat and place. Right, but a new `battle.js`, and all levels and odds must be counted again.
3. *Many duels.* Two ships can never fire at one target, and that is the reason to have a group.
**Choice: 1.** It gives the owner's answer with the numbers of today. The form of the orders stays the same if design 2 comes later.

**Form.** New file `play-group.js`, pure. `shipdata.js` does not change.
- `group(ships)`: `join()` with copies of the parts, each with `ship: k`, by the count of parts of each ship. Ship 0 is the flagship.
- The order to a captain: `{ style, at: { ship, part } }`. `ship`: number of an enemy ship. `part`: `arms`, `drives` and the other aims of `plan()`. Both sit in `at`, because `inFight()` passes `at` on, and gives null for it when the captain does not listen: then the captain also picks the own target.
- `lead(b, side, v, says)`: orders of ships 1 to n for this turn. `says[k]`: the answer of `inFight()`. Each ship has one `Object.create(S)` for the whole fight, with own `P` and `guns`: heat and shield are always the present ones, and the notes of `plan()` (`feint`, `waiting`) are its own. A new style clears the notes and counts its turns from 0, or `atonce` and `now` never launch after turn 1.
- `part` replaces the aim of rails, lasers and missiles. `ship` leaves only the parts of that enemy ship, until none of its weapons works, or until the named part is gone. `take` and `board` are off for a captain: they would replace the aim and wait for boarders that do not come. An order with an empty aim is dropped.
- `late` moves each order back, to the end of the turn at most. Only `fire`, `hold` and `missiles` count; all else is for the flagship.
- No captain (`null`), or no bridge of this ship works: its guns keep their last aim, and no salvo leaves. When the bridges of ship 0 are out, the player still leads it, as today with one ship.
- `flag(orders)` puts `ship: 0` on `fire`, `hold` and `missiles` of the flagship. When `plan()` leads the flagship too (enemy, tests), `captain()` gets the view of ship 0 through its option `see`.

`battle.js`: `fire`, `hold`, `missiles` obey `ship`, and their `order` events name it, for the film; `take()` counts its limit by `o.ship ?? 0`; `plan()` adds the power of the other ships (`S.mates`) when it guesses the end of the enemy shield. `sight.js` `forecast()` obeys `ship`; `play-plan.js` `strikes()` and `full()` list only guns of ship 0, but never a shorter `S.P`, because they read it by index.

**Ammunition** (the Maintainer, 2026-12-23: "ammunition needs to be considered but some rare resources might not be needed during a battle"). Not reviewed yet; numbers from `westerlund-supply.md` (economy session), which is not there yet.
- In: each ship brings what its magazines really hold, in place of a full load. Out: what is left, for each ship. Missiles have a stock today (`p.stock`); slugs, flak, sand and decoys: the economy session says which of them count. Lasers and beams need none. Without a number a magazine is full, so old fights stay equal.
- A captain with less than a third of a full load (sample) launches only when the enemy shield is off. One with none uses the guns and closes in, if a gun works. If none works, the ship can only ask to leave: movement is common, so the flagship decides.
- The player sees the shots left for each ship, and before the order what a salvo costs.
- Tests: a ship with 5 missiles launches 5 at most and gives back 5 minus those; a captain with few holds the salvo while the shield is up; an empty one gives no `missiles` order.

**Loyalty and skill** (the Maintainer, 2026-12-23: "loyalty affects how likely another hired ship follows your orders or crew does, especially in dangerous or critical situations. their skill and level affect how well they do their orders"). Not reviewed yet.
- From `loyal.js` (crew session, `westerlund-crew-5.md`): `obey(who, danger, foe)`, the chance, from loyalty only; `quality(who)`, how late and how exact, from skill only; `answer(who, order, { danger, foe, seed, turn, missed })`, what really happens: `order`, `late`, `safer`, `holds` or `flees`. `who` is `ship.captain`. Until it is there: 1, 1 and `order`, with no dice. It takes the place of `inFight()`, so in this plan read `answer()` for `inFight()`.
- One `answer()` for each ship and turn. `missed`: who did not follow in one turn follows in the next. `danger`: 0 quiet, .3 a usual fight, .6 half of the strength lost or a stronger enemy, 1 a last stand; the fight counts it. `flees`: one ship of a joined side cannot leave alone, so it stops its fire for that turn, and the screen says so.
- The orders screen shows, before the order: "Follows: 70%. If not: most likely later." It never shows the result of the roll. The text needs the chances of each other answer, without the seed: asked from the crew session. The same line stands at an order for the own crew.
- Tests: at 1 the logs are equal to today; at 0 the captain does the thing that the screen names; over 1,000 orders the share is the shown chance.

**What can go wrong.** An old fight changes: orders without `ship` take the old path, with the same dice. The common shield also covers a dead ship: the page must not show a shield for each ship. Styles that give a captain the same orders (`stagger`, `shed`, `flank`, `breaker`, `evade`, `full`; `crew`, `away`, `closein`): the page offers one of each set. A target may be worth little, because the end of the fight is common: then the Maintainer must know it.

**Test.** (1) Stored results of old fights, also `FieldBattle` and joined groups: equal after the change. (2) Ship 1 aims at `drives`, ship 0 at `arms`: each gun has the right first target. (3) Shots of ship 1 go to enemy ship 1 while a weapon works there; a captain who does not listen picks another. (4) `exact`, early salvo, `late: 3`: 3 s later. (5) A salvo of a ship takes only its own missiles. (6) `null`, or a lost bridge: no salvo. (7) Six captains: no order is cut, and the flagship has one limit, not two. (8) `atonce` at turn 3 launches. (9) `forecast()` for ship 0 has no shot of ship 1. (10) Measured, two against two, 300 fights with the same seeds: one target against spread targets, `full` against `atonce`. The 95% interval of the difference must not hold 0, or the order has no proved worth and I report that.

**Next, not in this step.** The panel for the orders and the film of several ships. In the one world: `group()` in `game-fight.js` (it uses only the first ship of a side), hurt, dead and lost for each ship, and who calls `inFight()` each turn (nobody does now).
