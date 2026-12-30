# Plan: the ship hub, with the people at work (order of the Administrator, 2026-12-23)

Order, word for word: "the ship hub/management screen needs to show every category of ship modules and in real time go to each where crew are so they can be moved/swapped to better optimize their work. show them working, too. just like the shipyard/builder actually adds and removes modules so the player sees their ship as it really is".

**Outcome.** `hubView(ctx, o)`, a screen for `game.html`, and `hub.html` to try it alone. **Done:** a test shows exactly the modules of the design, also after a refit; a scripted browser goes to each category, moves one person by mouse and one by keys; the saved world has both moves; three rounds of fresh reviewers with pictures. Reviewed 2026-12-23 (9 MAJOR, 3 MINOR); this text has the repairs.

**Problem.** The nine hubs of today show standard ships with sample names. The builder shows the real ship only from outside. The crew system knows a department for each person, not a module, and `aboard()` seats everybody again before each fight. In the game, `game-systems.js` does not have the yard and the crew yet.

**Designs, simplest first.** A. A list with small films for each category: quick, but not the player's ship. **B (chosen).** The ship from the parts of the builder; the chosen module gets a room at its true place and size, cut by a plane in the shader; only this room and its people are drawn in full. C. All rooms at all times: too much for the laptop.

**Input.** `o` = { design: text of `view.yard.design`, ship: { state, wear, hull, drive on or off }, people: from `view.crew`, act(name, data) }. The hub reads nothing else of the world.

**Files** (new). `hub-data.js`, pure: categories, modules, places to work, moves. `hub-crew.js`: adapter to the crew session. `hub-rooms.js`: insides with posts (point, direction, thing for the hands), surface `worn()`. `hub-people.js`: figures, poses, walks. `hub-view.js`, `hub.html`, `hub.css`. Changed: `show-panels-build.js` exports `Frame`; a part of `SEATS` without a shape gets a plain housing (23 today), with a test over all of `SEATS`.

**Rules**
1. One table maps every `kind` of `parts.js` to a category, tested. Battery, radiator, sink, cold: reactor and heat. Tank, Folder engine: engines. Tool, relay, cargo: cargo and stores. A category without a module says so.
2. Down: with drive on, the stern, and people are in couches. Off: they float or use magnet soles. Over 400 m: a field. In a wheel: outward, half weight, on each frame.
3. People without a station (the start ship has 14 people and 4 stations) are off watch: in berths and other crew space, by turns; too few beds: they sleep in the bridge module. Hurt people stay in bed.
4. A move is saved at the drop, by `post { ship, id, to: part.x.t }`. The walk (2 m/s) is only a picture, so a save in the middle loses nothing. Until the crew session has `post`, moves work in `hub.html` only, and the page says so.
5. Numbers before the drop: only those that a rule of the world uses. Today: skill, factor of the team, will, mood. Yield, speed, waste and risk come with `work()`; until then they are not shown.
6. Damage: the world has one `wear` for the ship, so the whole ship shows it. No module is called broken before the world saves damage for each part.

| Case | The hub shows |
|---|---|
| Hull that is not from the builder | its real model from outside and the list of people; no rooms, no moves |
| In a yard (refit) | the old design until the work ends; no moves |
| Pod, wreck, or no ship | one sentence and the way back |
| 1 person | that person at the bridge; the empty stations are marked |
| Hundreds | at most 24 in the picture; teams with leader and number |

**Limits** at 1859 x 935: 120 draw calls, 600,000 triangles with shadows, 4 ms of script. Figures use the middle and far mesh only (about 9,000 triangles), camera 8 m or more from a face. `warm()` prepares ship, cut, rooms and figures, in full and light level; the cut has its own material and program key, for the chosen module only.
**Assumptions.** The same shapes as the yard are "as it really is" (order, high) · 24 people are enough in one picture (measure, medium) · a gun house of 3.5 m under a turret is believable (pictures, low).
**What can go wrong.** Rooms look like toys: true sizes (door .8 x 2 m, rail 1.1 m), each picture beside a sky · new programs in the flight: count them, also when the level changes · poses in couches and at rails do not exist yet: made with the skeleton of `body-move.js`.
**Steps.** 0 contract with crew, yard and crew in the game (world session) · 1 data and tests · 2 first head: engines, laser, containers · 3 all categories · 4 large ships. **Test:** crews of 1, 14 and 300; start ship, refit, 36 sections, each case above. The look needs the Administrator's yes before main; the coordinator merges.
**Open choices.** 1. The clock while a person walks: it stands (REC), or the walk costs time. 2. A person at a module that a machine runs: a small gain (REC), or none. 3. Laboratory, medical, hangar and making have no part: the supply or yard session adds them (REC), or they are rooms in the berths.
