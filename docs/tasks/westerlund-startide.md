# The Startide (limit 3), plan

The Maintainer, 2026-12-24, 4:48 PM Central: "1-5 sounds good. let's make the Startide a little understood phenomena believed to be an artifact of the Demis on this region of the galaxy. The XFTs intuitively ride it, some factions like the ASI try to solve it through pure computation but machines can't sense it like humans. others have charts trying to predict it to varying degrees of success. stations might sell their information on it. the Reach seems to understand it the best. NMB, some how, seems to have perfect foreknowledge of it."

**Problem.** Distance is only a price today. A tide with dates that everybody knows would be a timetable. The Maintainer wants a thing that people half understand, so the choice is also: whom do I believe?

**Designs.** 1: one true tide and one forecast with an error for each source (simplest). 2: a tide on each way between two places. 3: a field that flows through the hexes. **Choice: 1.** It gives the choice with one number for each star; 2 and 3 need a map that the player must study.

**The rule**
- One Startide for the whole region. It runs out from the stars or in to them, and it reaches each star some days after the last one. So news from one star says something about the next.
- It turns after 12 to 40 days. About one turn in five is a slip: much too early or too late. The course is a hash of the world's seed (never the shared dice), so nothing is saved but the forecasts that the player has.
- A jump with it takes 1 day, across it 2, against it 4, by the angle to the star (limit .38; about a third of the ways each). The days of each jump are set when that jump begins, so a turn on the way counts. The page says "about N days".
- One function `legDays(world, from, to, day)` for four movers: player, fleets, convoys, pirates. A slow leg is flown slowly, and the rest at each stop stays at least 1 day, so ships can still be met. News, tugs and kilo strikes stay at 2 days a jump: small couriers. Cost and price of a convoy keep the number of jumps; only its days follow the tide. Last days of deliveries get the days of the worst tide.
- The player sees the tide of now where they are. Another star shows "unknown" and 2 days a jump, until there is news.

**Who knows what. Each faction also sends its fleets by its own forecast, so the player can see who understands it.**
| Who | Forecast |
|---|---|
| Xenoforms | They arrive with the tide and leave with it on a real way, and say nothing. Who sees where they go, sees the tide |
| No More Beyond | Each date is right, slips too. They give no reason. A captain gets one date at a time, only with an office or their high trust; the start background is not enough |
| Perdition's Reach | The best understanding: this turn and the next, almost always right. Their raids come with the tide. They speak of it as of a living thing |
| ASI, and The Congress less exactly | They compute: exact when the tide is regular, wrong at each slip. The ASI is always "certain" |
| All others | Charts with one error each: Spacers Guild good near their ports, Navy and Union fair, UIC and Golden Federation poor |
| A seasoned human on board | Feels a turn 1 to 3 days before, a slip too. Cyborgs feel less, robots nothing |

- Stations sell the forecast of their owner as one more kind of news in the dock offer (branch names). It has a date and gets old. The log keeps each forecast and what came true.
- Origin: people believe that the Demiurges left it. The game never confirms it, and never says how No More Beyond knows.

**What can go wrong.** A faction becomes too strong: no faction gains more than 15 % of its wins or ports, No More Beyond first. The player waits all the time: a wait costs food, pay and prices. Old saves: ships on their way keep their day of arrival; the memory of `trade.hops` is emptied once, and only that. The true next turn never goes to the page (secrets test).

**Test before the build** (6 worlds, 730 days, the players of the study): waiting wins sometimes and never always; a player who buys forecasts beats one who does not by more than the price; the days with nothing to do do not grow. A failure goes back to the Maintainer with numbers.

**Order of all five:** 1 Give up and prizes; 3 Startide; 4 Star side or dark side; 2 Blockade; 5 Old orders. Code starts on the joined round-3 repairs, not before. Fresh review of the first text, 2026-12-24: 5 MAJOR, all repaired here.
