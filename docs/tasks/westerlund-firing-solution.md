# Plan: the firing solution, a playable test

Date: 2026-12-28 · State: plan, before code · Obeys the Maintainer's answers of 2026-12-28, 6:26 AM Central (firing solution = "the CORE element of ship combat"). A page of its own, `previews/westerlund/lock.html`. The live fight (`pass*.js`, `gate.js`) does not change.

**Problem.** He wants a lock that the player must keep working for, a shifting window to time the guns in, the lock of each enemy shown cleanly, up to 3 own targets, any number of enemies that aim at the player, and a perfect moment that lets the ship "glide and dance". Today one window opens at a time and the world waits for it.

**Designs.** (A) More rings in the present turn: cheap, but it stops and starts. (B) A continuous fight: the cursor holds the lock, left click fires, right click dodges, one shared picture language for both. Chosen. (C) Free flight by hand: against "automatic movement".

**One minute of play.**
1. *Lock.* Each target has a mark that runs ahead of it. Cursor on the mark: the thin circle round the mark draws itself closed. Off the mark it fades slowly. The crew hold the other two locks, up to a part and slowly fading. A target that jinks throws its mark.
2. *Guns.* Each loaded weapon that bears on a locked target is one thin arc that closes on the circle round the mark of that target. Click when the arcs meet the circle: those weapons fire. Some passes bring one arc, the third brings all; each pass is a bit tighter, and enemies go on aiming while you wait. A fuller lock makes the window wider. Not on the mark: the slugs land beside it.
3. *Their lock.* One thin red line from the true bearing of each enemy grows to your ship. When it arrives it flares and closes on the circle round your ship: the same picture, in red. Right click as it meets the circle. Perfect: the lock breaks and that ship must fly off and line up again, while its wingmen go on. Good: delayed. Too early: heat. Never: it shoots at the side that it sees.
4. *Dance.* A perfect dodge rolls the ship aside, loads the guns and makes the next pass a full one. A perfect strike breaks the target's shield and its lock on you.
5. *Space bar.* Emergency burn: every lock on you breaks, and yours too. Within 20 s a second one hurts hull and crew.
6. *Facing.* A, W, D: port, bow, starboard to the ship under the cursor. The bow has the great gun, the front shield and a small outline (they lock slower). A side has more guns for more targets, no shield, and is locked faster. True angles decide, for each enemy.
7. *Painted shot.* After a perfect full strike the eye flies to the target and time runs at .001. Press to start the beam, release or press again to end: a burn along that line on the hull. Without a beam: one press, the slugs land in the circle there.

**What changes a lock.** One table of traits (own crew, sensors, counter-sensors, ship type, damage; the same for enemies), each a factor on: growth, fade, crew hold, size of the mark, window, passes, enemy growth, length of the flare, dodge window, heat, time to line up again. Steady flight helps your lock and theirs.

**Switches on the page:** crew hold on/off · mark or ship itself as the aim · enemy flares take turns or not · dodge feeds the window or not · keep a flare and a full pass apart or not · painted shot after a perfect strike, on a key, or off · arcs, or his gate (lines run round, the place changes). Three crews (green, steady, veteran) for each side. Fights: one, three, five enemies.

**Look.** Thin lines on the ships. No numbers, no panels, no words but short first hints. Own hull, shield and heat are three thin arcs round the own ship; a hull line is under each target.

**Files.** `lock.js` rules, `lock-fly.js` ways, `lock-eye.js` camera, all pure; `lock-hud.js` lines (2D canvas); `lock-stage.js` picture (uses `duel-stage.js`, `pass-kin.js`, `fx-*`); `lock-page.js`, `lock.html`, `lock.css`; `lock.test.mjs`, `lock-robot.mjs`.

**Risks.** Two timings at once for one pair of hands: robot players with a human delay, spread and speed of hand; if a robot that only fires or only dodges does as well as one that does both, or a fair hand loses the one-on-one, the design failed and the report says so. Facing decoration: a robot that never turns must win clearly less often. Waiting or clicking at random must lose to timing. The eye swings: a limit in degrees per second, tested. No browser and no three.js on this computer: lines are drawn and looked at in node; the 3D picture is proved only by a run on GitHub that another session starts.
**Test.** `lock.test.mjs`: each trait changes its element, the gap between flares, a flare can always be answered, no jump in ways or eye, same result at 30 and 144 pictures a second. Robots over 60 seeds for each fight. A fresh player gets pictures and controls without explanation.
**Order.** One against one; three and five; painted shot; private page. The first step goes out as soon as its real pictures are right.
