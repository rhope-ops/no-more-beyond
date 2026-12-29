# Plan: the firing solution, a playable test

Date: 2026-12-28 · State: built and in test; where the section "Changed by his answers" differs from the text above it, the section counts · Obeys the Maintainer's answers of 2026-12-28, 6:26 AM Central (firing solution = "the CORE element of ship combat"). A page of its own, `previews/westerlund/lock.html`. The live fight (`pass*.js`, `gate.js`) does not change.

**Problem.** He wants a lock that the player must keep working for, a shifting window to time the guns in, the lock of each enemy shown cleanly, up to 3 own targets, any number of enemies that aim at the player, and a perfect moment that lets the ship "glide and dance". Today one window opens at a time and the world waits for it.

**Designs.** (A) More rings in the present turn: cheap, but it stops and starts. (B) A continuous fight: the cursor holds the lock, left click fires, right click dodges, one shared picture language for both. Chosen. (C) Free flight by hand: against "automatic movement".

**One minute of play** (corrected by a fresh review: 10 findings, all taken in).
1. *Lock.* Each target has a mark that runs ahead of it. The lock grows with cursor on the mark × how well the ship is matched to the target. A turn or a dodge drops the match to .3; steady flight brings it back in 1.5 s. Off the mark the lock fades slowly. The crew hold the other two, up to a part. A target that jinks throws its mark.
2. *Guns.* One clock for all targets, a pass of about 2.2 s. Round the mark under the cursor runs a ring with a gate; each loaded weapon that bears on a locked target is one thin line that runs into it. The gate has a new place and the lines a new speed in each pass. One click fires every line that is in the gate, each at its own target. Some passes bring one line, the third brings all. Each pass that you wait: the gate is tighter and enemy locks grow 15 % faster; a new facing ends that. A fuller lock widens the gate. An empty click locks the guns for half a pass.
3. *Their lock.* One thin red line from the true bearing of each enemy grows to your ship. **Hold right:** the ship weaves; red lines grow at half speed, your own lock at .6, heat rises. When a line arrives it flares for .8 s (at most two at once, the last .6 s also show at the cursor). **Tap right on the flare:** perfect breaks the lock, and that ship must fly off and line up again while its wingmen go on; good only delays it and uses up your pass; too early costs heat and 1.2 s without a dodge. Never: it shoots at the side that it sees.
4. *Dance.* A perfect dodge rolls the ship aside, keeps the match, and once for each volley brings the full pass now, if your own lock is over half. A perfect strike breaks the target's shield, or a part, and its lock on you.
5. *Emergency burn* (two quick presses, or X held .3 s). Every lock on you breaks, and yours too. A second one within 60 s hurts hull and crew.
6. *Facing.* A, W, D: port, bow, starboard to the ship under the cursor; that ship stays the reference until the next press. The bow has the great gun, the front shield (two hits, then 8 s turned away) and a small outline. A side does about 1.6 times as much from close by and reaches more targets, but has no shield and is locked faster. True angles decide for each enemy.
7. *Painted shot.* After a perfect full strike, at most once in 12 s: the eye flies to the target, the rules run at .001, the picture at .03. Press to start the beam, release or press again to end: a burn along that line. Without a beam one press puts the slugs in that circle. It ends after 3 s, and nothing hits you for .7 s after it.
8. *Missiles* are the one weapon that locks on a part: at a full lock they go for the part nearest to the cursor.

**Changed by his answers of the same day (questions 11 to 26, and the dodge).**
- Several enemies can finish at the same moment. One perfect dodge breaks every lock that finishes in that instant (within .3 s).
- The length of both moments, strike and dodge, is a live comparison of the points of both ships: modules and captain (`MATCH`, `POINTS` in `lock-ships.js`). Equal ships: .32 s of the player. Never less than .15 s. A broken part changes it, and after 9 s the crew make up for half. No difficulty setting.
- The longer the fight, the better all ships aim (`LEARN`). The emergency burn makes them forget half (a proposal, a switch).
- The dodge has one button with three depths: hold = weave, press at the flare = break, two quick presses = emergency burn. The pilot picks the move by a standing order (`MOVES`), set at the start or in the pause: guns on them, behind them, hide the damaged side, open the distance. Who breaks against the way the enemy runs is behind it: a wide gate.
- A capital ship cannot jump aside. It rolls, brings a fresh broadside round, has few and terrible guns, and two escorts that fire and jam for it.
- A side that was hit takes 25 % more for each hit, up to 75 %.
- The pause runs at 1 %, costs nothing, and shows the points behind both moments.

**Tuned after he played it (2026-12-28, 8:58 AM Central: "actually fantastic", with four quirks).** (1) All guns go for the ship under the cursor; a gun that cannot reach it is silent and its line is dim. The split of the guns is a switch. A mark that crosses the own one does not take the target. (2) The words follow what lands: a loose volley says so, and its verdict comes when it arrives. An empty click gives the true reason. A cursor that slips off for less than .18 s at the click still counts. (3) A band at a random place in the gate is the perfect strike: a quarter of the gate, at least .08 s of the player, drawn from the first moment, only in a pass that brings all loaded guns. A width that changes comes softly, so the band does not jump. (4) The picture keeps the full sharpness (`lock-pace.js`): haze, dust, glow, shadows and edge samples go first. The pause says how fast it runs and lets the player choose. Not built, he is still thinking: a place on the target for a perfect strike, the beam as a weapon that cuts parts off.

**Measured with test players** (60 fights each, poor hands, five enemies): changes sides 28 % won, always bow 10 %, always port 7 %. So the facing counts. Fair hands 96 %. Who only fires or only dodges wins 0 %.

