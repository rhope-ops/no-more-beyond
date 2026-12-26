# Plan: the fight, with facing, heat and three choices a turn

Date: 2026-12-26 · State: second version, for a fresh review; the first was refused in part on 2026-12-25 · It obeys `docs/specs/westerlund-decisions.md`, "Movement" and "Facing, arcs and shields" · Every number is a first guess (REC) until the test fights have measured it

**Problem.** The Maintainer on the first fight: "a lot of clunkiness and overall boring, disconnected ideas". A ship moved, shot and cooled in the same turn, and none of the three cost the others anything. Facing counted for nothing.

**Done means (step 1).** Two bare ships, no graphics. At least 200 fights for each pair of plans, both sides changed, heights and starts by seed. No plan wins more than 60 % against all others together, and none less than 35 % · the middle half of all fights ends in 6 to 10 turns · at least 85 % have a winner · a captain who looks ahead beats each fixed plan in 60 to 85 %, so skill pays · robots that only run, only hide or only fold never win more than 20 %. The table goes to the Maintainer, also when it fails.

**Designs**
- A. On `far-battle.js`: it keeps damage and crew, but its hit law, planners and steps think of 1,000 km and know no facing. More to undo than to use.
- B. A new small resolver with its own ship sheet, made from the parts of the real hulls (`own-ship.js`). Quick to run (thousands of fights), so it can be measured first. Damage and crew are written again, simpler.
- C. Only prices in heat on the present fight. Cradles, folds and arcs have no place in it.
- Choice: **B**. `far-battle.js`, `far-plan.js`, `far-desk.js`, `far-sheets.js` and `far-law.js` leave with their tests when the new page replaces them (step 3), not before. The short fights (`battle.js`) stay as they are.

**A turn is 60 s. Both sides plan, then both plans run at once, second by second, in 3D.**

| Choice | Law (first guess) |
|---|---|
| 1 Where to go | Speed carries over. The page shows the ball that speed and engines reach. Inside its small core gentle thrust is enough (0.5 g, 9 km); outside it is a hard burn (3 g small, 2 g middle, 1.2 g large, up to 53 km) |
| Hard burn | The ship turns its nose to the burn, burns at full, and turns to the final angle in the time that is left. A far point leaves less time to turn. Crew in cradles: a loaded gun can fire its one shot, nobody reloads, flak works alone. Radiators closed |
| Gentle thrust or none | The nose is free and can follow the enemy the whole turn. Crew at stations: guns reload. Radiators open |
| 2 Which way to face | To the enemy, a side, away, or any angle. A small ship turns 6 degrees a second, a middle one 2.5, a large one 1 |
| 3 What to fire | Each weapon: at whom, and when. The game marks the seconds in which it lines up and suggests the best one |

| Weapon | Law (first guess) | It punishes |
|---|---|---|
| Slug | 8 km/s, one shell a turn, heat 16. It is aimed where the target will be if it goes on as now. A change of burn while the shell flies makes it miss; a steady burn does not | Ships that hold still or go on as they were |
| Beam | At once, no miss, half its bite at 70 km, heat 30 | Ships that dodge |
| Light guns | Wide arc, short range (50 km), heat 6 | Ships that come close |
| Missiles | 12 in all, up to 4 a turn, 10 g, any direction, heat 2. The hotter the target, the surer the hit | Hot ships |
| Mount, set in dock | Fixed 6, narrow 35, wide 110 degrees to each side. Range 1, 0.75, 0.5; armor the same | |

| Defence | Law (first guess) |
|---|---|
| Hit from the front, side, stern | Armor 3 : 2 : 1. Behind the stern lie engines and radiators, behind the front the main gun and the bridge |
| Bubble | All sides, holds 25, comes back quickly, little heat |
| Arc | 60 degrees to each side of the axis chosen in dock, holds 60, heat 0.4 for each point it takes. It opens for 6 s when a gun fires through it. A beam can wait for that gap |
| Flak and chaff | Flak stops 1 or 2 missiles of each wave. Chaff: 4 in all, each spoils a wave; badly while the ship is hotter than 70 |
| Heat | One bar, 100. Cooling a turn: closed 12, open 36. A hard burn of 60 s makes 35. Over 100 one part burns for each 10, first the one that made the heat |
| Fold | Spool 2 turns, seen by all, not where to; a hit on the folder ends it. Range 200 km at full mass, more when lighter. Lands within 5 % of the way. Then: same speed, heat 30 and 15 for each 100 km, no shield for 20 s, no main gun in that turn. A rock on the line: cancel, or gamble |
| Cold | No burn, no shot, closed, heat under 25: seen only within 200 km, and shells and beams beyond 100 km aim badly. After 3 turns unseen the ship is away. A ship that leaves so has lost its aim: the other one keeps the place |
| End | No guns left, or engines, or the bridge, or half the crew: it surrenders and is a prize |

**The seven findings of the first review, and where they went.** Shooting cost nothing: a turn with slug, beam and light guns makes 52 and more, open radiators take 36 · a cold ship escaped for free: the start is 300 km, cold is seen to 200, and leaving is a loss of the place · the change of a burn counts, not the burn · cradles matter for each size, since nobody reloads in them · ships flew past each other: the reach shown includes the speed, a point asks for a brake by itself, and the captain looks two turns ahead · a fold was too short: 200 km against a start of 300 · "done" could pass a bad game: robots that only run, hide or fold are in the test, and a share with a winner.

**On the page.** Three choices and one main button. Cradles and radiators follow the choice, with one line to override them: stations under a hard burn hurts people and says how many before. The best moment of each gun is set already.

**Order.** 1 This plan, a review, the bare fight and its table · 2 real ships of the first order: crew by name, tough crews, rocks and sight, results for the hex · 3 the page · 4 the new-player test · 5 and 6 as in `westerlund-union.md`.

**What can go wrong.** One plan is best: the table shows it, numbers move first, rules second · The best reply is always to wait: cold and still, a ship is a gift for slugs · A turn needs too much thought: a player who changes nothing gets the choice of the crew, which wins 25 to 40 % · The captain of the computer is slow: at most 150 ms a turn on the laptop.

**Files.** `duel-law.js` (numbers, turning, reach, hit) · `duel.js` (state, one turn, events) · `duel-mind.js` (plans and captain) · `duel.test.mjs` · `tools/duel_table.mjs` only if the test cannot print it.
