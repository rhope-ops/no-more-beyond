# Plan: a small shield for the first ship (ordered by the Administrator, 2026-12-23)

Paths are in `previews/westerlund/`. The Administrator's words: "The player learns shields from the first mission, and one mistake is not the end."

**Problem.** The first ship has one laser and no shield. There are two models of it: the craft of the first mission (`craft4` in `campaign-nmb.js`, 11 m, one seat) and the start ship of the builder and of its fight (`START` in `show-panels-build.js`, 168 m, 4 people). Assumption (confidence medium): the order means both, because it names the builder, the mission film and the single-pilot craft. In the fight film `craft4` has a shield of light already, but no emitter.

**Goals (the Administrator's, not changed).** Auto wins 25 to 30%, a good plan by hand about 75%. No line, limit or seed of a test changes.

**Designs.**
1. *Use the part "Shield emitter" (200 MJ, 60 t, 12 MW).* No new part. But it is the full shield of a gunboat: it is not small, and the first upgrade is gone.
2. *A new part "Small shield"* in `parts.js`: 80 MJ, cools 6 MW, 25 t, uses 6 MW, makes 4 MW of heat, 14,000 credits, tier complex. Full after three slugs of the first enemy, then off for about 8 s, the time that the missions name already. It has no larger form, so the player replaces it with the emitter later.
3. *Only a value on the ship (extra hit points).* It has no power, no heat and no place, so the builder cannot show it. Refused: the order asks for a real module.

**Choice: 2,** with two changes after the plan review (5 MAJOR, 3 MINOR, all accepted). `battle.js` does not change.

**What the review changed.**
- *One mistake must not be the end.* With the first enemy of the plan the shield came back in 12% of the auto fights in which it had failed: the enemy aimed at the reactor, and the next slug won. Now the first enemy (`RAIDER`) aims at the drives, because it wants to stop a freighter. When it failed in an auto fight, the shield now comes back in about a quarter of the cases (code review: 765 of 2,953). By hand such a fight is won before it comes back.
- *8 seconds must be true.* An overload burns out 12% of the coils, so 6 MW gave 10 s. The part cools 7.4 MW, a test measures the seconds in a fight, and the builder counts the lost coils for every shield (the emitter shows 12 s now, not 10).
- *No knife edge.* From a mass of .208 to .210 the numbers of yard1 stay the same. Outside they still step (.207: auto 45%, .211: 19%), because one slug more or less decides. A wider flat part was not found.
- *Text where a person sees it.* The film says the two sentences. `training.js` has them too, for the later screen.

**Built.** `parts.js` (80 MJ, cools 7.4 MW, 25 t, uses 6 MW, makes 4 MW of heat, 14,000 credits), builder (lists, shape, start ship: right side of section 10), `craft4` (one black disc on each side behind the seat), film "One Seat" (a piece of ice hits the shield at second 24.6), mission 1, `field-data.js`.

**Measured, light model, three sets of seeds, 400 fights each (yard1) and 300 each (yard2; before: two sets of 400):**

| Place | Before: auto, hand, escape | After: auto, hand, escape |
|---|---|---|
| yard1 | 27 and 33%, 100%, 47% | 27, 29, 21% (mean 26), 78 to 81%, 60% |
| yard2 | 18 and 16%, 76 and 78%, 60% | 27, 25, 23% (mean 25), 75 to 81%, 57% |

**Why auto in yard2 was at 15 to 18%.** The start was near, at 16 km. There the result by hand falls from 98% to 77% between a mass of .375 and .388, and auto falls from 30% to 17%. So the mass that gave the hand goal gave auto too little. At 20.5 km more slugs miss, and at a mass of .37 both goals hold.

**What the numbers do not say (code review, 2 MAJOR).** The captain that plays "by hand" in all places takes its own shield down to cool it. In yard1 each fight that it loses has that order. A player who keeps the shield up and fires at the guns wins all 200 of 200, and 60 of 60 in yard2. So "about 75%" is true for this captain, not for a careful person. It was so before, in every count of this file.

**A choice for the Administrator, not built.** yard1 at `mass` .184, start at 37,000 m, `vary` .25, `jump` [16, 2]: auto 22 to 26%, the captain 95 to 97%, a player who keeps the shield up 95 to 97%, and the shield comes back in 96% of the fights in which it failed. It is nearer to "one mistake is not the end", and further from the goal of 75%. No enemy was found (about 60 tries) that gives both.

**After the new `exu-P-role5` (two inner guns).** The numbers of yard2 above are for the old ship. Now: `mass` .394, start 27.2 km, `vary` .4, enemy style of yard1 with `leaves` .9; auto 31%, hand 81%, escape 50% (four sets of 300). The first game always starts at exactly 27.2 km: auto 31%, hand 76%, escape 69% (two sets of 200). The shield of the player fails in 99% of the auto fights and comes back in 84% of those. Two values failed in review: at 24 km and .398, .25% more enemy arms cost 21 points by hand; at 30 km the first game had no escape at all. An edge is still there: at .396 the result by hand is about 78%, at .400 about 58%. As before, the captain loses only because it takes its own shield down: a player who keeps it up wins more than 99%. yard1 did not change.

**Open.** `craft5` and `craft6` use a shield in later missions and still show no emitter.
