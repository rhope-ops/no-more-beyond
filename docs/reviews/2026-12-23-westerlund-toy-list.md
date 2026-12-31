# Westerlund: the ten models that look most like a toy (2026-12-23)

Asked by the coordinator for the Administrator. Picture: `previews/westerlund/stills/new/toy-list.jpg`. No model is changed; the Administrator decides.

- **Seen:** 295 ships, yards and forts of the page, one near view of each, all from the same side, at 0.75 of the pixels (on this page the quality setting changes only the number of pixels). Computer: software drawing, no graphics card.
- **Left out:** stations, colonies, boarding and mining rigs of the new sets (key `S`), the Demiurges, and what waits for a choice (`docs/tasks/westerlund-waiting.md`: nmb yard6 and yard8).
- **How:** one judge (Claude) looked at all pictures. It is an opinion, not a measurement. The order is from most to least like a toy.

| # | Model | Key | What looks cheap |
|---|---|---|---|
| 1 | The Co-op | spc-R-role6 | Repeated boxes: one wall of equal containers in five flat colors |
| 2 | Carry the One | xft-A-craft3 | Flat faces: smooth blocks, and a rock without craters or dust |
| 3 | Field Season | uic-R-role7 | Repeated boxes: an empty shelf of equal cells with thin walls |
| 4 | Interval | xft-R-role5 | Repeated boxes: towers of the same square tile |
| 5 | The Removed Third | xft-A-ship2 | Repeated boxes: a wall of the same brick, too large for the ship |
| 6 | Walk You Home | spc-R-role3 | Repeated boxes: a grid of equal plates in two bright colors |
| 7 | Free of Charge | uic-R-role6 | Wrong scale: containers that look like drawers of a cabinet |
| 8 | Counterexample | uic-R-role2 | Flat faces: a smooth white box with blank strips, almost no wear |
| 9 | Remora | jsn-A-craft3 | Flat faces: a plain slab with empty squares, nothing shows its size |
| 10 | Unpaid Intern | nmb-P-drone1 | Wrong scale: a tiny robot from few large faces, with plain square bars |

**Near misses:** The Slow Equal and Folded Twice (xft-R-role6, xft-R-role3: the same bricks as 4 and 5), Three Brothers (spc-B-ship1: smooth barrels with one repeated leaf), Undertow (jsn-A-craft2: an empty box), Control Group (uic-R-role1: as 8).

**One pattern:** 4 and 5 use the same bricks as other Xenoform ships. The bricks are parts, not paint: `field()` in `fleet-xft.js` and in `roles-xft.js`. A better `field()` helps all of them at one time.

## The drafts (same day)

Picture, today and draft side by side with the same camera: `previews/westerlund/stills/new/toy-drafts.jpg`. **The live models are not changed. The drafts wait for the Administrator's yes.** Switch: `?draft` at the end of the address of the page (`draft.js`); it works where the page gets its own address (a local server), not inside a published artifact.

| # | Model | Triangles today | Draft | Change | Time near | Time whole |
|---|---|---|---|---|---|---|
| 1 | The Co-op | 102,316 | 103,336 | +1.0 % | +1.5 % | +3.4 % |
| 2 | Carry the One | 3,292 | 3,183 | -3.3 % | -2.0 % | -1.5 % |
| 3 | Field Season | 42,382 | 45,526 | +7.4 % | +2.6 % | +1.6 % |
| 4 | Interval | 90,680 | 60,832 | -32.9 % | -5.3 % | -11.7 % |
| 5 | The Removed Third | 46,980 | 39,744 | -15.4 % | -4.2 % | -5.0 % |
| 6 | Walk You Home | 33,374 | 36,528 | +9.5 % | -9.5 % | -3.0 % |
| 7 | Free of Charge | 38,212 | 32,916 | -13.9 % | -5.0 % | -4.7 % |
| 8 | Counterexample | 15,602 | 16,530 | +5.9 % | -0.3 % | +0.2 % |
| 9 | Remora | 644 | 588 | -8.7 % | -4.1 % | -3.6 % |
| 10 | Unpaid Intern | 460 | 496 | +7.8 % | -0.8 % | 0.0 % |

- **Time:** software drawing, 960 x 540, a page with one ship. Mean of the fastest quarter of 30 frames for each side, in turns. Today against today gives -3.0 to -0.6 %, so a difference below about 3 % is noise. The Co-op as a whole ship is the one draft at or a little over that line: it can be about 3 % slower from far. NOT RUN: a graphics card, Firefox, the full page.
- **Others that get the new Xenoform surface with the switch:** craft1, craft2, ship1, ship3, ship4 of set A and role1, role3, role4, role6; also the three stations and the module of set A. All have fewer triangles (1.5 to 41 %). The carrier of the navy (nmb-P-carrier1) carries ten of number 10: +0.9 %.
- **Hit places:** the same in all of them. **Outer size:** the same to 1.5 % for the ten, except Carry the One (4.5 % lower, 4.8 % wider: a round stone in place of a block).
- **What changes besides the form:** Walk You Home loses the large number and the emblem on its starboard wall, because the containers have their own paint; on Counterexample the number moves to the stern block. Field Season shows 16 probes and 32 rooms with other work; today it shows 48 probes.
- **Weakest draft:** number 10. It has new paint and two lamps only, because 10 % of 460 triangles is 46.
- **Test:** `draft.test.mjs` (needs `THREE_DIR`).
