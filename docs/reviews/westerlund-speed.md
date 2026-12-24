# Westerlund: speed of a fleet battle, measurements

Scene: `previews/westerlund/fleet-battle.js`, seed 1, pictures of 0.01 s. In each wave of 10 seconds a sixth of the ships take torpedoes in one second. Command: `node previews/westerlund/fleet-bench.mjs <three 0.187 folder> --ships=N --frames=F`.
The computer has no graphics card, so the drawing is left out (`fleet-meter.js`): script time, counts, bytes and memory are valid. Frames per second are not measured here.

## Before (the code of the page as it is, commit 8bd9146), 2026-12-22 20:51 to 20:55 America/Chicago

| | 20 ships | 60 ships | 120 ships |
|---|---|---|---|
| Pictures measured | 600 | 600 | 300 |
| Script, ms: median / 95 % / 99 % / worst | 12.5 / 37.1 / 54.7 / 1,640 | 40.1 / 158 / 194 / 10,249 | 99.5 / 172 / 262 / 43,946 |
| of which draw, median ms | 6.7 | 21.0 | 61.8 |
| Pictures over 16 ms | 240 | 586 | 300 |
| Draw calls, median / worst | 940 / 1,520 | 2,757 / 4,473 | 6,295 / 9,254 |
| Triangles, million, median / worst | 5.6 / 8.5 | 15.0 / 23.0 | 28.8 / 43.4 |
| Upload, KB a picture, median / worst | 399 / 5,538 | 1,268 / 4,803 | 2,364 / 5,948 |
| Programs made in the fight | 5 | 5 | 5 |
| New memory, KB a picture | 3,392 | 4,663 | 5,733 |
| Memory in use at the end, MB | 610 | 1,628 | 3,167 |
| Most bodies / loose bits | 1,033 / 965 | 3,273 / 2,802 | 2,077 / 1,584 |
| Load, s | 19 | 30 | 45 |

Where the time goes with 60 ships, mean ms a picture: flying plates against ships 18.8, other ships as balls 16.7 (once 10 s, at the first ship that breaks), draw about 21, damage and collisions 5.3, hits 1.4, the rest of `yard.js` about 9.

## After: the fleet path (`fleet-*.js`), commit 2397ffe, 2026-12-22 21:59 to 22:31 America/Chicago

Same scene and seed. "Page alone" (`--alone`): the Workers are idle while a picture is timed. "Card calls left out" (`--mute`): only our script and three.js are timed.

| | 20 ships | 60 ships | 120 ships |
|---|---|---|---|
| Script, page alone, ms: median / 99 % / worst | 2.4 / 10.6 / 15.1 | 5.1 / 16.0 / 25.0 | 7.0 / 26.3 / 30.3 |
| Draw calls, median / worst | 50 / 72 | 94 / 156 | 160 / 283 |
| Triangles, million, worst | 2.4 | 5.2 | 6.0 |
| Programs made in the fight | 0 | 0 | 0 |
| Memory of the page at the end, MB | 114 | 158 | 163 |

60 ships, page alone and card calls left out, three runs: median 3.3 to 3.8 ms, 99 % 12.4 to 16.8 ms, worst 17.2 to 24.0 ms. The old path in the same mode at the start: 42.7 / 149.7 / 11,175 ms.

| Budget for 60 ships | Result |
|---|---|
| Script median 4 ms | met (card calls left out) |
| Script 99 % 7 ms | NOT met. A fixed sum of 19 ms varies by 3 to 9 ms on this computer, so part of it is noise; the least of three runs for each picture still gives 8.6 ms |
| 300 draw calls | met: 156 |
| No picture over 16 ms | NOT met here: worst 17 to 25 ms |
| No memory growth in 5 minutes | met: 9.8 MB more after 300 s (page). The simulation alone in node, 300 s with new ships: 17.8 to 18.7 MB |

