# PR #13 — Block 0 cleanup (acceptance blocked)

Block 0 implementation and the requested acceptance runs are recorded, but the all-pass gate is unmet. **Do not mark ready or start Block 1.** Five of seven comparisons pass against the exact requested `0bb52b1`; the other two failures are investigated below. Canonical draw CPU cost also increased and remains unresolved.

Suggested PR title: **Block 0: finish cleanup and runtime labels; fix SLC shadow completion**

Block: 0 Cleanup. Design: §5, §10, §11, §13 (approved runtime naming); Appendix A (existing permanent nodes). Branch: `gpt/0-cleanup`. PR: https://github.com/rhope-ops/no-more-beyond/pull/13
Latest main `f98368b` was merged normally in `4520777`; no rebase or history rewrite. Main's exact v52 deploy note remains in AGENTS.md. Repaired runtime source: `01e7e41`; simulation reference remains `b02e42c`. Requested UI reference remains `0bb52b1`; no new passing reference has been substituted.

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

- Fixed malformed `ifp.vectorBalletemitRingBullets(...)` introduced by Block 0 commit `d831e9f`: shadow completion now uses `if(p.vectorBallet)emitRingBullets(...)`. This restores the live condition while keeping the obsolete `vector5` node retired. The focused regression fails before and passes after for ordinary and Vector Ballet shadows, including damage, volley gating and single retirement.

Provisional values: none. No [OPEN] design choices were made.

Final checks:
- Smoke PASS after repair; simulation equivalence vs `b02e42c` EQUIVALENT, both digests `1db105cf94086246`.
- Seven scenario commands against `0bb52b1`, run sequentially with `--jobs 1`, two observations per tree: saves, bosses, finale, OVR and draw EQUIVALENT; skills DIFFERENT; cards FAIL in reference. All seven working-tree scenarios have stable repeats, nonempty phases and zero page errors.
- Runtime labels PASS: 18 path labels, eight existing probe-type labels, Acquisition and event copy.
- Focused shadow regression PASS; four scanner regressions PASS; CODEMAP regenerated with no diff; whitespace check clean. Prior 58 response checks and dead-declaration/layer audit remain documented in the existing node/dead-code audits; they were not rerun in this resume.
- No assertion, expected output or timeout was relaxed. Initial failed observations are retained alongside the repaired final observations in [block-0-scenarios.json](block-0-scenarios.json).

Acceptance blockers and investigation:
1. Skills: all 15 differences are node 91's description, `arena-wide Accumulation` → `arena-wide Acquisition`. Both trees repeat stably with zero errors; no other fields differ. This is Claude's authoritative label sync in main `f98368b` (`pyramid-data.js`), merged unchanged here. Reverting it or changing the assertion would hide the requested reference drift.
2. Cards: `0bb52b1` already contains `d831e9f`'s malformed shadow statement and throws `ReferenceError: ifp is not defined` in both observations. Before repair the working tree also crashed; repaired working cards now repeats stably, 40 nonempty phases, digest `ba376d12bfd1c933`, zero errors. Supplemental cards comparison against main `f98368b` is stable/error-free in both trees and differs only in six Distant/Arena Acquisition mutation-label strings, with no other fields different. It is still recorded as DIFFERENT, not a passing replacement reference. Review must reconcile the stale UI reference with the authorized label changes and repaired behavior.
3. Canonical draw cost: all three pairs increased. A separate frozen-scene diagnostic did not reproduce or isolate the live increase; retain it as unresolved rather than classifying it as noise.

Final bmr-4000 benchmark (three alternating base/current pairs vs latest main `f98368b`): mean simMs **13.503 → 11.117 (-17.7%)**, drawMs **5.160 → 6.243 (+21.0%)**. All six observations assert 4,000 probes, WebGL2, quality 100%, positive timings, zero page errors and unchanged source fingerprint. No samples discarded. Every pair and range is in [block-0-performance.md](block-0-performance.md); full evidence is [block-0-bench-final.json](block-0-bench-final.json). These are headless CPU observations, not device FPS or proof of causal speedup. The frozen draw diagnostic measured 4.745 → 4.893 ms (+3.1%) on identical probe records; its different workload does not replace the canonical result.

Ownership and retentions:
- Claude merged the Card Editor label sync for 21 cards on main. This resume did not edit generated card copy, card data, card art or authored node descriptions. Runtime fallback labels remain this branch's code-owned migration; ids and save keys stay unchanged.
- `art/probes-v29.webp` remains used by the opening preview/build; `art/ground-v28.webp` also feeds the live arena exterior. Preserve both and GPU warm-up.
- New family ids/behaviors (including separate Stalker/Monolith) remain Block 4; type 2 follows v52's Rampart mapping.
- No new art drawer, terrain, audio, card values, GAME.version, deploy or main-branch changes in this resume. The only resumed production edit is the shadow-condition repair in `ring.js`.

Next: Claude/user review of the requested reference failures and draw-cost finding. Current task remains blocked. `gpt/1-controls` and its dependent PR were not created because the user conditioned Block 1 on all checks passing. No new balance/design questions or provisional values.
