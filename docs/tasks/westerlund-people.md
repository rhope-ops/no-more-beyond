# People, suits, robots and machine bodies (plan, 2026-12-22)

Order: docs/specs/westerlund-decisions.md, "Fidelity bar". Picture of all 30 present figures: `previews/westerlund/stills/new/people-before.jpg` (numbers below).
Done = a person who sees a still and a motion strip beside the skies and blasts does not see a cheaper game; proportions, triangles and draw calls are measured by a test.

**Faults, worst first**
1. Ports, yards, building sites (1, 2, 10): a drum with five-sided sticks, about 5.5 heads high, no knees, elbows or hands; they slide without steps.
2. Crew screen (8, 9): a ball with a cap, a box, sticks. The robot has a screen for a face and a head that touches nothing.
3. Films (3 to 7): sausage limbs, ball joints, mitten hands, flat cloth; the miner (6) is capsules. The marine (5) is wedges stuck on sticks. No fold, seam, strap or hose.
4. Role 12 suits (25 to 30): refused by the owner already ("comical silly spacemen"), up to 30,770 triangles. The rigs 11 to 24 replace them.
5. NMB oversuit (19, 20): right idea, toy finish: flat white, balloon chest, no hands.
6. The Congress and Federation rigs (15, 16, 21, 22): right idea, but large empty plates and no small parts; the walker rigs of the Union, Spacers, Navy and Reach need finish, not a new shape.
7. Motion: legs move by a shader trick or not at all; no weight shift, no neutral posture, no boot that peels from the deck. Each file has its own figure (11 versions of one person).

**Designs**
- A. Better lofts in each file. Cheap, but 11 copies stay, no joints, no folds. No.
- B. One figure engine (chosen). `body.js`: one skeleton with real joints and limits; a body surface from a distance field, meshed once at load, so cloth is one skin with real folds; hard parts fitted on that surface; `body-move.js`: gaits and reach by inverse kinematics; `body-<fleet>.js`: what each faction wears. All parts of a figure are one mesh with one material.
- C. Scanned or generated models from outside: licence, size and look do not fit; "everything original". No.

**How B stays fast.** One draw call for each kind of figure and level, instanced. The bones of each copy are one row of a texture, the graphics card bends the mesh. Far copies read rows of a baked walk or work cycle: no processor work. Levels, chosen by height in pixels: near at most 75,000 triangles, middle at most 12,000, far at most 1,000 (measured by `body-fit.mjs`; the first goal was 40,000, 6,000 and 700), reduced from the near mesh (`meshopt`, part of three). Hands and boots get their own finer mesh. Own material, own shadow material with the same bend. Vertex data holds shade, edge wear and dirt; the shader adds weave, scratches and glass. No new texture files.

**Steps**
1. Engine, Union pressure suit, Federation robot, Congress body; still and strip, before and after; push; report.
2. Spacers, Navy, NMB, Reach, UIC, plain crew without a suit; hands for first person.
3. Replace: ports, yards, building sites, crew screen, bridge, campaign, boarding, disable, mining films. Delete the old figures in the same commit.
4. Finish of the walker rigs (small parts, materials); role 12 of each faction: leave the page or not is the owner's decision.

**After the fresh review (2026-12-22): 7 MAJOR, taken in**
- Cells of 12 mm for the body, 5 mm for hands; seams, weave and small folds in the shader; load time measured on the first suit before the next.
- Port crews fly with the load, building crews jump 20 m between welds: new clips (push off, coast, brake, carry, catch) driven by speed, and new paths, not only new figures. Tests: centre of mass and turning while free.
- Merge the boarding films first; the rigs keep their leg positions. The figure `k.suit` inside ship models changes, the ships do not.
- Bare faces: test of one head first. If it does not hold up, crews wear hoods or the camera stays far.
- 60 FPS at 4K cannot be proved here (software graphics); reported as not verified until a real card runs it.
- No figures for ASI yet. No robots: Union, Navy, UIC, the Reach, The Congress. The Spacers "prefer people", so none for them either.

**What can go wrong**
- Load time: mesh and levels must take less than 0.5 s for each kind; keep them for the session, build on first use.
- Bent elbows lose volume: helper bones at half the angle.
- The parent or another session changes the same film: only the figure calls change there; merge often.

**Test** `body.test.mjs` (joins the full lane): height of the body in the suit 7.5 to 8 heads, joint limits hold in all cycles, a planted foot moves less than 5 mm, one boot is always on the deck in the magnet walk, no loose part, triangle limits for each level, faction table. Pictures by eye, near and far.

**Light level** (asked 2026-12-22, for integrated graphics). On when the governor of `show.js` sets LEVEL below 1. People: middle mesh at most, no surface noise, two kinds in a mixed crew, nothing under 12 points. Rigs: no surface noise, and small parts go until half of the triangles are left, but never a part larger than .3 m (so the Reach and the No More Beyond suit keep almost all; the Congress keeps all, because the small parts are its skin). At every level all copies of a rig are one draw call for each level of detail (`show-herd.js`). Draw calls and triangles with shadows, before (abb78d2), full, light:

| Film, second | Before | Full | Light |
|---|---|---|---|
| raid a1, 5 / 31 | 141, 302k / 169, 312k | 45, 302k / 45, 312k | 45, 270k / 45, 271k |
| raid c1, 6 / 13 | 191, 583k / 170, 573k | 91, 538k / 70, 528k | 91, 467k / 70, 457k |
| raid l1, 6 / 14 | 69, 412k / 66, 324k | 63, 361k / 60, 273k | 63, 288k / 60, 199k |
| raid c2, 6 / 14 | 55, 154k / 50, 152k | 53, 142k / 48, 140k | 53, 123k / 48, 121k |
| raid a3, 6 / 14 | 32, 279k / 34, 289k | 32, 278k / 34, 269k | 32, 276k / 34, 267k |
| disable l3, 6 / 12 | 63, 330k / 65, 350k | 61, 316k / 61, 355k | 61, 295k / 61, 334k |
| dig a1, 5 / 14 | 46, 639k / 51, 644k | 42, 639k / 47, 644k | 42, 634k / 47, 638k |
| board a3, 16 | 43, 348k | 43, 310k | 43, 310k |
| board a1, c3, 16 | 65, 86k; 81, 634k | the same | the same |

