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
- The window stands there in full from its first picture. In version 23 it fades in over a tenth of a second and is fainter, so "today's chain" on this page was a little easier to see than the one of version 23. The fight has the same change since version 24, and "today's chain" on the page is now the chain of the fight.
- The Maintainer played it twice (305 clicks). He is off by about 25 ms. His click never comes sooner than about .25 s after the last one: a window nearer than .17 s he never hit (0 of 13), one that is .25 to .30 s away he hit 43 of 47 times. Without a window he clicks 7.6 times a second.

## Version 24 (2026-12-29): chain, big gun, the Reach

**The kill chain** (`CHAIN` and `paceOf` in `lock.js`). His words: "have the first hit always start 180 degrees away from the trigger window, and each successive window it starts closer and goes faster … a player should feel great for hitting 6, and godlike for hitting 9 … rapid-fire left-click towards the end for POW POW POW POW".

- The first window lies half a round away. From the second to the ninth everything shrinks in equal shares: the way to the window .55 to .205 s, one round 1.2 to .6 s, the window 220 to 68 ms. No window is nearer than .19 s: beyond that it is a wall and no longer hard.
- The next window is seen from the click on, and never before (his rule). A late click is one miss, not two: a click within .15 s after a window that was written off does not count.
- Each chain has nine windows. Five hits finish a small ship, seven a cruiser or a small ship with 240 hull or more. A big ship (a cruiser with 200 hull or more, a capital ship) loses at most three tenths of its hull, after all nine. What comes after the last needed hit is data for the big gun.
- Hits 7, 8 and 9 fire bursts of 4, 6 and 11 rounds, one each 38 ms ("let's try the bursts"). A hand cannot click so fast, so the guns do it.
- Simulated with his numbers: 6 hits 8 percent, 7 hits 41, 8 hits 45, 9 hits 6. An average hand gets 6, a weak one 4 to 5. The test players of `lock-robot.mjs` have hands that fit these clicks now (`tap`). 160 fights for each line: 80 percent won against a cruiser and its escorts (85 in version 23), 69 percent four against four (68), 85 with a capital ship (91).

**The big gun** (`SPINE` in `lock-ships.js`). It collects data from perfect hits, perfect dodges and good chains in the whole fight, on any enemy, and a kill takes nothing away. Then it is primed. The next perfect hit on a ship makes it ready for that ship, and Space fires. The first shot needs 8 marks, the second 6, each later one 5. A steady crew needs one less, a veteran crew two less, and never under 4. A hit on the own ship takes two away until it is primed. The big gun of an enemy keeps its older rule, three hits on the player: it fires in 1 of 5 to 1 of 20 fights. An average test player fires .6 to .8 times in a fight, a good one .8 to 1.2 times.

**The Reach bleeds** (`lock-flesh.js`, `gore.js`). His words: "reach ships need to spray blood and viscera when damaged and shots that break them open are jagged with broken bone and seared flesh. it should be disgusting to fight them."

**The second pass on the Reach (2026-12-29).** The first one looked like torn paper and hot metal. Now: a slug breaks a thick wall of bone. Its edge ends in long splinters, cracks full of blood run on into the plates, and ribs behind it are snapped. How deep a place lies under the skin is read from the solid form of the ship (`under()`), so the wall has a true thickness. A beam leaves a black crust, embers in its cracks for about two seconds, and blisters round it. Where the ship breaks in two, the splinters stand along the ship (`spear()`). Long guts hang on the ship and only short pieces fly off. Loose pale lumps are nearly gone, because they looked like pebbles. A red cloud stays round a wound for 11 s, so it is seen from the seat of the player. The pictures of a death had shown only stars: the camera of the test kept an old place. It is new for each look now, and a picture with nothing but stars is a fault.

**The third and last pass on the Reach (2026-12-29).** The browser check of the second pass showed what was wrong: the red cloud glowed like a stage light and hid the wounds, whole organs looked like cannonballs, and the guts looked like hoses. Now: no gas is used for blood. Shreds of blood (`Gore.red`, drawn at half size with the gas) are lit by the sun and give no light. They stay behind the ship as a trail, so a bleeding ship is seen from the seat of the player and is not mistaken for a mark. Close to the eye they are gone. The only loose pieces are torn muscle, bone and sheets of skin; a piece right in front of the eye shrinks away. At most 14 torn ends hang on all ships: short, of uneven thickness, with shreds at the end, and each third one is a sheet of skin with holes. When a ship breaks in two, blood and flesh fly out of the seam faster than the fire (`Flesh.bursts`). Blisters stand up and shine, and the rim of a burn curls away from the hole. NOT RUN: the look with the light of the game, and the speed with four bleeding ships (scene Q of the browser test measures it).

- The hull of a Reach ship has a skin of its own (`-meat`). What lies open is muscle with fat, long bones with marrow, hollows full of gut, and organs at the true places of its modules. A slug leaves a jagged edge of bone splinters and blood on the plates round it. A beam leaves a smooth black edge with embers that cool, and it bleeds less.
- Blood comes with the beat of the heart, five beats, each weaker. The first one throws bone, muscle and organs along the way of the hit. Torn ends hang out of the wound. In space the drops freeze after some seconds and drift on. When the ship breaks in two, both faces bleed.
- The blood flies with its ship (`uShip`), because all ships in this fight move at some hundred metres a second. No human part is in it.
- Its sounds bubbled for two reasons: small tones that rise lay over every hit and shield, and beams and shields trembled 7 to 9 times a second. Bone that cracks and flesh that tears took their place, only noise and no tone. The change to the sound maker is a patch for the sound branch (`nmb-sound/reach-no-bubbles` in the shared folder).
- Text on the end, pause and measuring screens can be marked and copied.
- NOT RUN: a human ear, the speed on a laptop with four Reach ships that bleed at once.

## The difficulty test (2026-12-29)

The Maintainer did not believe the test players and asked for "a "difficulty" tuner where i start off facing 1 ship and get a full reset each victory, and you keep adding more ships until i lose. track damage taken and stats", then "design the difficulty tuner to be clever and minimize wasted tests". `ladder.html`, built with `node --expose-internals previews/westerlund/page.cjs OUT ladder`. It plays the real fights of `lock-page.js`, which gives its setup, tutorial and end to it (`window.LADDER`).

- **Order of the fights** (`ladder.js`). It starts with one ship. An easy win (80 % of hull and shield left, or the word "too easy") jumps: 1, 3, 5, 8, 10, 12. After the first loss it fights where it can learn most: for each possible limit it keeps how likely it is, and a win with little hull left says more than a clean one. At most 8 fights, then four at the limit that change one thing each, in mixed order: without the lock rule, the two other levels, a cruiser in place of two escorts.
- **Ships.** Always the same ones in the same order: escort, escort, cruiser, and so on up to nine. Steps 10 to 12 make cruisers of the escorts. All nine stand by in each fight and those that are not in it are out of sight, so the next fight starts at once.
- **Their lock** (`lock-holds.js`, `how.holds`): "I just want enemy ships to fire faster if they lock on the player. dodging can break it, but on higher difficulties it doesn't fully reset." A ship whose solution is full has the player. It does not start over after a shot, so its shots come after about 1.8, 1.4, 1.1 and 1.0 s, where it was 3.0 s each time. There is no timer in it: distance, side, heat, weaving, damage and what it learned change each of these. A perfect dodge breaks it, on Hard a third stays, on Elite half. Whoever gets the bow for some seconds slips out of it, and a lock that breaks helps the next ship. On the ship: four red hooks and a red thread, and a low knock for each step.
- **Crossfire** (`how.cross`, only here so far): shots from ships more than 14 degrees apart are never one moment. Without it one dodge broke every lock of a swarm, and nine ships were no harder for a good test player than five.
- **Record** (`lock-record.js`): length, hull and shield, who did what harm, attacks a minute, each dodge in milliseconds, shots, chains, missiles, locks and how they ended, unused keys, and the state five seconds before a loss. Saved after every fight.
- **Checked with test players.** 80 fights for each number of ships and hand, then 600 runs of the test drawn from them. It needs about 8 fights. True limits (half of the fights won): poor hand 1.9, average 3.9, good 11 to 12. The test finds, in the middle, 1.9, 3.9 and 11.5; two runs of three lie within 1.6 to 2.3, 3.2 to 4.6 and 9.3 to 14.7. A first look with fewer fights put the good hand at 9 to 10 and said that the test guesses two too many: that was the first look's fault. A ninth fight makes the number no better. Near the top the wins fall slowly (60 % with 9 ships, 50 % with 12), so the page says how low it could be.
- **Times are the player's.** The fight runs slower before a hit, so its own clock says too little about a hand. Seconds, attacks a minute and dodges are told in the time of the hand.
- After a loss the next fight never has more ships. A pulse missile breaks a lock like a burn does, and no other ship gains from it.
- Armor, falling back and the other rules of the harder fights are not in it.

## Version 27a: dodge after a mistake, Tab, the key that pays now (2026-12-29)

From his first run of the difficulty test (12 fights, limit 6 ships; the shield broke in every fight that he lost and never came back).