Pictures, a whole ship drawn by the page path and by the fleet path from one place: 28 classes, 27 of them at most 0.12 % of the pixels different before the merge of cb37747; the last one (xft A ship1) 0.03 % after it. A broken ship takes another course in the two paths, because the steps are in another order.

## The owner's computer, speed test 1, reported by the coordinator on 2026-12-22

Laptop, integrated AMD graphics, Firefox 162, 60 Hz, 1859 x 935: 15 FPS median, 4 FPS in the slowest 1 %, picture 66.7 ms median, worst pause 250 ms, resolution 50 % at the end, script 24.0 ms median. The page still carried the counter of the runner, which slows each call to the card. Speed test 2 (commit 4f5d0d7) switches parts off one at a time; its result is still open.

## Combat films (`show-bench.mjs`), script and counts only

116 films before, commit bd402ce: median script about 1 ms in most films; 1 to 15 programs made in the middle of each film; worst pauses 9 to 352 ms (two values of 10.5 s came from this computer without memory). 36 films measured twice, with commit 94245ab: middle worst pause 53 to 22 ms, late programs 6 to 0, but the middle opening time 2.0 to 10.4 s. Commit ae9c8f6 repaired the opening: hold c1 to c3 and smash a1 to a3 make no late program, worst pause 2 to 40 ms, and open in 0.8 to 2.7 s after the first film (8 to 10 s). All films: next section.

## All Combat films, the code of 5e3fa1a, 2026-12-22 23:02 to 23:07 America/Chicago

`node show-bench.mjs <three> --dt=.05`, two halves at the same time. 116 of 116 films run. Counts and script time only.

| | Middle film | Worst film |
|---|---|---|
| Opens in, ms | 1,652 | 31,288 |
| Script median, ms | 1.0 | 4.4 |
| Script 99 %, ms | 8.9 | 66 (gravity a3) |
| Worst pause, ms | 13.8 | 104 (gravity a3) |
| Draw calls, median | 68 | 227 |
| Programs made in the film | 0 | 3 (raid c2) |

110 films make no program after they start. scales a2 had one pause of 778 ms; a second run gave 11 ms, so it is not in the table. Pauses over 50 ms: gravity a3, smash l1, gravity c2, disable l1.

## Tried and taken out, 2026-12-22 America/Chicago

- Two simpler far shapes (boxes of 1/50 and 1/24 of the length, commit ae61e88). The gain of 1.82 to 1.18 million triangles was false: broken ships lost 7 to 85 % of their outline (seventh review). With the shape only for whole ships the gain is 0, because most ships of the battle are hit. What stays: triangles that became the same one are drawn once (1.82 to 1.79 million, no change of the picture).
- All shader programs of a film asked for at one time (`compileAsync`). Five films: 8.0, 9.1, 9.6, 8.4, 8.8 s with it, 7.9, 7.4, 11.1, 8.9, 6.4 s without. No gain on this computer; a real graphics card was not tested.

## Ships that are hit, joined with 9596554, 2026-12-23 America/Chicago

