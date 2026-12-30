# Plan: the beam on the line of its barrel, for hulls with fixed light guns

Status, 2026-12-25: design b is accepted; the proof on 4 hulls is built as second looks (`previews/westerlund/draft-heads.js`, pictures in `docs/reviews/2026-12-25-bow-heads/`). No other hull before the Yes of the Administrator. Order of the Administrator: "make sure the line of the beam is aligned with the line of the barrel firing it".

**Problem.** 13 hulls have light guns and no turret for them. In the rules the target is far off the bow: median 64 to 77 degrees, 95 % under 84. Two repairs failed: the hull turns (its bow becomes armour), and one heading for the rules with another for the picture (hits deep inside the drawn ship). The law `bow` is off.

**First constraint.** The drawn heading and the heading of `los()` and `inShip()` are ONE number, `yaw`.

**Designs.** b) A small gun head on the skin (choice): no rule changes, the head turns. a) The hull really turns: measured on 3 hulls, 40 fights each, plate x 0.5 to 2; at yard1 spc-B-ship3 wins 100 % at each value (30 % without the law) and asi-A-ship2 10 to 13 % (40 %). Plate does not balance it.

**Rules for the heads**
- One head for each light gun. Where the hull has a light barrel, the head sits at its mouth, so the barrel stays the source. The laser and the particle beam never share a head (they are lit together on 8 hulls, and in 27 % of that time one head could not serve both). A second head only where one sees less than 98 %.
- A head is a mount and a mouth, not a module. For the 13 hulls, `shipFrom()` of the live model gives the same parts, shares, places and cells before and after. (Built with `laser()` a head is a gun module, and the win shares would move.) The foot is a mount too: as a plate of the hull it changed the cells.
- On asi-A-ship1 to 4 and spc-B-ship3 the bow barrel is the railgun and still fires. On the other 8 it feeds the head at its mouth.
- The barrel turns to a new target in 0.3 s or less with the light off in the picture; it does not change heads while lit. The head breaks and goes dark with its gun.
- The head that fires has a free line AND a free barrel: in low aims a barrel can touch its own hull (147 of 476 turns on the sunk blades of asi-A-ship2, 8 of 436 on spc-B-ship3, 0 on the others), and then the other head serves.

- The Congress shows no gun: "congress ships should have slits open when they use internal weaponry" (the Administrator). Its 6 hulls get no head on the skin. The gun slits that the approved models already have in the front edges stay closed in rest. When a gun charges, the slit nearest to the target opens, and the light starts in its middle, from a dark mirror deep inside.

**The proof**: x, y, z in metres (x to the bow, y up, z to the side), in brackets the share of targets that each place sees, 40 to 85 degrees off the bow at each roll of the ship.

| Hull | Laser | Particle beam | Together | Triangles |
|---|---|---|---|---|
| asi-A-ship2, blades sunk in the hull | −264, −6.4, 11.3 (46 %) · −260.2, 0, −4.3 (59 %) | −224, −6, 19 (51 %) · −203.1, 2.3, −8.8 (49 %) | 99.4 %, 100 % | +15 % |
| cng-O-ship2, slits | 200.9, ±134, 0 (90 %, 91 %) | 258.9, ±86, 0 (90 %, 91 %) | 100 %, 100 % | +10 % |
| nmb-P-role8, mouth and inside the claws | 236, 0, 0 (56 %) · 500, 68, 0 (61 %) | 500, −34, 58.9 (66 %) · 500, −34, −58.9 (57 %) | 85.0 %, 96.3 % | +15 % |
| spc-B-ship3, turrets | −672, 85, 0 (66 %) · −672, −85, 0 (68 %) | 570, 106, 36 (66 %) · 570, 106, −36 (68 %) | 100 %, 100 % | +12 % |

nmb-P-role8 keeps a clean outline, so 15 % of the targets stay without a free line for its laser and 3.7 % for its beam; of the targets that the captains really shot at in the measured fights, 3 % and 0 %. DECIDE at step 2: that light waits (the odds move a little), or it is drawn from the head that is nearest.

The other 9 hulls: places not measured. In the numbers of the review, a head at the mouth saw all real targets on asi-R-role2, cng-O-ship1, -ship4 and -ship5, 85 % on cng-A-ship2 and 24 % on cng-C-ship1; measure these again at each roll.

**Steps.** 1. Proof on 4 hulls, then the Yes or No of the Administrator. 2. After a Yes, in one commit: the 13 hulls, the picture layer (which head fires, the turn, dark with its gun), the test of the aligned beam, and out go `head`, `bearing(S)`, `nose()`, `lined()`, `off`, `lamp`, `guess`, `room`, `lean`, `settle`, `facing`/`drawn`, `FIXED`, `bow-kit.mjs`, `bow.test`, `bow-group.test` and the bow tests in `battle.test` and `field-stage.test`, because their subject goes away. Keep `Y.head` (`battle.js`) and `bearing(b, k)` (`field-battle.js`).

**What can go wrong.** The look, so the pictures decide. 10 to 15 % more triangles, and 16 more meshes for each ship (cng 8). The head stands away from the place of the gun in the rules, so its line can differ at a rock.

**Test.** Now, `draft-heads.test.mjs`: same ship for the rules, beam under 0.1 degree off its barrel, a free head for 98 % of the targets. For step 2, in the live stage, also: laser and particle beam lit together at two targets; a target change; a player turn and roll; the line from the head against the line of the rules at rocks; `clip.mjs --guns` over the full turn that `follow()` makes; frame time of four such ships in light mode; the stored fights in `melee-old.json` do not change.
