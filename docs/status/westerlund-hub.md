# Status: Westerlund ship hub

AWAITING MERGE OK: claude/westerlund-hub — nothing to decide yet. The coordinator session merges this branch into the joined Westerlund branch (its order: push only here, no pull request). The look needs the Maintainer's yes before main. Pictures: `previews/westerlund/stills/hub2-*.jpg`.

- Plan: `docs/tasks/westerlund-hub.md`, reviewed on 2026-12-23, with the repairs.
- Done: step 1, the rules, and step 2, the first head: `hub.html` with the start ship, engine room, laser and containers. A move is an act of the crew system and is still there after the page loads again. test: none (a preview, not the live game; its own tests are `previews/westerlund/hub.test.mjs`, in the full lane, and `hub-play.mjs`, by hand)
- Review of 2a2866c5, 16 findings. Changed, and a run or a test checks it: the post of a hurt person (now kept by the crew system), the held person who is gone, keys and focus, the way back of a person who is called back, one post for one move, a drag that the browser ends, the full list of the bridge team, pictures of people at work, the message after the arrival. Changed, but nothing checks it: a refusal of the automatic places, the light in a flight from room to room, a failed start, the wheel over the list, the laser post in front of the tube. Only partly better: the flat look of the rooms, the frame outside (parts of the yard). No fresh review of these repairs yet.
- Known: a module without a room yet shows from outside. One small shader program is still made in the first flight (the plan says none). No couches under drive. The load in `hub.html` is a sample. Frames per second on the laptop are not measured.
- Red: `join-crew.test.mjs` 4, 9, 15 and 19 on this branch. 4, 9 and 15 are red on the joined branch cc60e2c4 too; the crew branch alone is green. The cause is not proved; the crew session has a report. Until it is repaired, do not assume that a post counts in a fight.
- Next: step 3, a room for every category.
- Waits on others: `join-hub.js` in `game-systems.js` and the screen in `game.js` (world session); parts for laboratory, medical, hangar and making, and seats for the farm (research session).
