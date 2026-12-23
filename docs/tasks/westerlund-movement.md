# Plan: a fight in three dimensions (ordered by the Maintainer, 2026-12-23)

Paths are in `previews/westerlund/`. Rules of cover: `westerlund-hazards.md`. **[M]** measured from the code today, **[S]** sample.

**Problem.** Rocks lie up to 200 m above or below the plane, ships stay on y = 0. So a rock is only a wall to walk round. A cruiser is 600 m long but only 60 to 110 m high [M]: over or under is the short way, and nobody can take it. Every ship pushes 4.3 m/s2 [M], so no faction is faster than another.

**Designs for the rules.** (1) Height is a number beside the place: `S.y`, `S.vy`; `S.at` stays [x, z]; a goal is [x, z, y]. All old callers and tests stay. (2) Every place becomes [x, y, z]: cleaner, but it changes all callers and the text of tests that other sessions use. (3) Three fixed layers: easy to read, but no real line of sight. **Choice: 1.**

**Designs for the order (few clicks, the hex plane stays).** (a) *Named moves*: Hide, Step out, Over, Under; the rules find the place and the height: one click. (b) *Hex, then height*: a click on a hex is the goal, and each press of Up or Down changes its height by 100 m; a stalk joins the goal to its hex. (c) A free 3D handle: exact, but slow, and hard without a mouse. **Choice: a and b.** The chart becomes an angled hex plane with stalks from each ship and rock.

**Rules.** New file `field-move.js` (pure); `battle.js` is not changed.
- *Hull against rock*: distance from each ball to the axis of the hull (closed form), not three points. The three points are 330 m apart and miss a ball of 125 m [M]. The pilot brakes when the way to stop ends in a rock; the hard stop stays as the last guard.
- *Way*: straight if free, else over, under or round with one point between. `spotFor` searches in space, the shortest way first, and stops early.
- *Hard burn* (`go { hard }`): thrust x k. Law: jet power = thrust x exhaust speed / 2, so more thrust from the same drive needs more propellant and more power. Here propellant x k^1.5, power and heat x k^.5 [S]. k: what the weakest kind on board can bear and still work, .3 of `KINDS.g` in crew.js [S] (person 1.5 g, xenohuman and cybernetic 2.1, Reach 2.7), at most 6 [S]. The Congress, robots and the Reach reach about 26 m/s2, a human crew 15. The Reach and the Congress carry tanks where others have beds and air: 2.5 x propellant [S].
- *Turn rate*: the thrust swings to a new direction; a hard burn starts when it points there: angle / (10 x `fit.turn`) [S].
- *It betrays you*: a burn heats the rocks near the ship (`signs()`), more with k.
- *Slugs*: the miss is measured in space. A slug forgives 30 m. In 2 s a human crew moves 29 m, the Reach 53 m: only a ship without human limits outruns slugs at 13 km. That comes from the laws, not from a bonus.
- *The ring*: a flat sheet at one height. Light left = e^(-tau / sin angle) (law). Under 5% nobody sees through it; between, a laser is weaker; slugs in flight pass. *Wreck*: a body of thin steel: it hides, and slugs in flight pass.
- *Captain* (both sides, also auto battle): the same search in space; it ducks while its guns load and comes out when they are ready.

**Places.** l1 and a1 get height. New place r1: the ring, wrecks, a ship of the Reach. c1 and the yard places stay flat: no cover, so height gives nothing.

**What can go wrong.** Win rates move (tune `mass` of l1, a1, r1 only; goals: auto 25 to 30%, by hand about 75%) · both sides hide for ever (`LONG` and `gives` end it; count the turns) · the search is slow (limit 10 ms for one plan) · height is unreadable (stalks, one number) · other sessions change `battle.js` (only the subclass uses it).

**Tests** (`move.test.mjs`): way = a t2 / 2 up and down · 200 seeds with random orders: hull never in a rock (check by dense points, not by the code under test) · same ship, same enemy orders, 60 seeds: with height and cover it loses at least 30% fewer parts and takes fewer hits than flat and than in the open · the enemy goes over or under a rock in at least a third of the fights in l1 and a1, seen in the log · a hidden height does not change the plan of the other side · Reach and Congress accelerate more than any human crew · the ring hides from above and not from the same side · energy book closes with hard burns · all present tests unchanged. Page: browser run with mouse and keys, no error, no new memory for each frame, pictures in `stills/new/`.

**Order.** 1 rules and tests · 2 captain and win rates · 3 chart and orders · 4 film · 5 place r1.

