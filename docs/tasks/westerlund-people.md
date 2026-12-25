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

## Secrets, second design (2026-12-24, after the review of the plan)

**Problem.** The crew pays 2 loyalty for each secret. A limit of 8 for one dock made two MAJOR faults in turn: first the rest was free for ever, then the list of unpaid rests was wrong. That list copied what the leaders know already (`kept()`), and a copy goes wrong.

**Designs**
- A. Repair the debts. No: the copy stays.
- B. No limit, all pieces in one question, each with an answer, and no departure without one. **Chosen by the review.** The first review refused it as a trap, because silence cost 40 without a warning. Now silence costs nothing, "Tell them everything" is always free, and the button shows the price and who will then break the order.
- C. Four pieces for one arrival, the rest stays open. No: it needs a limit, a default answer and a count for each visit.

**Rules**
1. *The list is live.* Open = in `kept(f)`, known to a linked person of the party, and without an answer for f on that person's ship. Order: `matters`, then the older one, then the id. The world saves no question, not even its ids: the page, the answer and the hold each make the list anew. So what was told, sold or got old falls out by itself. The page sends the ids that it showed, so nobody pays for a piece that was not on the screen. A lie changes nothing, because `kept()` still holds the piece.
2. *Every piece gets an answer.* The question lists all open pieces. Each has "Keep" and "Tell". Below: "Tell them everything (20)" and "Keep all 20 secret: costs each person up to 40 loyalty". If a price brings somebody under 15, the button says: "N people will then be ready to break the order."
3. *"Tell"* gives leave for the pieces shown, costs nothing, and holds for that faction only.
4. *Leaks.* With an order, or on an escort alone without one, a cybernetic person tells only under a loyalty of 15. While the question stands at the dock of the player, they tell nothing. All other people follow the rule of today (`loyal.js`).
5. *No answer, no departure.* A trip does not start while a piece is open for the dock where the ship is, or for a dock on the way. It is held in `hop()` of `game-me.js`, before the gate toll. Silence costs nothing and tells nothing. News that comes on the way is asked at the dock. A departure that does not go through `hop()` is not held, and the next dock asks: the leg of a campaign (a hold would throw the player out of the campaign), a tow, `salvage.board`, a watch, a tug, a door of the makers. An escort flies when the player flies.
6. *Two own ships.* The party is each own ship at that dock, or, for a dock on the way, the ship of the player and its escorts. The answer is saved for each ship: `H[item][f] = { ship: how }`, because two ships that meet later can have two answers. On another ship the piece stays open and is asked when that ship is at the dock with the player. Only its people pay. Who paid for a piece for one faction pays nothing for it for a second one.
7. *An order is forgotten* when its piece leaves the leaders' hand (at most 20 pieces). A piece that only counts little for a time stays in the hand, so nobody pays two times.

**What goes away.** The limit of 8 (and of 4), the debts, the payment at arrival, the default answer, the saved question, `toll`, `owed`, `ask`, and the leaders' ask `out`. In its place: `hand`, the ids of the hand.

**What can go wrong**
- A person who changes ship takes no order along: the piece is open for them again, and they can pay a second time. Accepted.
- An escort that has too little nevenite stays behind, but its people have paid for the order. The order holds for the next time.
- A player without an answer stands still. "Tell them everything" is always free, and the test players must answer too.

**Test, written before the code.** Each departure: trip, "Fly on", a leg of a campaign, tow, `salvage.board`, escort, watch, tug. 20 at once = 5 times 4 = 40. The price on the button = the price paid, also after a lie, a sale and an old piece, by the real leaders. The warning under 15. A gate toll is paid one time when both hold the ship. Two ships together, apart and together again; reload; old save. An order stays while its piece is in the hand. Both test players answer and never get stuck.
