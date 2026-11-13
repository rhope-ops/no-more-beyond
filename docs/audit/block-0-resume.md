# Resume Block 0 after the session limit

**Latest resume, 2026-11-03:** the remaining acceptance sequence below has now been executed twice (initial tree, then repaired tree), followed by runtime labels and all three alternating benchmark pairs. Main `f98368b` merged normally in `4520777`; shadow-completion regression repaired in `01e7e41`. The requested `0bb52b1` reference still fails: skills has main's authorized Acquisition description change, and cards crashes in that reference. All seven repaired working-tree scenarios are stable/error-free; five reference comparisons pass. Canonical drawMs increased 21.0%; a frozen-scene diagnostic measured +3.1% and did not isolate the cause. **Block 0 remains blocked; do not start Block 1.** Read [block-0-review.md](block-0-review.md), [block-0-scenarios.json](block-0-scenarios.json) and [block-0-bench-final.json](block-0-bench-final.json) first. No assertions/timeouts or requested reference were changed. The earlier checkpoint and commands below are preserved as history, not unexecuted work.

Repository `rhope-ops/no-more-beyond`, branch `gpt/0-cleanup`, existing PR
https://github.com/rhope-ops/no-more-beyond/pull/13. Block 0 is **not complete**;
implementation is present, final scenario/performance acceptance remains.
User requested a stopping point near the session limit. Do not start Block 1 yet.

Read AGENTS.md (Current task and lanes), CLAUDE.md, CODEMAP.md and the entire
latest `docs/tasks/gpt-engineering-backlog.md`. Fetch main; merge any newer main
into this pushed branch without rewriting history. Main at this handoff is
`71b79f0` (v52), merged in `0bb52b1`; its visuals/terrain/audio/version remain.
Run baseline smoke before any further code changes. Never push to main or force.

## Implemented and checked

- 0.1: classified 96 live nodes, deleted 97 unreachable old node calls/bonuses;
  moved 62 coefficients plus utility effects unchanged into GAME; retained refund
  metadata and DRN saved-tuning migration. Final response suite: 58 PASS,
  zero errors; two new utility cases failed before and passed after relocation.
- 0.2: four safe folds; each retained boundary has an explicit reason in
  `docs/audit/rebuild-readiness-2026-10-31.md`.
- 0.3: 18 original dead declarations, nine no-op sites, four orphaned SVG HUD
  modules (43,105 bytes); v52 follow-up removed two further unused helpers.
  Final scan: zero unreferenced engineering declarations and removable layers;
  five dynamic aliases deliberately retained. CODEMAP regenerated/idempotent.
- 0.3a: 16 lens + 24 hole canvases removed (7 MiB raw RGBA), two unused bitmap
  loads removed. Preserve GPU warm-up on window load. Keep probe atlas for the
  opening preview/build; keep ground image for preview AND live arena exterior.
  Native before/after PNGs byte-identical, SHA-256
  `874af3de545aada8691a99615855f2ec737ca2c3b8f1d1d9fd7d06be3b99f300`.
  Bake-stage draw: seven phases, two stable runs/tree, `aaa1ed4c1d7e20e9`.
- 0.4: runtime PWR/GEN/AUX, Needle, Acquisition and current family labels.
  v52 explicitly maps type 2 to Rampart; no new Stalker/Monolith ids yet.
  Generated copy remains Claude-owned; exact inventory in combat-card-migration.
- Fixed scanner selection of v52's load-bar script rather than gameplay core;
  three regressions failed before; four tests pass after. See block-0-bakes.md.
- Latest utility tree: direct SMOKE PASS; baseline `b02e42c` EQUIVALENT,
  digest `1db105cf94086246`. No new balancing values/questions/provisionals.

## Remaining acceptance, in order

1. Run final repeated scenario checks against `0bb52b1` (named approved UI
   reference). Simulation reference remains `b02e42c`. Run one browser job at a
   time: v52 startup/GPU baking is expensive. The attempted final saves run with
   jobs=2 timed out navigating both first observations; both repeats succeeded
   with the same `7cf0b14a5929b80e`. That attempt is a FAIL, not stability evidence.
   No scenario assertion was weakened. Avoid concurrent browser/check/build jobs.

   ```sh
   for scenario in saves skills bosses finale cards ovr draw; do
     python3 tools/equiv_scenarios.py --ref 0bb52b1 --scenario "$scenario" --jobs 1 --json "/tmp/block0-final-$scenario.json" || break
   done
   python3 tests/cleanup/runtime_labels.py
   ```

   Require all seven EQUIVALENT, stable repeats in BOTH trees, nonempty phases,
   zero page errors. Investigate a real difference; don't adjust expected output
   to mask it. If startup still fails, diagnose the resource/loading problem.
   Save compact digest/count/error evidence in docs/audit/block-0-scenarios.json.
   Older repeated collision/save checks are documented in the node/dead-code audits.

2. Measure final per-frame cleanup: THREE alternating base/current pairs against
   latest main (currently 71b79f0). Source tree must stay fixed, no competing jobs:

   ```sh
   python3 tests/cleanup/bench_pairs.py --ref 71b79f0 --label block-0-final
   ```

   Harness calls unchanged canonical tools/bench.py bmr-4000 in both trees;
   startup-only adapter sets HTTP queue 64 and navigation allowance 120 seconds.
   Measurement remains warm-up 3 seconds + measure 15 seconds. It asserts 4000
   probes, WebGL2, quality 100, positive sim/draw timings, zero page errors and
   unchanged source fingerprint. Writes docs/audit/block-0-final-bench.json.
   Helper syntax/help checked; final measurements NOT run in this session.
   Report means, all pairs and ranges in block-0-performance.md / PR brief;
   under 5% is noise; never claim device FPS. Preliminary block-0-1-bench.json
   contains a simulation outlier/abandoned expression rewrite and is NOT final
   acceptance. Don't discard inconvenient samples or manufacture a speedup.

3. Complete docs/audit/block-0-review.md with final checks/bench numbers. Keep
   generated copy and live/preview asset retentions explicit. Mark Block 0 done
   only when acceptance passes. Recheck diff/CODEMAP, update AGENTS Current task
   (max six lines), commit and push. No art/audio/card values/version bump/deploy.

4. Before EVERY push fetch origin and confirm origin/main ancestor of HEAD;
   merge newer main, no rebase of pushed work. Push only gpt/0-cleanup. Verify
   remote branch then refs/pull/13/head (GitHub's pull ref can lag a few seconds).
   Git fetch/push authentication works. gh GraphQL API is Forbidden; anonymous
   PR web page is 404 for the private repo. Do not seek tokens/bypass policy.
   Reviewable PR body is in docs/audit/block-0-review.md if API editing unavailable.

At Block 0 end report PR link, exactly five summary bullets with before/after
numbers, and any new questions (one line each). Block 1 uses a new branch/PR;
if #13 remains unmerged, stack from this branch and say so in that next PR.
