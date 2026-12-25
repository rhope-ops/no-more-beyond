# Signs of life near the player; the war comes to the player (row 23, 2026-12-24)

**Problem.** Measured on `c3ad0eb7`, seeds 1 to 4, three streams of the bot each, 60 days (one hour of play):

| Per hour | Today |
|---|---|
| Questions on the way (contacts) | 2 to 4, of 1 to 3 kinds, most often 2 |
| Of them about the war | 0, while 5 to 22 battles and 15 to 33 raid days ran, most of them in the star system of the player |
| Own fights that the player can choose | 0 |
| Forced fights | 0 (3 fights in 12 plays; each began with the word "refuse" or "shoot" of the bot) |
| `life`, ms for a day | 1.0 to 1.2 |

So the number of stops is fine. What is missing: other kinds, the war, and a fight that one can choose.

**Designs.**
A. *Lines only*: `clear.js` tells what the view has already. Simple, but the view has no battle and no raid, and nothing can be done about a line.
B. *A small book of signs* (`signs.js`): `game-life.js` hears the true events of the world (`fight.end`, `raid`, `ship.lost`, `crime`, `visit`, `place.taken`, ships that come home with damage) and writes who, where and when. What moves (a fleet with this port as its goal, a convoy, people in a pod, a rival) is read from the world when the player looks. The page shows it through what it draws today: the lines of the sensors, "What needs you", and the question with its choices.
C. *The world steers to the player* (fleets and pirates are sent). Refused: it is invented, it changes the worlds, and it punishes.

**Choice: B.** No new order and no new system, so each control exists already.

- **What the player may know.** A fight is seen in the whole star system, later with the distance: 0 days in the same field, up to 4 across the system. From afar only that there was a fight. Who fought: when the player listens, or at a port of one of the two sides. A port tells of a fleet only what its own staff saw (`game-war.js`): the place, the day, the count, and the next place if they saw it. No next place: no goal and no day.
- **The war comes in steps**: a far fight, then ships with damage in the port, then a warning with the days, then the raid over the port.
- **A question at a dock**, at most one in 7 days and one time for each sign: go there (days and nevenite are shown), listen for a day, fly out to an enemy that the port sees, or leave it. "Leave it" is always there, always works and costs nothing.
- **To sell news**: who listens or goes there gets a true piece of news (`news.new`) and sells it with the buttons that exist. It is small: a tenth of a usual one (a quarter gave 11 % more income).

**What can go wrong.** A wall of windows (limit: 1 question at a dock in 7 days). Money from nothing (news is paid by the purse of a faction, one time). A leak (a test looks at each text and each field). The worlds change (no dice; a test compares a parked world with the module and without its new part). Time (each ear is short; a list of at most 24).

**Tests, limits written before the code** (`signs.test.mjs`)
1. Seeds 1 to 4, 60 days, bot: at least 3 signs or meetings that ask, of at least 3 kinds, in each world.
2. At least 1 fight offered in each world, and "leave it" ends it without a fight, a day or a credit.
3. At most 1 forced fight. A careful player (leaves each sign) has the same money and the same goods as without signs, at most 10 % apart.
4. At most 0.2 ms more for a day, of which the ears of `life` are measured by the clock of the core.
5. Each sign names a thing that the world has (event or ship), never a day before it can be known.
6. A parked player: after 60 days all parts of the world except `life` are equal with and without signs.
7. An old save opens, and a save in the middle of a question gives the same question.

**After** (same bot, 12 plays free and 12 careful): 4 to 10 things that ask, of 3 to 6 kinds, in each play; a fight on offer in each of the four worlds, but in 18 of the 24 plays, not in all; at most 1 forced fight, in 1 play (the bot met a pirate and could not run); the careful player has the same money to the credit; who listens to all and sells it gets 3.5 % more over 12 plays; the new work takes about 0.05 to 0.2 ms a day (0.2 on a computer with other work). One danger question in five or so has "Turn towards them" in place of "Fly around" (only where to hide is as safe).

**Later**: a way that begins with `contact.aside` takes no nevenite from the player's other ships, so a sign offers "Fly there" only when no other own ship is with the player.
