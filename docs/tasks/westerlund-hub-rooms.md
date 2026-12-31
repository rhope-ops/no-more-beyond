# Plan: ship hub, new rooms (part 2 of `westerlund-hub-2.md`)

Branch `claude/westerlund-hub`. Files: `hub-rooms.js`, `hub-works.js`, `hub-view.js`, `hub.css`, `hub-play.mjs`, new `hub-room-*.js`, a bake tool in `tools/`. Not touched: `hub-people.js`, `body.js`, `body-move.js`, and the calls to `Staff` and `bodiesFor`.

**Problem.** The Administrator refused the rooms: bland, ugly, old. Three causes, seen in the pictures. (1) One `shell()` makes each room: same wall, desk, door, lamps. (2) The camera stands 26 m away, in front of a doll house. (3) The light is two spots with no shadow on the laptop level, so nothing touches the floor and all forms are flat. New furniture alone does not repair (2) and (3).

**Designs, simplest first**
- A. New forms with the present light. Cheap, but still flat on the laptop, which is the computer the Administrator uses.
- B. New forms, and light in a coarse 3D grid that the page calculates in the flight. No files, fits each load of the ship. Shadows are 10 cm soft, so small things float.
- C (chosen). New forms, and light calculated before by a tool: a path tracer writes one light picture for each room. The shader reads it one time for each pixel, which costs less than the lights of today. Shadows under a cup and light from a wall are real.
- Why C: it is the only one that gives true contact and dark corners at the light level. A stays the fallback while a light picture loads, or when it is missing.

**How** (with the 7 large points of the fresh review of 2026-12-24)
1. A room keeps the fields that `Staff` and `hub-view.js` read (`L, H, W, F, at, turn, door, aisle, posts, rest, lamps`) and gets `eye`, `look`, `lens`, `near`, `turns` (how far the player can turn), `light`, `build(k)`. No shared shell. Shared are small true parts: cable with clamps, handhold, display on an arm, net, label.
2. The camera stands inside, 1.5 to 2 m high, 3 to 7 m from the people. Walls face inwards. The flight goes in at +z: what stands there is a group of its own that shows only when the eye is inside. A test walks the path of the eye, the paths of people, the waiting places and the couches, and finds what they cut.
3. Light: large flat faces get a place in the light picture (JPG, 1024 points, square-root curve). Small and round parts get light for each corner (a second JPG, one point for each corner). A cup has then a true shadow on the table.
4. The tool `hub-bake.mjs` builds the room with the same code in the test browser, traces the lamps and two bounces, and writes both pictures to `stills/hub-light/`, which the page packer copies already. A check number of the rounded corners is in the file name table; a test compares all.
5. One new material for rooms: light picture, one cheap highlight for metal, prints. It ignores the sun and the fill. Until the picture is there it uses a plain grey light, with the same program. It is warmed in `prime()`.
6. Meshes: forms, front group, prints (labels, photos, displays, cloth; one canvas picture), things that change, soft shadows under people and couches (from `staff.heads`, one call). At most 35,000 triangles. In a closed room the ship outside is not drawn.
7. Sizes: each kind has one room of fixed size; long modules repeat a bay outside of the picture. So one light for each kind (about 26), and a second one where drive or load changes much.
8. What the player sees of the state: load of the hold (`ship.hold`), age (`wear`), crew kinds, days on board and morale (`people`), people at work (`work`). No field for heat, stock or damage of a module exists in the view: the room shows the normal state, and I tell the coordinator which field is missing.
9. Faction: colour, sign, maker labels and kind of handholds for No More Beyond and the Union, by the owner of the ship; a table in one file, no second light.
10. The menu gets a dark column at the left and a strip below; the middle of the picture moves into the free space.

**The first three**
- Berths: a passage between closed bunks, three high, seen along its length, and a table at the end. Curtains, own reading lamps, shoes in nets, photos. Warm and dark.
- Drive room: a crawl space round the magnet throat. A person stands between coils and wall on a grating; frost, heat marks, one work lamp on a cable. Cold, with one warm light.
- Bridge: low and dark, seats on rails at two heights, displays on arms at each hand, a real window slit in front. Light from displays and a dim strip at the floor.
Then: weapons, reactor and heat, hold and stores, making, laboratory, medical, farm, sensors and shields, hangar, Folder engine.

**What can go wrong**
- A closed room fills each point of the picture, so the governor can lower the resolution: measure the time of the new material against the old one with the first room.
- Dark rooms can go black after the tone curve: judge only pictures that went through `show.js`.
- The people of part 1 have other heights: posts stay `{ p, yaw, do, o }`, and I tell that session the heights.

**Order and test.** Berths alone first, end to end: flight, light, people, packed page, beside the old room. Then drive room and bridge, first delivery. `hub-play.mjs` for all flights and rooms (36 calls, 80,000 triangles, no late program), the tests of 2 and 4, no menu over a person, then the look test of `westerlund-hub-2.md` with new reviewers.
