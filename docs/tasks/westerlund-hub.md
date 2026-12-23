# Plan: the ship hub, with the people at work (order of the Maintainer, 2026-12-23)

Order, word for word: "the ship hub/management screen needs to show every category of ship modules and in real time go to each where crew are so they can be moved/swapped to better optimize their work. show them working, too. just like the shipyard/builder actually adds and removes modules so the player sees their ship as it really is".

**Outcome.** One view, `hubView(ctx, o)`, that `game.html` opens as a screen, and `hub.html` to try it alone. **Done:** a test shows that the hub has exactly the modules of `designOf(ship)`, also after a refit; a scripted browser goes to each category of the ship, moves a person by mouse and one by keys, and the person arrives at the new module; the state that the world saves has the move; three rounds of fresh reviewers with pictures.

**Problem.** The nine hubs of today show standard ships with sample names. The builder shows the real ship, but only from outside: a module has no inside. The crew system knows a department for each person, not a module. Nobody stands anywhere.

**Designs, simplest first**
- A. A list with small films, one for each category. Quick, but it is not the player's ship.
- **B (chosen). The ship of the builder, and one room that opens.** Outside: the same `Shop` and `Frame` as the yard, so what was built is there. The chosen module gets a room at its true place and size. Its hull is cut by a plane in the shader; the room has no front wall. Only this room, its people and the hull near it are drawn in full.
- C. All rooms inside all modules at all times, one free camera. The best to look at, but hundreds of people and about 30 rooms cannot run on a laptop without a graphics card.

**Parts** (new files, none over 250 lines)
- `hub-data.js`, pure: the categories, `modulesOf(design)`, places to work in each module, who is where, automatic choice, what a move changes. `hub-crew.js`: a small adapter to the crew session (`work()`, posts), so that their answer changes one file.
- `hub-rooms.js`: the insides. One room for each category, with sizes from the module; each has *posts*: a point, a direction, a thing for the hands, a way of work. Surface: `worn()` of `show-rooms.js`.
- `hub-people.js`: figures of `body.js` on the posts. Each person has an own seed for pace, order of tasks and size, so nobody moves in step. `hub-view.js`: ship, cut, camera, picking. `hub.css`, `hub.html`.

**Rules**
1. Categories: command, weapons, engines, reactor and heat, shields and armor, sensors, cargo and stores, making, laboratory, medical, crew space, hangar. The kind of the part decides. A category without a module on this ship says so, and does not open.
2. Down: under drive the stern is down and people are in couches; without drive they float or walk on magnet soles; in a frame over 400 m the field gives weight. The world says which one it is.
3. Kinds: person, cyborg, xenohuman, robot, body of The Congress, Reach. Tired (mood, long watch) people move slower and hold on; hurt people are in medical, or in a berth.
4. A move: take a person (mouse, or Enter), choose a module (mouse, or arrows and Enter). Before the drop: at most five numbers, each as "now → then", for both modules. After the drop the person leaves through the hatch, goes along the trunk at 2 m/s and arrives. The work counts from the arrival.
5. Damage: `wear` and lost modules come from the ship of the world. A damaged module has dark lamps, marks and a repair post.
6. Large ships: a room shows at most 24 people; the leader and the people in view have names, the others are a number for each team.

**Limits.** 100 draw calls, 600,000 triangles, 4 ms of script, at 1859 x 935. No program is made after the first picture of a room. A room is built in parts of less than 8 ms.

**What can go wrong.** A side module (a gun) has no place for a person inside: its room is the gun house under the turret, 3.5 m high, cut from the foot · rooms look like toys: true sizes from standards (door .8 x 2 m, rail 1.1 m, seat .45 m), and judge each picture beside a sky · a refit changes the numbers in the list, so a post is saved by part and place, not by number · the crew session chooses another form: only the adapter changes · making, laboratory, medical and hangar have no part in `parts.js` today: the room exists, and opens when the part exists.

**Test.** `hub.test.mjs`: the same modules as the design, for the start ship, a refit, and a ship of 36 sections; each person is in one place; the automatic choice fills each station that needs a person; a move and its undo give the same state. `hub-play.mjs`: the browser run, with counts and script time. Not possible here: frames per second on the laptop.

**Open choices**

| # | Question | Options, REC first |
|---|---|---|
| 1 | Does the player see the ship move on while a person walks? | yes, real time, and the clock of the world stands (REC) · the walk costs time in the world |
| 2 | A module that a machine runs alone (laser): can a person help? | yes, a small gain and fewer faults (REC) · no |
| 3 | Parts for laboratory, medical, hangar | the supply or yard session adds them to `parts.js` (REC) · the hub shows them as rooms inside the berths |
