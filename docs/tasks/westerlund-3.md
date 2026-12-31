# Westerlund round 3: docking, cargo, archetypes, colonies

Status: built, 2026-12-22. Request: `docs/specs/westerlund-decisions.md`, "Feedback of 2026-12-22, second message".

**Problem.** A sleeve and a field cover the nose of docked ships. Cargo comes out of shafts that stand where the deck is, not where the ship keeps cargo. Each faction has only 2 versions per size, and no ship roles. There are no colonies.

**Designs for cargo.** (1) Hide the shafts and keep the hatches under the deck columns: simple, but still not where the hold is. (2) Move the workers along the whole ship: right place, but long ways and cranes past the end of the deck. (3) Survey each ship for its cargo places, slide the deck along a boom until it is above them, and let workers go only a short way along the ship. Choice: 3.

1. Containers: `can()` in `yard.js` draws 4 long containers in a 2 x 2 bundle, with the same outline. One of them is one load, so a load on the deck has the size and color that it had on the ship.
2. Cargo places ("sites"): for hidden cargo, each model names its hold (`k.hold(...)`), with flush doors in the hull there; for cargo outside, the real containers on the upper and far side.
3. Deck: slides to the middle of the sites. A worker crosses in the plane of its column and then moves along the ship to its site. Two workers whose ways overlap take turns.
4. Containers outside are drawn one by one, so exactly the one that a crew takes is gone from the rack.
5. Docking: no sleeve, tube or field. Clamps hold the ship, and a thin gangway and hoses come from the deck to its side.
6. Archetypes: a new kind "Roles" with 10 ship roles for each faction (salvage ship and a second Sovereign added), so every size gets 2 or 3 more versions. New keys `fleet2-<f>-R-role<n>`; existing keys and models stay.
   - Small: gunboat, gunship, frigate. Large: missile ship, cruiser, freighter. Capital: drone carrier, siege ship.
   - Round 1 ships take the role of their shape: gunboat Jackal (Union); frigate Needle (NMB), Stylus (Federation), Canticle (Reach), Blank Icon (JSN); cruiser Compound Interest (NMB), Veil (JSN); siege ship Final Offer (NMB), The Long Knife (Union); the Spacer freighter is The Co-op, at its capital size.
   - Two more models for each faction: a drone with its swarm, and a crew member in a mining suit. The Xenoforms have forms without a role name, no freighter and no suit.
7. Colonies: a new kind with 3 types for each faction (21 models), an elevator and a planet. The planet and the elevator are not to scale, and the page says so. A seed decides planet and elevator; a button gives the next one. Factions without a world (NMB, Spacers, Reach, Xenoforms) seldom or never have an elevator.

**What can go wrong.** Stalls, loads that meet or go through hulls, lost goods (tests, plus 1 hour at 12 cities); picks lost (keys do not change); frame rate (triangle budgets, instances); the look of approved ships changes through `can()` (compare pictures).

**Test.** Port and simulation tests, with new ones for sites, turns and exact containers; `connect.mjs` on all models; pictures of docking and of the cargo place of every ship that trades; fresh review; page read back.

## Overnight scope (ordered by the Administrator, 2026-12-22: "a preview of everything as originally discussed when this conversation began")

Everything is on the one private page. Elements 2 to 4 have 9 versions each (3 art directions x 3 ideas, answer 6 of the decisions) with pick buttons and notes, next to AG's version where it has one. Sample numbers only; the current game does not change.

- [x] 1. Units: docking and cargo as designed above; roles, drone swarms and mining suits for 7 factions (with the ten ships of round 1); probes; colonies, elevator and planet.
- [x] 2. Combat: guns and lasers, missiles, shields, module damage, explosions, combat camera.
- [x] 3. World: sky, planets and moons, hex grid, system map (with a sample of the living war), Folder Gates. Mining scene: ship laser, chunk, tow, bay, and a suit on a small body.
- [x] 4. Interface: main menu, flight HUD, combat HUD (manual turn: targets, weapon order, one timeline), Ship Hub, station dock.
- [x] 5. Audio: one full-length track for each of the 8 cues from the picks; new Perihelion version of Cold Frontier (its melody clashes with the drums); a new version of each sound marked "no".
- [x] 6. Tests, fresh review, page update and read back, pull request text. Anything that is not finished is named on the page and in the report.
