# Plan: how many ships a battle can hold (a test page for two computers)

Date: 2026-12-26 · State: plan, corrected after a fresh review of 12 findings; the code after one of 11 · Order of the Maintainer: `docs/specs/westerlund-decisions.md`, last sections ("hundreds of ships", the laptop is the floor, the PC the middle, no phone). Branch `claude/nmb-ship-count-test`; files of the Union sandbox stay as they are.

**Problem.** The game wants 13 ships of the player against 13, and late battles of hundreds. Known: 60 ships of the shipyard gave 41 to 50 pictures a second on the laptop with light hulls and 144 on the PC. Not known: the most ships, with the rules of the fight running, and which part (picture or rules) stops first.

**Designs.** (A) `fleet-bench.html` with a larger number: no captains, no shields, no formation ships; refused. (B) `duel-stage.js` with many ships: one ship there is many draws and a film of its own; it would measure code that no fleet will use; refused. (C) A new page on the fleet path (`fleet-draw.js`: one draw for each ship, damage in threads), with the present duel rules in a worker and a new simple path for far ships: chosen.

**Full ship** = complete model (the eight-fleet mix of `fleet-battle.js`), damage of the hull, guns, a shield bubble, shots, wreck; it moves and turns by the rules. Rules: one `Duel` for each pair (guns, shield, heat, crew) and one `captain()` for each ship and turn. A turn of 60 s is 13 s of the picture, as in the film.
**Formation ship** = one far model for each of eight classes (about 300 to 900 triangles), all ships of a class in one draw; groups of 12 with one order, and for each ship hull, shield, reload and hits. Its shots and flashes are one draw each.

**Moment that is measured.** 4 s of lead, then 13 s, the length of one turn. Two older waves are broken already (one ship in six at -4 s, one in six at -2.5 s); a third wave breaks at +1 s. The pairs come from the middle of a fight (2 to 6 turns played before the run) and their turns start spread over the 13 s, so guns fire all the time; shots for each ship and second are saved. A captain who is late gives the plain order `usual()`, so a slow worker does not make the picture easier. The camera flies the same way in metres for each count: 6.5 s near the flagship and the ships that break, 6.5 s farther back. New ships stand outside of the first ones, so near the camera nothing changes; groups of far ships stay out of the camera path. Before the first count the page draws the battle once in both pictures, so no count pays for the making of a shader.
**Pass.** 60: for 95 % of the time pictures come within the next whole refresh of the screen at or over 16.7 ms, plus 2 ms, both in the 3 s of the wave and in the rest; for 99 % of the time within 55 ms; 57 pictures a second in the mean. 30: the same with 33.3, 80 and 28.5. The damage threads may be more than half a second late for 1 s at most. All values are saved. A count far below 30 ends after 5 s. Hidden or frozen window: that count runs again.

**Order of one run, about fifteen minutes, no click after Start.**
1. Full ships, simple picture (light hulls, no shadows, all pixels of the window): from 26 up by half until 30 fails (down to 18, 12, 8, 4 when 26 fails), then halve the gap for 60 and for 30 to 12 %. The first count that fails runs again with half of the resolution: if it passes, the card is the limit and not the processor.
2. The same with the full picture (shadows, fine hulls, gas).
3. Formation ships, simple picture, beside 26 full ships; when 26 do not hold the mark, beside half of the count that does, and the page names it. From 100 up by two.
4. The limits for the simple picture again, now warm. A limit that fails goes down by 10 % and runs again; when it never holds, the page keeps the first number and says so. The time against the first run shows what heat costs.

**Which part stops.** Three parts, never one number: picture (script and card), damage threads (`stats.lag`), rules (ms for each captain while the picture runs; from it the count that one worker and that the spare cores can plan in 70 % of a turn).

**Files, all new, in `previews/westerlund/`.** `ship-count.html` `ship-count.css` `ship-count.js` (page, search, result) · `count-scene.js` (ships, shots, camera) · `count-far.js` (far models, their shots) · `count-rules.js` (pairs, captains, groups; pure) · `ship-count-worker.js` · `count-search.js` (the search; pure) · tests `ship-count.test.mjs`. Packed with `pack-page.mjs --page=ship-count`.
**Result.** Saved in the database of the private artifact after each part, read back, and then "saved" shows. Without a database: one Copy button with a short line. The page asks once: Laptop or PC.

