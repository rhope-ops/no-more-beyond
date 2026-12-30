# Plan: a calm flight through a larger space (first order of the Union)

**Problem.** The Administrator played it (2026-12-28, 12:25 PM): "flying to destinations on the hex happens too fast with lots of rock popin and text triggering constantly because of the speed the ship moves at. then it's weird pauses and clunky boxes"; "the hex grid is simply too small; not the hexes themselves but ringed gas giant should have much more space around it filled with places to explore and visit". 12:34 PM: "I like the idea of zoom naturally affecting speed. I want to be able to zoom all the way in and watch ship gracefully chart across the cosmos through dust and twilight."
**Measured today** (6 seeds, relay to Relay Twelve): 17 to 21 s for 13 hours of the clock, 2.3 hexes in a second while the eye sits at the hull, a new line every 2.0 s, up to 3 short stops.

| Design | For | Against |
|---|---|---|
| A. The same way, only slower | One number | Minutes of nothing between dots. The map stays small |
| **B. Zoom and the nearest thing set the speed; more places; one voice** | One curve cures speed, pops and pauses. Empty space is short by itself | More to tune; a longer first way |
| C. Fold from group to group | No empty way | Folding is a fight tool with a price; the space becomes a menu |

**Choice: B, in two steps that he can judge one by one.** 1 unit = 1,000 km, D = distance of the eye, d = distance to the nearest thing that he knows.

**Step 1, the flight** (rules in one pure file `map-flight.js`, used by the page and by the tests).
1. **Time.** Units per second on the screen = the least of 0.8 + 0.17 D, 0.28 x max(d, D / 2) + 0.3, and 22. The clock is that speed divided by the top speed of the ship at that moment, so start and stop look like start and stop. It changes softly in about 1 s. At rest, "Wait" runs 3 minutes in a second. d counts the goal, places, known ships, moons and the relay; never the small rocks and never what he has not found.
2. **Eye.** After a click it glides behind the ship, D from 9 to 60 by d. A hand on the wheel takes over: all the way in the ship flies slowly and he watches, far out time runs fast.
3. **A surprise slows time at every zoom.** The first cold dot of a hidden ship: to a tenth for 5 s. When a ship comes for him: at most 0.1 minute in a second until he gives an order. Nothing else slows or stops.
4. **Nothing pops or jumps.** Everything that moves is drawn between two minutes of the clock, not only the own ship, and a stop finishes its minute. Places stand on the chart at their true place from 38 units; a bearing without a place is a short mark round the ship, no dot that flies along. All fades take 1.5 s, and things that make room for each other glide. Models of places are shared, made ready while the page loads, and thrown away when they go.
5. **One voice.** Everything goes into "What happened". The screen has one line at a time, long enough to read: danger at once, then answers to his orders and his goal, small talk only after 25 quiet seconds. A new contact gets a name on the map and no line.
6. **No boxes.** The chosen thing shows its name, one or two facts and its choices as plain words beside it, without frame or ground; the bar at the foot too.
7. **The near view is worth watching.** Dust round the hull that glows toward the star and goes dark in the shadow of the giant, with a warm edge between them; light on the hull follows that shadow; ring rocks grow over 5 s and drift slowly; the eye moves a little by itself when no hand is on it.

**Step 2, the space** (data in `union-space.js`).
8. The map gets its own entry `MAPS.union` with 56 hexes to each side (2.6 times the area); `MAPS.fine`, its page and its tests stay. The texture of marked hexes, edge fade, zoom limits, motes and moons take their size from it. Two moons move out.
9. About 34 spots, so that every open hex has one within 90 units: ring stations, moons, wrecks, two lanes with liners and freighters, dust, prospectors' rocks, beacons, and one quiet place where every call comes back nine seconds late. Five or six templates in other sizes, turns and groups; the seed moves them and picks who is home. The first way passes four or five of them.
10. A place has one or two choices that take minutes and give money, metal, a warning about the ship at the wreck, or a story. What they give is kept apart from the wreck and the order (`side`), has its own line in the pay, no stars, and a cap of 15,000 credits.
11. Saves get version 2: a save on the first way starts at the relay again and clears the work at the wreck; one near the wreck goes on with the new places.

**What stays.** Sensors, hunters, hiding, the wreck, the fight, the visitor, "Skip ahead". Not touched: the page and rules of the new game, the firing solution.
**What can go wrong.** The first way takes about 70 s in place of 18; "Skip ahead" and the zoom are the way out. The laptop: at most 3 draws for a place. The browser test on GitHub uses 19.5 of 20 minutes; it flies with "Skip ahead". Old tests change only where the number is the map itself, and the commit names them.
**Test** (on `map-flight.js` itself, 60 pictures a second, 40 seeds and 200 ways between any two hexes): first way 55 to 90 s; something worth a look every 8 to 15 s; longest empty stretch 20 s; a hop at the wreck at most 15 s; no thing is drawn faster than it flies, no opacity changes faster than 1.5 s; no line before the last could be read; after "it comes for you" at least 60 s before a fight without an order. On GitHub: the longest picture when a place first shows, and films, looked at against his words.
**Review:** a fresh reviewer (2026-12-28) found 11 MAJOR gaps and 1 MINOR in the first text. All are worked in; the number of hexes is a middle way (they said 47, the first text 64).
