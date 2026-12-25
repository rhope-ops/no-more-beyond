# Stations of No More Beyond: what was repaired, and a rule for their mass (2026-12-25)

**Repaired.** (1) Hulls of stations and yards were invisible in the grid of the shipyard when motion was off or no graphics card was there: `arm()` in `yard.js` gave the pieces no place before the first step. (2) The ring city had no land: its map was tied to one mesh, now to the material (`nmb-finish.js`). Test of both: `nmb-ring.test.mjs`. (3) Weapons out was too small to see on the three stations (204, 108 and 133, limit 250): the guns are 1.2, 1.6 and 1.5 times larger now (301, 270, 267). The outline is the same: `guns-before-after.jpg`, above before, below after. Test: `arms.test.mjs`.

**Also repaired** (4): the game showed the new stations without their skin, in blotches of plain color; `game-models.js` gives them the same last coat as the shipyard. Checked by eye with pictures of all nine factions' capitals; test: none.

## Proposal: the mass of the new stations (nothing is built)

Now: 120 kg for each m2 of skin gives the outpost 371,000 t and the city 257 million t (`plan-models.mjs`). Other factions: outposts 15,000 to 66,000 t, cities 0.3 to 10 million t. The stores never fill, so the site stops.

1. A structure has two masses: the **bill** (plate, parts, supplies from the stores) and the **fill** (rock, soil, water).
2. Bill: 120 kg/m2 for docks, halls, guns and tower decks; 12 kg/m2 for the pearl skin, blades, ribbon and ring ground.
3. Fill: miners bring it from the nearest rocks and ice. It costs their time, and nothing from a store.
4. The fight and the wreck count both masses; salvage gives back only the bill.
5. Limit for the bill: outpost 66,000 t, middle station 1 million t, city 10 million t. A plan over its limit is refused when it is made.
6. All at 12 kg/m2 the outpost has 37,000 t and the city 26 million t. So the city also needs stages.
7. The city is built in five orders, each with its own bill of 5 million t at most: lower tower, upper tower, blades and docks, half of the ring, all of the ring.
8. It works from the second order on: docks and trade first, people on the ring last.
9. An enemy can stop it between two orders; what stands stays and works.
10. Proof: `build-war` test, 6 seeds: an outpost takes at most 1.25 times the days of the Union's outpost, and at least one city passes its second order in five years.

Confidence: the masses are measured (high); lines 2, 5 and 7 are samples of the builder (medium). The alternative, larger stores, changes the economy of all factions.
