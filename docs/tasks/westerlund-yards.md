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
<<<<<<< HEAD
**Round 2 (`stills/new/yards-round-2.jpg`).** DEC (the Maintainer, 2026-12-23, through the coordinator): build the forts Standing Order, Royal Assent, Second Life and Keep Off (`works-pins.js`). "of that design i dont like basin, open house, mother load": refused (models: git history, d75812a). High Quay stays a drawing. **Round 3 (2026-12-23, `works-three.js`, `stills/new/yards-round-3.jpg`):** three new yard forms for each of the two factions; the Maintainer chooses. Not on the page. Shared parts: `works-mass.js`. **The four forts (2026-12-23, on the page: gfd def1 and def2, spc def2 and def3):** real guns, missile cells and all states (`stills/new/forts-states.jpg`). Test with the salvo rule of `own-fire.js`, 14 targets: Royal Assent 0 of 1,008 missiles hit their own fort. Standing Order: 10 of 4,032 touch the gun rails when the target is as near as the page allows (0.8 lengths). This small rest stays. Standing Order fires from the lower side of its decks, because it points its gun, its lower end, at the enemy.
**No More Beyond (2026-12-23, `works-nmb-new.js`, on the page: nmb yard5 to yard8 and def5).** The Maintainer, 2026-12-23, through the coordinator: "NMB didn't get new structures ... do so now." First sheet with three forms of each: `stills/new/nmb-yards-1.jpg`. DEC (the Maintainer, 2026-12-23, about 6:10 AM Central, through the coordinator): yard form B "The sheath" and fort form 2 "The pin"; the fan and the wall of scales are out. On the stations of the same day: "the nmb stations all look too alien. they should be human with clever adaptations of XFT technology"; it applies here too. DEC (the Maintainer, 2026-12-23, about 6:30 AM Central, through the coordinator, on the picture of dcb3af69): "i like economies of scope too", and Yes to Lead Time, Work in Progress, Critical Path and Exclusion Clause, with outlines "more different from each other". So the fan stays as the large yard. Lead Time, Economies of Scope and Exclusion Clause are the models of dcb3af69; Work in Progress and Critical Path have a new outline. Built: `stills/new/nmb-yards-3.jpg` (far and near), `stills/new/nmb-yards-states.jpg`. Not used: a version with more floors, a large yard from three blades and a fort with large turrets (git history, c08cf49b). The old ones (yard1, def1) are in `ARCHIVE` (data.js).
- Language: a ship is made between blades. Outlines: 2 blades; 3 blades as steps; 6 blades as a fan on one mast; 3 blades that open to the top with one much longer, and 3 short ones at the foot. At 200 pixels the medium, large and Sovereign yards are easy to tell apart; the small and the Sovereign yard are nearer to each other (2 blades against 3 + 3, one long).

| Model | High | Triangles yard / ships | Docks | Light textures |
|---|---|---|---|---|
| yard5 Lead Time | 2.2 km | 8,300 / 6,700 | 2 | 1 MB |
| yard6 Work in Progress | 6.4 km | 20,800 / 9,500 | 3 | 3 MB |
| yard7 Economies of Scope | 11.2 km | 48,400 / 23,200 | 5 | 20 MB |
| yard8 Critical Path | 21.0 km | 50,800 / 25,900 | 6 | 19 MB |
| def5 Exclusion Clause | 5.7 km | 15,100 / 0 | 0 | 6 MB |

- Surface: that of `works-form.js` and the pearl of the fleet, which adds 2 reads of the noise volume for each pixel. Light cells: `info.cell` in metres.
- Test: `THREE_DIR=... node --test works-nmb.test.mjs`: each complete ship can leave its dock with about 10 m free on all sides (only the walls of its own dock swing out first), triangle limits, archive. The clip and connect checks are clear.
- Open: 70 of 1,764 test missiles (4 %) touch the fort when the target is on the other side, because a salvo uses all magazines in turn (`own-fire.js`).
- Build plans (2026-12-23), for the construction simulation. `build-fit.mjs`: in all nine, no loose section and 0 rays that hit. Built from a full store with 30 mining ships, 24 freighters and 20 tugs:

| Model | File | Sections | By hand | Mass | Time |
|---|---|---|---|---|---|
| nmb yard5 / yard6 | `plan-big-nmb.js` | 56 / 64 | 6.9 % / 3.0 % | 1.0 / 7.9 Mt | 5 / 23 days |
| nmb yard7 / yard8 | `plan-big-nmb.js` | 60 / 103 | 7.0 % / 3.9 % | 33 / 76 Mt | 178 / 274 days |
| nmb def5 (def1 has no plan any more) | `plan-nmb.js` | 62 | 6.9 % | 3.4 Mt | 11 days |
| gfd def1 / def2 | `plan-big-gfd.js` | 98 / 85 | 7.4 % / 9.7 % | 3.5 / 3.1 Mt | 17 / 19 days |
| spc def2 / def3 | `plan-big-spc.js` | 56 / 87 | 6.1 % / 6.7 % | 3.8 / 6.7 Mt | 18 / 25 days |

  yard5 to yard8 have the slip and the gangs of yard1 to yard4 (`build-data.js`), so yard8 is the Sovereign yard and is there at the start. The large plans come only with `plansOf(list, { big: true })`. Open: the ships in the docks and the far lattices are not in a plan, so the picture of the construction does not show them. No More Beyond and the Golden Federation have no `torch` figure (`body-nmb.js`, `body-gfd.js`), which a film of their building needs.
- Not measured: frame rate on a graphics card.
=======
**Round 2 (`stills/new/yards-round-2.jpg`).** DEC (the Maintainer, 2026-12-23, through the coordinator): build the forts Standing Order, Royal Assent, Second Life and Keep Off (`works-pins.js`). "of that design i dont like basin, open house, mother load": refused (models: git history, d75812a). High Quay stays a drawing. **Round 3 (`stills/new/yards-round-3.jpg`): refused** (the Maintainer, 2026-12-23, through the coordinator): "i dont like any of them; shade tree should have horizontal ships, not vertical, and the federations ones should really emphasize imperial might" (models: git history, ccfa9e73). **Round 4 (2026-12-23, `works-four.js`, `stills/new/yards-round-4.jpg`):** Fleet Review, Royal Arsenal, Seat of Power; Shade Tree with flat ships, Sunny Side, Market Street. The Maintainer chooses. Not on the page. Shared parts: `works-mass.js`. **The four forts (2026-12-23, on the page: gfd def1 and def2, spc def2 and def3):** real guns, missile cells and all states (`stills/new/forts-states.jpg`). Test with the salvo rule of `own-fire.js`, 14 targets: Royal Assent 0 of 1,008 missiles hit their own fort. Standing Order: 10 of 4,032 touch the gun rails when the target is as near as the page allows (0.8 lengths). This small rest stays. Standing Order fires from the lower side of its decks, because it points its gun, its lower end, at the enemy.
>>>>>>> origin/claude/loving-turing-ahimfn