After the merge with claude/westerlund-speed 640b18c (lighter hulls, step "light hulls, no shadows"), full quality and that step:

| Film, second | Full | Light step |
|---|---|---|
| raid a1, 5 / 31 | 46, 279k / 46, 295k | 28, 136k / 28, 146k |
| raid c1, 6 / 13 | 91, 386k / 71, 414k | 52, 146k / 42, 143k |
| raid l1, 6 / 14 | 63, 298k / 60, 252k | 33, 109k / 37, 95k |
| raid a3, 6 / 14 | 32, 206k / 34, 215k | 27, 168k / 29, 177k |
| raid c2, 6 / 14 | 53, 117k / 48, 115k | 29, 42k / 30, 41k |

The level is chosen in the same picture, from its own camera (`watch()` in `body.js`), so a cut, a pause or a still needs no second picture. What is left in the heavy films is ships, rooms and ground, not people.

## Secrets, second design (plan, 2026-12-24; no code before the review)

**Problem.** The crew pays 2 loyalty for each secret. A limit of 8 for one dock made two MAJOR faults in turn: first the rest was free for ever, then the list of unpaid rests was wrong (one "tell" ended it for every faction, a lie ended it, news told while the question stood was charged, the button showed too much). The list of debts copies what the leaders know already (`kept()`), and a copy goes wrong.

**Designs**
- A. Repair the debts: a rest for each person, piece and faction, compared with `kept()` at each step. Four known faults to repair, and the copy stays. No.
- B. No limit: all pieces in one question, 20 pieces cost 40 at once. Simple, but it is the trap that the first review refused. No.
- C. Ask about fewer pieces (chosen; the coordinator's design). One question names at most 4 pieces. "Keep" silences these for that faction and takes the whole price now. Nobody owes anything. The other pieces stay open.

**Rules of C**
1. *The list.* Open = in `kept(f)`, known to a linked person of the party, and without an answer for f on that person's ship. Order: `matters`, then the older one, then the id. The question holds only ids. View, answer and leaving compare them with `kept()` again: what was told, sold or got old falls out, nothing new comes in. A lie changes nothing, because `kept()` still holds the piece. The page sends the ids that it showed, so nobody pays for a piece that was not on the screen.
2. *Four for one arrival.* `visit { f: kept pieces }` counts from the question at the start of the trip to the end of that stay. Only a departure after a real arrival clears it. So go, stop, go again gives no second price. An arrival takes at least one day, so there are never two in one day.
3. *"Tell"* gives leave for the pieces shown and costs nothing, so it does not count. The next open pieces follow at once, until 4 are kept or none is open. It says nothing about the pieces that were not shown, and nothing to other factions.
4. *An open piece* follows the rule of all other people (`chances()` in `loyal.js`): only a person who is torn and shows a sign can tell it, one throw in 30 days, and the page gives the risk before the dock. So no leak comes without a sign. It is not safe for ever either: the crew asks about it at the next docks, and a calm person can become torn. An escort that flies alone follows the same rule. An order protects better: then a leak needs a loyalty under 15. Today's line "without an answer: never" goes away.
5. *No answer.* Who arrives, or leaves the dock, has said "keep" for the pieces shown that are still open, and pays for these only.
6. *Two own ships.* One question for the party (at that dock, or on the way with the player). The answer holds for the ships of the party and is saved with them: `H[item][f] = { how, ships }`. On another ship the piece stays open. When that ship docks with the player, the crew asks, and only its people pay. This also repairs "people elsewhere obey and never pay". A person who paid for a piece for one faction pays nothing for it for a second one.
7. *The page:* "They speak of 4 of 20 pieces of news. If you keep these 4 secret, they will ask about the rest at the next dock." The button shows one price.

**What goes away.** `secrets.js`: `openRest`, `shutRest`, `take`, `pay`, `forgive`, `spent`, `owed`, `later`, `rest`, and `CEIL` (it becomes `ASKS = 4`). `westerlund-people-lines.md`: `owed` and `toll` (29, 30), `sweep` (31), `forgive` (34), the payment at arrival (35), the ask `out` in `join-leaders.js`, "later" on the button, and the table of the rest. Tests: the rest and its size, and the parts of hand test 16 about it.

**What can go wrong**
- Not equal in every case: 20 pieces cost 40 only when the crew comes to 5 docks of that faction while the news still counts (a kill loses half its worth in 40 days). Who docks seldom pays less, but carries the risk of rule 4. With a crew that is not torn that risk is zero, as for all other people today.
- With "tell", 20 pieces can need 5 answers. If that is too much: a button "Tell them everything", with the number of pieces on it.
- A person who changes ship takes no order along: the piece is open for them again, and they can pay a second time (2 loyalty). Accepted.

**Test, written before the code.** 20 pieces at 5 docks and 4 new ones at each of 5 docks both cost 40; no arrival costs a person more than 8; "tell" to one faction leaves the answer and the price for another as they are; a lie, a sale and an old piece while the question stands: the price on the button is the price paid; go, stop, go; arrival and departure without an answer; an open piece with a torn person and with a calm one; two ships together, apart and together again; reload at each step; old save.
