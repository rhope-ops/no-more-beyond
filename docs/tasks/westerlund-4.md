# Westerlund round 4: real docking, open bays, new structures

Status: plan reviewed and corrected, port steps 1 to 4 built, step 5 is next, 2026-12-22. Request: `docs/specs/westerlund-decisions.md`, "Feedback of 2026-12-22, round 4".

**Outcome.** A ship of any size docks with gear that touches it, and the port moves the containers that you can see. Done: the tests below pass, and pictures of The Co-op and Mutual Aid at a berth show no floating gear.

**Problem, measured.** (1) `measure()` finds no usable place on 10 models with containers outside, in 4 fleets, and falls back to a small box from a hatch: the containers do not face the deck, something covers them, or they are larger than the deck takes. (2) A crane frame follows its worker along the ship, off the deck. (3) Grips use the height of whatever is on top, containers too. (4) A door shows a black plate, not a room. (5) The port tests use made-up ships, so they pass with all of this.

**Designs.** (1) Allow larger boxes only: does not help ships whose cargo faces away. (2) A second path for large loads, with tugs: works, but doubles the rules for traffic. (3) Roll the ship about its long axis so that its cargo faces the deck, size the deck for the largest container, and give every ship the same kind of cargo place. Choice: 3, because one rule then serves all ships.

**Port.** (corrected after the fresh review of 2026-12-22: 9 MAJOR, 3 MINOR, all accepted)
1. One transform from model to berth, with the roll and the sign of z, used by the survey, the rules and the view. Today a ship is drawn mirrored in z against its rules. Unit data stay in the model frame for drawing; `relief` is cached by model and turn; `rackless` tests in the axes of each container.
2. Roll: try the turns that put containers square to the deck; keep the one with the most that a crane can lift straight up. Measured: works for 8 of the 10 models. Forward Contract and Long Position carry theirs behind armour: the only two named exceptions, they load through a bay.
3. Size: one container size for each visit; the deck box grows to the largest that visits (Base 41.5 x 8.6 m, City 84 x 17.2 m). Base `pier.reach` goes from 250 to 255 or more, so no ship loses its berth.
4. Reach: a place counts only inside the deck length and both side limits of the crane. Crane legs stay on the deck rails. Grips: fixed hull only, with a free line, and a minimum number for each size.
5. Bays: `hold()` records the bay; `model()` cuts all fixed parts there and gives room and doors to the part that owns the cut hull. No call of the random source, so approved ships keep their shape. Kind `door` has its own matrix for each ship and is not roof in the survey. Kind `stack` is not a damage unit. A column may take several doors. A hull too thin for one layer keeps a flush hatch, and `port-fit` names it.
6. Goods: containers use the rack rules everywhere. Water and fuel go in a separate tank on every ship.
7. Gear: each faction has its own docking arms, crane and deck in `port-gear.js`. The rules do not know about looks.

**Then.** 8. Redesign the items marked No, and only those. 9. New: shipyards (4 sizes), defences, for each faction. 10. Construction: the damage cells in reverse, fed by resources, for everything except capital colonies. 11. Clipping (`clip.mjs`, 65 of 246 models) on ships not marked No: waits for the Administrator's answer.

**What can go wrong.** Larger decks do not fit between berths (count berths before and after). A roll puts a wheel or fin into the deck (width is measured after the roll). A bay cuts through a thin hull (depth is limited by the hull below). Goods lost or stalls (port tests). Approved ships look different (closed doors stay where they are; compare pictures). Slow opening (time the survey).

**Test.** New `port-fit.mjs <three folder>` (real models need the library, so it is run by hand like `clip.mjs`) at each station size: the drawn place equals the place in the rules; every guest has a berth and a minimum load; a model with containers outside never gets a hatch; each place is inside deck and reach; each grip is on fixed hull; no container on its way up meets the hull. The old port tests; `connect.mjs`; pictures of the ten ships; fresh review.

**Round 5, ordered on 2026-12-22, built at the same time as the port, each part in its own files.** Scale shields and gravity weapons (`show-xeno-scales.js`, `show-xeno-gravity.js`), dart drones (role11 in `roles-*.js`), the ship builder (`show-panels-build.js`), the capital system (`show-sky-capital.js`), and Precursor Gates in place of the 6 gates marked No (`show-sky-gates.js`). Each part: 3 to 9 versions, no change to approved ones, pictures looked at, fresh review.

