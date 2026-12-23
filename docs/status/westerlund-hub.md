# Status: Westerlund ship hub

AWAITING MERGE OK: claude/westerlund-hub — nothing to decide yet. The coordinator session merges this branch into the joined Westerlund branch (its order: push only here, no pull request). The look needs the Maintainer's yes before main. Pictures: `previews/westerlund/stills/hub2-*.jpg`.

- Plan: `docs/tasks/westerlund-hub.md`, reviewed on 2026-12-23, with the repairs.
- Done: step 1, the rules, and step 2, the first head: `hub.html` with the start ship, engine room, laser and containers, moves by mouse and keys. test: none (a preview, not the live game; its own tests are `previews/westerlund/hub.test.mjs`, in the full lane, and `hub-play.mjs`, by hand)
- Known: a module without a room yet shows from outside. One small shader program is still made in the first flight (the plan says none). People do not go to couches under drive yet. The load in `hub.html` is a sample. Frames per second on the laptop are not measured.
- Next: the repairs of the fresh review, then step 3, a room for every category.
- Waits on others: yard and crew in `game-systems.js` (world session); `work()` and saved posts (crew session, plan `westerlund-crew-4.md` on its branch); parts for laboratory, medical, hangar and making, and seats for the farm (supply or yard session).