- `yard.js` made its own sparks and boxes for each ship that was hit in a film, and `fx-kit.js` then hid them. A ship in a film now makes none (`dressed`). On the Ships tab its sparks show, so nothing changes there. Script median / 99 % in ms, middle of three runs, before and after: smash l1 2.7 / 18.0 and 2.1 / 19.7; gravity c2 1.4 / 15.0 and 1.3 / 13.3. So the median falls by 7 to 22 % and the 99 % value does not change (the 30 % of the first single runs, also in the text of commit 90cd566, was too high).
- A ship under 60 m breaks into cells of 1.5 m or more (before: 5 m); its mass stays within 8 % of the mass before (57 small craft measured). All 57 together have 34 % more triangles when they are armed: 353,036 to 471,513. A room of a film keeps its cells. exu fighter1: 19 to 139 cells. The flash of a hit on such a ship starts at 0.22 of its length at most (`flashOf`). Larger ships and rooms do not change.
- The two far shapes of ae61e88 for whole ships only: the same 1,746 (median) and 3,802 (most) thousand triangles with and without them, 60 ships. Taken out. `isSmall` stays: 1,793 to 1,746.
- 60 ships, `--mute --alone`: script 3.5 ms median, 10.4 ms 99 %, 15.5 ms worst (one run; the runs of this day go from 3.2 to 4.6, 9.7 to 16.8 and 14.1 to 35.9).
- Openings of 17 to 31 s in the sweep were a fault of the measurement: two browsers at one time, and Combat opened while the Ships tab was still drawing. With one browser and a page at rest for 20 s, build and preparation of the first film: disable c1 2.0 s, disable l1 (second film) 0.7 s, hold l3 2.7 s, gravity c3 2.4 s; the same film again 0.2 to 0.8 s.
- The debris of a Congress ship is now its own black glass and bronze on the Ships tab and in the fleet battle (`Scrap.shards`, one more draw), and not metal plates. A film builds its ships without `dress()`, so a Congress ship there would still give metal plates; no film has one as a target now. Known: on the Ships tab the first hit on a Congress ship makes one shader program. 60 ships after the merge of 1d86d33: 1,706 (median) and 3,863 (most) thousand triangles, 157 draw calls at most, 1,006 KB sent in the worst picture (limit 1,024).

## Round 3: after the owner's speed test 4 (2026-12-23, laptop, Firefox 162, 60 Hz)

What the test said, and what the cause was:

| Guess | Result |
|---|---|
| The nine tests are not one scene | True: triangles 2.0 to 4.4 million, script 14 to 28 ms in one run. Test 5 starts each part from the same moment; 60 of 60 ships are equal after a restart |
| Something grows | True, three causes. (1) Uploads: for each changed row three.js hands over the whole table, and Firefox copies all rows before it: up to 51 MB a picture. (2) The distance to a ship in pieces was that to a ball round all pieces; the ball swallowed the camera, so wrecks got the finest hull: 5 ships at 6 s, 19 at 48 s. (3) Cells that are gone still went through the card |
| Script of 24 to 28 ms has a cause of its own | It is cause (1). In "All of these off" the script (18 ms) was the limit: 191 pictures in 4.5 s are 42 a second in the mean, not the 60 of the middle value |

Measured here. Firefox 162 is the owner's version, on a computer without a graphics card, so the drawing itself is left out.

| | Before | After |
|---|---|---|
| Firefox: 30 rows of a table to the card, ms | 3.8 (rows 0 to 29), 24.5 (rows 98 to 127) | 0.4 |
| Firefox, all script (move and draw) after 6 / 12 / 18 / 24 s, ms, old and new in turns, 2 runs each | 10.8 / 24.6 / 19.6 / 19.1 and 10.2 / 27.3 / 18.3 / 17.5 | 9.3 / 16.8 / 13.9 / 13.1 and 9.8 / 19.1 / 11.7 / 10.3 |
| Triangles a picture after 6 / 12 / 24 / 48 s, million | 2.10 / 3.41 / 3.99 / 4.67 | 1.96 / 2.81 / 2.39 / 2.26 |
| Chrome, script without the calls to the card, in turns, 3 runs each: median, ms | 4.2, 3.8, 4.5 | 4.5, 4.7, 4.9 |
| The same: 99 %, ms | 11.1, 11.1, 11.7 | 13.0, 13.1, 13.1 |
| Memory of the page (JavaScript), MB | 135 | 176 (the index lists stay on the page) |

**Correction.** The commit e007e22 says that the script budgets (4 / 7 / 16 ms) are met: 1.8 / 6.4 / 13.4 to 16.0. That was a fast hour of this computer. The same commit took 2.9 to 3.8 ms two hours later. So script times count only when old and new run in turns, and the budgets for 99 % and worst are NOT secured. In Chrome the new code is slower in this number: 0.3 to 1.0 ms in the median, 1.4 to 2.0 ms at 99 %; the gain is in Firefox and on the card.

