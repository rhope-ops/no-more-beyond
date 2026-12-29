# The kill chain (firing solution, version 19)

The Maintainer, December 28, 2026: "let's make the KILL CHAIN something that the player clicks like 6 to 9 times. i love the idea of the window in the kill chain being like 1/3rd the circle and it gets smaller slowly and only really hits a diminish after the 6th strike. i want to see, feel, and hear just a rain of death on the enemy ship. maybe PERFECT SOLUTION? KILL CHAIN? also when having a PERFECT STRIKE the time to hover over the enemy is too low, give another 1/3rd of a second i think."

**Problem.** Today the window is a sixth of the ring or less, thin from the third click, and the line jumps between two locks. A hit is one volley, the same each time. The last hits pay less than the first.

**Designs.** (A) Only larger numbers in today's curve: the arc and the time do not match, and the line still jumps. (B) A line that really turns: speed and arc give the time. Chosen. (C) Hold the button and keep the line inside: no clicks, he wants 6 to 9.

**Rules (B).** One table by the number of hits, not of tries. A slip does not make the next one harder.

| Hit | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Arc, share of the ring | .333 | .333 | .32 | .31 | .30 | .29 | .20 | .1875 | .1875 |
| One turn of the line, s | 1.20 | 1.15 | 1.10 | 1.05 | 1.00 | .95 | .90 | .85 | .80 |
| Window, s = arc × turn | .40 | .38 | .35 | .33 | .30 | .28 | .18 | .16 | .15 |
| Middle to middle, s | .60 | .66 | .64 | .62 | .60 | .58 | .56 | .54 | .52 |

- The line never jumps and never turns back. The next window is measured from the middle of the last one, 18 % more or less, not from the click: who clicks a beat without looking runs out of step (12 of 60 blind chains at most reach the 9th). No window under .15 s, none sooner than .30 s after a click.
- A small ship falls with hit 6, a cruiser with 8, and so does a small one with 200 hull or more. A big ship takes 9, then it ends (`full`). It loses at most 30 % of its hull in one chain, and one part, and keeps just enough to fight. A shot that alone would have killed still kills at the end.
- What a hit pays, as a share: 1 each up to the 6th, 2 each from the 7th. So the last ones pay double. No other limit (`worth`, `less` go).
- Two slips in a row end it. From the 7th on, one does. Heat: 3 for each hit, and heat never ends a chain. Each other enemy gets .04 of a lock for each hit (.06 today).
- `TAKE.pick` .9 → 1.23 s. The first .3 s after the click, in which no click counts, lie in the ride there (.35 s), so nothing of it is lost.

**The rain (`lock-stage.js`).** Hits 1 and 2: the guns. From 3: the beams too, and they walk over the hull. From 5: missiles, several in the air at once, that land between the clicks. Between two clicks the light guns never stop (`lock-rain.js`). The hits walk along the hull from one end to the other, holes and fire stay, and the last one goes into the middle with all guns. The shake grows a little with each. Reduced motion: no shake. At most 16 tracers, 9 missiles and 12 wounds at a time, and only the first shot of a hit throws all its debris.

**Sound.** No tone that climbs, no high note, no crack of a rifle. Each hit: the lock slams (as today), the hull takes it, deeper and louder. The steel under load leans, but its tone stays. From 3 the beam, from 5 the missiles, under it the light guns in a roll. The last blow is heavy, then nearly still. Only sounds that are on the page.

**Marks.** `Perfect solution` where `Chain` stood. `Kill chain` once at the start, then only the number of hits, large, in the ring. The row of dots goes. No other line of text in the fight.

**Lesson.** The step uses the new names and the same table, turned 1.3 times slower. It ends with the last hit.

**What can go wrong.** The fair hand wins too often (measure: 30 fights for each fight and hand, before and after, chains in a fight, hits in a chain, wins). Too much light hides the ring. Picture time in a chain (runs `c` and a new `c2` with hit 8, the time written out). A click in the first window comes from the click that opened it (.12 s guard stays).

**Test.** The window of each hit = arc × turn, on the clock and on the screen. The line does not jump by more than its speed allows. 6, 8 and 9 hits end small, medium and big. One slip never ends it, two do. A fair hand reaches the 6th hit in at least 8 of 10 chains, the 9th in at most 4 of 10.

**Measured** (30 fights each, the average hand; before → after). A chain comes .8 to 1.3 times in a fight, with a small ship 1.9 times. It lasts 4.6 to 5.3 s and has 6 hits. Wins: one on one 100 → 100 %, three 77 → 80, five 40 → 50, a battle line 77 → 73, three with a small ship 80 → 73. A good hand wins 97 to 100 % before and after. The average hand gets the 6th hit in 81 of 100 chains, the 9th in 16. Not proved: the picture time on a laptop.