- **Dodge.** "sometimes when i dont dodge in big combat i cant followup dodge and die from 1 miss." An early click stopped his dodge for 1.2 s. Now it loses only that one shot. The test plays 1 to 9 ships at every level: after a mistake the next shot can always be dodged.
- **Tab** holds one ship. No other circle takes the cursor, and the others are dim. He still has to follow it with the cursor. It ends with the ship or with a second Tab.
- **The key that pays now** (`lock-now.js`, drawn by `Hud.pays`). "my eyes are on the FS lock circle and i cant look away". One key under the ring of the target, first what saves him (red), then what does harm (gold): two quick right clicks, A or D to mend the shield, W when it is back, R with the missiles left, A or D for a broadside, Q to get closer. It comes from the state of the fight, without a timer, and goes when he presses it. It never lies over a red moon that comes in: it fades and comes back on the other side. `how.level` 'hard' drops the words, 'elite' drops the key. In the difficulty test it is the same in all fights, so that each try changes one thing only.
- **Measured** with a test player that has the timing of his hand, 100 to 150 fights for each number: six ships 42 % to 57 % won when it presses the keys, five ships 81 % to 87 %. The key for the missiles alone changes nothing that can be seen. With three or more enemies the keys for a broadside and for the distance made it worse, so they show only against one or two.
- **After the first browser look (27b).** The words have the same dark ground as the key. "turn, shield mends" says what to do, W for a shield that is back is blue and no alarm, and the missiles stand there as a number.
- **Record.** `told`: how often each key showed and how often he pressed it. `fixed`: how often he used Tab.

## Version 27, second part: a ship suffers where it is hit (2026-12-29)

"does the ship actually take damage based on where its hit? it feels like anywhere i shoot is the game: if i want to salvage a ship, i'd take out the engines and guns. they always blow up anywhere shot". He was right: a perfect shot did the same harm to the hull everywhere, and a chain always killed.

- **Places** (`how.place`). Guns, engines, sensors and the core. The core is the place that the rules call `radiators` (`CORE`); on a hull with a bow it lies at the reactor, on a Congress star in the middle.
- **Perfect shot.** Into the core: full harm, and the second one there ends a small ship. Into a part: that part goes, the hull takes about a third of the harm and always keeps 15 %, so such a shot never kills. Without engines and guns a ship drifts, dark and whole.
- **Kill chain.** Until 27h he also picked a place before the chain, and engines or guns took the ship alive. That is out (27h below).
- **Normal volleys** wear down the part that faces the player: guns, then sensors at the bow, engines at the stern, guns, then engines at the side. After 30 % of the hull that part breaks.
- **Measured** with the timing of his hand, 100 to 150 fights each. Won against five ships: 80 % before, 82 % for parts, 79 % for the core. Against six: 41 %, 39 %, 52 % (the same aim at the core under the old rules: 55 %). So the choice of the place costs nothing, and a prize is a little harder than a kill.
- Not changed: the great gun still kills outright.

## Version 27, third part: the great gun (2026-12-29)

"the railgun spacebar shot doesn't look as visually impressive or sound as scary as it should."

- **The scene** (`TAKE.great` in lock-shot.js, `Great` in lock-great.js), seen from the player's own seat. 1.1 s: the gun drinks the power of the ship, its lights go out, sparks run into the mouth, a thin line shows where it goes. .22 s: dark and nothing. Then the shot: one line through the target and far behind it, a flash of .1 s, the ship is thrown back and the eye with it. At .6 s the eye stands beside the target and sees it cut in two along the line, with glowing edges. The core goes .5 s later (`DIES.later`), because the cut must be seen first. Nothing cuts the scene short. The marks fade while it runs.
- **The sound** (tools/music/storm_game.py on the sound branch: `gathers`, `cannon`, `cleaves`). Every other sound and the music sink while it gathers, then there is real silence. The shot is a deep crack that rolls away for seven seconds. `cleaves` is the hull that is opened. The death of the ship comes in with its core.
- A Reach ship is torn and not cut, as before.
- Rule: into the core, so it ends a ship up to the size of its own. A bigger one loses its engines.

## Version 27, fourth part: nothing hides behind the own ship, and Tab shows that it holds (2026-12-29)

"i can't see shit when a ship is flying behind my own ship. the ui overlaps and its impossible to discern anything. is the tab locking in?"

- **The eye** (`FREE`, `looks()` in lock-eye.js). The ship that he holds, or else the ship under his cursor, must stand above or beside the own ship in the picture. The eye turns only as far as that needs, from where it looks now. A held ship has the strong version, the cursor the soft one. The enemies on the left of the picture also fly higher (`high()` in lock.js, `HOW.clears`).
- **Measured** in 24 fights each at 2560 by 1263: the share of time in which the circle or the key of the target lay on the own hull, ring or crescents.

  | Ships | Before | Nothing held | Held with Tab |
  | --- | --- | --- | --- |
  | 1 | 18 % | 0 % | 0 % |
  | 3 | 22 % | 1 % | 0 % |
  | 6 | 32 % | 1 % | 0 % |
  | 9 | 42 % | 1 % | 0 % |

  The view turns 2 degrees in a second in the middle, 10 to 13 in the fastest twentieth of the time (before: 7 to 10). The most is 19 without Tab and 32 with it (before: 15).
- **When a target is there all the same:** the hull of the own ship becomes a thin gray outline (`uGhost` in lock-wear.js, `outline()` in lock-stage.js), its shield, its engine glow and its crescents step back, no other circle stands near, and the target is drawn last, on top of everything (`clears()` in lock-hud.js).
- **While he holds one ship** the circles of the others are dim (27h below).
- **Tab.** See 27h below.
- **Odds** with the timing of his hand, 300 fights against six ships: 49 % won, 40 % without the new places of the enemies. They are easier to keep apart. The levels wait for his next run.
- **Half the pictures.** His second run said 72 pictures a second, the first 144. The keys and the marks are not the cause: the page's own work for one picture is the same in both versions (1.6 ms with six ships). The number was one sample of 24 pictures at the very end. A screen of 144 shows 72 as soon as a picture takes more than 6.9 ms, and lock-pace.js called that good. Now it remembers the best that this screen showed. When that halves, haze, dust and glow get cheaper, and when that does not help, they come back. The sharpness stays.
- **On record** in the difficulty test: how long he held each ship and what ended it, how often he pressed again, how long the target was covered, pictures in a second for each fight and the share that took twice as long.

## Version 27, fifth part: each maker's ships end in their own way (2026-12-29)

"i want death explosions to take on a color/hue/distinct visual per faction, as they all use energy a bit differently. should be flavored."

- The table is `ENDS` in lock-ends.js: the color of the broken edge, how ragged it is, how the halves part, the row of smaller blasts, the pop of the core, the light in the seams.
- Union: dirty orange fire, plates fly, the reactor last. Congress: silent, then white seams, clean pieces. Federation: molten gold, its missile cells go off in a row. Navy: blue lightning over a black hull, then it bursts. NMB: violet light is drawn in, then thrown out. Guild: sooty, uneven blasts, and its cargo spills. UIC: a pale green flash as the shield folds in. ASI: the lights go out and it falls apart in the dark. The Reach stays as it was: "exactly what i wanted to see".
- Still to do: the Reach scream.

## The filled lock: tried and refused (2026-12-29)

- The lock as a filled wedge in the color of its circle was on the test page for some minutes. The Maintainer, at once: "a gray wedge? what the fuck". It is out.
- **Rule:** nothing on the ring, the lock, the strip, the gun lines or any other mark there changes without a picture that the Maintainer said yes to.
- **Rule:** every ship dies in a real explosion ("the congress ships dont even explode now"). What a maker has of its own comes on top of it. `BASE` in lock-ends.js is the blast that all share, `LOUD` names the makers whose own blast is at least as large. `boom` numbers (sum of radius² × heat): old 35, Congress and ASI in 27d 0, now 44 for all and 86 for the Union.

## Version 27h (2026-12-29): his picks

- **LOCKED** stands left of the ring, outside the green place, and a small mint mark stands over the ship ("1+3"). Both are drawn before anything red, so no shot that comes in lies under them. The word goes down to a third while a red crescent comes from the left. With 1 to 9 ships such a crescent never came: they come from above and from the right.
- **Their lock** is one red arc on the side that faces him, longer with each shot, and it never turns ("enemy lock B"). Replaced in 27k, see below. The two small arcs of a ship that fires are left out while it has that arc.
- **Tab** only cycles ("you press tab to cycle between locked ships, thats it"): the first press locks the ship nearest to the cursor, each one after it the next to the right on the screen, then round again. Nobody comes twice before all had their turn, also when they swim about. After 2.5 s without a press the round starts anew from the ship that he has. When it falls, the lock goes on by itself. No words, no sounds, no letting go (`tabs()` in lock.js).
- **The other circles** are dim and never gone. Those that the crew is solving are brighter.
- **Kill chain:** it begins with the click, goes for the core, and nothing in it spares a ship ("kill chain should be for inflicting massive damage, period"). Damage by place from ordinary shots stays.
- Not in this version: the last round on the great gun and the new endings (commit 874fc5e2). Their code is in the history of this branch and comes back in a later package.

## Version 27i (2026-12-29): two windows on a weakened ship

"there's another firing window that appears on the ring for disabling the ship. it's green." "then make the kill chain color into something unmistakable." "ensure that some ships naturally get disabled during combat and that manually triggering disable with a green shot still damages the ship."

