# Plan: ships that move live at the pier, gear that takes hold of them, and live repairs (2026-12-28)

**Problem.** The Maintainer on the page: "still choppy, rough, not fluid. like 2 fps which is strange? my ship fell in ugly and docked ugly with the umbilicals come out looking ugly too. polsih pass on this". Cause: a sheet held a new view of the ship for every 3.4 degrees of its turn, so its picture changed 3 to 5 times a second. The arrival was the departure played backward. The gear was one group of bars that slid 74 m.

**Outcome.** What moves is drawn live, with a new picture for each frame of the screen. Your ship comes in calmly, bow first, stops beside the berth, slides in slowly, touches and settles; then gangway, two arms and hoses take hold of it in order. Done = browser run with 0 errors, 14 pictures in a row that a fresh critic accepts against his words, time per picture measured. His laptop stays unproven until he says so.

**Designs.** A: more stored views, or films: hours of drawing, fixed damage, no use for the game. B: the whole station live: far under 60 on his laptop. **C (chosen):** the station stays the stored picture; one see-through canvas over it draws only what moves, with the same camera, lamps, hulls and tone curve. His laptop drew 22 simple ships at 60, and under 4 full ones.

**How C works** (`guild-live.js`; a fresh review of the plan found 14 faults, worked in below)
- *What covers what.* The drawing run stores the depth of the empty station: 16 bits, logarithmic, in the red and green of a PNG of 1920x1080 (no samples, nearest value, no color conversion). The canvas writes it into its own depth first. The canvas stands under the stored ships that lie nearer.
- *Light that adds* (plumes, glows) must not cover: colour with alpha 0. Own shaders get the tone curve and the color space at their end.
- *Light on the station.* From the stored depth each point has its place; engine, thrusters and dock light add light there, and the edge next to the hull gets darker. The sun stands on the street side, so a true shadow falls into the dark: none is faked.
- *Ships at rest* are stored cut-outs. The canvas comes softly over them and goes softly from them, so nothing blinks. Only the box that changes is drawn.
- *Hulls* are built one at a time, only while nothing moves, first the one that moves next; the waiting clock stands still for up to 7 s for one that is late. Your ship is a hull that can break, so it is never merged; its simple form is a define of its own material. The first departure is at minute 27, not in the first seconds.
- *Speed.* Before the first flight your ship is drawn hidden and timed: over 9 ms the simple hull, then fewer points. In flight: 24 pictures with a middle over 21 ms give fewer points; if that does not help, it goes back. The hull changes only at rest.
- *Not possible* (no WebGL 2, less motion wanted, context lost, hull not ready): the soft change of the picture as before.

**The way** (`guild-ways.js`, pure). In 21.5 s: one curve out of the dark at the right, speed only falls, the turn has no speed and no push at both ends; it stops 62 m beside its place, slides in, touches, gives in half a meter, settles. Engine out before the pier. The thrusters follow from the numbers of the way. Out 13 s: hoses first, sideways, turn, burn. No two visitors move at the same time (times of `guild-data.js`).

**The gear** (`moor-gear.js`): one size at each berth. A gangway of three boxes with a soft collar; two arms with shoulder, elbow, wrist and a clamp of three fingers; two hanging hoses each; lamps from amber to green; a little vapor. The same code draws the live page and the stored pictures, so all pictures of berths and yard are drawn again. Empty berths show it folded.

**Repairs** in the same way: stored picture of the place without your ship, its depth, the live ship with its real holes, `yard-crew.js`. 20 s for each place, a click shows the next. The new plates are the triangles of the hull that the hole took away (`yard-plates.js`): a crane pulls the torn metal out, a rack brings the plates, two people carry each one, and at the end the hull itself takes over. The films and their tool are gone.

**What can go wrong.** The live ship looks pasted on: compared with the stored one at rest, full and simple hull apart, mean and 95th percentile. Building a hull stops the page for about a second: measured in the run. Thin railings: up to one point of edge.

**Test.** `guild-ways.test.mjs` (no jump in place, turn or bank; speed; pier; gear only at rest), `guild-port.test.mjs`, `yard-work.test.mjs`, `tests/westerlund_guild_live_visual_e2e.py` (pictures, comparison, times), fresh code review, fresh critic with his words.
