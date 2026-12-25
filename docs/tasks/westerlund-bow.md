# Plan: the beam on the line of its barrel, for hulls with fixed light guns

Status: plan only, 2026-12-25. No code, no model. It waits for a fresh review, then for the Yes of the Maintainer to the pictures. Order of the Maintainer: "make sure the line of the beam is aligned with the line of the barrel firing it".

**Problem.** 13 hulls have a light gun and no turret for it. In the rules the target of that gun is far off the bow: median 64 to 77 degrees, 95 % under 84. Two repairs failed. (1) The hull turns: its bow becomes armour. (2) The hull has one heading for the rules and one for the picture (`head`, commits c3814b02 and 0612a3dc): the review found over 60 degrees between them at 92 % of the hits, 59 % of the hits more than half a ship deep in the picture, and light that waits without a reason on the screen. Also, `bow-kit.mjs` did not count the waits at rocks, so its numbers for fields with rocks are not valid.

**First constraint.** The drawn heading and the heading of `los()` and `inShip()` are ONE number, `yaw`. `head` goes away.

**Designs, simplest first**

| | b) a small gun head on the skin (choice) | a) the hull really turns |
|---|---|---|
| Rules | no change, law `bow` goes away | the law stays, 13 hulls get a new balance |
| Beam on the axis of the barrel | always: `follow()` in `mouths.js` turns a mount until the target is on its axis | only when the bow is there; the light waits while it turns |
| Drawn hit = hit of the rules | yes, one heading | yes, one heading |
| Win share | moves by 0: no rule changes | see the next table |
| Own hull in the way | one head sees 81 to 100 % of the targets, the best two see 100 % on all 13 hulls | no |
| Fields with rocks | a rock shuts both heads in 0.0 % of the light, 1.5 % on cng-C-ship1 (one head: up to 36 %) | the bow must turn into the rock beside it, or wait |
| Joined groups | no change: a sum with no picture and no law | the law is off there, so the odds differ from the live fight |
| Models | 13 approved models change | no change |

Cost of a, measured on 3 hulls: wins in % of 40 fights, without the law, then with the hull turned and its plate x 0.5, 0.75, 1, 1.5, 2.

| Hull | yard1 | made fields | yard1, 2 against 2 |
|---|---|---|---|
| spc-B-ship3 | 30: 100 100 100 100 100 | 38: 16 25 30 46 46 | 8: 18 20 25 53 50 |
| asi-A-ship2 | 40: 10 10 13 10 13 | 19: 9 9 10 18 24 | 25: 38 35 33 30 33 |
| cng-O-ship1 | 65: 65 65 65 65 65 | 56: 54 54 55 55 55 | 48: 45 45 48 48 45 |

**Choice: b.** Plate does not balance a: at yard1 no value moves spc-B-ship3 from 100 % or asi-A-ship2 above 13 %, and 2 against 2 asks for the opposite change. Another tool than plate (guns, shield) was not tried.

**Where the heads sit** (metres: x to the bow, y up, z to the side; at the place of the laser in the rules, on the skin). Two heads for one gun; the one that sees the target fires. Best pair: asi-A-ship1 x −85, y 7 and −8 · asi-A-ship2 x −264, y 16 and −22 · asi-A-ship3 x −527, y 52 and z 46 · asi-A-ship4 x −2308, y 147 and −144 · asi-R-role2 x 14, z 9 and −7 · cng-A-ship2 x 28, y 217 and z 23 · cng-C-ship1 x 82, y 183 and z 121 · cng-O-ship1 x 20, y −48 and z 12 · cng-O-ship2 x 160, y −177 and z −34 · cng-O-ship4 x 735, y 764 and −764 · cng-O-ship5 x 154, y 168 and z −78 · nmb-P-role8 x 98, y 211 and −45 · spc-B-ship3 x −714, y 108 and −108. The long barrel in the bow stays as a form; as a gun of light it is silent.

**What can go wrong.** The look: a blade or a spine that no longer fires can disappoint, so the pictures decide. The head stands up to 764 m from the place of the gun in the rules (cng-O-ship4), so its line can differ from the rule at a rock. The particle beam of these hulls has another place; the captains fired only the laser, so its heads are NOT measured. A new mount can meet a gun or a door (`clip.mjs --guns`).

**Steps.** 1. Remove `head`, `bearing()`, `nose()`, `lined()`, `FIXED` and `bow-kit.mjs`. 2. Pictures before and after of 3 hulls, one for each builder style (asi-A-ship2, cng-O-ship2, spc-B-ship3); the Maintainer says Yes or No. 3. After a Yes: 13 hulls, then pictures of all.

**Test.** For the 13 hulls, laser and particle beam, in the live stage with rocks and with four ships: the beam is less than 0.1 degree off the axis of its barrel and starts in its mouth; it meets its own hull in 0 % and a rock in less than 2 % of the light; the drawn heading is `yaw` at each hit; the stored fights in `melee-old.json` are byte for byte those without the law.
