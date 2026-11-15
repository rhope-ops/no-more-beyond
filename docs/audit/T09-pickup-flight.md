# T09 pickup fly-in

Branch `gpt/t09-pickup-fly-in`, based on current main `d56daa6`.

## Change

`updateRelicLoot` and `nvnUpdate` receive world-scaled dt. Flight now divides by
`timeScale()` (the stable tick snapshot while update is running), restoring
elapsed seconds through Chrono and OVR. This deliberately also works during
Chrono: `livePlayerDt` itself still uses world time during aiming and would not
fix the reported crawl. Pulse cadence, vacuum duration and other world timers
retain their existing clocks.

Attracted EXP and NVN retain their flight speed, raise it to at least the
configured base or `p.speed * 1.5`, and add acceleration each elapsed tick.
The speed factor is specified by T09; acceleration 2,200 world units/s² is the
existing EXP coefficient, now shared in `GAME.permanentNodes.utility.collection`.
Existing transit/pulse/arena bonuses remain. Magnet cannot reduce an existing
flight's speed. The previous EXP speed cap is removed to meet the nondecreasing
flight requirement.

Full NVN blocks attraction at the drop site. If the pool fills during flight,
the pickup returns to that drop site rather than stopping beside the player.
Partial collection credits only available capacity and leaves the surplus at
the drop site; spending fuel allows a later attraction. Pooled NVN resets its
source coordinates and flight speed on every deposit. Existing bounded arrays,
pools and merge policy are retained; no per-pickup/per-tick object allocations
were added. T12 owns subsequent changes to merging, lifetime and economy.

## Checks

- Starting-main smoke and changed-branch smoke: **SMOKE PASS**.
- `python3 tests/hardening/run.py --scenario pickup_flight.js --repeat --json docs/audit/T09/pickup-flight.json`: **HARDENING PASS**, repeated digest `6ac5981494bf2af6`. Sixteen chasing combinations (EXP/NVN, normal/Chrono/OVR/combined, speed stat 220/1,200) collect from 149 units behind a player running at `p.speed * 1.45` in **0.233–0.333 elapsed seconds**. Seven further contracts cover full and partial pools, spending/resumption, recycling, monotonic speed/Magnet, persistent attraction and a locked tick after aim cancellation. These controlled movement tests are not auto-play balance results or a bound for arbitrary arena-wide collection distances.
- `python3 tests/response/run.py --json docs/audit/T09/response.json`: **58 PASS**. Updated the existing NVN transit expectation to account for its newly shared acceleration; EXP transit and pulse cadence assertions remain intact.
- Regression proof: `python3 tests/hardening/run.py --scenario pickup_flight.js --ref d56daa6 --reference-error 'pickup not collected within 0.5 elapsed seconds' --json docs/audit/T09/regression-proof.json`: **HARDENING PASS**. The unchanged-main fixture fails the chase deadline; the candidate passes all contracts. The reference error is expected and retained.
- `python3 tools/equiv.py --ref d56daa6`: **EQUIVALENT**, `044828a6cb938da1`. No differences in this standard seeded scenario; it is not a test of every collection situation. The focused regression intentionally changes pickup flight/collection timing and full-pool placement, not pickup value or other mechanics.
- Serial `python3 tools/bench.py bmr-4000 --label T09-before` (reference worktree) then `--label T09-after` (candidate): simulation **9.20 → 7.47 ms (-18.8%)**, draw **8.18 → 7.28 ms (-11.0%)**. Both 4,000 probes, WebGL2, quality 100%, no measurement-window bakes or page errors. Raw reports: `bench/results/T09-before-v54.json`, `T09-after-v54.json`. This is one serial pair under SwiftShader; the favorable simulation change is not attributed to pickup code, and draw is within README's ±15% noise. Invulnerable BMR enemies do not produce a sustained pickup load. No device FPS or causal speedup claim. Main's harness predates the unmerged T04 validity fixes; frame-time percentiles are not acceptance evidence.

## Scope and queue

No economy/drop/cost/card/art/version/deploy changes; no design candidates need
selection for T09. Main's queue was stale: branch Markdown audits and GitHub
confirm T03a REVIEW #27, T04 REVIEW #26, T05 REVIEW #30, T07 REVIEW draft #32.
T07's native GPU gate remains unresolved. This branch records those statuses
without importing their runtime changes or marking them DONE.

## Handoff

T09 REVIEW [PR #33](https://github.com/rhope-ops/no-more-beyond/pull/33). No GPT TODO row qualifies next: T12–T14 need T08 DONE, T19 needs T18 plus approval, and later blocks need T21. First ready CC task is T17 (proposal before the Administrator approval/port); ADMINISTRATOR T01 remains ready. DESIGN T08 and CLAUDE-ONLY T24 await T03 DONE. Review/merge #27 into #20 before T03; #26 precedes #30; #32 stays draft pending its native GPU check.
