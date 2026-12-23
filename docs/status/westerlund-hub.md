# Status: Westerlund ship hub

AWAITING MERGE OK: claude/westerlund-hub — nothing to decide yet. The coordinator session merges this branch into the joined Westerlund branch (its order: push only here, no pull request). The look needs the Maintainer's yes before main, and there is no picture yet.

- Plan: `docs/tasks/westerlund-hub.md`, reviewed on 2026-12-23, with the repairs.
- Done: step 1, the rules (`hub-data.js`, `hub-crew.js`, `hub.test.mjs`), and `key` on each part in `ship-rules.js`. No fresh review of this code yet. test: none (a preview, not the live game; its own tests are `previews/westerlund/hub.test.mjs`, in the full lane)
- Next: step 2, the first head that you can see: engine room, laser, containers.
- Waits on others: yard and crew in `game-systems.js` (world session); `work()` and saved posts (crew session, plan `westerlund-crew-4.md` on its branch); parts for laboratory, medical, hangar and making, and seats for the farm (supply or yard session).
