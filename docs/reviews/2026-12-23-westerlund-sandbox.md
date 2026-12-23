# The sandbox, lived by eight players (2026-12-23)

**How.** `node sandbox-play.mjs all 1 6 730 0/3` (parts 0 to 2): 8 trades, 6 seeds, 730 days, 48 games. World: a private trial join of the coordinator's branch (3c335471), the campaigns branch (cfa41168), the leaders branch and the Demiurge branch; 12 systems, no story. The leaders and Demiurge heads were read on that day about 17:30 UTC. All numbers: medians of 6 seeds, start 40,000 credits.
**Limits.** Fights are decided by odds, so nothing here says how hard a fight is. The players are simple: a clever person earns more. Not tried: passage, decree, accept, repay, buyOff, back, dig, expose, incite, `run.leave`. No browser.

| Player | Credits after 90 days | After 730 days | What it met |
|---|---|---|---|
| Trader | about 381,000 | about 2,900,000 | 216 trips, no fight |
| Builder (trades, laboratory, yard) | about 334,000 | about 1,300,000 | 18 ships built, 43 refits in 6 games |
| Quester | about 228,000 | about 467,000 | about 15 quests done |
| Joiner | about 23,000 | about 63,000 | no first step to an office in 6 games |
| Miner | about 46,000 | about 58,400 | 329 loads in 6 games |
| Seeker | about 35,000 | about 44,000 | 9 of 10 finds |
| Fighter | about 37,000 | about 1,000 | 8 meetings, no fight |
| Pirate | about 39,000 | about 2,000 | 5 fights |

No crash, no lost kg (balance under 1e-13), and no place where a player could do nothing. The faults are of another kind:

**A. Does not work**
1. *There is nobody to fight.* 48 games, 332 meetings, 34 fights, 33 of them through the player's own act `me.fight`. The fighter had no fight in 6 games of two years. Cause (read in `game-me.js`): only a faction at war with the player is an enemy, 3 pirates live in the system, and the player cannot attack a ship that lies at the same place: `me.fight` needs a meeting.
2. *So quests with a fight almost never end well.* 20 taken by the quester: 2 done, 9 failed, 9 dropped after 200 days. "Defeat Convoy first." is the answer, and no act does it.
3. *A finished quest is no good deed.* No system listens to `quest.done` except the Demiurges. The quester finished 92 quests in 6 games, and all factions together count 7 good deeds. An office asks for 2 or 3 with one faction, so the joiner stands still.
4. *Quests run after ships that are always away.* At least 246 of 368 refusals of `quests.do`: "has left".

**B. Unfair numbers**
1. *Trade is too good.* 40,000 credits become about 380,000 in 90 days. Middle deal: 1.7 times the money; best tenth: 3.5 times; best one: 7,571 to 150,388 credits in 5 days (salvage). 13 % of the deals lose.
2. *Mining is worthless.* 60 t of plate, 6 days of work, sells for about 500 credits (80 a day). Work at a port gives 250 a day without risk.
3. *A fighter and a pirate cannot live.* A captured ship brings 2,500 credits, a tank of 260 kg nevenite costs about 5,200. Both end with nothing, and one pirate owed 149,000.
4. *A repair is out of reach of the poor.* `me.repair` was refused 91 of 105 times for lack of money. The ship then flies on damaged.
5. *A quest pays about 33,000 credits,* as much as 130 days of work at a port.

**C. Never met, or only one time**
Rescue: 6 pods in 48 games. Demiurge pieces: 3 taken in 6 seeker games, and the piece did nothing that the player can order in 32 of 32 tries. Yard: 14 of 48 tries for a new ship stop at the standing for the small Folder engine.

**Proposal, most effect first:** (1) an act to attack a ship at the same place, and more pirates near trade lanes; (2) `quest.done` with the faction of the giver, heard by the leaders as a good deed; (3) quests that need a ship keep it at its place until the player comes; (4) loot and bounties for a won fight; (5) a price that falls faster when one player sells, and mined goods worth more.

## After the repairs of part A (2026-12-23)

World: the joined head cc60e2c4 with real pirates, crew, wages, gates and rescue, plus the leaders fbec1d85 and the repairs on `claude/westerlund-campaigns`. The same 48 games. The players learned the new acts, and their odds in a fight follow the strength of both ships. So the two tables differ in three things: the world, the players and the repairs. Middle of 6 seeds, credits:

| Player | Day 90, before | Day 90, now | Day 730, before | Day 730, now | Now it also |
|---|---|---|---|---|---|
| Trader | 381,000 | 271,000 | 2,900,000 | 1,574,000 | |
| Builder | 334,000 | 200,000 | 1,300,000 | 1,519,000 | |
| Pirate | 39,000 | 102,000 | 2,000 | 792,000 | robs loads and sells news |
| Miner | 46,000 | 107,000 | 58,400 | 508,000 | gets rare metals or gas from each dig, and sells its finds |
| Quester | 228,000 | 163,000 | 467,000 | 451,000 | |
| Fighter | 37,000 | 86,000 | 1,000 | 177,000 | stands watch for ports; 4 to 8 fights |
| Joiner | 23,000 | 51,000 | 63,000 | 126,000 | took the first step to an office in 1 of 6 games |
| Seeker | 35,000 | 51,000 | 44,000 | 0 | finds the home world, then has no income |

