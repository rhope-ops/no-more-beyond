# Plan: a small shield for the first ship (ordered by the Maintainer, 2026-12-23)

Paths are in `previews/westerlund/`. The Maintainer's words: "The player learns shields from the first mission, and one mistake is not the end."

**Problem.** The first ship has one laser and no shield. There are two models of it: the craft of the first mission (`craft4` in `campaign-nmb.js`, 11 m, one seat) and the start ship of the builder and of its fight (`START` in `show-panels-build.js`, 168 m, 4 people). Assumption (confidence medium): the order means both, because it names the builder, the mission film and the single-pilot craft. In the fight film `craft4` has a shield of light already, but no emitter.

**Goals (the Maintainer's, not changed).** Auto wins 25 to 30%, a good plan by hand about 75%. No line, limit or seed of a test changes.

**Designs.**
1. *Use the part "Shield emitter" (200 MJ, 60 t, 12 MW).* No new part. But it is the full shield of a gunboat: it is not small, and the first upgrade is gone.
2. *A new part "Small shield"* in `parts.js`: 80 MJ, cools 6 MW, 25 t, uses 6 MW, makes 4 MW of heat, 14,000 credits, tier complex. Full after three slugs of the first enemy, then off for about 8 s, the time that the missions name already. It has no larger form, so the player replaces it with the emitter later.
3. *Only a value on the ship (extra hit points).* It has no power, no heat and no place, so the builder cannot show it. Refused: the order asks for a real module.

**Choice: 2.** One line in `parts.js` feeds the builder, the fight and the forecast. `battle.js` does not change.

**Work.**
- *Builder:* the part in `MODS` and in the tray and bay lists, a shape (a disc about half as wide as the emitter), and in `START` at section 9, right under the frame, so the places of the two demonstrations stay free. The text of "Second Shift" names it.
- *Craft:* one emitter disc of about 0.5 m on the back of `craft4`, clear of the two grips of the launch clamp.
- *Film "One Seat":* in the near shot after the launch a flake of ice hits the shield, which shows for about one second, with the bubble shader that the file has already, and two short sentences. No light and no new draw call in the rest of the film.
- *Mission 1* (`training.js`): the step "Fly round the carrier" gets the same two sentences: "Your small shield stops the first hits. When it is full, it is off for 8 seconds."
- *First enemy* (`yard1`): `mass` .025 to .1725, start at 18,500 m, `vary` .3, `jump` [22, 3].
- *Large ship* (`yard2`, part 3 of the order): `mass` .388 to .37, start at 20,500 m, `jump` [24.5, 3].

**Measured in a copy, light model, 400 fights for each set of seeds (yard1), 120 to 200 (yard2):**

| Place | Before: auto, hand, escape | After: auto, hand, escape |
|---|---|---|
| yard1 | 27 to 33%, 100%, 47% | 24 to 27%, 81 to 82%, 40% |
| yard2 | 16 to 18%, 76 to 78%, 60% | 20 to 32%, 77 to 89%, about 50% |

**What can go wrong.** Auto in yard1 has steps: at a mass of .1720 it is about 36%, at .1728 about 14%, because one more slug before the laser is through decides. So the number holds for this ship and enemy only, and each change of a rule asks for a new count · the player changes the ship before the fight, so the odds of the choice screen count, not this table · the emitter touches the clamp in the film (look at the picture) · the part list of another file misses the new part (all tests that read `parts.js` run).

**Test.** New: the start ship has a small shield that uses power, makes heat, stops the first slug and comes back after it was full; yard1 and yard2 by hand and auto stay in wide bounds round the goals; mission 1 names the shield. Existing: play, yard, battle, field, training, build. Browser, with pictures: builder, film at the flash, choice screen and fight of the start ship.