**What changes a lock.** One table of traits (own crew, sensors, counter-sensors, ship type, damage; the same for enemies), each a factor on: growth, fade, crew hold, size of the mark, window, passes, enemy growth, length of the flare, dodge window, heat, time to line up again. Steady flight helps your lock and theirs.

**Keys:** left or Space fires, right or Shift dodges, X burns, R missiles. **Switches on the page:** time dips to .35 at a full pass and a flare · crew hold on/off · mark or ship itself as the aim · enemy flares take turns or not · dodge feeds the window or not · flare and full pass at least .7 s apart or not · painted shot after a perfect strike, on a key, or off · gate, or arcs that close on the ring. Three crews (green, steady, veteran) for each side. Fights: one, three, five enemies.

**Look.** Thin lines on the ships. No numbers, no panels, no words but short first hints. Own hull, shield and heat are three thin arcs round the own ship; a hull line is under each target.

**Files.** `lock.js` rules, `lock-fly.js` ways, `lock-eye.js` camera, all pure; `lock-hud.js` lines (2D canvas); `lock-stage.js` picture (uses `duel-stage.js`, `pass-kin.js`, `fx-*`); `lock-page.js`, `lock.html`, `lock.css`; `lock.test.mjs`, `lock-robot.mjs`.

**Risks.** Two timings at once for one pair of hands: robot players with a human delay, spread and speed of hand; if a robot that only fires or only dodges does as well as one that does both, or a fair hand loses the one-on-one, the design failed and the report says so. Facing decoration: a robot that never turns must win at least 15 points less often. Waiting or clicking at random must lose to timing. The eye swings: a limit in degrees per second, tested. No browser and no three.js on this computer: lines are drawn and looked at in node; the 3D picture is proved only by a run on GitHub that another session starts.
**Test.** `lock.test.mjs`: each trait changes its element, the gap between flares, a flare can always be answered, no jump in ways or eye, same result at 30 and 144 pictures a second. Robots over 400 seeds for each fight, with one point of attention that needs .2 s to move. A fresh player gets the real build and no explanation. Fun, and smoothness on the laptop of the Maintainer, stay unproved until he plays.
**Order.** One against one; three and five; painted shot; private page. The first step goes out as soon as its real pictures are right.

## Version 23 (2026-12-29): what he asked for after he played 22d

His words are in the code beside each rule. This is what follows from them.

- **Missiles on R.** The player takes the type, the game never does. Hold R: a radial opens after .19 s, time nearly stops, W, A, S or D take one of four, the ship does not turn. A tap fires one, when the key comes up, so a hold never costs a missile. A second tap within .32 s fires a volley (`volley` in `MISSILES`). Held on, they keep going.
- **Disruptor** (in the place of Gravity). Engines and guns are dead for 5 s (NMB: 2.5 s). It works only where no shield stands. A ship is safe from the next one for 14 s, so no chain holds it for ever.
- **NMB.** One round shield on every size, the strongest of all. UIC is second and keeps its shape. NMB sends two ships at most, and an NMB player leads two against four. `ace` in `lock-fleets.js` holds what makes it dangerous: the best crew and sensors, a faster solution, a shield that comes back after 5.5 s. Test players, 80 fights, same size: an average hand wins 20 to 30 of 100, a good one 80 to 94, the best 100. Two of them against four: an average hand wins 15 (cruiser) or 33 (capital ship), a good one 94.
- **Lesson.** One short line to do, at most one more, two names at most. The step and its buttons stand in the corner. Every word on the picture leaves its box (`ink` in `lock-hud.js`), and the next word finds a free place. The browser test lists words that lie on each other, at 1366 x 768 and 2560 x 1440.
- **Pause.** Esc or P, and the same key goes on. A click on the picture, Enter and the button on top do so too. The keys work also after the volume was touched.
- **Setup.** You on the left, them on the right, with pictures of the real ships (`lock-dock.webp`, made from pictures of the browser test, `LOCK_RUNS=@`).
- **What breaks off** (`lock-throw.js`). A piece keeps the speed of its ship. The hit throws it by its impulse and its direction, and it spins from the place of the hit. Nothing slows it down. Measured: the ship itself flew 770 m/s one way when the point broke and 1500 m/s the other way a second later, so it overtook its own piece. So a piece goes with its ship for 2 s and is on its own after 6 s (`Loose`), and it gets farther away in every step. The two halves of a dying ship follow the same rule. The blast stays where it was.

Not proved: how fast a real graphics card draws it, and how it feels in the hand.

Last repairs of version 23 after the browser check (run 1068): the picture of the NMB escort is in the setup, the two stray lights over the fin of the NMB cruiser are out, and the name of a side stands under its ship and not on it. Known rest: the description in the missile menu can still lie over a faint, far ship.

## The click test of the kill chain (2026-12-29)

The Maintainer found the chain too easy and asked for "a test artifact for me where it's just tuning the difficulty of the kill chain clicking". `previews/westerlund/click.html` is that page, `click-rules.js` its rules, `click.test.mjs` its test. It uses the ring and the sounds of the fight.

- Three rows change one thing each: how fast the line turns, how large the window is, how far away it opens. A hit makes the next one harder, a miss makes it easier by three steps, so a row settles where 3 of 4 clicks hit. One row counts plain clicks.
- From these clicks the page works out the hand: how much its clicks scatter, how long it needs from seeing a window to clicking it, its fastest clicking.
- Then seven chains in mixed order: today's, his rule (first window 180 degrees away, each next one closer and faster) at two levels made for this hand, and his rule with three quick even shots at its end. After each one: too easy, right, too hard.
- Measured with simulated hands: a steady, a middle and a slow one come out in this order in every row, and their reaction time is found to 12 percent. A blind clicker gets no limit.
- For the fight: a late click there is one miss, and a moment later a second one for the next window. The test page counts it once. The chain gets the same rule when it is tuned.
