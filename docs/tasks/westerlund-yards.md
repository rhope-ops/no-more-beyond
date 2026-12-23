# Westerlund: one large shipyard for the Extrasolar Union (plan, 2026-12-22)

**Outcome.** One yard, about 16 km along its arc, with five or more ships in different stages. Done = three pictures at 1920x1080 from a real browser that do not look like a toy, counts of triangles and draw calls, and the clip and connect checks.

**Problem.** The refused yards had box halls, thick yellow gantries, few and huge parts and one toy hull. The causes: parts of one size only, no detail between 1 m and 100 m, the same light everywhere, and the shared shader, which makes thin frames at km size almost black.

**Three ideas** (outlines with a 1.5 km ship to scale: `previews/westerlund/stills/new/yard-ideas.jpg`)
- A. Harbor arc: a crescent of thin stacked layers with a sharp outer edge. Docks point inward like piers in a naval harbor. Small docks lie over and under the large ones.
- B. Three-way spine: a straight spine, docks sweep forward on three sides. Strong from ahead, but only one row of ships shows from any side, and it reads as a fish bone.
- C. Standing stack: a spindle with round terraces, docks as spokes. Near to Cloud City, but material must climb the core, and long hulls block each other.

**Choice: A, with the slim core of C at the middle of the arc.** It is the only one that people know at once as a naval yard from above. Wedge hulls fit between radial piers, so the docks are triangles because of the ships. One flow along the arc: horn 1 raw stock, furnaces, plate and block shops, block racks, docks, horn 2 fitting out and departure.

**Parts and their jobs**
- Layers (7, thin, wedge edges): shops and stores; the open gaps between them are the streets for cargo. Outer slopes: armor and radiators.
- Docks (5 large, 1.75 km; small ones on two more levels): two walls of thin galleries that follow the hull plan, on triangular frames; rails and slim cranes over, under and beside the hull.
- Piers between docks: triangular girders that get thinner to the tip; they carry power, gas, rails and block racks. Blocks are true slices of the ship model.
- Core: command at the top, crew rings that turn, reactor at the bottom, away from the docks.
- Ships: the approved Union wedges. Stages: keel and frames; half plated; plates missing in patches; fitting out; finished.

**How.** `works-form.js`: girders, thin struts, layer lofts, ship cutter (frames from the true section), surface shader (fine plates, windows as points, light and shade from one baked volume, so 100s of lamps cost two texture reads), lights as one point cloud, small craft as instances. `works-yard.js`: the yard. No shared file changes; the page needs one line to call the finish step.

**What can go wrong**
- It reads as a toy again: check each picture for parts that are too thick, empty surfaces and even light. Thinnest parts 3 to 8 m, no part without smaller parts on it.
- It reads as a rib cage (refused before): many straight thin frames and long galleries, no few thick curved ribs.
- It reads as a saucer: gaps, uneven sectors, docks and horns break the outline.
- Too heavy: 250,000 triangles in the yard at most, ships reduced (parts under a few metres go), few draw calls. Count and report.
- Moire and flicker of thin parts: the shader fades detail by pixel size.
- Ships cut the docks: measure each hull against its dock.

**Test.** Three views in Chromium (whole, near a dock, along the spine); my own hard look and new rounds; `clip.mjs` and `connect.mjs` on a scratch copy that maps the works file; triangles, draw calls. No frame rate claim: this machine has no graphics card.

**Changes after the fresh read.** Voids cut the body into 7 sectors; the layer ends step back to a point; the horns are not equal; six slips for cruisers stand on end over and under the body; tugs and barges show the lanes; dock 5 stands open while its ship leaves. Not done: versions for more distance.
**Found while building.** The hulls are widest at the stern, so the dock walls must swing out before a ship can leave. The connect check found a core that did not touch the body; fixed.
**Fidelity round (2026-12-22, Central).** Looked like a toy from near: plates in brick rows, square struts, office-block windows, empty shop walls, warm wood color inside open hulls, black radiators. Now: one made surface map, round struts, short window strips, pipes, grey primer, plates that show both faces (`stills/new/yard-before-after.jpg`). Still weak: wide flat faces of the fleet hulls from near; repeated front.
**UIC proposals (pictures only, `works-uic.js`).** Yard "Common Knowledge": a core of 9 km with 4 terraces and 12 graving docks cut into them. Spire "Safe Distance": a needle of 5.6 km with 5 tiers of shield blades. White paint, thin ultramarine edges, cabs on the cranes, no robot arms.
**DEC (the Maintainer, 2026-12-22, 9:03 PM Central).** "Yes to all three", to the question if the reworked Long Quay and the two UIC forms (yard Common Knowledge, spire Safe Distance) have the right look. It covers the look, not the frame cost.
**Light version (2026-12-22, Central).** Common Knowledge: 116,970 triangles (277,092 before), its ships 169,772 (371,762 before). Far lattices are lace: flat panels where the shader draws the bars. The Long Quay keeps round struts, because lace was slower from near; its surface reads the light volume one time less.
**First pictures for seven factions (`stills/new/first-seven.jpg`): refused.** The Maintainer, 2026-12-22, through the coordinator: "i dont think any hit the mark; either too busy or too plain", forts "same as #1" (models: git history, 1293aa2).
**Round 2 (`stills/new/yards-round-2.jpg`).** DEC (the Maintainer, 2026-12-23, through the coordinator): build the forts Standing Order, Royal Assent, Second Life and Keep Off (`works-pins.js`). "of that design i dont like basin, open house, mother load": refused (models: git history, d75812a). High Quay stays a drawing. **Round 3 (`stills/new/yards-round-3.jpg`): refused** (the Maintainer, 2026-12-23, through the coordinator): "i dont like any of them; shade tree should have horizontal ships, not vertical, and the federations ones should really emphasize imperial might" (models: git history, ccfa9e73). **Round 4 (2026-12-23, `works-four.js`, `stills/new/yards-round-4.jpg`):** Fleet Review, Royal Arsenal, Seat of Power; Shade Tree with flat ships, Sunny Side, Market Street. The Maintainer chooses. Not on the page. Shared parts: `works-mass.js`. **The four forts (2026-12-23, on the page: gfd def1 and def2, spc def2 and def3):** real guns, missile cells and all states (`stills/new/forts-states.jpg`). Test with the salvo rule of `own-fire.js`, 14 targets: Royal Assent 0 of 1,008 missiles hit their own fort. Standing Order: 10 of 4,032 touch the gun rails when the target is as near as the page allows (0.8 lengths). This small rest stays. Standing Order fires from the lower side of its decks, because it points its gun, its lower end, at the enemy.
