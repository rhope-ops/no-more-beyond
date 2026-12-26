# Plan: the firing window, automatic flight and simple orders

Date: 2026-12-26 · State: plan, before code · Obeys `docs/specs/westerlund-decisions.md`, "The firing window, automatic movement and simple orders". It replaces the three choices of `docs/tasks/westerlund-movement.md` when step 2 is done; heat, armor, shields, chaff and rocks of that plan stay.

**Problem.** The Maintainer played: too many settings, ships that hardly move, a jumping camera, and a turn that is planned and then only watched. They want to give few orders, watch ships fly, and strike at the right moment.

**Designs.** (A) The window as a small game on top of the present turn: cheap, but the settings, the short moves and the cuts stay. (B) Both ships fly a path for the whole turn that follows from two orders, the windows come out of that path, and the player strikes in slow motion: chosen. (C) Full real-time flight by hand: against "automatic movement is the right call".

**One turn (60 s of the rules, about 13 s of film, and slow motion on top).**
1. Orders, two rows of three buttons, the last ones stay: Facing *Bow On · Port Broadside · Starboard Broadside*; Range *Stand Off* (about 150 km) *· Gun Range* (80) *· Close Action* (35). One line says what the pair gives now ("Wide window, great gun, shield in front"). Main button: *Engage*.
2. The helm flies (`flight.js`, pure): both ships get one smooth path for 60 s, position, nose and roll for each second, from both orders and from where they are. The ship of the player holds its facing to the ship that it matches; it may roll, climb and dive along the way. A ship goes 40 to 120 km in a turn (9 to 35 before). *Casting Vote* comes nose first with corkscrews and dives that no crew could stand.
3. Windows. Each turn has one or two for each side, where the guns bear (`volley.js`, pure). Time slows to an eighth. One crescent for each weapon that can fire turns toward one mark; where all lie on each other is the best moment. One trigger: touch, click or space. Then the guns fire staggered: beams first against the shield, slugs behind them, small guns last.
4. What the volley does = **top** (which guns bear, distance, armor of the side that is hit) × **share** (timing): 1.0 at the middle, .7 at the edge of the window, .4 just before it, falling to .1 as it closes. No trigger: nothing fires, the guns stay loaded and the ship cools.
5. Facing and distance set the width too: a steady bow at *Stand Off* gives a wide window for one great gun; a broadside at *Close Action* a narrow one with twice the harm; the wrong side of a pair gives neither. Skill of the gunners widens it (up to half as much again).

**Facing must still count.** Rule: the right orders with poor timing do more than the wrong orders with perfect timing. Proof in `volley.test.mjs` and in test fights with four timing players: sure (error .05 s), fair (.18), poor (.35), and one who misses three of ten windows.

**Targets.** The player picks the ship to match. Each weapon has a target that stays until it is changed; with one enemy the target is a part of it (hull, engines, guns). Not on the first page.

**Camera.** One long shot for a turn: behind and beside the own ship with the enemy in the picture, slow in, slow out. No cut inside a turn. Measured in the browser for each frame: no jump, a limit for the turn of the eye in a second, and looked at as a film.

**Lessons, not a page of text.** Three short ones at their first moment: at the orders (facing and range make the window), at the first window (strike when the crescents meet), after the first volley (what timing gave, what position gave).

**Step 1, page of its own (`window.html`).** Resolution and Casting Vote, one pass with three windows, both rows of orders, slow motion, crescents, staggered volley, the result in one line, "again". No cradles, no targets, no heat choice. The live pages stay.
**Step 2.** The pass becomes the turn of the fight (`duel.js` keeps strike, heat, armor); captain chooses the two orders by looking ahead; targets, folder, rocks, missiles and chaff; cradles and "Linted" modules by the decisions file; lessons in the first mission; the word "automatic" on no human ship. The old lists leave. 1,440 fights again: no pair of orders over 60 %, 6 to 10 turns, first fight winnable.

**Risks.** Timing beats position: the rule above. Tiring: at most two windows for the player in a turn. Slow phones: timing by the clock, not by frames. People who cannot react fast: a setting "gunners fire by themselves" with a fair share (.7). Motion: with "reduce motion" the eye stands still and the crescents fade instead of turning.
**Test.** `flight.test.mjs` (smooth, no jump, way flown, facing held, never through a rock), `volley.test.mjs`, a browser run that strikes early, right, late and never, and a fresh reviewer who plays the page as a film.
