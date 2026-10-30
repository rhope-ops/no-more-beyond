# Agent handoff: No More Beyond

Any agent (Claude, Codex, Cursor, a scheduled run) working in this repo reads this first.
Rules for the code itself are in CLAUDE.md. This file covers how to pick up and hand off work.

## Resume in 5 steps
1. `git pull --rebase origin main`. Other sessions push here too.
2. Read `## Current task` below, then `docs/code-review.md` "Plan and progress".
   Resume at the first unchecked item. If Current task names a half-finished step, finish or undo that first.
3. Read `CLAUDE.md` (rules) and `CODEMAP.md` (where things live). Open only the files the task needs.
4. Verify the starting point: `python3 tools/smoke.py` must pass before you change anything.
5. Work in small steps. After each step, follow the checklist below.

## After every step (no exceptions)
- `python3 tools/smoke.py`: must print SMOKE PASS.
- For refactors (code moved or restructured, behavior meant to stay the same):
  `python3 tools/equiv.py --ref <equivalence reference>` must print EQUIVALENT.
  The reference commit is recorded in Current task. The smoke test alone misses broken
  behavior; this happened once (see commit 253f6d9).
- For performance-sensitive changes: `python3 tools/bench.py bmr-4000`; compare simMs/drawMs
  to bench/README.md. Under 5% difference is noise.
- Update `## Current task` below and tick the item in docs/code-review.md.
- Commit with a clear message and push to main. Never leave work uncommitted at the end of a turn.

## If you stop mid-task
Before your context or usage runs out, commit what passes the checks. Write in
Current task what is half-done, what the next command would be, and anything you
learned that isn't in the code. Uncommitted work is lost.

## Lanes (parallel work)
Two agents work at once. Stay in your lane so pushes don't collide.

| Lane | Owner | Branch | Files |
|---|---|---|---|
| Consolidation, weapons, gameplay | Claude | `main` | `weapon-*.js`, `drafting.js`, `catalog.js`, the index.html inline script, all legacy gameplay files, `tools/` except `sync_cards.py` |
| Card faces (plan 2.9, 2.10) | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/2.9-2.10-card-faces.md` |
| Behavior coverage | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/coverage-scenarios.md` |
| Conformance and performance audit | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/conformance-audit.md`; reports in `docs/audit/` |
| Card Editor rows from the game | GPT (Codex) | `gpt/card-rows` → pull request | See `docs/tasks/card-rows.md` (new files only) |
| Targeted legacy retirement check | GPT (Codex) | done, merged 2026-10-30 | User-assigned check of `card-copy.js`, `ring.js`, `design.js`; retain live code and record findings |

- If your work needs a change in another lane's files, don't make it: write the need in your task
  brief or PR description.
- The card-faces lane never pushes to `main`. Claude reviews the PR, runs smoke + equiv, resolves
  conflicts and merges.
- Card sync (reading the Card Editor) can only be done by Claude.

## Tools (tools/)
| Tool | Use |
|---|---|
| smoke.py | Load, start a run, fire every weapon, check drafting rules |
| equiv.py | Seeded deterministic run; compares behavior against another commit |
| bench.py | Headless performance benchmark |
| layers.py | Find and delete dead wrapper layers |
| flatten.py | Turn a simple wrapper chain into named steps (refuses unsafe shapes) |
| chains.py / live_fn.py | Inspect wrapper chains and the live version of a function |
| deadcode.py | Remove unreferenced functions |
| codemap.py | Regenerate CODEMAP.md tables after moving code |
| sync_cards.py | Card Editor sync (see CLAUDE.md "Card sync") |

## Limits of this environment
- Pushing tags and editing GitHub releases is blocked; the user does those.
- Deploy = republish the Claude artifact listed in the project instructions; only a
  Claude session can do this.

## Current task
<!-- Overwrite this section at every handoff. -->
- GPT legacy check (2026-10-30, base `93e5791`): `tools/deadcode.py unreferenced card-copy.js ring.js design.js` found **zero removable functions** and produced no game-file diff, both in a disposable worktree and the cleanup branch. `tools/layers.py report` found no removable layer in those three files; its one candidate is the `normalizeSiegeBuild` declaration in `siege.js`, outside this requested file scope and retained.
- **Do not remove `card-copy.js` from index.html:** `renderRingOffers` reads `cardCopyText` and `cardCopyRank`; `installAstral` captures `cardFaceText` as `ringCardDescription`; `nvnApplyCopy`, `astralMetricRows` and `xenoOfferStyle` also read `cardCopyRank`. The editor text overlay does not eliminate these dependencies. Runtime rendering of 50 definitions / 270 rank cases observed 750 `cardCopyEntry`, 2,728 `cardCopyRank` and 270 `cardCopyText` calls, with zero page errors. Card-text SHA256 before/after the no-op candidate pass was identical: `65651e9f276657f163ec303abc19dc5438b6adb052a7871589bacab283a4a5c3`.
- Cleanup outcome: no eligible automatic deletion in the named files. Keeping the script/load order is deliberate; retiring its live helpers/tables would require a separately scoped card-text consolidation, not unreferenced-code deletion. No card wording or gameplay has changed. Verification before commit: `tools/smoke.py` → SMOKE PASS; `tools/equiv.py --ref 60dc0c4` → EQUIVALENT (`1c7489eef779f993`); `tools/equiv_scenarios.py --ref 93e5791320dcc7f3dbda3bde3be305f7391252fc` → EQUIVALENT, all seven scenarios stable with no errors (79.09 s here). No runtime file or index.html changed.
- Published: v38 (GAME.version 38, commit 8e28946) republished to the game artifact on 2026-10-30 (artifact version 3, 92 files: index.html + every script, CSS, module, art, audio, font and asset index.html loads; 13 files were new since the previous publish: drafting.js, card-face.css, system-*.js, weapon-*.js). Published file set run in headless Chromium: run starts, 0 console errors, 0 failed requests. The live URL itself is private and was not loadable from this session.
- Bench at publish (bmr-4000, headless): simMs 8.89, drawMs 2.28 vs README baseline 15.08 / 3.84 (both about 41% lower). Saved as bench/results/rebench-pre-publish-v37.json. README baseline not updated; decide whether to re-baseline.
- Next: fix what GPT's audit (gpt/audit) finds; review its PR, run smoke + equiv, merge.
- Behavior checks: also run `python3 tools/equiv_scenarios.py --ref <reference>` when touching saves, bosses, finale, cards, OVR or drawing (about 20 min here until GPT's speed-up lands).
- Equivalence reference: 60dc0c4 (last commit with intended behavior changes). When you
  intentionally change behavior, commit it on its own and make that commit the new reference.
- Deadline: playable build republished by 16:00 CT on 2026-10-30. Done (v38).
- Decisions recorded 2026-10-30: SLC/SWP Generation use placeholder values (flagged in the
  design doc); Omniversal sits above Mythic with game-changing card effects; how it is earned
  and its offer weight stay open (O-29), so Omniversal cards are never offered yet.
- Next command: git fetch origin gpt/audit (review its PR; do not touch its files).