**Against the plan.** Met: day 90 (the trader has 2.6 times the middle of all trades; the limit is 3); no crash, no lost kg. Not met: after 730 days the richest has 8.9 times the poorest of the six trades that live from money (limit 5); the fighter has 4 to 8 fights and not 15, because only 2 to 4 pirate ships live in the system, and it ends under 222,500; the joiner takes the first step in 1 game of 6 (goal 3). The seeker does not live.
**Still open.** (1) Prices for large sums, with the economy session. (2) More pirates near the lanes, or more enemies away from home: a number of the pirates or the war. (3) An income for who searches. (4) The offices.

## With the real chain of salvage (2026-12-23, evening)

World: the joined head 3036d6fb plus the repairs of part A. 9 trades x 6 seeds x 730 days = 54 games, no crash. The fighter, the pirate and a new salvager survey a wreck, cut whole modules out, bring them to a port and sell them; every sixth or so goes to the own people. Middle of 6 seeds, start 40,000 credits:

| Player | Day 90 | Day 730 | Lowest, highest of 6 | Fights | Wrecks | Modules saved, sold, given |
|---|---|---|---|---|---|---|
| Trader | 347,000 | 4,257,000 | 445,000 to 5,633,000 | 0 | | |
| Builder | 309,000 | 1,569,000 | 182,000 to 5,556,000 | 0 | | |
| Quester | 196,000 | 789,000 | 323,000 to 929,000 | 5 | | |
| Salvager | 142,000 | 753,000 | 619,000 to 1,099,000 | 14 | 60 | 86, 69, 10 |
| Fighter | 51,000 | 733,000 | 293,000 to 2,027,000 | 17 | 33 | 87, 75, 9 |
| Miner | 121,000 | 477,000 | 398,000 to 753,000 | 0 | | |
| Pirate | 96,000 | 340,000 | 11,000 to 649,000 | 17 | 45 | 49, 40, 5 |
| Joiner | 53,000 | 227,000 | 40,000 to 431,000 | 2 | | |
| Seeker | 48,000 | 0 | 0 to 131,000 | 0 | | |

**What a fighter lives from, a game of 730 days:** news 506,000 credits, modules 330,000, goods 216,000, watches for ports 79,000. It pays 81,000 for its crew, 42,000 for repairs, 34,000 for fuel and other goods, and about 85,000 for tolls, rescues and debts. It lost its ship in 17 of 91 fights.
**What stops them.** The Navy and others ask for money at a wreck; a ship on loan may not be cut; a port that is hostile buys no news; a captured or lost ship costs a rescue.
**Two findings about numbers.**
1. *To mend a module before its sale does not pay.* With mending (salvager, seeds 1 and 2) the yards took 917,000 credits, and the sales brought 833,000. Without it all of the sale is profit.
2. *The news of a module brings more than the module.* Each saved module is news worth up to 14,000 credits, and it can be told to each faction. About 64 % of the income of a salvager is news, of modules and of kills together. A question for the leaders session: is that wanted?
**Not tested.** Nobody installs a module in the own ship (`yard.fill`), and nobody studied one: the players do not know these ways. A person flies better or worse than the odds.

## With the new prices of the economy (2026-12-23, evening)

World: the same, plus claude/westerlund-construction 32d9fb85 (a sale of the player presses the price six times, and that fades in about 40 days; stores of the ship). The players fill the stores. 54 games, no crash. Middle of 6 seeds:

| Player | Day 90 | Day 730 | Lowest, highest of 6 | Fights (6 games) |
|---|---|---|---|---|
| Trader | 67,000 | 674,000 | 64,000 to 1,144,000 | 1 |
| Salvager | 136,000 | 668,000 | 175,000 to 1,288,000 | 102 |
| Quester | 194,000 | 621,000 | 448,000 to 1,031,000 | 38 |
| Fighter | 54,000 | 546,000 | 197,000 to 666,000 | 90 |
| Pirate | 77,000 | 442,000 | 0 to 996,000 | 123 |
| Miner | 101,000 | 438,000 | 169,000 to 682,000 | 0 |
| Builder | 120,000 | 255,000 | 22,000 to 631,000 | 1 |
| Joiner | 51,000 | 152,000 | 0 to 215,000 | 6 |
| Seeker | 47,000 | 0 | 0 to 0 | 1 |

**Against the plan.** Met: day 90 (the trader is under the middle of all trades; limit 3 times); day 730 (each of the six trades that live from money is above 222,500, and the richest has 2.6 times the poorest; limit 5); the fighter lost its ship in 17 of 90 fights (goal 5 to 20 %). Not met: the fighter has 11 to 23 fights, in the middle 13 (goal 15); the joiner takes the first step to an office in 2 of 6 games (goal 3); the seeker has no income. Not measured: how many quests with a fight end well.

