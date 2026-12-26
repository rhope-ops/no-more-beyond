# Plan: the firing window, automatic flight and simple orders

Date: 2026-12-26 · State: plan, corrected after a fresh review; step 1 is being built · Obeys `docs/specs/westerlund-decisions.md`, "The firing window, automatic movement and simple orders". It replaces the three choices of `docs/tasks/westerlund-movement.md` when step 2 is done; heat, armor, shields, chaff and rocks of that plan stay.

**Problem.** The Maintainer played: too many settings, ships that hardly move, a jumping camera, and a turn that is planned and then only watched. They want to give few orders, watch ships fly, and strike at the right moment.

**Designs.** (A) The window as a small game on top of the present turn: cheap, but the settings, the short moves and the cuts stay. (B) Both ships fly a path for the whole turn that follows from two orders, the windows come out of that path, and the player strikes in slow motion: chosen. (C) Full real-time flight by hand: against "automatic movement is the right call".

**One turn (60 s of the rules, about 13 s of film, slow motion on top), as corrected by a fresh review of 12 findings.**
1. Orders, two rows of three buttons, the last ones stay: Facing *Bow On · Port Broadside · Starboard Broadside*; Range *Stand Off* (150 km) *· Gun Range* (80) *· Close Action* (35). Each button shows what it gives before it is pressed: a small crescent (how long the moment is), a bar for harm and one for cover. A line says what the enemy does and which distance results.
2. The helm (`flight.js`, pure, a function of any second): both ways are found together, because the distance belongs to both. 60 to 140 km of way in a turn (9 to 35 before). A place has a nose and an up, so ships roll, climb and dive. *Casting Vote* comes nose first in a corkscrew that no crew could stand. Damage changes a way only in the next turn.
3. The window (`volley.js`, pure): one for each side in a turn, at least 3 s of film apart. The flight gives the best second; the window itself runs on the clock of the player: 1.2 s in which the crescents come together, the best moment, .5 s in which it closes. Time slows to an eighth and is back .35 s after the trigger, so that the volley lands at full speed.
4. A volley = **top** (facing and distance) × **share** (timing). Top and half width (s): bow .8/.45 at 150 km, .9/.36 at 80, .95/.28 at 35; broadside .25/.40, 1.25/.26, 1.6/.20 (tuned on test fights: with a good hand, 85 %, Bow On at Gun Range takes half of the enemy's hull in three turns for a quarter of the own, Port Broadside at Close Action nearly all of it for nearly half); a star of The Congress .85/.42, 1.1/.34, 1.25/.28. Share: 1 to .7 inside; early down to .4; late down to .1, then gone. No trigger: the gunners fire a volley of average timing (.6), which a good hand beats and a bad one does not. A broadside costs the front shield.
5. The order of a volley: light guns against the shield, then the main guns, .17 s apart. Every shot has a target (`{ ship, part }`) in the data that stays between turns.

**Facing must still count.** Test: the right orders with a poor hand (error .35 s) do more than the wrong ones with a perfect hand; and which pair is best changes with distance, armor and shield, not only with the hand.

**Camera.** One long shot, no cut inside a turn or between two turns: behind and beside the own ship, the enemy in the crescents. Measured in the browser for each frame (no jump, a limit for the turn in a second), and looked at as a film.

**Lessons, one line each, at their first moment:** at the orders, before the first window, after the first volley.

**Step 1, a page of its own (`pass.html`).** *Resolution* and *Casting Vote*, three turns, both rows of orders, one window each turn, worn armor on the starboard side at the start so that the two sides differ, the result in one line that names timing and position. Not in it: cradles, targets to choose, skill, rocks, chaff, folder.
**Step 2.** The pass becomes the turn of the fight (`duel.js` keeps strike, heat, armor); captain chooses the two orders by looking ahead, and is a part of its own, apart from the ship that it flies, so that it can fly other ships later; targets, folder, rocks, missiles and chaff; cradles, "Linted" modules, what sensors show and the guess of the captain by the defaults in the decisions file (6:57 AM), with the test that a fixed chart wins clearly less often than a player who also reads heat and shields; lessons in the first mission; the word "automatic" on no human ship. The old lists leave. 1,440 fights again: no pair of orders over 60 %, 6 to 10 turns, first fight winnable.

**Risks.** Timing beats position: the test above. Slow computers: timing by the clock, not by frames (the fight is for a laptop and a desktop, not for a phone). People who cannot react fast let the gunners fire. Motion: with "reduce motion" the eye stands still and the crescents fade instead of turning.
**Test.** `flight.test.mjs` (smooth, no jump, way flown, facing held, never through a rock), `volley.test.mjs`, a browser run that strikes early, right, late and never, and a fresh reviewer who plays the page as a film.
