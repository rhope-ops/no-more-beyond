# Great campaigns, risk, and capitals that fall (plan; order of the Administrator, 2026-12-23)

"how often are there massive fleet battles? does the AI controlling each faction take risks? can they lose their capital?"

**Measured today** (e5d4590c, whole game, no player, seeds 1 to 6, 10 years)
| Year | Warships in the world | Fights | Largest fight (ships) | Fights of 12 or more | Factions with a warship (of 9) |
|---|---|---|---|---|---|
| 1 | 53 to 74 | 83 to 123 | 15 to 17 | 9 to 19 | 8 |
| 3 | 48 to 71 | 75 to 100 | 13 to 17 | 4 to 13 | 6 to 8 |
| 5 | 46 to 68 | 60 to 120 | 12 to 18 | 2 to 11 | 7 to 8 |
| 10 | 28 to 51 | 25 to 43 | 12 to 17 | 1 to 9 | 5 to 7 |

Capitals lost: 0. In 36 of 54 cases (6 games x 9 seats) a capital was shot down to the floor of .35 (`raid()`), and nothing followed. Risk: one number for each faction (`courage`, .45 to .8), the same in need and in peace. Why no great battle: a faction wants 2 fleets (10 ships) and stops there, while 1,200 kt of plate lie in most stores in years 1 to 3 (about 20 middle ships). So the ships exist as metal; nobody has a reason to build them. After year 7 the plate is gone in many stores: rock ends (known, not this plan).
**Done.** Seeds 1 to 6, 10 years, no player: 2 to 6 campaigns in a game, each 45 days or more from the first sign to the battle; a battle of 30 ships or more in at least 5 of 6 games and none above 70; 1 to 3 capitals fall in a game on average, none before year 1.5; at least as many factions alive in year 10 as today (5 to 7); at most one faction ends in 6 games, and never without an event. Books in balance, a day under 1 ms more, save + 4 KB at most, without leaders the war is the same to the byte.

**Designs.** (1) Larger numbers: more ships wanted, the floor of .35 taken away. Short, but then battles are only larger and capitals fall by chance raids. (2) *One plan at a time as an object with stages*, decided by the leaders, carried out by the war. (3) A full staff game with supply lines and fronts: a new war. **Choice: 2.** The leaders decide (`leaders-great.js`, table `GREAT`, pure); `game-war.js` carries out (`orders.great`, `orders.dare`).

**1. Risk.** Each 5 days `dare` for each faction, added to courage (a raid or a campaign needs a forecast of courage - dare; from .15 to .9): pride of the head (might) up to +.1; revenge for a lost seat or a great defeat, one year, +.15; last chance (3 warships or fewer, or the seat under .5) +.25; hunger (plate or food for under 30 days) +.1; somebody else is two stages ahead with a structure +.1; tired people up to -.15; a head with mercy up to -.1. The forecast stays what the staff believes: news that is old, false or bought. So bold and wrong is possible, and is counted.
**2. The campaign.** `C.great`: at most one at a time in each star system. { f, foe, aim, allies, stage, day, sure }.
- *Choice*, each 30 days: a faction at war, not tired (under .6), 400 days after its last one, with plate for 6 ships. The aim is what its leaders want most: the seat of the enemy, a gate, a structure, a rich place. Chance by hate, dare and the forecast with allies.
- *Muster*, 45 to 90 days: the yards may build up to 3.5 times the usual fleet, with double slips, paid as always. Allies and vassals who like it (toward over .3) send one fleet. All wait at one place of f. This is what others see: each eye that sees more than 9 ships together reports a muster; a spy or the player can tell the aim.
- *Answer of the enemy* when it knows: call its own fleets and allies home (usual), muster too, strike first when dare is high, offer peace or to kneel when its own forecast is under .2. When it does not know, the blow falls on what is there.
- *March or not*: at the end of the muster the staff looks again. Forecast under courage - dare: it breaks off, and the head loses face (sides). A peace ends it too.
- *Battle*: all fleets of a side at the place fight as one (`fight()` takes lists of fleets). Loss by the odds as today.
- *Cost*: each day away takes nevenite, supplies and fuel for each ship from the seat of its owner. An empty store turns the host back.
**3. A capital can fall.** Only a host of a campaign can go under .35: a siege. It holds the place, stops all trade there, and takes .015 to .03 a day off it, less with forts: 20 to 40 days. A relief fleet, an empty store or a peace ends it. At 0: event `seat.fall` { f, by, at }. Half of the stores is loot, the rest burns or stays. The place goes to the victor.
- *The government goes on*, the first that is possible: (a) to its strongest other place; (b) to a free place, with what the last ships carry (one outpost, 25 kt); (c) as a vassal, the seat stays its own, when both sign treaties; (d) guest of an ally that lives. The head can die in the fall (.3), then the next one takes over by the rules of that faction. One in three ships that are left deserts to the pirates.
- *The end* only when none of (a) to (d) is possible: event `faction.end`, its people go to others. A faction of the player's story or office never ends: (b) then takes an occupied station back as a hidden base.
- `my.home[f]` moves. All who look for `kind: 'capital'` must ask the war instead: new ask `home` { f } (economy, research, salvage, story, me: a line each, with their owners).
**4. The player** hears of a muster as news (`plan`, a new kind in `NEWS`) and can sell it, warn, or stay silent. Acts: `join` { side } (own ship goes with the host; the battle is played as one part of it with 3 to 6 ships, and its result moves the odds by up to .1), `supply` (goods to the place of the muster: trust and pay), and in office the decree `great` { foe, aim } with a vote.
**What can go wrong.** One faction eats all: after a victory it is tired (+.4) and its allies look at it with fear. All fleets dead at once: the raiders of others find empty homes, which is wanted, but the count of living factions is a test. Fleets stuck in a muster: a test. The kilo structures take the plate first: the leaders lower `works` while they muster. A story needs a capital: the campaigns session has a list of what it asks from places.
**Test.** The table above again, with campaigns, breaks, surprises, wrong forecasts, sieges, capitals, homes of governments; paired seeds with and without `dare`; a story of each faction after the fall of its seat; save in the middle of each stage; the player on each side.
**Steps.** A: risk, and `home` as an ask. B: campaign and battle of many fleets. C: siege, fall, government. D: the player. Each step is measured and reviewed alone.
