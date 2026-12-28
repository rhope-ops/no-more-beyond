# A ship has an inside, and what you see is what it can still do (plan, December 28)

**Problem.** The Maintainer after a play test: "when i cut open a ship it looks hollow, which makes no sense, and ships seem to survive horrendous damage, which also makes no sense."
- Hollow: a hole or a cut only throws hull pixels away. Behind it is the back of the far wall.
- Survives: test players, 16 fights each. 13 to 56 % of the enemies live on for 4 to 7 s with three of four parts gone, guns and engines gone, two strikes through the middle, or under 12 % of the hull. And every hit draws a hole of the same size, whatever it took from the hull.

## 1. The inside
- (A) Real decks and walls as triangles: thousands for each ship, and a cut would need new ones at the cut face. (B) The cut face drawn by the hull shader. **Chosen.** (C) A picture on the back wall: flat, and it slides when the eye moves.
- How B works. A back face that is seen through a hole knows the eye (`uEye`, in metres of the ship). The shader takes the line from the eye to that pixel and asks with plain geometry where it leaves the parts that are gone (the 16 balls of `uHit`, the 4 planes of `uCut`). There the solid ship begins, and that point is drawn: decks, frames and bulkheads as cut metal, and between them rooms that go on inward to the next wall (three planes for each pixel), with pipes, a few lamps, and fire near a fresh hole.
- What lies there comes from the ship itself: `A.u.mods` and `A.u.marks` (reactor, mind core or bridge, tanks, magazines). Up to 8 bodies (`uMod`: place, radius, kind). A cut through the reactor shows the reactor.
- 0 triangles. Cost only in pixels behind a hole. Both sides of a cut and the pieces that fly off use the same numbers, so they fit.
- Gas and small pieces come out of a fresh hole for 2 s, from the pools that are there now.
- Risk: walls inside the hull that face the eye are still drawn as hull. Risk: rooms smaller than a pixel flicker, so they fade to their mean first.

## 2. What you see and what it can do
- (A) More harm for each hit: shorter fights, and the picture still lies. (B) Rules for the end, and holes as large as the harm. **Chosen.** (C) A full model of rooms and systems: too much for this test.
- A hole has the size of what the hit took: radius goes with the root of (hull lost / whole hull). A big ship gets small holes from the same guns.
- An enemy ends when: its hull is under 10 %; or a second strike goes through its middle (sensors, radiators: there lie reactor and mind core), on a big ship the third; or three of its four parts are gone.
- Guns and engines gone: it is adrift. Dark, it turns slowly and fires no more. It counts as beaten and does not blow up.
- Engines gone: it stops to swing, to charge and to dodge, and only drifts. Guns gone: that point does not fire (as now).
- One chain still does not end a big ship: the strikes of one chain count once for its middle.
- The own ship keeps its rules. The practice ship of the lesson never ends by these rules.
- Balance: if a fight gets more than 15 % shorter, enemies get more shield, not more hull.

## After the fresh review (these lines win over the ones above)
1. **One function ends a ship:** `ends(s, how)`. All marks of a dead ship are set there (gone, lock, flare, target, `me.ref`, end of the fight). An adrift ship is `gone` and `adrift`.
2. **No end rule works at the shot that opens a chain, or in it.** `unchain()` asks once, and only for ships that are not big (under 200 hull). In one chain a big ship loses one part at most, and it is never the end of it.
3. **Adrift on a big ship** needs guns, engines and less than 40 % of the hull. Otherwise "guns, then engines" is the best plan in every fight.
4. **More shield does not make fights longer,** because a perfect strike takes the whole shield. The lever is: a perfect strike into a full shield breaks no part. Limits: at most 15 % shorter, at most 10 % fewer chains.
5. **An adrift ship has no death scene:** no blast, no drag of time. It is dark, without shield, thrusters and lamps, and turns slowly.
6. **A hole is not a ball.** Its edge is noise of up to 40 % of the radius. The search uses the same text as the hole itself (`torn()`, `cuts()`): 12 steps along the line, then 3 halvings. So balls that touch, balls apart and a ball beside a cut all work.
7. **The eye** comes from the vertex shader: `(inverse(modelViewMatrix) * vec4(0,0,0,1)).xyz`, flat.
8. The depth pass and the hull use one text for the edge.
9. A ship without engines keeps its pause but gets no new way. `mend()` takes back everything.
10. `landed` and `strike` say how much of the hull they took (`lost`), and every hole goes through `hole()`. The bodies come by kind: reactor and bridge first, none twice.

