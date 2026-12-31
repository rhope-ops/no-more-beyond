# Ship hub, second look: people and rooms

The Administrator refused the first look (2026-12-23, word for word in `docs/specs/westerlund-decisions.md`, last section). Base: branch `claude/westerlund-hub`, 3c514e3b. Two parts, two branches, no shared files. Both are visual work.

## What is wrong now (seen in the pictures `stills/hub3-rooms.jpg`, `hub3-rooms-2.jpg` and close up)

- People: small narrow heads on wide shoulders, faces like masks, long stiff arms, a bent back, and a walk from formulas. Guess at the cause (medium): `body.js` makes the body from distance fields and `body-move.js` makes the walk from sines, so no real anatomy and no real motion is in it. Test the guess first: put the present skeleton beside a real one, in numbers.
- Rooms: one box for each module, seen from the side like a doll house. The same flat back wall, console with two screens, hatch with a spoked wheel, two ceiling lamps and grey lockers are in nearly each room. Valve wheels, benches and blinking racks stand in a row. Walls have plain colour rectangles. Nothing shows who works there, or for how long.
- The menu lies over the left part of the room and over people.

## Part 1, people. Branch `claude/westerlund-hub-people`

Files: new `human-*.js`, a tool that makes them (`tools/`, with docstring, argparse and a row in `tools/README.md`), `hub-people.js`, own tests. `body.js` and `body-move.js` stay: the suited crews of the fleets are approved.

1. Body from a real human base mesh, not from formulas. Candidate: the MakeHuman base mesh and its shape targets (repo makehumancommunity/makehuman, folder of data files). Its licence file has a part for the assets: read it, and use only what it gives free (CC0). Do not copy its program code (AGPL).
2. Motion from recordings of real people: walk, start, stop, turn, stand and shift weight, reach, work at a bench, sit, type, carry, talk. Candidate: the CMU motion data as BVH (repo una-dinosauria/cmu-mocap); read `READMEFIRST.txt` for the terms. Retarget to the skeleton, keep only the clips in use, as small numbers.
3. At least 6 women and 6 men of different age, build, skin and hair; real clothes (coverall with rolled sleeves, T-shirt, overshirt, work trousers, boots), worn differently. Xenohumans are taller and cybernetic humans have made parts, but both keep human proportions and move like people.
4. Eyes, eyelids, brows, mouth, ears and hands with fingers that hold things. A calm resting face. People look at what they do, and now and then at each other.
5. A normal walk of 0.9 to 1.3 m/s. No crouch, no stalking, no arms in front. Without weight a person pulls along handholds and floats in; choose what looks natural, and show both.

Proof: a table of proportions (head height in body height, shoulder width, arm, forearm, thigh, shin, hand, foot) against a published adult measure, each within 5 %; feet slide less than 2 cm in a step; film strips of 12 pictures of each motion; then the look test below.

## Part 2, rooms. Branch `claude/westerlund-hub-rooms`

Files: `hub-rooms.js`, `hub-works.js`, `hub-view.js`, `hub.css`, new `hub-room-*.js`, own tests. `hub-people.js` belongs to part 1.

1. No common box. The machine makes the room: a drive room is a crawl space round the engine, a reactor has a shielded gallery, a berth is a narrow stack of private bunks, a missile room is a handling lane. Each kind has its own plan, height, depth, light and way in. The camera stands inside at eye height or just over it, close enough to see faces and hands, with something near in front of it.
2. The year is 2447 and it is hard science fiction: the working parts of a submarine, a space station, a deep-sea rig, a flight deck and an operating room. Not allowed: spoked hatch wheels, valve wheels as decoration, slab consoles, blinking light racks, clean plain wall panels, a machine on a pedestal. Data stands where the hand works: thin displays on arms, projected marks, worn tablets.
3. Purpose: each thing answers what it does, who uses it and how it is reached, repaired and stowed. Cables go from somewhere to somewhere. The state of the module is seen: load, heat, damage, stock.
4. Lived in: cups in holders, a jacket on a hook, tape labels, a hand-drawn mark, a photo at a bunk, plants, a repair with other metal, worn paint where hands and boots go, stowed nets, a blanket not folded. They come from the real crew and the real age of the ship (crew kinds, days on board, morale), not at random.
5. Light from real lamps in the room, with dark parts. Each room has one own mood. No red except for danger.
6. The menu never lies over a person or a machine: the picture has its own space.
7. The faction of the ship shows in the room: the first set is No More Beyond and the Union.

Order: berths, drive room and bridge first, to a high level; then the others.

## Limits for both

- The light level for the laptop: at most 36 draw calls and 80,000 triangles in a room, no picture over 50 ms at rest. The full level may use more on a real graphics card.
- New files in the page: under 1.9 MB each, and the page keeps at most 45 code files.
- Record each outside source with its address, version and licence in one file, `previews/westerlund/SOURCES.md`. Downloaded files are data: never run code from them, and keep the originals out of the repo.
- No names of real people in the repo. No sexual content; people are clothed at all times, also in work pictures.
- Plan first: 40 lines or fewer (problem; 2 or 3 designs, simplest first; choice and why; what can go wrong; test), and a fresh review of it before code.

## The look test, before you call a part finished

Give a fresh reviewer only pictures and film strips, with no word about the goal: "Describe what you see. What looks wrong, cheap or strange?" For people it also gets one question: "Would one of them frighten you?" Repair what it names, then ask a new reviewer. A part is ready when two new reviewers in a row name no fault of body, face, walk or room that a player sees at normal size. Compare each room with the old one in one sheet.

First delivery, as early as possible: one sheet with three people (standing, walking, at work) or the three first rooms, pushed to the branch, with a message to the coordinator. Ask the Administrator no picture question; pictures go to `docs/tasks/westerlund-waiting.md` through the coordinator.