**Fault found by the review, repaired.** In 7d31146 the boxes of the pieces never reached the page, so the distance was that to the box of the whole ship. A wreck that flew to the camera got a hull that was too coarse (433 of 24,513 ship-pictures). Now a test reads the packets as the page does, and the level, worked out again after each picture, differs in 50 of 64,770.

Pictures, old code against new code, eight ship classes 5 s after a siege hit: 16 of 16 pairs equal to the pixel (near and far; code of 549658f). Four classes at three distances: full level 12 of 12 equal (code of e007e22), light level 11 of 12 (last code). The one that differs (exu role5, near, 191 of 518,400 pixels) is a wreck that has flown apart: it now takes level 1 in place of 0, and the eye sees no difference. The battle at 44 and 48 s differs by its smoke, as two runs of the old code do.

The governor with the owner's numbers (a model: 48 ms full, 28.5 ms light): before, it reached the light level after 2.1 s and 45 % resolution after 6.1 s, because it wanted 60 pictures a second. Now 30 are enough at the light level: light after 2.1 s with all pixels, and it stays there when the fight costs up to 20 % more. At 40 to 60 % more it takes 80 to 50 % resolution.

Late steps of the damage on the laptop (3,024 of about 97,000): not repaired, cause not proved. One hit holds a thread for up to 77 ms here.

Not proved: pictures a second on the laptop (test 5 tells), and that fewer triangles make the card faster there by the estimate of 15 ms for each million.

### Speed test 4 on the owner's second computer (2026-12-23, old code: Firefox 162, 144 Hz, 3840 x 1895; the browser names the card only as "GeForce GTX 980 or similar")

All parts: 144 pictures a second (6.9 ms, 13.9 at 99 %), worst pause 20.8 ms, 0 of 4,415 pictures over 50 ms. So 100 a second for 60 ships at 4K is proved on this one computer, and its full picture stays as it is.

One test was slower: light hulls, 72 (13.9 ms), with 10 ms of script. That is over the 6.9 ms of one picture, so the script set the pace. Cause: the moment of the fight, not the light step (high confidence for the script). It was the second test, 6 to 12 s, when the first wave breaks. The old code in Firefox here (a fast hour), script in the middle after 6 / 12 / 18 s: light hulls 13.1 / 25.3 / 13.8 ms, full hulls 10.0 / 21.2 / 15.9. With the new code in the same hour (e007e22): 4.6 / 6.9 / 5.4 and 5.6 / 9.0 / 6.1. Not proved: what the light shader costs on that card. Test 5 tells, because all its parts start from the same moment.

## Round 4: script budgets, damage threads, memory (2026-12-23)

Measure: one fight differs from the next by what this computer and the cleaning of memory add, up to 10 ms. The fight can be repeated exactly, so `fleet-bench.mjs --mute --again=4` runs it four times and takes the smallest time of each picture. Old: 7dc210e.

| 60 ships | Old | New |
|---|---|---|
| Script, smallest of 4 fights: median / 99 % / worst, ms (budgets 4 / 7 / 16). Old and new in turns, 3 times, with the repaired code | 3.70 / 5.72 / 9.37, 3.13 / 4.91 / 6.33, 3.27 / 5.25 / 6.27 | 2.61 / 4.13 / 5.98, 2.84 / 4.29 / 6.56, 2.45 / 3.80 / 5.76 |
| One fight without repetition, all noise included: 99 % / worst, ms | 10.1 / 20.0 (one run, another hour) | 9.7 / 16.9 (one run) |
| New memory a picture, KB | 453 | 357 |
| Work of the damage threads for the same 25 s of fight, s | 36.2 | 25.1 |
| Longest hold of a thread, ms (4 runs, 2 and 4 threads) | 149 to 396 | 36 to 73 |
| Damage behind the picture at most, s | 3.3 to 4.4 | 0.9 to 1.7 |
| Late steps in 20 s | 1,147 to 4,665 | 38 to 1,406 |
| Memory of the page before the fight, MB | 176 | 110 |
| The same at the end of a fight in real time, MB (the review; a busy computer) | 325, 337 | 138, 144, once 354 |

