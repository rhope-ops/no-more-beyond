# Westerlund round 4: real docking, open bays, new structures

Status: plan in fresh review, no code yet, 2026-12-22. Request: `docs/specs/westerlund-decisions.md`, "Feedback of 2026-12-22, round 4".

**Outcome.** A ship of any size docks with gear that touches it, and the port moves the containers that you can see. Done: the tests below pass, and pictures of The Co-op and Mutual Aid at a berth show no floating gear.

**Problem, measured.** (1) `measure()` finds no usable place on 10 models with containers outside, in 4 fleets, and falls back to a small box from a hatch: the containers do not face the deck, something covers them, or they are larger than the deck takes. (2) A crane frame follows its worker along the ship, off the deck. (3) Grips use the height of whatever is on top, containers too. (4) A door shows a black plate, not a room. (5) The port tests use made-up ships, so they pass with all of this.

**Designs.** (1) Allow larger boxes only: does not help ships whose cargo faces away. (2) A second path for large loads, with tugs: works, but doubles the rules for traffic. (3) Roll the ship about its long axis so that its cargo faces the deck, size the deck for the largest container, and give every ship the same kind of cargo place. Choice: 3, because one rule then serves all ships.

**Port.**
1. Roll: for each model, try the turns that put its containers square to the deck. Keep the turn with the most containers that a crane can lift straight up. Measured: this works for 8 of the 10 models. Forward Contract and Long Position carry theirs behind armour, so they are the only two named exceptions and load through a bay. The view, the grips and the shuttle hatch use the same turn.
2. Size: the deck box grows to the largest container that visits (Base 41.5 x 8.6 m, City 84 x 17.2 m).
3. Reach: a cargo place counts only inside the length of the deck and the reach of the crane. Crane legs stay on the deck rails.
4. Grips: points on the fixed hull, never on containers or wheels, with a free line from the deck.
5. Bays: cut the hull triangles inside the door frame, build walls, floor and lights, and stack containers there. Doors are a new part kind with their own state for each ship; `open` stays for weapons. The stacks use the rack rules, so the endless hold behind a door goes away, and so do loose crates.
6. Gear: each faction has its own docking arms, crane and deck in `port-gear.js`. The rules do not know about looks.

**Then.** 7. Redesign the items marked No, and only those. 8. New: shipyards (4 sizes), defences, for each faction. 9. Construction: the damage cells in reverse, fed by resources, for everything except capital colonies. 10. Clipping (`clip.mjs`, 65 of 246 models) on ships not marked No: waits for the Maintainer's answer.

**What can go wrong.** Larger decks do not fit between berths (count berths before and after). A roll puts a wheel or fin into the deck (width is measured after the roll). A bay cuts through a thin hull (depth is limited by the hull below). Goods lost or stalls (port tests). Approved ships look different (closed doors stay where they are; compare pictures). Slow opening (time the survey).

**Test.** New `port-fit.test.mjs` with the real models at each station size: a model with containers outside never gets a hatch; each place is inside deck and reach; each grip is on fixed hull; no container on its way up meets the hull. The old port tests; `connect.mjs`; pictures of the ten ships; fresh review.