- **When:** in the same state that opened the kill chain before (`ready()` in lock.js). Two windows lie on the ring itself, always half a round apart, each .3 of a radius to both sides of its middle. The gun line goes round once in 3.3 s and meets one after the other. Which one comes first is a coin toss (`DUO`).
- **Magenta (#ff2bd6)** starts the kill chain. Nothing else has this color. **Green (#3ddc6a)** takes out the engines and 15 % of the whole hull, but it leaves at least a tenth, so this shot alone finishes no ship. The ship drifts out, dark and slowly turning. Nobody shoots at it and it does not come back. Any place in a window counts.
- **Beside both** it is an ordinary shot, and the ship fights on. While the ship is weakened there is no other strip and no other lock on the ring, and no word beside it.
- **Green means "this ship drifts out".** So a capital ship, a cruiser with a hull of 200 or more, and an ace show only the magenta window until their hull is below 40 %, the same line as for ordinary fire (`yields()` in lock.js). Below it the green one stands there too. A test hits every green window that is shown, and each one disables its ship.
- **The windows of the chain itself stay gold.** Its times were tuned with his clicks on the gold ones, and magenta is less than half as bright before fire.
- **Ships still drift by themselves** when ordinary fire breaks guns and engines. Fights 1 to 3, a fair and a good hand, 30 each: 95 of 577 beaten ships (18 % of the cruisers, 15 % of the escorts), before 100 of 569. A hand that takes the green one where it stands: 202 by the green shot and 113 by themselves, of 558. A test guards it.
- **Odds:** three ships, fair hand, 79 fights: 50 won before, 52 with the magenta window, 55 with the green one. Six ships, good hand, 49 fights: 45, 46, 45.
- **Colors** checked against every mark, before fire, before a bright planet and as red-, green- and blue-blind people see them. The two are far apart in all of them. For red- and green-blind people the magenta is a blue, near the crew marks: its place on the ring and its width tell it apart. For blue-blind people it comes near the red of their shots, which stay outside the ring.
- Lesson: the step of the chain shows both windows, and a new step lets him disable one ship.
- **LOCKED** ("move it closer to the ring and fade it"): 30 instead of 64 units from the ring, clear of the windows and the gun line. It fades to 35 % when a ship is behind it, as it already did for a shot from the left.
- **Words over a ship** ("Out of the fight" and the like) keep off the ring, the green place of the dodge and the red crescents. News of another ship waits until he has dodged.
- **Deaths:** seen from the seat, the fire takes both halves of the hull soon after the break (`DIES.burns`), so no whole dark hull stands before its own blast: about half is left 1.2 s after the kill, nothing after 2.1 s. The Navy's and UIC's broad hulls go more than three times as fast (`SOON` in lock-ends.js): a tenth is left 0.9 s after the kill, nothing after 1.1 s. Close by, after a cut of the great gun, and for the Reach nothing changed. The Guild's hull in this scene is small and its blast was half as wide as the others: its core is 1.7 times as large now.

## Version 27k (2026-12-29): small chevrons instead of the red arcs

"the red arcs are way too big under the enemy ships. make them small little single chevrons", "not under it, but aligned with its red firing solution line"

- One chevron for each ship that has a lock on him, on that ship's red line, close to the ship, and it points along the line at his ship (`grasp()` in lock-hud.js, `CHEVRON`). 12 wide and 6 deep on a screen of 810 lines, the same on a small and a large ship.
- Each shot that follows makes it brighter: .4, .55, .7, .85, 1. That is the only sign of how strong the lock is. The faint thread along the line stays, and it no longer gets thicker.
- When the place close to the ship lies in his ring, on a shot that comes in or on a word, the chevron moves along the line toward him until it is free. A test plays 5 fights with 1 to 8 ships: in 3 of 100 pictures there is no free place, and it is left out.
- The two arcs round a ship that fires without a lock are gone in the difficulty test as well.
- The three short marks under a cruiser or a capital ship are another thing: so far its great gun is charged. They stay as they are.
- `RULES` in ladder-page.js is 27k. A run that began under older fight rules stays in the record, but it can no longer be continued.

## Versions 27l and 27m (2026-12-29): no chevrons, the red line itself shows the lock

"drop chevrons and yes make the line more intense and at max lock give it a kind of pulsating energy to represent its danger"

- A ship that has a lock on him has one whole red line, from that ship to his (`grasp()` in lock-hud.js, `GRIP`). A thin dark edge keeps it clear before fire and a bright planet.
- Each hit under this lock makes it brighter and thicker: .82 and 1.9 wide, .91 and 2.5, 1 and 3.1 (27l began at .66 and 1.5: in the real picture the first step was nearly lost between beams). The third step is the full one. In 72 counted fights on Normal the second hit under one lock came once and the third never, so more steps would not be seen.
- The line pulses: faint when the lock closes (.35), strong after the first hit (.8), strongest after the second (1). Long soft swells run from the enemy to him. Their beat is the way to that ship's next shot: .7 in a second right after a shot, 2.6 right before the next one and while it is on its way. It runs on the clock of the fight, so it is slow in slow motion.
- Why so early: of 206 locks in his own fights 200 broke before a hit, 6 after one, none after two.
- The ship that shoots next pulses most, the others with a third of that. Near his ring and near his ship each line steps back, so the red crescent and the mint place stay the brightest things there.
- Before the first hit the bright end still runs to the ring, as on every red line.
- A perfect dodge takes the line away at once, and it falls to pieces. After more hits the pieces are thicker.
- With reduced motion only brightness and thickness change.
- No rule of the fight changed.
- The browser test also keeps two moments without marks, with everything the marks are drawn from. They are for the pictures of the coming clean-up of the marks.

## Version 27n (2026-12-29): the great gun's cut, each maker's own end on top of the full explosion, and the Reach screams

- **Great gun:** the steel between the halves sags, snaps and whips back, and one point of a star breaks off. The scar is white hot again from the ship to beyond the eye. On the other side of the ship it runs out into the distance, so it no longer ends in a hard point.
- **Deaths:** "every ship dies in a real explosion, and a faction's form adds to it, never replaces it." Every maker has the whole blast that all had before (`CORE`, the same small blasts before and after it). On top: lightning (Navy), nevenite that falls in first and is called back at the end (NMB), light along the planes of the crystal (Congress), a green field that folds in like a cage (UIC), lights that go out one by one (ASI), burning fuel and crates (Guild), molten gold and cells that go up along the keel (Federation), more smoke and a reactor that goes last (Union). The Reach is unchanged.
- Counted in the stand-in: the fire of every maker is as large as before 27n or larger, in width and over time.
- **The Reach scream** when they die, by the size of the ship, and cry out at a heavy wound ("they need to scream in agony as they die").

## Version 27o (2026-12-29): both windows below 60 % of the hull, on every ship

"they shouldn't be available until the same relative hull strength and kill chain should be narrower than disable." and "sure, try 60%"

- **When:** a ship shows both windows as soon as its hull is below 60 % (`DUO.hull`), small ship, cruiser and capital ship alike. Before, the first broken part was enough, and a large ship showed the green one only below 40 %.
- **A broken part takes a fifth of the hull with it** (`TORN`), on enemies only. The hull now says how badly a ship is hurt. Without this rule cruisers never came below 60 %: they went at about 92 %, by the great gun or because their parts were gone. `TORN.hull = 0` takes this rule out again. It never finishes a ship alone.
- **Widths:** the kill chain window is .30 s of the hand wide, the disable window .50 s (`DUO.half`).
- A green hit disables every ship that shows the window, a capital ship too.
- What follows from it: a capital ship that lost guns, engines and a third part is at 40 % at most, and drifts there. A cruiser that a full kill chain hits does not survive it.
- The colors of the windows and everything else on the screen stay as they were. He has not chosen the new look yet.
- Counted, 300 fights before and 300 after, one to six ships, once with a hand like his and once with an average one: he wins 294 and then 293, the average hand 162 and then 159. Kill chains in a fight: 1.4 and then .9 (average hand .7 and then .3). Small ships show the windows in 93 of 100 cases (before 97), cruisers in 53 (before 98). Most of the others go to the great gun. Ships still drift by themselves: 147 of 1033 (before 170).
- **UIC's death** has no thin green ring any more. It looked like the mark that he dodges by.
- **The great gun's scar** fades out on the far side while it is still broad. Its end was a needle in the open sky.
- `RULES` in ladder-page.js is 27o: the rules of the fight changed. An unfinished older run cannot go on, it stays in the record.

## Version 27p (2026-12-29): the Reach dies as in 26b again

- Its core burned 3.6 s instead of 2.6 s since the other makers got their own end. In that last second only brown smoke was left, and it hid the torn pieces between the halves. Now each maker says how long its fire burns (`stays` in lock-ends.js), and the Reach is back at 2.6 s. Counted draw for draw in the stand-in, its death is the same as in 26b.
- **The page as it is served** has 19 files less: where the page asks for a hull or a paint by its name, it asks ship-pack.js directly (page.cjs). So the 16 new sounds of the great gun and the Reach fit under the limit of 512 files.

## Version 27q (2026-12-29): one tidy look for the fight screen

"ui cohesion pass. it's got bloat and drift." He chose version 1 of the pictures, with changes: "remove "locked" from the side and keep only the marker above the ship. i don't want a disabling shot to be blue, i want it to be a teal, for mercy, and i do want the kill chain to be an angry cancerous color, magenta can work if the color is right. the gold on gold simply isnt right, so maybe gold should be reserved for the perfect window and the ring itself becomes another simpler color."

- **Colors, one meaning each:** white = facts and a solved ring, blue = yours, gold = only the perfect moment (the perfect band, PERFECT SOLUTION, the glow when the line stands right, the gold window of the chain), red = danger, mint = dodge here, magenta = kill chain, teal = disable.
- **Teal against mint:** the first teal was too near to the mint dodge mark for a reader who did not know the screen. It is now darker and further toward blue (`SPARE`), a filled block against a thin pale arc. The dodge mark did not change.
- **Two line widths** (`THIN`, `THICK`; the red line keeps its three steps) and **two letter sizes** (`SMALL`, `LARGE`).
- **Gone:** the word LOCKED, the turning mint arcs, the three red marks under large ships and their step in the lesson, the circle that shakes apart, the box round the key that helps now.
- **The mark over the ship that Tab holds** is now the only sign for it. Where a shot passes through its place it dims and does not go away: before, with six ships, it was gone for 45 of 100 pictures, now for 1.
- **The row of keys** at the bottom stands in the first ten seconds of a fight (`KEYS`) and in the pause.
- No rule and no number of the fight changed, so `RULES` stays 27o.

## Version 27r (2026-12-29): the counter-shot, on trial

"sometimes when i'm dodging my firing solution simply never aligns with the enemy ship ... there needs to be a mechanic to ensure i can get a shot out", then "try A with 2". One switch, `how.counter`; off, everything is as before.

- **Why he had 2 shots in 39 seconds:** the line crawled at an eighth of its speed whenever a shot was in the air, and each dodge that only grazed started it over. With five ships there is always a shot in the air. A test hand set to his numbers (it dodges .06 s late with a scatter of .11 s, so four of ten dodges are grazes, and it waits for the bright band) fires 5.3 times in a minute of the fight. He fired 4.9 times. Without the crawl it is 11.7, without the new start 7.7, without both 13.3. Flying after a dodge, the cursor, the steadiness and the held ship make no such difference.
- **Two perfect dodges in a row** (one press each) swing the line in: it starts `COUNTER.lead` before the window, at the place where the window already is, with all guns loaded. Every shot of theirs stands still until he has clicked or the line is through, and then none is nearer than half a second. Their charge is silent meanwhile. If the line was about to come anyway, it stays, and only their shots wait.
- **It waits for him:** his cursor is on a target that is solved (`SWEET.lock`) and that a gun can reach. A graze keeps what he has, a full hit takes it. A click too early costs the moment, as in every pass.
- **The line does not crawl any more, and a graze does not start it over.**
- **Kill chain:** on a weakened ship the line comes to the kill chain window first and then to the disable window, and their shots wait through both. While a chain runs the count stands still.
- **Great gun:** nothing changes. The perfect hit counts for it like any other.
- No new mark. The difficulty test says it in one paragraph on its start screen, the list of controls in one sentence. The record of a fight counts `counters`: [earned, fired].
- **Counted,** 100 fights each, before and after (his hand / an average one / a good one):

| Ships | won | shots a minute | longest gap, s |
|---|---|---|---|
| 1 | 100, 100 / 100, 100 / 100, 100 | 12.3, 13.6 / 16.0, 16.6 / 18.0, 17.6 | 5.0, 4.8 / 4.5, 4.3 / 3.8, 3.8 |
| 3 | 65, 82 / 66, 84 / 100, 100 | 10.1, 14.6 / 13.0, 17.7 / 16.0, 20.5 | 9.7, 6.4 / 7.2, 6.1 / 6.0, 4.8 |
| 4 | 31, 63 / 43, 69 / 96, 100 | 7.7, 14.5 / 12.4, 18.2 / 15.6, 20.1 | 11.8, 7.2 / 8.2, 6.3 / 6.7, 5.3 |
| 5 | 8, 46 / 14, 51 / 96, 95 | 6.1, 15.1 / 10.4, 18.8 / 15.1, 20.9 | 12.5, 7.8 / 9.2, 6.2 / 7.6, 5.8 |

- **What it costs:** three ships are easier than the fight that he called perfect. That fight now has four ships (63 of 100, before 65 with three). No number of the enemies was changed for it.

## Version 27s (2026-12-29): four small faults from the check of 27q

- **Heat has its own orange** (`WARM`). It was the red of an enemy's shot, and the lesson says "Orange is heat".
- **PERFECT SOLUTION** looks for a place off the circles of other ships and off other words.
- **The key that helps now** never stands on another word. It lay on the distance while the line was in the kill chain window. With no free place it waits.
- **The mark over the held ship** is there as long as that ship is on the screen. With no free place it stands dim.
- **The check for the teal window** never found the line there, because it waited for full speed, and the fight slows down while the line is in a window. The windows are not rare: with a hand like his they stand 82, 74 and 70 of 100 seconds that his target is below 60 % (1, 3 and 5 enemies), before the counter-shot 79, 78 and 74. The rest of the time the ship is not solved, or not yet for .8 s. Nine of ten weakened ships show them at least once.

## Version 27t (2026-12-29): the two windows in stronger colors

- The Maintainer: "i dislike all the neon. just make the magenta/teal more vibrant on the current color/setup". Nothing else on the screen changes: same sizes, same dark edge, no more light.
- **Magenta** (`KILL`) from 228, 6, 96 to 255, 0, 144. It is farther from the red of their shots than before.
- **Teal** (`SPARE`) from 0, 140, 152 to 0, 214, 196. It is still told apart from the place of the dodge: that one is thin, pale and outside the ring, the window is a full block on it.
- Judged on drawn pictures at 1366 and 2560, on black and over beams.

## Version 28 (2026-12-29): three Union cruisers, the hull decides the weapons

Step 1 of the plan for the hulls. The Maintainer: "a hull should decide the weapons", "I like specialized hulls, and I want there to be bonuses for having more weapons of the same category". Then "d. ok".

- **The pick** stands under the size of the own ship, for the Union and its cruiser only. `HULLS` in lock-ships.js: model, length, shield, guns, missiles, and the mounts as they stand on the model.
- **Standing Order** (Lance) is unchanged in every number. A test compares it, and 600 counted fights end the same to the last digit.
- **Syrtis Major** (Gun): seven equal railguns. Four look ahead, or four to a side. They are the same guns in three groups, so the groups share one time to load (`clock`) and one magazine, and only one group fires. A great beam along the spine has the rules of the great railgun. Shield 64, not 46.
- **Baikonur** (Missile): 32 / 11 / 3 / 3 missiles, four torpedoes with the second tap. No battery and nothing along the spine: Space says so.
- **The bonus** (`loads`): each further gun of one kind takes 6 in 100 off the time to load, 30 at the most. Five guns: 3.8 s, as always. Seven: 3.5 s.
- **Not in:** damage of single mounts and modules (step 2). The difficulty test always flies Standing Order, so its runs stay comparable.
- **Start numbers, to be tuned by play:** the shield of 64, 24 volleys for the railguns of Syrtis Major, 7 heat for each volley, all missile stocks.
- The great beam uses the scene of the great railgun in the blue of the Union's beams, with the same sounds.

## Version 29 (2026-12-29): test 1 of the last two difficulty tests

- **Windows:** the line goes round at one speed in every pass (`SPIN`). Before, the dice made it 2.6 to 3.7, so the same window looked up to 40 % wider in the next pass. The two windows of a weakened ship open at a solution of .95 and stay down to .6 (`CHAIN.keeps`), so one hit or one slip of the cursor does not take them away.
- **Kill chain:** the ring is white, as in the fight. Only the window is magenta.
- **Great gun** (`lock-line.js`): the ship swings into the line of its barrel in the first .5 s of the charge. Thrusters at both ends push it round, then the others catch it. Barrel, shot and target are one line, and the charge takes no more time than before. Before, the bow could point 17 degrees past the target.
- **Emergency burn:** a lesson step of its own, done by hand. In the fight a large sign, "Right click twice", under or over the circle, never on a red moon. It comes when three ships have locked the player, or two while the shield is under 30 %, and only while the burn is free. Counted, 100 fights with a hand like his against five ships: about one sign in a fight, and it stood there within the last 8 s of 38 of 52 lost fights (the old rule: 19). Counted again with the sign itself after the browser check: 38 of 52, shown 1.3 times in a fight, never without a lock on him. It takes the place of the key that mends the shield, and while the windows of a kill chain are open it comes only when two shots that he does not dodge would end him (`doomed`).
- **What the burn is worth today, counted:** in the 12 s after two locks and a low shield he loses 15 instead of 36 points of hull and shield. Over the whole fight it wins nothing: 48 of 100 with it and 48 of 100 without it. No number was changed.
- **Planet** (`WORLD.is`, options `whole`, `scale`, `soft`, `coast`, `glint` of `horizon()` in fx-planet.js; without them it draws as before): its star stands up and to the right behind it. Most of it lies in the night, with one bright blue edge and soft white clouds. Before, the star stood behind the player, so the ball was evenly lit, its clouds were too bright for their picture and came out flat beige, and their smallest heaps were finer than a point of the picture and looked like sand.
- **The ring in a dodge**, in 1.2 s at 2560, counted in 40 fights each, before 27u and now: one ship 270 and 272 px, three 243 and 232, five 172 and 173. The own ship moves aside, so the ring always did that. Nothing changed.
- **Difficulty:** the start page and the results call Normal, Hard and Elite the difficulty, and say what they change: how much of their lock is left after a perfect dodge.
- **Counter-shots:** the record keeps how many were earned, fired and perfect, and how far each was beside the middle of its window (`aims`, ms, below 0 is early).

| Counter-shot window | Its width, ms | Perfect, 3 / 5 ships | Wins of 100, 3 / 5 ships |
|---|---|---|---|
| as it is | 145 / 136 | 72 / 71 % | 83 / 38 |
| 75 % | 104 / 96 | 63 / 59 % | 85 / 38 |
| 60 % | 84 / 80 | 58 / 48 % | 83 / 36 |

The perfect window of an ordinary pass is 80 to 87 ms wide. The test hand scatters by 70 ms, because with that it hits as many perfect ordinary shots as the Maintainer did (53 %). On a ship with two windows the counter-shot's window is 300 ms wide.

## Version 41 (2026-12-31): four strong missiles, each with a moment

Difficulty test only (`SERIES.few`, rules 41). Every other fight stays as it was: without `how.few`, 36 fixed fights end the same to the last digit. All numbers stand in lock-few.js (`FEW`, `STRONG`).

- **The choice:** four missiles of four kinds before each battle, any mix, by key 1 to 4 or by click. The screen says which ships come and how large their shields are. The last choice stays. Hull damage carries over after a win, the shield is full again each battle, and a loss brings a fresh ship.
- **Breaker (1):** takes the whole shield for 15 s, while it is up. A large shield (35 points or more) takes the engines with it, and that costs hull as every broken part does. **Torpedo (2):** ends a ship whose engines are out. A ship much larger than his keeps 30 % of its hull, and ends when it has 60 % or less. **Pulse (3):** stops every gun that charges, of all their ships, for 8 s. It counts when any gun charges, whatever ship he aims at. A spinal gun that it stops costs its own ship 40 % of its hull, and never ends it. **Disruptor (4):** while the shield is down, keeps it down and stops engines and guns for 5 s, so a Torpedo fits next. A ship much larger than his keeps its engines. No moment tells how much shield or hull an enemy has left: up and down show on the screen, and the word BREAKER comes only for a full shield.
- **Wrong moment:** the missile is lost, and nothing happens.
- **The alert** names the kind and its key under the ring, in blue. Danger always comes first. It speaks only for a missile that is worth it: with fewer missiles left than ships only for the largest ones, a Breaker only on a large shield and when he is outnumbered, a Disruptor only on a ship that it holds, and a Pulse only when two guns charge, a spinal gun does, or no more than two ships are left. After one word it is quiet for 6 s, unless that missile hit. The Torpedo and the Pulse against a spinal gun do not wait, and while a spinal gun charges PULSE comes before every other kind. R fires the kind that the alert shows.
- **Their missile ships** carry the same kinds, one missile at a time, 6 s of flight, and chaff answers each one. They launch only while he has chaff.
- **Changed for him:** the Torpedo takes a third of a full hull at most and comes only when his engines are damaged. The Disruptor holds guns and thrust for 3 s, not 5, and the dodge, the emergency burn and chaff work. The Pulse sets his solutions back to 30 %, and his railgun loads again. The Breaker takes the shield.

## Version 39 (2026-12-30): one set of numbers for the balance of combat
All numbers stand in lock-tough.js. A fight has them only with `how.tough` and `how.tricks`; `SERIES` in ladder-run.js switches them on for a whole run, together with `RULES` in ladder-page.js. Without them every fight is as before (lock-tough.test.mjs).
- **What the numbers have to do.** At equal numbers a good player wins most fights with beams alone. Alone against two he wins about six of ten with beams. Alone against three, beams are a rare win, and missiles, the railgun and wingmen make it fair. A fight at equal numbers with one ship each takes 40 s at most. An outnumbered fight that is right ends narrow, with about a third of the hull.
- **The set `swift`.** Hull 1.2 and shield 1.3 times, because more health alone only buys time: twice the hull made small fights 16 % longer and no harder. Instead they aim 2.2 times faster, come back sooner, attack together more often, and what grazes costs 1.5 times as much. One full hit takes half the hull at most, as before. Each wingman takes part of that pressure away (`lawNow`). More than three ships fight with `crowd`: less hull, no more pressure.
- **Narrower.** Perfect 68 ms (81), counter 70 (84). The kill window keeps its 74 ms. Both windows of a weak ship open at 40 % hull with the shield down (60 %). Core hits and broken parts end a ship only when its shield is down and its hull is worn.
- **Tricks of one to three ships** (`TRICKS`). Uneven: the shot is faster or slower, the crescent and the sound with it. Double: a thin second crescent stands behind the first. Fake: an outline with no green place and a dry click in the place of the growl. It goes away before the moment to dodge. Each shows itself in its first moment, so none is a coin flip.
- **Escorts.** Every shot at them hit, and three ended one. They hold four times as much now (`guard`) and hit three times as hard (`wing`).

The test hand `tested` is fitted to a run of all twelve battles by a person: 64 % perfect dodges, 46 % perfect shots, some of both much too early or late. 28 fights each, so give or take 9 in 100:

| Ships, his side first | All weapons before | All weapons now | Beams alone now | Hull left now, all / beams |
|---|---|---|---|---|
| 1 against 1 | 100 % | 93 % | 86 % | 80 / 73 |
| 2 against 2 | 100 % | 96 % | 82 % | 71 / 71 |
| 3 against 3 | 96 % | 75 % | 64 % | 66 / 30 |
| 1 against 2 | 96 % | 86 % | 43 % | 63 / 32 |
| 2 against 3 | 79 % | 89 % | | 61 |
| 1 against 3 | 96 % | 57 % | 7 % | 58 / 18 |
| 1 against 4 | 68 % | 21 % | | 37 |

A very good hand with beams alone wins 100 % at 1, 2 and against two, 93 % at three each, 54 % against three. The twelve battles for the fitted hand: 75, 69, 94, 81, 41, 81, 64, 58, 79 and 71 %. How much an uneven shot upsets a hand is a guess (`RHYTHM` in lock-robot.mjs), so only a person can say how hard the tricks are.

- **Clicks in the kill window that did nothing.** A click on the drawn line in the drawn window opens the chain. Outside of its 37 ms to each side it was an ordinary shot, and nothing said so: of the seven clicks beside it whose time was kept, all came 50 to 195 ms late. Now EARLY or LATE stands where he clicked, the click counts for the picture that he saw when that is better for him (`fire(seen)`, 35 ms at most), and the record keeps how far each click was off.
- **The railgun and Space.** The prompt showed as soon as the gun was ready, and nine times in ten the bow was not on the target then. A press only turned the ship, and 48 of 111 presses never fired. Now `rail` says what a press would do, the ship turns twice as fast while the gun waits, a dodge keeps the bow where it is, and 66 of 98 presses fire. The record keeps each press and its result.
- **All of it at the ring of his target** (`stands`, `gauges` and `says` in lock-hud.js, `NOTES` in lock-alerts.js). Left his hull, right the shield side that faces the target, each a number without a word. Below them a small missile mark with the count, and a gun only when it counts rounds and is the strongest that fires, or runs low (`GAUGE.lean`). Above what his ship says, below the alerts. SHIELD DOWN goes after 2.5 s, because the red 0 stays. What his ship says comes in from below: the newest in front, the one before higher, smaller and dim, two at most, 2.5 s at least, and as long as it is true. The arcs stand outside of the red moons and give way to one that passes. With the target out of the picture or at its edge, all of it glides to one steady place above his ship. Outside the hull is room for armor.
- **No health of an enemy.** Nothing on the screen tells it, not even with the best sensors. Only the thin circle of a ship that is weak enough for the two windows takes a shade of magenta, one step, and only while his own sensors work (`weak` in lock.js).

## Version 38 (2026-12-30): short alerts, a spinal gun that speaks, real barrels, three questions
The first notes from a run of the twelve battles. No strength changed.
- **One place for every alert** (lock-alerts.js), below the ring: one word between chevrons and its key under it. EVADE (great weapon, or three locks with the emergency burn ready), MISSILES, BEHIND, RANGE. Only the most urgent one shows. RANGE is new and pale: beyond 3.3 km his solution hardly grows. A key stays for 2.5 s at least and then fades; when it would be wrong by now, it is dim while it fades. `form()` in lock-hud.js draws it, and another form can take its place there. The lines with DANGER and the second prompts for the same key are gone.
- **The spinal gun was silent.** The gun charges only when his emergency burn is ready again, and that took 60 s after a burn that no gun had aimed at. One double right click in the first 2 s kept the gun silent for a minute, and by then its guns were broken: 16 of 16 battles of a good test player. Now the burn is back after 12 s (`wasted`) while such a gun works, and after 25 s as before when it answered a shot. The charge takes 7 s at most, a ship that he only held up charges again after 1.5 s, and it holds its line while it charges: no break, no way out of his shots. In battle 9 it is ready from the start. Breaking its guns still ends it.
- **Real barrels** (lock-guns.js). Before, a gun was taken without a look at what stands before it: 170 of 445 shots went through the own hull, 374 left a barrel that pointed elsewhere, and all missiles of the player began in the middle of his ship. Now a barrel fires only when it turns to the target and its line is free, held against every triangle of the ship. A turret may turn farther than its idle swing when nothing is in its way. If no main gun is free, the ship rolls until one is, at the latest while it takes aim; that is only the picture, and the rules do not know it. A lighter gun fires when the roll is not done yet, so no shot is lost. After: 0 of 725 shots, 0 of 170 missiles. One look costs 0.07 ms.
- **After each battle**: fun, difficult, fair to him, and a comment that can stay empty, on one screen. Keys never answer while he types.

## Version 37 (2026-12-30): one run of twelve battles in the place of the four tests
One Start button, one run, about a quarter of an hour. The rules of the battles: ladder-run.js. The page: ladder-page.js. The ship count test, the attack styles, the mixed battles and the list of flying fights are gone, with ladder.js, ladder-styles.js, ladder-mixed.js and ladder-flight.js. Saved results of all of them stay where they are. What the tests of the rules still need stands in lock-lineup.mjs.

| Battle | Ships | What it is there for |
|---|---|---|
| 1 A chase | a cruiser that runs | W. It starts 5 km away, and his guns can't fire at it beyond 3.3 km |
| 2 A ship behind you | a cruiser that runs, a gunboat | A, D and S. The gunboat starts behind him, with a pilot of level 5 |
| 3 Missiles | a missile ship, a gunboat | decoys |
| 4 A spinal gun | a siege ship, a gunboat, a gunship with three shots | the great weapon and its warning |
| 5 A pack behind you | two gunboats, a gunship | repairs on E. It starts with broken engines |
| 6 Two very good pilots | a cruiser (7), a gunboat (10) | does he see a good pilot |
| 7 Your escort | a cruiser that runs, two flankers | what an own escort does |
| 8 A good captain | a flagship (captain 8), three ships | a captain who leads, and whose pilot is the best (gunship, 8) |
| 9 Missiles and a spinal gun | four ships | both warnings at once |
| 10 Six ships | six ships | a crowd |
| 11, 12 | the two closest of the ten | which strength is right, and how much is luck |

- **The same for every run**: ships, crews, places and luck of battles 1 to 10 (`SEED`). So two runs with equal rules can be compared. 11 and 12 come from his own results (`close`): the least hull left in a win, or the least hull of theirs in a loss. After a win every post of their crews is 2 levels better, after a loss 2 levels weaker. One level alone does not show in one battle.
- **The record of each battle** (`GOALS`, `chances`): did the one thing that it is there for come up, and did he use it. New in lock-record.js: the closing speed with W and without, how long a ship sat behind him and what shook it off (A, D, S, his escort, its end or nothing), how many ships shot at him, how many of his shots they slipped, how much hull they had left. The pictures in a second are the middle of the battles. The old number came from the last moments behind a question and said too little.
- **Two taps** after a battle, fun and fair, and a third one in battles 6 and 8: which ship had the best pilot. At the end one line for each battle says what happened in it.
- **What test players do in it.** The planned thing comes up in 80 to 100 of 100 battles. Wins of a hand like his (`fair`), 20 to 40 battles each: about 100, 92, 96, 67, 67, 85, 50, 22, 55 and 16 %. A better hand (`good`) wins 94 to 97 % of 7, 8 and 10. The strengths of 8 and 10 are open until he has played them.

## Version 36 (2026-12-30): a chase that he can feel and follow
What it is for: he sees where every ship is, feels the chase, has a reason for S, and can tell the ships apart.
- **The edge of the screen** (`away` in lock-hud.js, `AWAY1`). A ship out of the picture has its own shape there, with the bow to where it is, and its kind beside it. The shapes are cut from the real models, seen from above (lock-shapes.js). Pale red: an enemy. White and larger: his target. Red: it has a lock on him. Blue: his escort. "behind you" stands under the name of a ship on his tail. They are drawn last, so each finds a place where it covers no shot, no red line of another ship and no word. Without a place it is not there for that moment. A ship behind the eye now stands on the side where the line to it leaves the screen (`edge`), and the ear hears it on that side too: before, it heard it on the other one.
- **Which ship is which.** Every enemy has one name everywhere (`kindOf`): in the text before the fight, beside his target, at the edge, and on the buttons of the question after the fight, where its shape stands too. The question comes only when no two ships are of the same kind, and "Not sure" is an answer.
- **W burns** (`BURNS` in lock-wings.js). Before, W was the thrust that his pilot took anyway, so nobody got nearer to a ship that ran. Now the main drive gives 1.8 times the cruising speed. It costs 17 heat a second, stops at 88 before the guns lock, and comes back at 62. The picture (`THRUST` in lock-stage.js): long flames, the ship leaps ahead of the eye, the view opens by 8 degrees, the streaks of the dust get longer only while it burns, and the closing speed stands under the distance.
- **S brakes** (`BRAKES`). A ship close behind him can't stop, flies past his side and stands before his bow. It fails when that ship is far back, and a pilot of level 6 and more sometimes sees it coming and brakes too. He is slow then, and everybody else solves him 35 % faster. A and D stay the safe way out: they shake all of them at once.
- **They dodge his shots** (`EVADES`). A pilot sees a volley of slugs coming and tries to get out of its way: a good one more often and sooner. The shots that arrive after the ship has left hit nothing. Often it is too late, and from close by it always is. Beams, missiles, the perfect shot and the chain hit as before. The words: "They dodged your shots", "They dodged, 2 of 4 hit", "They dodged too late". The old word "They dodged" meant that his aim was thrown back. It says "They broke your aim" now.
- **Prompts** (lock-now.js), in the form of the others. "A or D, breaks away" when a ship on his tail begins to solve him. "Hold S, it flies past you" only when it works for certain. "Hold E, repair engines" (or guns) once for each time that the part breaks. One line before the first fight with a flanker says what A and D do.
- **Four new fights after his five** (`NEW` in ladder-flight.js), one new thing each: missiles in a chase, a spinal gun with flankers, a pack behind him, then all of it. His five fights and the one with six ships have the same ships, levels and seeds as before. A second button starts only the new ones.
- **The record counted every click in a kill chain window as lost**, because it looked before the click was told (`windows` in lock-record.js). In his run 4 of 6 were clicked and 2 opened a chain. Now it also says which window it was.
- **Speed.** One picture program was built in the middle of a fight, at the first smoke. Now none is: it is built while the ships load.
- **How hard.** Test fights with a hand like his (`fair` in lock-robot.mjs), before and after. With the keys means that the hand also uses W, S, A, D and E.

| Fight | Before, 120 fights | After, 120 fights | After, with the keys, 60 fights | Time with the keys |
|---|---|---|---|---|
| 1 runner | 100 % | 98 % | 100 % | 17 s |
| 2 on his tail | 90 % | 90 % | 88 % | 32 s |
| 3 screen | 59 % | 63 % | 63 % | 40 s |
| 4 elite | 78 % | 78 % | 77 % | 31 s |
| 5 captain | 27 % | 28 % | 35 % | 40 s |
| 6 missiles (50 fights) | | | 94 % | 40 s |
| 7 spinal gun (50) | | | 84 % | 52 s |
| 8 pack (50) | | | 76 % | 34 s |
| 9 all of it (50) | | | 68 % | 93 s |

## Version 35 (2026-12-30): he sees and hears what no dodge answers
His words: "there needs to be good audio identifiers for nearby missiles and spinmal attacks like with the firing solutions. i can dodge firing solutions by sound alone", "i'd win if i could see them better", and on the look "should be more minimal in nature", "clean up the crescents a bit more", "it's great weapon, one point".
- **Crescents.** Each is one blade that tapers to a hair at both ends (`blade`, `BLADE` in lock-hud.js): no glow, no trail. A great weapon, whatever it is: two blades, and one point toward the ring. The tip of the point stands where the edge of the other blades stands, so the moment stays the same. The great blade closes in over the whole aim of a spinal gun. While the gun only charges no blade comes, because an evade is lost then.
- **Missiles on the ring.** Four darts, on both rings. One goes dark for each decoy.
- **Words under his ring** (`danger` in lock-now.js): DANGER: MISSILE and DANGER: CRITICAL, the same for every faction and every weapon. CRITICAL wins. The key stands under it, only while it helps, and only on the levels that show keys. The key for missiles goes before the key that breaks all locks.
- **Sounds** (`WARNS` in lock-ears.js, made by tools/music/storm_warn.py). An ordinary shot is a charge that climbs, so none of these climbs. Missiles are a ratchet: single teeth, then double ones when decoys work, faster the nearer they are. It steps back while an ordinary shot comes in, and stops with the last decoy. A great gun growls while it charges, and gets loud and torn while its aim stands.
- **The end of his ship** ("they spin forever and form a weird formation"): nothing ended the missiles once the fight was over. Now half of them hit the wreck, the others fly past its sides and explode in space beside it, where the picture still shows it (`ended` in lock-mix.js). After a win all of them fly past.
- **The two fights with three ships are harder** by skill alone (`CREWS` in ladder-mixed.js): a captain who presses and crews who aim sooner. Counted, 100 fights each with a hand like his: won 77 to 68 and 87 to 70. The fights with five and six ships stay as they are until he has played them with the warnings.
- **Browser scenes.** `LADDER_RUNS` has the new part `warn`.

## Version 34 (2026-12-30): test 4, ships that fly
The order was: "plan another diff test where enemy ships begin flanking and trying to get behind the player. there needs to start being some serious 3d movement where the player is attacking their locked ship and it's running away". The plan was half a page, and the answer to it was "yes to all".
- **Ships that fly** (`Wings` in lock-wings.js, only with `how.flies`). Every ship has a place, a speed and a mass of its own. Turning, speed and push come from its length; the push to the side comes from its faction. His ship flies by itself as well. W held closes in, S held moves away, A or D breaks hard to a side and throws back the aim on him. Q and E carry no distance any more: "Yes, drop Q and E".
- **Behind a ship** (a cone of 120 degrees at its stern) a solution grows 1.7 times as fast. The rule is the same for him and for them. A full hit from there always breaks the engines. Counted: with one escort of his own a flanker sits behind him for 50 to 64 percent of the time instead of 68 to 74, with two escorts 34 to 48.
- **Four posts, levels 1 to 10:** captain, pilot, gunner, engineer. A level never adds hull, harm, thrust or speed. The captain picks the attack style (free, groups, turns, pressure). When he is gone, the others go back to free fire.
- **A ship behind him** (`tailed` and `fits` in lock-eye.js): the eye moves back, up and to a side until his ship, that one and his target stand in the picture whole and clear of the row of keys. No new mark. The first way (back and down only) left that ship out in 4 of 6 pictures of run 40. Counted on recorded fights at 1366 x 768: all three whole, before and now, in percent of the time: one flanker 51 and 98, two flankers 81 and 84, elite pair 87 and 100, fleet of four 59 and 91, from 1.2 s after it sits there. His ship is then half as long as usual, about 150 px of 290. The view never stands more than about 55 degrees beside the way to his target, so A still breaks to the left in the picture and D to the right.
- **The menu on E** (lock-cursor.js, `menu()` in lock-hud.js and lock-page.js). Held: missiles in the upper half, orders to the crew in the lower one. Time nearly stops, his lock stays, and the choice under the cross counts when the key comes up. In the middle nothing changes. A dashed cross shows where the cursor comes back: "let's leave a "ghost" cursor when the player brings up a radial so when they let go they can see where the cursor will snap back to". The browser holds the mouse during a fight (pointer lock), so the cursor can really go back. Each fight begins with the cursor in the middle. The browser holds the mouse some moments before it says so, and a mouse move in between put the cursor in the corner (runs 40 and 41): `moves()` now asks the browser itself each time. When a browser refuses that, the drawn cross goes back at once, and its distance to the mouse gets less while he moves. `?free` in the address: the page never asks for the mouse. R only fires now.
- **Three orders to the crew** (lock-crew.js; ours, open to change). Repair guns: 8 s, slow turns and no break with A or D meanwhile. Repair engines: 8 s, guns load at half speed meanwhile. Restore shield: 5 s for 40 percent, his aim builds at half speed meanwhile. A dodge pauses the work, a full hit loses it, a new order takes the place of the old one. One small ring at the part shows the work, dark behind, so that it stands out on grey steel from its first moment. When the work is lost the ring is gone and `Repair lost` stands over his ship, beside what the hit broke.
- **A near miss** costs half beside the perfect moment and all of it at the far end (`how.soft`), only in this test.
- **The fourth test** (ladder-flight.js). A cruiser that runs; the same with a flanker; with two flankers, and he has one escort; two elites of level 9 and 10; a fleet of four with one strong captain and green pilots. Six ships are an extra fight on the page with the results. Before each fight a table says what each ship does. Afterwards he says which ship had the best pilot, and the levels stand only in the table at the end.
- **Counted** with a test player that has a calm hand, Normal: 12 of 12, 12 of 12, 10 of 12, 15 of 16 (elites), 13 of 16 (the fleet of four), 4 of 12 (six ships).
- **The graphics card** (lock-card.js). His browser hides the timer of the card. A fence after each sixth picture says when the card is through, and on the screen after a fight two seconds with half as many points say how much of the time hangs on them.

## Version 33 (2026-12-30): test 3, mixed battles
The order was: "enemy ships with a spinal weapon like that can only be dodged by the double right click evade. when are enemy ships using missiles and spinal weapons? the difficulty test needs to add more ship types in battles in anticipation of squadron combat and fleet combat". The plan was half a page, and the answer to it was "yes to all".
- **The two windows stay** (`duo` in lock.js; the Maintainer, 2026-12-30: "sometimes kill chain / disable are on a ship and they disappear before i can click them"). Counted in test fights: about 3 of 10 pairs were taken away before a click, most of them by his own perfect dodge, which loads the guns and began a new pass; the rest by a ship that dodged. For half of the time that they stood there they were dark, because no gun was loaded. Now they come when the guns are loaded in time, and stay with their guns until the line has passed both. Only another target, the end of the ship or his emergency burn take them away. The saved run counts it (`windows` in lock-record.js: shown, clicked, passed, and what ended the others; `lost` is a fault).
- **The kill chain window is a bit narrower than the perfect strip** (`DUO.half.kill`): 8 degrees and 74 ms, the strip has 9 degrees and 81 ms. It was 300 ms. A block that narrow on the ring is a dot, so it has the form of the perfect strip. The disable window is as wide as before.
- **Colours**: "adjust them to match the hues/tones of everything else in the diff test lock ring". In OKLCH the old magenta had a chroma of .27, blue, gold and teal have .12 to .14 and red .19. The new one has .20 at the lightness of the red. He saw the picture and said "yes, they fit".
- **No words on broken enemy ships.** "Their engines are out" and the like stood there 6 to 9 times in each fight: "i want it gone". What breaks on his own ship is still named.
- **The ship that attacks stands in the picture** (`threatens`, `both` in lock-eye.js). From the charge until the shot is past, and for the launch of missiles, the eye turns, and moves back if that is not enough, so that this ship and his target are both in the picture whole. Counted in six-ship battles: the siege ship was in the picture in 75 percent of the time that its aim stood, now in all of it.
- **Fainter enemy shields** (`CLEAN.foe`, `uRest` in fx-veil.js). At rest an enemy shield has a quarter of the light it had. It lights up where it is hit, and all over when it is nearly gone.
- **The first spinal shot waits** (`how.learns`, `waits` in lock-mix.js; the Maintainer said yes to it on 2026-12-30). In his last four runs the sign for the double right click stood there 28 times, and he used it twice. So the first aimed spinal shot of a run runs into slow motion .35 s before the hit (down to .001 of the speed) and stands there until he clicks twice. The sign stands there on every level, and this evade costs no hull. Who clicks twice in time never sees it. After the first evade no shot waits again. His time for that one is saved with a mark and does not count in the table.
- **A ship without its file.** The first browser run of test 3 stopped before the first fight: four of its ships stand in `roles-gfd.js`, and `page.cjs` did not take that file along. It does now, for every faction whose ships need it. `page.test.mjs` builds both pages as they are served and looks for the file of every ship of every fight, so no browser is needed to find this again. If a ship cannot be loaded, the first screen says so, on top.
- **The third test** (`Mixed` in ladder-mixed.js, `brief()` and `sides()` in ladder-page.js). Four fights against the Golden Federation, always in this order: gunboat, missile ship and cruiser; gunboat, gunship and siege ship; all five types; two gunboats, two gunships, missile ship and siege ship. Before each fight a table names the types, what each does, and what answers it. After each fight: was it fun, was it fair. At the end one table. A run is kept under `nmb-mixed` and as `mixed-...` in the data of the page. `RULES` is 33.
- **The types** (`TYPES` in lock-mix.js). Each has a hull of its own. The right button is the whole answer: a click on time for a shot (gunboat, cruiser), one click for each of the three uneven shots of a gunship, held for missiles, two quick clicks for a spinal gun. There is no new key and no new mark on the ring.
- **Missiles.** The missile ship launches four when its lock is complete. They fly 6 s, and a dodge does not shake them off. In the last 4.5 s a held button drops decoys: one missile goes astray for each .35 s, or for each .7 s above 70 percent heat. What arrives does 11 each.
- **The spinal gun of a siege ship.** Its lock charges the gun, for 3.4 s at least, however many ships lock on to him. Light gathers at the mouth and a thin red line follows his ship. Then the aim stands for 1.4 s: the line is bright, and `Right click twice` stands under his ship. The shot goes through the shield and takes 70 percent of the hull. An evade in time: the shot goes past, time nearly stops for a moment as in Overdrive, and the evade is ready again after 25 s instead of 60. An evade that comes too early: the gun aims again when the evade is ready. A broken gun, a Disruptor or a disabled ship stops the charge.
- **Always a chance to answer** (`before()` in lock-mix.js, tests in lock-mix.test.mjs on all three levels). The gun starts to charge only when his evade will be ready. While the aim stands nobody else fires, and no missiles are on their way. While missiles come in he has 2 s or more without another shot. If a shot of another ship takes that time away, the missiles come round once more.
- **Pictures** (lock-siege.js). The missiles leave real cells of the hull and wind round their way, so they never stand still. The slug that misses passes clear of the hull, on the side where he was. The siege ship turns its bow to him while it charges (`fly()` in lock.js), at the speed that its size allows.
- **Sounds.** The pack's own sounds only: the charge of the great gun at half speed from where the ship stands, its full tone when the aim stands, `slows` for the shot that goes past, and the launches of the Federation.
- **Numbers** (lock-record.js). For each salvo: how many missiles went astray, and the time until he held the button. For each spinal shot: how it ended, and the time until he evaded. His first run sets the levels, because these reaction times were a guess until now.
- **Counted** with a test player that has the scatter of his dodges, 16 fights for each, on Normal: 94 percent in the first fight, 100 in the second, 75 with five ships, 75 with six. (An earlier count had 85, 90, 48 and 47: that player dodged 60 ms late, and he dodges 60 ms early.) A player who ignores missiles and the spinal gun won 0 of 20 with five ships.
- **Words of the own ship** ("Hull hit", "Perfect") look for a place over or under the ring that no red line crosses. When a line moves behind a word later, the line is dark there.
- **Browser run.** `mixed` in the difficulty test. Each file that the page does not get is named once, and it is a fault, except the sounds: only the served page has them.
- **Cost of a picture.** Six ships of these types have 186 parts to draw, six Congress ships have 48, because the Federation turrets turn on their own. His first run shows what that costs on his computer.

## Version 32 (2026-12-30): test 2, four attack styles compared
The order was: "make the diff test have multiple styles, like the firing in turns/groups. it needs to actually test".
- **The comparison** (`Compare` in ladder-styles.js, `test()`, `names()` and `sides()` in ladder-page.js). Four fights against the same six ships from the same places: Free fire, In turns, In groups, Pressure (lock-styles.js). The order is mixed. The page names a style only after its fight, when he has said if the fight was fun and fair. At the end one table compares the four, and he can fight each style again. A run is kept under `nmb-styles` in the browser and as `styles-…` in the page's data. No style has a fixed timer: the next shot follows from the fight.
- **The limit test stays** as the second choice on the start screen. Older runs stay in the page's data. A run that was not finished under other rules is not offered again (`RULES` 32).
- **Fall back** (`falls`). A ship that loses its shield goes behind the others until the shield is restored.
- **Counter-shot.** The window after two perfect dodges is 84 ms wide, half as wide as before.
- **Levels.** Hard keeps half of a lock after a perfect dodge (Elite before). Elite keeps half too, and its locks grow 1.345 times as fast.
- **Text.** Every line of both tests is plain and serious now: what happened, and what to do. The ships have the names of the shipyard list of 2026-12-30 (lock-fleets.js, lock-ships.js, ladder.js). Where that list has too few warships of a size, smaller or larger ships of the same faction lend their names.
- **End screen.** A click or a key goes on 1.5 seconds after his ship is gone.
- **Slow motion** ("slow motion. 99.9%, that speeds back up to real time. NMB twinstick had this ability that caused such an effect"). From the space bar to the shot of the great gun the world runs at .001 of its speed, then faster and faster, and at full speed in the instant of the shot. It is the curve of Overdrive (`liveWorldSpeed()` in live-interface.js, exponent 8): `speed` in lock-shot.js. A ship that breaks up does so at half speed, as before. Until version 31 the fight stood still.
- **What flies meanwhile** (`drift()` in lock.js). Ships, dust and his own shots on their way go on. The fight waits: no lock grows, no gun loads, no shield mends, and no enemy shot arrives, because he can't answer in this scene. Every date of the fight moves on with the clock (`DATES`, a test looks for a missing one), so an enemy shot is just as far away afterwards, and never less than .7 s.
- **Its sound.** The pack's sound for time that nearly stops (`slows`) at the space bar, and the world and the music sink and rise with the speed, as Overdrive does it. The charge, the silence and the shot of the great gun did not change.
- **The sign** `Right click twice` stands large under his own ship when nothing but the emergency burn helps, and not at the ring.
- **Wrecks** (lock-inside.js, lock-wear.js). The browser pictures of version 31 showed the break of the Navy ships like woven cloth. The rooms in a wreck are larger now and not all alike, most walls and some decks are gone, and it gets darker with the depth. The dark side of a wreck gets a little light of the sky, and the copper line in the slits of the Congress hulls goes dark with the ship.
- **Repair after the browser run of package 32.** Every ship without a hole was invisible: the new light for wrecks used `uEye`, which only the shader with the inside of a ship declares. It is a text of its own now (`DIM` in lock-wear.js), used only there. A test reads the shader text for such a name, and both browser runs count a shader that does not compile as a fault.
- **The barrel in slow motion, measured** in six fights: 17 to 20 degrees beside the target when he presses the key, .02 to .07 degrees at the shot. That is .4 to 2.9 m beside the aimed place at 1.5 to 4.6 km, on ships of 320 and 600 m. Barrel and hull are always one line.
- **Browser scenes.** `LADDER_RUNS` has the new part `styles`: the fourth fight, the two questions, the name and the table. The start screen must fit without scrolling.

## Version 31 (2026-12-30): wrecks of torn metal, his own ruins, what a picture costs
The pictures of version 30 showed wrecks that stay, but they looked like dark glass: straight cuts, a pale edge that never went out, white specks, blue lace on the Navy.
- **The cause.** The specks were not holes. They are the marks that glow in the soot of a burnt hull (`uEmber`), and they glowed for ever. So did the edge of each cut: its glow fell to a tenth and stayed there. The colors of the Congress and the Navy are pale and blue, so there it looked like stars and lace.
- **The break** (`teeth()` in lock-wear.js). Steel tears in long points, with small splinters between them, and the girders inside reach out farther than the skin. The form hangs on the way along the break only, so nothing floats beside the hull. It is the same sum for the skin, for its depth and for the inside (`cutAt`). `uTear` is a sixtieth of the ship. `jag()` keeps the rest between 1.6 and 5 of these. The Reach has `uTear` 0 and looks as before.
- **The metal** (`uRuin`). A wreck keeps more of the light of the living hull, with soot in patches. Behind the break it is scorched, and its rim is bare. The rim is hot for about three seconds, then it is dark. The glowing marks go out in two seconds. The planes of light in a Congress hull go out in two seconds too. Inside: decks, frames and modules, with soot on them and no light of their own.
- **His own ship** (`OWN_END`, `mourns()` in lock-stage.js). The eye draws back in three seconds until all ruins stand in the right part of the picture. The words come 8 seconds after the end (4.2 when he won). A click or a key ends it after 1.5 seconds. The dark behind the words covers only the left half.
- **What a picture costs.** Each fight of the difficulty test now saves `view.ms`: the script, the space, the marks, and the graphics card for the space (null when the browser does not say), in thousandths of a second for one picture, and the slowest one. The pictures in a second were there before (`view.fps`). Nothing else changed for the speed: the cause of the slow big fights is not proved yet.
- **Cost of the new wrecks.** Drawn without a graphics chip, a wreck that fills the picture costs about a quarter more than in version 30. In a fight it is some tens of points wide.
- **Browser scenes.** `g` has the brake and the wreck 5 and 12 seconds after the cut, `E` and `I` a picture at 6 seconds, `D` runs until the words stand there. Version 30 had taken the letters of six scenes of the makers by mistake. They have Greek letters now.

## Version 30 (2026-12-30): his notes on test 1: dust, the turn of the great gun, wrecks that stay

- The Maintainer: "there's now toooooo much dust. and its streaks are long, moving way too fast." / "my ship snaps too quickly to point and fire, and it looks cheesy" / "its pieces are tangible and should remain behind for me to salvage and examine. my own ship is now melting and disappearing on death instead of breaking apart via explosions with some ruins left."
- **Dust** (`NEAR`, lock-near.js): at 2560, 37 grains in view and not 159, the streak in the middle 5 px and not 23, 134 px in a second and not 518. The camera and the 46 rocks did not change.
- **Great gun** (`LINE.turn`, lock-line.js): the ship starts slowly, its thrusters push, then the thrusters on the other side catch it. The charge comes at the end of the turn (new phase `turn` in lock-shot.js), and the ship lies still for .3 s before the shot. 17 degrees take 2.4 s, 4 degrees 1.2 s, 1.5 degrees .7 s; before it was .5 s for each angle. The fight stands still while this lasts. Counted, 30 fights each against 3 and 5 ships with the same seeds: wins (27 and 17), hull, shots and hits are the same to the last number. It costs time only: up to 1.6 s more for one shot, and a fight has .5 (3 ships) to .9 (5 ships) such shots. The barrel ends .001 degrees beside the target. The turn has a sound: the thrusters that were there already.
- **Why the ships melted:** `age(0, dt * …)` in lock-stage.js let the fire eat both halves from the break outward, 42 percent of the length in a second (Navy and UIC 140 percent), and after 11.5 s the rest was hidden. lock-ends.js and fx-blast.js had no part in it. The field `burns` in lock-ends.js has no reader any more.
- **Wrecks** (lock-ruin.js, new, pure): the ship breaks in two, then each half breaks once more with a blast of its own. Four pieces of its own hull fly apart, get slower in some seconds, and then drift (4 to 11 m/s) and turn (.03 to .11 rad/s) until the fight ends. The own ship does the same. A piece moves out of the way of a ship that still flies and of the eye. A star of the Congress breaks between its points. The Reach stays in two torn halves. A part that was shot off stays too.
- **What the pieces cost:** `join()` in lock-wear.js makes one mesh out of the many of a piece, some pictures after the break. Four dead Navy cruisers: 106 things to draw and not 1035, and 3.7 ms of script and not 9. Same triangles, same picture. No longer than before for the one picture in which a ship breaks (20 to 27 ms here).
- **Why his picture falls from 132 to 71 in a second:** his screen shows 144, so a picture that takes a little more than 6.9 ms is shown in 13.9 ms. More ships cost little in the space: 45 things to draw with one ship and 61 with eight, 1.1 and 2.3 ms of script here. The measurement on the first page draws eight ships that all fire at 200 a second on his PC, but without the marks on top. The marks may be the difference (a guess: the browser run of version 30 without a graphics chip did not support it, so version 31 measures it on his PC): 23 of them with one ship and 87 with eight, and about 28 in each picture have a soft shadow. That is the likely cause, not a proved one. The browser run measures the shares (scenes A, C and B).
- **The emergency burn, why it wins nothing:** counted in 116 fights against 5 and 8 ships, from the moment when it should be used. With it he lives 12 s later in 55 of them, without it in 39. But he wins 30 with it and 32 without it: the next shot comes only about a second later (2.8 s and not 1.8 s), and the burn takes all his own solutions and heats the guns by 30. No number was changed.
- Not one rule of the fight changed. RULES of the difficulty test is 30, so that a run says which version it was.

## Version 27u (2026-12-29): the ship moves, and you see it

- The Maintainer: "then you need to change the camera. i have no sense of movement in space without a point of reference".
- **Found:** the eye turned as fast in every fight (about 4 degrees a second), but nothing on the screen showed it. The planet stood 80 degrees left of where the eye looks, and came into the picture in 1 of 25 fights. The dust got less when the computer was busy.
- **Planet** (`WORLD`, lock-near.js): it stands low on the left, on one fixed place of the sky, never behind an enemy. In test fights it is in the picture 95 to 100 percent of the time. When the eye looks up and it leaves, a small moon is there.
- **Dust and rocks** (`NEAR`, lock-swarm.js): dust at three depths and 46 rocks of 5 to 44 m. They stand in space and the ship flies through them. They stream by twice as fast as the ship really flies. No rock comes before the target, into the lens or into the ship. A slow computer keeps all of it.
- **Weight** (`WEIGHT`, lock-eye.js): in a dodge the eye looks up to 9 degrees into the move, in a turn 8. It turns about the target: the sky travels, the own ship swings, the ring hardly moves. No roll, no shaking. Who asked the system for less motion gets none of it.
- Not one rule of the fight changes. The runs of the difficulty test go on.
