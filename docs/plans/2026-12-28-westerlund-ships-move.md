# Plan: ships that really move, true damage, and a repair you can watch (2026-12-28)

**Problem.** The Maintainer on the Guild station: "a little choppy when ships come and go; show them actually doing with the fade in/out taking longer to occur. my ship should show its actual damage; when i go to the repair screen and i clicked repair i wanted to see cranes, crew, and actual work being done in time-lapse. slow down the time-lapse a bit so i can see whats happening. you can skip, obviously." Today a ship fades in 1.6 s, your ship looks new at the pier, and a repair is one fade.

**Outcome.** Each ship casts off, turns and burns away, or brakes and docks. Your ship has the same four holes at the pier, on its way and in the yard. A repair shows cranes and crew at the hole. Done = the browser run plays all of it with 0 page errors, the picture run shows the steps, and the page opens as fast as now.

**Designs**
- A. Live 3D on the page. It covers every case, but a full scene ran at under 4 of 60 pictures a second on the laptop.
- B (chosen). The same models and the same cameras, drawn before. A ship on its way is a sheet of cut-outs; a repair is a film. The page moves one small picture or plays one video.
- C. Longer fades and a sliding picture. Cheapest, but a ship that slides sideways without turning is not "actually doing" it.

**Ships.** One path for each berth: the gangway slides in, the ship pushes off sideways, turns, lights its engine and goes away into the dark, clear of the words. Backward it is a true arrival: it comes in tail first and brakes with its engine. About 40 cut-outs for each ship, closer together where it turns; the page moves, scales and blends between two of them, so the motion has 60 steps a second. Where a visitor is follows from the clock of the rules alone: it arrives in the first 9 minutes of its stay and leaves in the last 9 (a second is a minute). So the berth is empty when the rules say so, and a return to the pier, a restart or a jump of hours is right by itself. While a ship moves, the fast clock of "Wait your turn" goes at one minute a second; a bare click or Esc jumps to the end of the move. Only your own docking is a film of the page: its doors and words come when the ship lies still. With "less motion" set there is only a fade.

**Damage.** One place of the ship is one hole of `guild-hurt.js`, in the skin that the ships of the fight wear (`yard.js`: torn plates, burnt metal, parts that are gone). The soot round it comes from `lock-wear.js` of the firing solution (branch `claude/nmb-firing-solution`, merged into this one, not changed), so a hit looks the same in both. Each hole is a cut-out of its own on the pier and in the yard, so what is repaired is gone in both. Your ship only ever arrives, and always unrepaired, so its sheet has all four holes drawn in. The skin keeps 16 marks: four for each hole, never more.

**Repair.** One film of about 12 s for each broken place, camera close by (50 m across, a person is about 70 px at 1920). The order of work is a pure function in `yard-work.js`: from the balls of a hole, its place and its normal it gives who does what when. Burnt plates come off, a crane takes them away, a second one brings new ones, crew weld, and the balls of the hole close one after the other. The page plays the films of what was repaired, also by the night crew for a favor, one place after the other; the clock runs along. A bare click goes to the next place, Esc ends it. The radiators and the sensor are 22 m apart, so each camera keeps the other hole out of its picture. If a film cannot play, today's fade comes.

**Later, with damage from a real fight.** One film for each place cannot cover a hole that sits anywhere on any ship. `yard-work.js` already takes any hole. The game then draws the same work in its own 3D view from the ship's real state: one ship, camera on the hole, nothing else in the picture, and simple effects on a weak computer. If that is too slow, it draws the film once on the player's computer before it plays. Not built now.

**Size.** Nothing new loads before the first picture stands. Then only the ship that moves next, and the films when you enter the yard. Limits, checked by the test: 1 MB for a sheet, 5 MB for all eight, 2 MB for a film.

**What can go wrong**
- Drawing time: a job has 20 minutes and no computer here has a browser. So crops only, one draw for each step, and one file for each part (a sheet or a film). A run draws parts that are still missing until 14 minutes are over. A film has 12 steps a second or more; a run that can't do that says so and stores nothing.
- The film code (WebCodecs, a small WebM writer) fails at the end of a long run. So it encodes and plays three pictures first.
- The state of the rules and the picture part ways: only your docking and the repair films are apart from the clock. The rules are done at once, and the end of the film shows them. Tests: skip at each step, restart in the middle, dock when the wait is 0, both orders of repair, a sheet that is late or missing.
- The holes look too neat, crew stand in the air. Judge by the pictures of each film before it goes on the page.

**Review.** One fresh review (7 MAJOR, 3 MINOR); all are in this text.

**Test.** `yard-work.test.mjs`, `guild-ways.test.mjs` (path stays in the picture, away from the camera, no jump over a set size), the picture run, a fresh code review.
