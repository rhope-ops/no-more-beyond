# Plan: the long fight in real 3D space

Date: 2026-12-25 · State: the Maintainer chose "keep the rules, rebuild the fight in 3D" · It obeys `docs/specs/westerlund-decisions.md`, order point 5 and answers 5 to 7, 18 to 24. Those words win over the line "plain screens" of `westerlund-union.md`.

**On hold (2026-12-25, 19:04):** the Maintainer changes how movement works (`docs/specs/westerlund-decisions.md`, "Movement", interview open). "Keep the rules" no longer covers moves, dodge, jump, flee, thrust and heat. Those rules and their panels wait for the answers. The stage, cameras, marks and sky go on.

**Problem.** The rules are 3D (each place is [x, z, y], shots too), but the page draws a flat map with a form. The two ships also start at the same height, and "circle" stays in one plane.

**Done, all seven seen in a browser, on pictures, by a fresh reviewer:** 1 the hex goes, the photoreal space of that place opens (its star, world, ring, far stars) · 2 real ship models; the camera goes to every own ship; direct orders only for the personal one · 3 a target and a time for each weapon, with its seconds to impact: now, at a second, hold, arrive together · 4 set moves by Captain skill, a free point in 3D, normal or hard thrust, the sudden dodge · 5 the enemy's path as a cone in 3D; sensors and crew narrow it, a hard boost breaks it · 6 time stops, both plan, both plans play at once, shots in flight go on · 7 manual, auto or flee before the fight; an ambush opens with shots on the way.

**Designs**
- A. The present stage with the long rules: `FarStage` is a child of `Stage` (`show-field-kit.js`), with `skyFor`, ship models, shields, fire and damage as they are. New: cameras, shots by the long law, and orders laid over the picture.
- B. Change `Fight` of `show-field.js` to turns of 60 s. Its estimates, rows of shots, other captain and telescope all think in 10 s and 15 km: more to undo than to use.
- C. Draw the enemy nearer than it is (as `free-live.js` does). Simple, but distance is the point of this fight, and a free point would lie.
- Choice: **A**, in true scale: one unit is one metre.

**What the stage cannot carry at 1,000 km, and the answer**
| Limit | Answer |
|---|---|
| The camera ends at 400 km | Far plane 6,000 km, and each camera sets its near plane. The telescope is a camera a few lengths from the target, on the true line of sight |
| A ship of 160 m is a quarter of a pixel | Marks with name and distance on the picture, one zoom from 100 m to 3,000 km, and a telescope window with the true model as far as the sensors know it (a point, a rough shape, the model) |
| Shots fly on a fixed line to a known second | `FarStage.where()` reads the place from the rules (`m.p`) and smooths between two steps |
| Most of a turn nothing is near | 60 s play in 12 s. The camera follows a shell, then cuts to the ship that is hit. The player can take the camera at any time |
| Numbers of the card are rough far from the middle: 6 cm at 1,000 km | Below a pixel for the telescope. If it shows, the scene moves with the camera |
| The sky needs a place | A small world with the game's own Westerlund system (`starSystem`, `skyOf`), and one true hex of it for the first order |

**Corrections of the fresh review (2026-12-25, 5 MAJOR), part of the plan:** the hull models show damage and have no part in the rules, as in `free-live.js` · the picture moves with the ship or shell that it shows, else fire stays behind · parts of the rules are matched to pieces of the model · shots take their landing second from the rules in each picture · strategy, tactic, target and the earned direct order for own ships stay, on the mark of each ship · each weapon has its own target · the cone is drawn for usual thrust at the time of planning, so a hard boost leaves it · no logarithmic depth. A picture is shown before any link.

**Orders in the space.** The Maintainer, 2026-12-25, 5:42 PM Central: "make the UI not totally dense And incomprehensibly complex for this, please. it doesn't need to look fancy but it does need to be relatively straightforward". So at rest: the space, the telescope, a few readings, one line for what comes (with a dodge on one press), three buttons (Weapons, Move, More) and one main button, "Run 60 seconds". A player who changes nothing lets the crew fire and close in. One panel at a time, and each choice says in plain words what comes of it ("hits in 113 s, 28 % chance"). Touch a part of his ship to aim, touch empty space seen from far for the free point, touch a shell to dodge it, touch an own ship for its orders. Flak, decoys, coolant, light, gaps between shots and the log stand under More and have a good default. The strip of 150 s and the row of weapons of the first plan are gone.

**Files.** New: `far-stage.js` (scene, cameras, shots), `far-hud.js` (marks, the free point), `far-signs.js` (the cone), `far-sheets.js` (words and buttons), `far-place.js` (the hex and its sky). Changed: `far-fight.*`, `far-desk.js`; small ones in `far-battle.js`: a start with height, "circle" in the plane of both ships, bow and cover on the page. Removed: `far-view.js`.

**Order.** 1 First light: the space opens, both ships are there, one turn plays; shown at once, marked unfinished. 2 Weapons. 3 Free point, moves, dodge, cone. 4 Ambush, flee, own ships. 5 The hex opens it with its own rocks and light. 6 Fresh review with pictures against the seven points, and as a new player: what happens, what can I do, what does the main button do, a first turn without help; repairs, and only then a link.

**What can go wrong.** Slow computers: the light hulls and half sky of the stage exist; the page measures and says so. The test computer has no graphics card, and its job ends after 20 minutes: the 3D test takes the place of the flat one, on a small canvas. Balance: height and circle move the shares of wins, so 200 fights are measured again before and after. The model breaks more than the rules say: `Stage` already makes the model obey the rules (`S.sim`).

**Test.** Node: the long rules as before, `where()` against `m.p`, the free point reached with the height asked. Browser: opens, plays a turn, each of the seven points once, at 390 and 1,366 px, no page error. Then the Maintainer's play.
