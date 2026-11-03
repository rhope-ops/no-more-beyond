# PR #13 — Block 0 cleanup (acceptance pending)

Block: 0 Cleanup. Design: §5, §10, §11, §13 (approved runtime naming);
Appendix A (existing permanent nodes). Base: `71b79f0` (v52 main merged).
Branch: `gpt/0-cleanup`. PR: https://github.com/Duxalian/no-more-beyond/pull/13

Done:
- Classified 96 permanent nodes; retired 97 unreachable legacy node calls;
  centralized 62 existing coefficients plus utility-effect tuning, unchanged.
  Retained old schema/refund metadata and migrated the DRN saved tuning path.
- Folded four remaining safe helper boundaries; recorded a specific reason for
  each retained system/ordering boundary in the rebuild-readiness audit.
- Removed 20 dead declarations, nine no-op call sites and four orphaned SVG HUD
  modules (43,105 bytes). Corrected reference/import scanning and regenerated
  CODEMAP, including v52's inline loader and relative music module imports.
- Retired 40 unused lens/hole canvases (7 MiB raw RGBA) and two unused production
  bitmap loads. Preserved probe/GPU warm-up and all live v52 drawing/terrain/audio.
- Migrated code-owned PWR/GEN/AUX, Needle, Acquisition and current family labels;
  kept ids/save keys and listed generated copy for Claude's separate sync.

Provisional values: none. No [OPEN] choices were made.

Not done / deferred:
- Generated card names/copy and authored node descriptions remain Claude-owned;
  exact remaining strings are in `docs/tasks/combat-card-migration.md`.
- `art/probes-v29.webp` remains used by the opening preview/build;
  `art/ground-v28.webp` also feeds the live arena exterior. They are retained.
- New family ids/behaviors (including separate Stalker/Monolith) belong to Block 4;
  the existing type-2 label follows v52's explicit Rampart art mapping.
- No art port, audio, rank-value change, version bump, merge to main or deploy.

Status: Block 0 is **not complete**. Work paused at the user’s session-limit request.
Final acceptance requires all seven repeated scenarios and three alternating
benchmark pairs; no final performance numbers are claimed.
Focused response coverage: 56 existing checks + 2 new utility checks = 58 PASS;
zero page errors. The two new checks failed before the registry relocation.
Cleanup scanner regressions: three failures before the loader/core fix, four
tests PASS after (including edit-offset coverage).
Simulation equivalence reference: `b02e42c`. New UI reference: `0bb52b1`
(the merged v52 cleanup before unused-bake removal). Runtime-label regressions
failed before `9a5e437` and passed after; the merge preserves that naming scope.

Latest functional checks: direct SMOKE PASS and `b02e42c` EQUIVALENT,
both `1db105cf94086246`, after the utility relocation. CODEMAP is idempotent;
final engineering declaration scan and removable-layer report both return zero.

The first final saves run (`--jobs 2`) failed startup navigation in both trees;
each second observation succeeded with the same digest `7cf0b14a5929b80e`.
This is not accepted as a stability pass. Resume with `--jobs 1`; do not relax
assertions or increase timeouts to hide the failure. The earlier bake-stage draw
proof remains seven equivalent phases, two stable observations per tree.

Final benchmark: **pending**. The preliminary `block-0-1-bench.json` includes
an outlier/abandoned rewrite and is not acceptance evidence for the final tree.
Reproducible next commands and current limitations: `block-0-resume.md`.

Questions logged: none.
