# Westerlund: the economy (2026-12-23)

Status: built on 2026-12-23. Plan review (fresh agent): 13 MAJOR, 7 MINOR; the last section corrects the plan and wins over the text above it. Code review of `bc6aa6ba`: 3 MAJOR, 9 MINOR; of `a1ec9fda`: 4 MAJOR, 8 MINOR; of `3cebd384`: 2 MAJOR, 4 MINOR; all fixed with tests. The last fixes have only the tests of the author. Request: `docs/specs/westerlund-decisions.md`, "Interview: crew, experience, economy" (answer 10), "The living war", "Resources", module tiers.

**Problem.** The building war (`build-war.js`) knows ore, ice, nevenite and what comes from them. Nobody trades, no place is worth a fight, and a faction that loses a place notices nothing. Wanted: rare metals, gas, food, electronics and salvaged technology, each with its own places and buyers.

**Designs.** (1) A table of prices for each faction: small, but nothing causes a price and the war cannot react. (2) The five goods as more columns in `Works`: one ledger, but each bill, test and film changes, and a city then stops for 300 t of electronics. (3) A layer above it: a new clock of one day with its own ledger for the five goods, which reads and writes the stores of `War` for the old ones. **Choice: 3.** With the layer off, `War` gives the same numbers as today, so no old test changes.
**Files.** `eco-data.js` (all numbers), `eco.js` (sources, market, days, war for places; pure, runs alone), `eco-war.js` (the link to `War`), tests beside them.

**Sources.** `gives(place)` reads a place of `space-gen.js`: gas from a gas giant; rare metals from iron rock, lava and dead worlds; ore from rock, ice from ice, rings and comets; food from an ocean world and from colony farms (out of supplies); salvaged technology from wrecks, most from Xenoforms; nevenite only from a deposit. Rock, ice, rings, metal, wrecks and deposits have a mass and end. Gas and an ocean do not end in any run (a giant has 1e27 kg): there the number of scoops and boats is the limit, and war destroys those. This differs from "it runs out", and the report says so.

**Recipes.** Mass in = mass out. Electronics = rare metals + machine parts. Food = supplies. The rest stays as it is. A module holds electronics and rare metals as a share of its machine parts: basic nearly none, complex and advanced more, sensors and lasers rare metals too; advanced ones nevenite as now. A structure holds a little for its wiring. A kit from the market goes into `Works` as machine parts, so both ledgers close.

**Use.** Gas: law of fusion heat for each GW and day, with the share that burns as a sample. Food: `demand()` of `deposit.js` for people in colonies, never ships. Salvage: laboratories turn it into a level (`war.tech`). Electronics: new modules and spares.

**Factions.** Each has a homeland (Union: fields, metal, no gas. Federation: gas and ice, no rare metals. Navy: gas, electronics, little ore. NMB: nevenite, salvage, no food, no gas. Spacers: salvage, food, carriers for others. Reach: grows its food, no trade partner, robs. Congress and ASI: eat nothing. UIC: electronics, food, wants salvage). Union and Federation do not trade, nobody trades with the Reach (decisions, line 100).

**Price.** Base cost x (wanted stock / stock)^k, with a floor and a cap, x how much money the buyer has. A sale pays the integral along the way, so many small sales equal one large one. A fee for each deal, freight from fuel and distance, risk from war on the way. All credits belong to somebody and their sum never changes. The player is one more purse.

**War reacts.** The worth of a place for a faction = its yield x its own price there. Fleets go where worth, odds and distance are best; a loser loses ships. A blockade stops yield and trade. A shortage changes what is built and how it fights: no gas = less shield and light, short range; no rare metals or electronics = basic modules, more guns and missiles. `habit(f)` gives this in the words of `doctrine.js`, so `armed()` can fit a real ship with it. A ship keeps the fit of its building day.

**Also.** Freighter at an empty store: a need that no rock can fill any more does not hold it. City plans: `plan-models.mjs` for each faction with a city model, inside the 15% limit.

**Places left open.** Pay of the crew (`wages`, 0 now), price of a part from its goods (`worth(id)`), purse and hold of the player.

**What can go wrong.** One faction gets all money: a rich buyer pays more, so money flows back. A lock where all lack one good: floor stock, basic modules always possible. Trade that swings: a lot is a quarter of the gap. A price of a part below its goods: test. Too slow: one step for each day, bounded lists.

**Test.** (a) Each good closes in mass, credits in sum, over many seeds. (b) Random and greedy traders with nothing produced: total gain has a bound and ends; buy and sell at one place loses. (c) Each good has a price above 0, 2 or more users, and somebody who lacks it. (d) Take the gas, or the rare metals, from a faction: price up, fit and results change; give it back: they return. (e) Blockade, distance and war each raise the price. (f) 200 days, 24 seeds: no NaN, no dead market, not always the same winner. (g) Same seed, same result; one jump = many steps. (h) Linked with `War`: both ledgers close and the old tests pass unchanged.

**After the review (this part wins).**
1. *Places.* The places are the 14 `SITES` of `intel-data.js`, with their owners and distances; `eco-data.js` only adds what each one gives. `intel-run.js` fights each battle for real (about 0.1 s for each day of war), too slow for many seeds, so `eco.js` decides a fight for a place from the same strength table (`worth`, `MATCH`), and a place can also be taken from outside (`take`). The link to `intel-run.js` is a later step.
2. *Ledger.* `Works` gets `give(good, kg)` with a column `out`, wakes itself after it, and never gives the fuel reserve or what its sites want. A goal for the store makes miners dig for export. No goal and no `give` = the old numbers.
3. *Kit.* The layer reserves the electronics and rare metals before `war.order()`, gives them back on cancel, and an order without its kit is refused with a reason. Repairs use ordinary parts.
4. *Shortage.* No electronics = only ships below 400 m with basic modules. This is the intended effect, and a test shows the way back. `habit(f)` also lowers `mass`, because `armed()` keeps the total mass of arms, and each faction has a weapon to fall back on.
5. *Money.* Price = f(stock) x h(purse), both integrated together, so a closed loop gives exactly 0 before the fee. h stays between 0.5 and 1.5. A part costs at least 1.1 x the live worth of its goods.
6. *Scarcity by rate.* Need and yield are kg for each day, and scoops, mines and farms have a limit. Gas is helium-3 and deuterium, not the fuel of the drives. Food comes from an ocean or from farms with a limit. Nevenite: slow mines under guard.
7. *Salvage.* A lost ship leaves a wreck. Xenoforms appear, do damage, and seldom leave a wreck. After level 3 laboratories still use salvage: the lead over the others fades.
8. *Tests.* Loops: stocks back at the start give a gain of 0 or less, for 1, 2 and 3 factions, all lots, at floor and cap, with buy, scrap and sell. Real use and real trades of each good over 200 days. No faction wins more than half of the seeds. Linked but without trade = the same `War` log.
9. *City plans* are their own part: `plan-big-<faction>.js` with `<faction>-A-station3` (The Congress and the Reach: set P). 15% = share of the mass that goes in by hand.
10. *Added after the build:* each capital makes 40% of its food and gas itself, because without it the Reach and the Union never came up again. Known prices with their age (`eco-news.js`), `pay()`, places and workshops of a trader (`own`, `found`), hooks for the leaders (`ties`, `favour`), an owner in `War` that is no faction (`style`).
