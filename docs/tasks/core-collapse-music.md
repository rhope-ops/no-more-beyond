# Core Collapse modular music — handoff

Branch: `gpt/core-collapse-music`. Base: `5d6156f43695e283cee605ad13ed837cf3be4bf3`.

Read [the complete Claude handoff](../music/claude-handoff.md) first. It records the user's approved scope, actual implementation, game hook call sites, editor/storage contract, validation, asset delivery and remaining blockers.

## Completed

- [x] Shared bounded-memory stem engine, explicit game adapter and music-state controller.
- [x] Core Collapse registration; published r1 and revised-aggression r2 draft. The in-game title drops A.
- [x] New aggression sound and separately downloadable mix/solo comparisons. Six other musical parts preserved.
- [x] Four sample-aligned sections per layer, 32 content-hashed runtime files across both revisions.
- [x] Schema, named future modifier rules, local-file asset adapter and guarded revision operations.
- [x] Development audition harness sharing the runtime rather than duplicating its logic.
- [x] 19 regression tests; all 32 FLAC files decoded and hash/frame/channel verified.

## Not complete / Claude's owning lane

- [ ] Explicit authorization for the audio uploads rejected by automatic approval review, then add the audio files to this branch. The separate pack is complete and verified. No bypass upload route is authorized.
- [ ] Wire the existing New Game/combat-clock, music update, pause/card, Chrono, visibility, boss-spawn-complete and run-end hooks.
- [ ] Remove the old RingMusic/stinger path at its owner; do not add wrappers or run both systems.
- [ ] Build the Music Editor artifact UI and persistent versioned storage.
- [ ] Run game smoke, equivalence/scenarios and a real audio-enabled performance check; merge and publish through Claude.
- [ ] Audition r2 before promoting it. Full fifteen-minute musical development and the reserved boss-emergence sound remain later work.

## Validation limit

The unchanged game's smoke test was attempted in the earlier workspace and terminated with a closed browser/page before completion. Workspace maintenance then removed that checkout and browser installation. There is **no SMOKE PASS claim**. This branch changes no active gameplay/audio hook; game-level activation and validation are deliberately left to Claude under AGENTS.md. The new isolated music tests and actual-browser audition checks are documented in [validation.json](../music/validation.json).
