# The Startide (limit 3), plan

The Administrator, 2026-12-24, 4:48 PM Central: "1-5 sounds good. let's make the Startide a little understood phenomena believed to be an artifact of the Demis on this region of the galaxy. The XFTs intuitively ride it, some factions like the ASI try to solve it through pure computation but machines can't sense it like humans. others have charts trying to predict it to varying degrees of success. stations might sell their information on it. the Reach seems to understand it the best. NMB, some how, seems to have perfect foreknowledge of it."

**Decided, 2026-12-24, 8:30 PM Central:** the tide is strong, 4 days for a jump against it. The first test (168 worlds of 730 days) and its numbers: the text below. The changes of this evening have had no fresh review yet.

**Problem.** Distance is only a price today. A tide with dates that everybody knows would be a timetable. The Administrator wants a thing that people half understand, so the choice is also: whom do I believe?

**Designs.** 1: one true tide and one forecast with an error for each source (simplest). 2: a tide on each way between two places. 3: a field that flows through the hexes. **Choice: 1.** It gives the choice with one number for each star; 2 and 3 need a map that the player must study.

**The rule**
- One Startide for the whole region. It runs out from the stars or in to them, and it reaches each star some days after the last one. So news from one star says something about the next.
- It turns after 12 to 40 days. About one turn in five is a slip: much too early or too late. The course is a hash of the world's seed (never the shared dice), so nothing is saved but the forecasts that the player has.
- A jump with it takes 1 day, across it 2, against it 4, by the angle: how much nearer to the star or farther from it the jump ends, divided by the length of the jump. Above .38 it is a way out, below -.38 a way in, else across. Measured: 32 / 37 / 32 % of the ways in, across and out. (The angle at the start of the jump gives 80 / 8 / 12 %, so it is not used.) The days of each jump are set when that jump begins, so a turn on the way counts. The page says "about N days".
- One function `legDays(world, from, to, day)` for four movers: player, fleets, convoys, pirates. A slow leg is flown slowly, and the rest of 1 day at each stop stays, so ships can still be met. So a fleet needs 2, 2 or 4 days for a jump. (Without the rest, 6 worlds had 134 fights and not 163, and The Congress had 31 % more ports.) News, tugs and kilo strikes stay at 2 days a jump: small couriers. Cost and price of a convoy keep the number of jumps; only its days follow the tide. Last days of deliveries get the days of the worst tide.
- The player sees the tide of now where they are. Another star shows "unknown" and 2 days a jump, until there is news.

**Who knows what. Each faction also sends its fleets by its own forecast, so the player can see who understands it.**
| Who | Forecast |
|---|---|
| Xenoforms | They arrive with the tide and leave with it on a real way, and say nothing. Who sees where they go, sees the tide |
| No More Beyond | Each date is right, slips too. Its fleets leave on the best day of the next 12, as those of the Reach do. They give no reason. A captain gets one date at a time, only with an office or their high trust; the start background is not enough |
| Perdition's Reach | The best understanding: this turn and the next, almost always right. Their fleets wait for the best day of the next 12: in the test 28 % of them waited, 6 days on average. They speak of it as of a living thing |
| ASI, and The Congress less exactly | They compute: exact when the tide is regular, wrong at each slip. The ASI is always "certain" |
| All others | Charts with one error each: Spacers Guild good near their ports, Navy and Union fair, UIC and Golden Federation poor |
| A seasoned human on board | Feels a turn 1 to 3 days before, a slip too. Cyborgs feel less, robots nothing |

- Stations sell the forecast of their owner as one more kind of news in the dock offer (branch names). It has a date and gets old (about 26 days). **Price by seller**, about half of what it was worth to a trader in the test: Perdition's Reach 1,300 cr, ASI 1,000, Spacers Guild and The Congress 450, Navy 200, Golden Federation 150, Union 100. The chart of the UIC was worth nothing, so the UIC gives it away. The log keeps each forecast and what came true.
- Origin: people believe that the Demiurges left it. The game never confirms it, and never says how No More Beyond knows.

**What can go wrong.** A faction becomes too strong. The limit is measured on **ports** (mean of all days, 6 worlds): no faction more than 15 % above or below the world without a tide, No More Beyond first. Won fights are written down but are no limit: they differ by up to 40 % between two worlds without any tide. The player waits all the time: a wait costs food, pay and prices. Old saves: ships on their way keep their day of arrival; the memory of `trade.hops` is emptied once, and only that. The true next turn never goes to the page (secrets test).

**More events in the quiet days.** A day is quiet when the last choice that is not routine is more than 10 days old. Without a tide the test trader has 17.5 such days in two years (16 to 28 with other dice), with this tide 47. **Number to reach: 28 or fewer, the top of the range without a tide.** Only systems that exist, in this order:
| System | Today | Proposal (samples) |
|---|---|---|
| Contacts on a flight (`game-life.js`) | One that is no danger at most every 20 days (`REST`) | Every 10 days |
| Signs of war, pirates and people (`signs.js`) | One question at a dock at most every 7 days (`HEAR.gap`) | While the player waits in a port, a question may also come on a day without a docking |
| Known captains (`join-rivals.js`) | One scene at most every 20 days | They come first on days when the player waits for the tide |
The proposal is written behind a study switch and has not been run. The test player also does not see scenes of known captains, new quests or offers of leaders, so 47 counts too many quiet days; the next run counts them apart.

**Tests before the build** (6 worlds, 730 days, the players of the study)
| Test | Result so far |
|---|---|
| Waiting wins sometimes, never always | Holds: who always waits loses 33 %. 5 % of the choices were worth a wait |
| Who buys forecasts gains more than the price | Not shown as a whole; the prices above come from the worth of each one, and are not tested yet |
| Ports within 15 % | Held (Spacers Guild +15, The Congress +13, Navy -10, No More Beyond +1), with fleets of No More Beyond on usual days. With the best-day habit: not run. It makes 25 % of their fleets wait, 6 days on average (13,125 ways) |
| Quiet days 28 or fewer | **Failed: 47.** With the proposal: not run |

A failure goes back to the Administrator with numbers.

**Order of all five:** 1 Give up and prizes; 3 Startide; 4 Star side or dark side; 2 Blockade; 5 Old orders. Code starts on the joined round-3 repairs, not before. Fresh review of the first text, 2026-12-24: 5 MAJOR, all repaired; it did not see the changes of 8:30 PM.