## After the review (12 findings, 8 MAJOR, all accepted; this part wins)

1. *Slugs* need 1.6 s for 13 km: a human crew moves 19 m, the Reach 34 m. So only the Reach and the Congress outrun them there. The page offers a hard burn only in places with cover.
2. *Turn rate* moves only the extra thrust; the usual push works at once, as before. Bells stand at both ends, so to brake needs no turn. Ships without human limits turn three times as fast [S]. *Cruise* limit x k.
3. *Guards*: a turn or a roll cannot put the hull in a rock, nor can the 3 km rule. The hull is a box from its parts, not a line. The pilot keeps propellant to brake.
4. *Auto battle*: one function for cover, used by `captain()` and by `autoOrders()`. *a1*: the good plan uses cover too.
5. *Heat signs* are looked for on the whole rock, also above and below.
6. *Height* goes with each remembered or guessed place ([x, z, y]); nobody reads the live height of a ship that is not seen.
7. *Tests* also ask for the damage that the ship deals, and compare the enemy with and without height.
8. *Ring*: at flat angles it is a wall for sight and light. Grains at 100 m/s have 5 kJ/kg, so a dive costs nothing. *Wreck*: hides, and slugs in flight pass; that a laser cuts it open is not built.

## State, 2026-12-23

Built: `field-move.js` (hull, way, search, hard burn), `field-ring.js` (picture of the ring), changes in `field.js`, `field-battle.js`, `field-data.js`, `sight.js`, `play-choice.js`, `show-field*.js`; tests in `move.test.mjs`. `battle.js` is not changed. Keys: H hide, O over, U under, Page Up and Page Down (or the wheel on the chart) height, R hard burn; a click on a hex is the goal.
- *Round rocks do not hide a 600 m ship*, so l1 and a1 have long rocks (`ridge()`). A Union ship against a stronger Jovian ship between two long rocks: `move.test.mjs` prints the numbers for 60 fights.
- *Win rates* (by hand / auto): l1 63 to 71% / 28 to 46%, a1 83 to 90% / 17 to 23%, c2 (the ring) 81 to 96% / about 31%. They are not all at the goal, and small changes of `mass` move them much.
- *Code review*: 4 MAJOR, 6 MINOR, all worked in; these repairs have no fresh review yet. The search for one plan takes up to 93 ms in c2 (the plan said 10 ms).
- *Not built:* a laser that cuts a wreck open; weapons of the ring; pieces of a broken ship as cover. *Not measured:* frames on a graphics card, a person who plays.

## Second round, 2026-12-23 (order of the coordinator)

- *The enemy comes out only when its estimate says so* (`worth()`): it compares the seconds until each shield is full, else it waits behind the rock until shield, guns and heat are ready, 3 turns at most. a1, 12 fights, damage that the enemy takes: 2.6 by habit, 2.2 with the estimate, 2.6 to 3.3 without height. Without height nobody wins there. In a1 the enemy still does almost no damage: that is the balance, not the height.
- *A wreck can be cut* (order `cut`): laser and heat lance melt its neck, then the halves part at 12 m/s. Energy by the law, about 80 s with one laser at 1.5 km. The enemy does it too. *A large piece of a broken ship* (3% of its mass or more) hides like a wreck (`loose()`).
- *All in couches* (order `couches`, table `COUCH`): 10 s with twice the g, manned guns and repairs wait, people can get hurt, then 30 s rest. The form is proposed to the crew session.
- *Plan of the enemy*: 95% under 2.2 ms, at most 20 ms; in the browser with a processor 4 times slower 2.5 to 7 ms for six plans of the start of c2.
- Not tested in the page: a piece that breaks off in a real fight.
- *Second code review* (2 MAJOR, 5 MINOR): all repaired. A search for a place is one pass with a limit (`MOVE.looks`): Hide takes at most 49 ms here, 112 to 257 before. The limit costs something in a1: from 60 places by chance the ship finds no cover in 40, without the limit in 24. A ship keeps propellant to brake, and the page shows what a move costs. l1 has a new mass (1.4): by hand 19, auto 9 of 24. The tests are in three files that run side by side: `move`, `move-cover`, `move-enemy`.
- *Third code review* (3 MAJOR, 6 MINOR): all repaired. A piece of a ship goes with that ship, as in the picture: it hides the ship and does not stop it. The enemy asks its estimate each time before it leaves cover. Couches also stop the launchers, and last until a hard burn has ended.
