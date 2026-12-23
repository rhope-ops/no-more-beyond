# Westerlund: supply of ships (2026-12-23)

Status: plan, before its review. Request: the Maintainer, 2026-12-23, relayed by the coordinator ("not over punishing", "ammunition needs to be considered", "not stay in space indefinitely without resupplying", "start considering food", "modules at any size ... less efficient the smaller"). It replaces the older line "The player and ships do not consume them". Every number is a sample.

**Problem.** A ship never needs a port, a magazine fills itself, and a faction without rare metals fights badly although its magazines are full.
**Designs.** (1) One number "endurance" for each ship: small, but no trade and no choice. (2) Stores as real goods in the hold, used each day, made or bought: one ledger, the prices of the world, robbers can take them. (3) Tanks for each module: exact, but the builder, the fight and all saves change. **Choice: 2.** Files: `eco-supply.js` (numbers and sums, pure), `join-supply.js` (id `supply`, after `me`, `trade`), tests. Only ships of the player; the war already pays for its own.

**1. A shortage acts where the thing is used.** In a fight only what is on board counts. Out: `habit`, `vigour`, `SOFT`, the factor in `might`, and `fight` in `join-economy.js`. In: `sail(f)` = .35 + .65 x (gas that the reactors get): the share of a fleet that leaves home, each ship at full strength. Without electronics or rare metals building, improvement and repair wait. `game-war.js` needs one line: it asks `trade.sail` before a fleet leaves.
**2. Stores** lie in `ship.hold` in kg. `tank(ship)` = what fits beside the cargo: it takes no room, and "sell all" leaves it.

| Store | Used in a day | Empty |
|---|---|---|
| `supplies` water, air | .12 kg for each t of ship | bad air: the crew works at .8, no rest |
| `food` | person 1.8 kg, cyborg 2.1, xenohuman and Reach 2.6, robot and body 0 (`crew.food`, else crew x 1.8) | hunger, by the crew session |
| `gas` | 24 kg for each GW and day, at .3 of full power | low fire: trips take 1.5 times as long, shields start at half |
| `fuel` | .3 kg for each t, only under way, none in a gate | trips take 2 times as long |
| `parts` spares | .02 kg for each t | wear +.002 a day, to .6 at most |

Full tanks last 60, 120 and 240 days (small, medium, large and huge), less with guests. In a port nothing is used. Warnings at 40% and 20%. Nothing kills in a day. After 15 days with one store empty the crew asks for help: a tug brings 20 days of all stores for 2 times the price, also as a debt (`help {}`; the player can call before). So nobody is locked in, and nobody stays out for nothing.
**3. Ammunition:** `missiles` and `slugs`, in kg in the hold; `ship.ammo = { missiles: n, slugs: n }` in shots for the fight, no field = full. Missile 230 kg: 90 plate, 80 parts, 50 fuel, 10 electronics; 2 days for 10. Slug 4, 9, 34 kg by gun (law, `gunShot`): plate only, 1 day for 500 kg. A magazine holds the shots of three usual fights. Flak, sand and decoys do not count (**REC**: too small to be a choice). Lasers and beams need none. Missiles in a magazine that is shot away are lost. No market: a port makes them from its own goods (`x.use` there), price = 4 x their live worth + work, and buys none back, so no pump.
**4. Making on board:** a module of any size. Yield = share of what the same step gives in a structure, by form: small .60, medium .68, large .80, capital .90, station 1. Speed in kg a day for each t of module: refinery 100, ice plant 100, foundry 20, farm 6, electronics 10; small forms .5 of that, capital 1.5. Loss = 1 - yield; technology takes a part of it: UIC and NMB .6, human copies of Xenoform work .2. Times `work(people, what, place)` of the crew session, until then 1. What is lost becomes slag. Gas only from a scoop at a giant. A Demiurge work gives 1.25 for 1, one for each ship, 500 kg a day at most, with its own line in the book.
**5. Worth.** Ore to plate and parts x 3, rare metals and parts to electronics x 2 at a station; at a small module nearly nothing is left after the loss. The day limit of a buyer and the falling price hold it.
**6. What a faction does badly** (yield of a step; 1 = usual, 0 = it cannot). It fits `FACTION.way`. Each level of technology gives .05, a treaty or a stolen plan .1, up to 1.2.

| | Union | Fed. | Navy | NMB | Spacers | Reach | Congress | UIC | ASI |
|---|---|---|---|---|---|---|---|---|---|
| Metal | 1.1 | .9 | .8 | 1.1 | 1 | .8 | 1.1 | .9 | 1.1 |
| Gas, ice | .7 | 1.2 | 1.1 | .7 | 1 | .8 | .6 | .8 | 1 |
| Food | 1.1 | .7 | .8 | .5 | 1.2 | 1.2 | 0 | 1.1 | 0 |
| Electronics | .8 | .7 | 1.1 | 1.2 | .5 | .6 | 1.2 | 1.2 | 1.2 |
| Arms | 1.1 | 1.1 | 1.1 | 1.1 | .7 | .9 | 1 | .9 | 1.1 |

**7. One scale for repair and refit** (question of the rescue session): damage stays cheap (`REPAIR`). A wreck keeps a mark for missing parts, and only a refit fills them. All prices of `ship-yard.js` (new, old parts back, prize) x .35: one factor on both sides, else a part bought cheap is sold dear.
**What can go wrong.** A start with no money for stores: the first ship is full, and a debt is possible. Too much to press: one act `fill {}` fills all. Old saves: a ship without stores gets full ones once. Sell-all sells the food: `tank`. Another system uses the same goods: the book of each good must close.
**Steps.** A: 1, 2, 3, `fill`, `help` (first head). B: 4, 5. C: 6. Then the forms of the modules in the builder (research session).
**Tests.** (a) A careful simple player docks at the 40% warning: 20 seeds x 2 years, never empty, stores cost 10 to 20% of its earnings. (b) Who never docks is helped or goes home, and lives. (c) No faction dies from one missing good; full stores = full strength; empty magazines cost only missiles and slugs; fewer ships sail; repair waits. (d) A usual small ship: a port costs less in credits and days than its own modules; far from ports (over 30 days) a module is right; a self-sufficient small ship has nearly no room for guns and loses to its armed sister. (e) A large ship gains, a station gains more for each kg. (f) No closed loop earns. (g) Books close, one seed gives one game, also after a save.