## An explosion stays where the ship died
The rules told a wreck to fly away over 14 s, and the blast hangs on the ship. Now `Way.rest(t)` holds the ship in its place in the fight (what is left of its speed is gone after .35 s), and the stage fixes the middle of the blast at the break. Small blasts keep the place where they began. The pieces fly out of it.

## Chain, strip, dodge (the Maintainer, 3:02 PM)
- **Ready means: click now.** The chain begins with the click itself: no picking, no ride. The gold arrows and the word "Chain" are on the strip only while a click starts it. So that a hand can answer, time all but stops there for up to .5 s. The first lock runs at once.
- **The strip is always in the lock,** at one place for the whole pass. It fills with (solution / .8) x (guns that come together / guns that reach). So all five reasons why it was missing look the same: not solved, not all guns in this pass, a gun still loads, fewer than two guns reach, too hot. A click on the dark strip is an ordinary hit.
- **Ships from 400 m on do not roll.** Their dodge is a heave: a short wait, thrusters on one side, a push out of the line of fire along their thin axis, a lean of 4 degrees, slow return. Their shot leaves late and passes where the ship was. The broadside comes with A and D, or the pilot turns the loaded side to them after the dodge.
- **Their shot** has one source for both marks: `incoming()`.

## Tests
- `/tmp/alive.mjs` becomes `lock-robot.mjs alive`: share of ships that live on with such damage, before and after. Target: 0 % after 1 s.
- Length of the fights and wins for four hands in four fights, before and after.
- Unit tests for each way to end, for adrift, for the size of a hole. The text of the new shader against the text of the hole in the hull, so that both end at the same edge.
- Real pictures: a cut close up, a hole close up, the dying ship, before and after. Milliseconds with the inside on and off, 20 draws each.

## As built (2026-12-28)
- `unchain()` judges big ships too: what broke before the chain and in it count together, so that no ship lives on with such damage. One chain still takes at most 30 % of a big hull and one part.
- A perfect strike into a full shield still breaks a part. The lever for the length of a fight is more hull.
- Repairs after the review of the code: the scene stays at a ship that breaks up at the end of a chain. A ship that only goes dark has no blast to hear. A shot that was dodged is heard when it passes. The strip shines when all guns that reach come together. Nothing says "Chain" in a pause. A ship that the lesson mends flies back to its place.

## After the first real pictures (2026-12-28)

- The holes of the own ship looked empty. Two causes, both measured with the real triangles of the ship: the ball of a hit was larger than the ship is thick, so it tore both sides and stars shone through; and the hull is built of shells, one in the other, so behind the first plate came the plain front of the next one.
- A wound now has a floor (`dent`, lock-solid.js): it is flat on the side that points into the ship. The hull, its depth and the small ship at the bottom use the same text.
- Each plate that the open sky does not reach is drawn as the inside. Which places those are comes from the volume that the hull already has for its shade, filled once from the border (`filled`, 15 to 30 ms for each kind of ship).
- A cut is less ragged (4 plates, not 9), so that its decks are straight lines, and cut metal is dark. The glow of a cut goes by the size of the ship: a small ship glowed all over.
- The inside is drawn only on a ship that is open somewhere. When pictures take too long, the search for the edge of a hole stops first (`deep` in lock-pace.js), and the rooms are painted on the plate behind the hole.
- Version 17: a whole ship has a skin without the inside, and the one with it comes with the first hole (`Wear.show`). In the test browser the inside had cost a fifth of the picture on ships that nothing had hit. Both skins are drawn once while the stage gets ready.
- Version 17: a hit leaves one clear opening, not a lace of embers. Its edge is half as ragged, the metal glows in a narrow band and cools, and what lies deep in the hole is dark, with its lamps.