- The old code was inside the budgets too, by this measure. What went over them in round 3 was mostly the computer and the cleaning of memory. Single fights still show 99 % at 4.6 to 5.2 ms in a fast hour and 6.6 to 8.1 in a slow one; the first fight after loading 8.7 to 13.9.
- Script: a ship has a block of its own in the table of places. A ship gets new places only when a message came, its guns moved, or something can have moved by a third of a point of the picture. Sparks, legs of plates and torn frames are written straight into their lists.
- Threads: the cause of the long holds was work at the first hit: the balls of the hulls near by (up to 132 ms), and code that the browser had not compiled yet. Both are ready before the fight now. The cause of the late steps was the load: the way of each flying plate was 46 % of it. A plate now asks a wreck piece only when its line comes near it. The fight is the same: 21.6 million numbers with the real ships.
- Memory: the shadow volumes of the hulls (50 MB) leave the page when the card has them; the index lists are packed in half the space.
- The time of the fx-bounce scene is in the report of the runner. The test has no limit on time any more.
- The colonies of the Reach: bone and brood belong to their shell, roots to their rock, stays to the sail beside them. Draws 17 / 15 / 17 before, 9 / 10 / 9 now; the calls with shadows 48 to 54 before, 30 to 33 now. The whole colony looks the same (0 to 6 of 518,400 pixels).
  - Weight: The Answer has 827.7 in place of 1,338.9 million, and the new number is the right one. The bone is 13 m thick and lies on a wall of 90 m, but wall and bone were each filled with cells of about 140 m at the same place, so the bone counted as much as the wall (old shell: 223.5 and 191.9, now 247.0 together). No part is lost.
  - Strength: 24 times six torpedoes, one siege torpedo and three siege torpedoes from the same sides. Mass that the largest piece keeps, before and now: The Answer 99 / 88 / 85 % and 100 / 90 / 85; Listening House 69 / 53 / 15 and 71 / 45 / 19; Unhatched 94 / 83 / 60 and 97 / 79 / 59. Single hits differ much more (12 to 98 %). In 3c99a06 the stays were in the strong spars, and the Listening House kept 83 % after six torpedoes: they were a weak place. They are in the sails now, which tear as easily.
  - No fight of the combat core with a colony found (searched for "colony" in all .js and .mjs files of the folder: `battle.js` and `strength.js` do not name one), so there are no wins and losses to compare.

**Fault found by the review, repaired.** In 8885268 all pieces counted as slower than 40 m/s. Small torn pieces are faster, so they were drawn late: the worst cell of a picture was 1.8 points off in the middle case, 5.9 at 99 %, 17 at most. Now the simulation tells the speed of each piece, and three speed groups have their own times: 0.27 / 0.62 / 1.35 points in the same 1,260 pictures. The saving is smaller than first reported: at 60 pictures a second 82 % of the pieces still get a new place in each picture. Without it the code takes 2.84 / 4.59 / 7.45 ms in place of 2.61 / 4.13 / 5.98, so it stays.

`--again` leaves out the first three pictures after each restart (all ships are new in them), and with `--budget` it checks only the script. The limits for counts and memory are checked by a run without `--again`. In real time (without `--alone`) the limits for memory can fail on a busy computer.

Not proved: the owner's computers. In the waves the damage still falls behind the picture for some time on a processor as slow as this one.

The show room on the forced light level (`walk.mjs`, code of fdaec2c with changes of the fleet files during the walk; no film uses those): 250 versions, 0 with an error. The packed copy of the page (`pack-page.mjs` of the quality branch 37541f4) runs the battle with its threads to the end.
