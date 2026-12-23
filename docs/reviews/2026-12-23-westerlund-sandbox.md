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
