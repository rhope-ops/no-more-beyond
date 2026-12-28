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

**Measured with test players** (60 fights each, poor hands, five enemies): changes sides 28 % won, always bow 10 %, always port 7 %. So the facing counts. Fair hands 96 %. Who only fires or only dodges wins 0 %.

**What changes a lock.** One table of traits (own crew, sensors, counter-sensors, ship type, damage; the same for enemies), each a factor on: growth, fade, crew hold, size of the mark, window, passes, enemy growth, length of the flare, dodge window, heat, time to line up again. Steady flight helps your lock and theirs.

**Keys:** left or Space fires, right or Shift dodges, X burns, R missiles. **Switches on the page:** time dips to .35 at a full pass and a flare · crew hold on/off · mark or ship itself as the aim · enemy flares take turns or not · dodge feeds the window or not · flare and full pass at least .7 s apart or not · painted shot after a perfect strike, on a key, or off · gate, or arcs that close on the ring. Three crews (green, steady, veteran) for each side. Fights: one, three, five enemies.

**Look.** Thin lines on the ships. No numbers, no panels, no words but short first hints. Own hull, shield and heat are three thin arcs round the own ship; a hull line is under each target.

**Files.** `lock.js` rules, `lock-fly.js` ways, `lock-eye.js` camera, all pure; `lock-hud.js` lines (2D canvas); `lock-stage.js` picture (uses `duel-stage.js`, `pass-kin.js`, `fx-*`); `lock-page.js`, `lock.html`, `lock.css`; `lock.test.mjs`, `lock-robot.mjs`.

**Risks.** Two timings at once for one pair of hands: robot players with a human delay, spread and speed of hand; if a robot that only fires or only dodges does as well as one that does both, or a fair hand loses the one-on-one, the design failed and the report says so. Facing decoration: a robot that never turns must win at least 15 points less often. Waiting or clicking at random must lose to timing. The eye swings: a limit in degrees per second, tested. No browser and no three.js on this computer: lines are drawn and looked at in node; the 3D picture is proved only by a run on GitHub that another session starts.
**Test.** `lock.test.mjs`: each trait changes its element, the gap between flares, a flare can always be answered, no jump in ways or eye, same result at 30 and 144 pictures a second. Robots over 400 seeds for each fight, with one point of attention that needs .2 s to move. A fresh player gets the real build and no explanation. Fun, and smoothness on the laptop of the Maintainer, stay unproved until he plays.
**Order.** One against one; three and five; painted shot; private page. The first step goes out as soon as its real pictures are right.