**Risks.** One `Fleet` ends at about 220 ships (its table of cells), so the page uses up to four, with one damage thread each; it works out how many fit, never goes over that, and says when the page itself is the limit. A graphics card that stops the page ends the run; what was found before stays, shown and saved after each count. A software card or no threads makes the run not valid, and the page says so. A browser that holds 30 pictures (battery): the page measures the screen first, tells the person, and measures it again between the parts. Rules and pictures of the fight still change: the numbers are for the code of this commit.
**Not shown.** The new firing window, captains who choose among many enemies, sound, menus, other browsers.
**Test.** Search on made-up computers (fast, slow, noisy, 60 and 144 Hz, held at 30) finds a count that is not more than 30 % under and not more than 15 % over the true one (most are nearer; the raw times of all counts are saved, so the limit can be read again); rules: same seed, same fight, no NaN, dead ships come back; the real page in a browser at 1859 x 935 and at 2560 x 1440 to the end with small counts; save and read back; a fresh reviewer.

## Results of 2026-12-26 (code 12d9aa5c)

One run on each computer, in Firefox, full screen, on the laptop at 1920 x 1200 and 60 Hz, on the PC at 3840 x 2160 and 144 Hz. Each run went to its end; no window was hidden and no screen was held back.

| Largest count that holds | Laptop, 60 | Laptop, 30 | PC, 60 | PC, 30 |
|---|---|---|---|---|
| Full ships, simple picture (warm) | 22 (26 cold) | 90 (114 cold) | 230 | 230 |
| Full ships, full picture | none (4 fails) | 4 | 218 | 256 |
| Far ships beside 26 full ones, simple picture | none (24 fail) | 10,368 | 12,288 or more | 12,288 or more |

**What stops first.** Firefox gives no time of the graphics card, so the cause is read from the other values.
- Laptop at 60: the picture. 28 full ships fail at full resolution and pass at half of it (one run, no far ships). 26 is on the edge: one pass and two fails in three runs, 58 to 59 pictures a second in the mean. The slow moments come when ships break near the camera.
- Laptop at 30: the damage threads and the picture together, from about 102 to 136 ships.
- PC, simple picture: the damage threads (more than 1 s late at 256 ships). Half of the resolution does not help.
- PC, full picture at 60: the picture (at 230 the damage is in time).
- Far ships cost little. On the laptop 1,536 of them beside 26 full ships gave 57 pictures a second in the mean, the same as 384 (58), but the slow moments do not hold 60.
- Captains: 96 ms each on the laptop and 45 ms on the PC. One thread can plan for 94 and for 204 ships.

**Limit: proposed, not decided.** The same battle on both computers: up to 26 full ships and up to 1,000 far ones. The laptop draws the simple picture at a lower resolution, the PC the full picture.
- Holds now: 30 pictures a second on the laptop at full resolution (1,536 far ships pass). 60 on the PC with the simple picture (12,288 far ships pass).
- Not measured: 26 full ships with far ones at a lower resolution on the laptop, and far ships with the full picture on the PC. So 60 on the laptop is a good sign and no proof.

## Faster drawing (2026-12-26, commits 0fdb3a5b to 2a8f40a6)

The Maintainer asked for the optimizations before a limit. Measured on a computer without a graphics card, 960 x 600, 26 ships, the same state of the battle. So the triangles are exact. The times show a tendency only: what a real card gains is expected, not measured.

| Picture, moment | Triangles before | after | Time before | after |
|---|---|---|---|---|
| Simple, near the flagship | 821,000 | 466,000 | 703 ms | 585 ms |
| Simple, far view | 690,000 | 314,000 | 524 ms | 372 ms |
| Full, near | 1,104,000 | 768,000 | 3,069 ms | 2,751 ms |
| Full, far view | 981,000 | 619,000 | 3,592 ms | 2,371 ms |
| Middle (new), near | full: 1,104,000 | 651,000 | full: 3,069 ms | 1,334 ms |
| Middle (new), far view | full: 981,000 | 313,000 | full: 3,592 ms | 612 ms |

The draws of a picture stay about the same (71 to 74 before, 73 to 81 after).

**What changed, each in its own commit.** The fight smooths its edges once and not twice. Two more far levels for a whole hull and for a hull that is hit (`fleet-plates.js`). Torn metal that is over is not drawn (`fx-pieces.js`), and torn frames of lost cells neither. The join of the gas reads four points where there is no gas. The shield pattern looks at 8 cells and not at 27. New middle picture: full hulls and shadows, edges smoothed after the picture and not with four samples. The simple picture of the test takes its glow from a quarter of the points.

**What the picture loses.** Hulls that are small in the picture have less fine detail, small lamps first. The shield pattern is the same style, not the same lines. In the middle picture very thin lines are a little rougher than with four samples.

**The rules are the same.** No file of the rules changed. The data that the damage gets from the 28 ship classes is identical (one checksum before and after). Two fresh reviews: 13 findings, all fixed; none was about the rules.

**The test page, version 2.** 26 full ships beside 1,008 far ones, in each picture from the best to the cheapest, until one holds 60. In that picture it then looks for the most full ships, and runs the limits again when warm. About 10 minutes. Tried with made-up picture times only.
