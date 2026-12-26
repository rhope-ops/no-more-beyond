# Plan: the firing window, automatic flight and simple orders

Date: 2026-12-26 · State: step 1 is built, step 2 is built without cradles and rocks · Obeys `docs/specs/westerlund-decisions.md`, "The firing window, automatic movement and simple orders". It replaces the three choices of `docs/tasks/westerlund-movement.md` when step 2 is done; heat, armor, shields, chaff and rocks of that plan stay.

**Problem.** The Maintainer played: too many settings, ships that hardly move, a jumping camera, and a turn that is planned and then only watched. They want to give few orders, watch ships fly, and strike at the right moment.

**Designs.** (A) The window as a small game on top of the present turn: cheap, but the settings, the short moves and the cuts stay. (B) Both ships fly a path for the whole turn that follows from two orders, the windows come out of that path, and the player strikes in slow motion: chosen. (C) Full real-time flight by hand: against "automatic movement is the right call".

**One turn (60 s of the rules, about 13 s of film, slow motion on top), as corrected by a fresh review of 12 findings.**
1. Orders, two rows of three buttons, the last ones stay: Facing *Bow On · Port Broadside · Starboard Broadside*; Range *Stand Off* (150 km) *· Gun Range* (80) *· Close Action* (35). Each button shows what it gives before it is pressed: a small crescent (how long the moment is), a bar for harm and one for cover. A line says what the enemy does and which distance results.
2. The helm (`flight.js`, pure, a function of any second): both ways are found together, because the distance belongs to both. 60 to 140 km of way in a turn (9 to 35 before). A place has a nose and an up, so ships roll, climb and dive. *Casting Vote* comes nose first in a corkscrew that no crew could stand. Damage changes a way only in the next turn.
3. The window (`volley.js`, pure): one for each side in a turn, at least 3 s of film apart; the player strikes first, so that the ship lies as ordered when the answer comes. The flight gives the best second; the window itself runs on the clock of the player: 1.2 s in which the crescents come together, the best moment, .5 s in which it closes. Time slows to an eighth and is back .35 s after the trigger, so that the volley lands at full speed.
4. A volley = **top** (facing and distance) × **share** (timing). Top and half width (s): bow .75/.47 at 150 km, .9/.36 at 80, 1.05/.28 at 35; broadside .25/.40, 1.25/.26, 1.6/.20 (counted, hand wrong by .2 s, three turns, hull taken less hull lost: Bow On at Gun Range +36, Port Broadside at Close Action +55, Bow On first and then two broadsides +74 to +77; with a poor hand of .35 s Bow On and Broadside are equal, +20 and +19); a star of The Congress .85/.42, 1.1/.34, 1.25/.28. Share: 1 to .7 inside; early down to .4; late down to .1, then gone. No trigger: the gunners fire a volley of average timing (.6), which a good hand beats and a bad one does not. A broadside costs the front shield.
5. The order of a volley: light guns against the shield, then the main guns, .17 s apart. Every shot has a target (`{ ship, part }`) in the data that stays between turns.

**Facing must still count.** Test: the right orders with a poor hand (error .35 s) do more harm than the wrong ones with a perfect hand (true for the hull taken, 72 against 70; not for hull taken less hull lost); and which pair is best changes with distance, armor and shield, not only with the hand.

**Camera.** One long shot, no cut inside a turn or between two turns: behind and beside the own ship, the enemy in the crescents. Measured in the browser for each frame (no jump, a limit for the turn in a second), and looked at as a film.

**Lessons, one line each, at their first moment:** at the orders, before the first window, after the first volley.

**Step 1, a page of its own (`pass.html`).** *Resolution* and *Casting Vote*, three turns, both rows of orders, one window each turn, worn armor on the starboard side at the start so that the two sides differ, the result in one line that names timing and position. Not in it: cradles, targets to choose, skill, rocks, chaff, folder.
**Step 2.** The pass becomes the turn of the fight (`duel.js` keeps strike, heat, armor); captain chooses the two orders by looking ahead, and is a part of its own, apart from the ship that it flies, so that it can fly other ships later; targets, folder, rocks, missiles and chaff; cradles, "Linted" modules, what sensors show and the guess of the captain by the defaults in the decisions file (6:57 AM), with the test that a fixed chart wins clearly less often than a player who also reads heat and shields; lessons in the first mission; the word "automatic" on no human ship. The old lists leave. 1,440 fights again: no pair of orders over 60 %, 6 to 10 turns, first fight winnable.

**Risks.** Timing beats position: the test above. Slow computers: timing by the clock, not by frames (the fight is for a laptop and a desktop, not for a phone). People who cannot react fast let the gunners fire. Motion: with "reduce motion" the eye stands still and the crescents fade instead of turning.
**Test.** `flight.test.mjs` (smooth, no jump, way flown, facing held, never through a rock), `volley.test.mjs`, a browser run that strikes early, right, late and never, and a fresh reviewer who plays the page as a film.

## Step 2 as it is built (2026-12-26, after "I want the game to have fun combat first")

- **Match.** The player clicks an enemy at the top right. Their ship flies against that one; the others keep a place beside this line (`flight.js`: `by`), so that one turn can show the bow to one and a side to another.
- **Targets.** Each weapon (`weapons()` in `pass.js`) has its own ship and part: hull, weapons, engines, radiators, shield generator, or it holds fire. The choice stays. A weapon that does not point at its target stays silent and says so.
- **Enemies want something** (`foes.js`). Each draws a move from odds that depend on its heat, its shield, the last orders of the player and the other ships: charge, strike, fall back, gather for a heavy strike, vent with no shield; escorts go for the open side or stand before the cruiser; *Filibuster* sends missiles. The captain names the most likely move with its chance, and is right about as often (tested).
- **Heat** decides the rhythm. A ship that holds all fire cools faster; over 72 the moment gets shorter; over 100 the guns lock for a turn. Stars get hot too, and vent.
- **A moment for the defense** (REC, new): when the main strike or missiles arrive, green crescents ask for a second trigger. At best it keeps 45 % out, or the chaff draws missiles away. Who does not press has an average crew.
- **Names of the bars** (the Maintainer asked what "Moment, Harm, Cover" mean): Timing, Damage, Defense. How well a strike was timed is called "Strike".
- **Four fights** that ask for different things: one star; a star and its escort; missiles from far away; three escorts.
- **Counted** (20 fights each, a hand that is wrong by .2 s): orders that read the enemy win 85 to 100 %, always Bow On at Gun Range 5 to 45 %, always a broadside in Close Action 0 to 65 %, a fixed chart 5 to 100 % (100 only against one star). No pair of orders is above 60 % of the turns. 5 to 10 turns.
- **Not in it yet:** cradles and "Linted" modules, rocks, the skill of each gunner, folding behind an enemy.
