# T12 — NVN economy, lifetime and drop-time merging

Branch `gpt/t12-nvn-economy`, started from current main `ec60972`;
merged main `f05947c` (T08 evidence) normally, without rewriting history.
Authority: design.md §2 “Normal difficulty”, T12, D1/D2, and the Administrator's Nov 4 answer:
“Replace the oldest pickup with the new drop” at the 384-pickup cap (T12 saturation decision; separate from SWP D11).

## Behavior

Ordinary internal reserve is 0.5 before the existing ±25% enemy-ID roll and
intelligence reward. Ordinary death drops pass an independent deterministic
25% roll (a different hash salt); spawn/combat Math.random consumption stays
unchanged. Elite/Prime/boss/Hierarch and linked-unit drops are guaranteed.
All listed internal, external, Hierarch and link reserve amounts are halved;
siphon rates, regeneration, costs and starting fuel are unchanged.

The death path deposits remaining internal + external + link NVN, then zeroes
all three reserves, so repeated cleanup cannot credit them twice. Previously
only internal NVN was deposited; remaining external/link fuel vanished at death.
T08 explicitly requires guaranteed external/link drops. Siphoned fuel is already
debited from these reserves and NAM deposits that fuel separately at detonation.
This does not implement other outstanding NAM/Hierarch redesigns.

Death drops in the same 48-unit grid cell and simulation tick share one pickup
and one timer. Advancing the simulation tick or running pickup maintenance
closes that merge batch; a later deposit cannot refresh or increase an older
pickup. Direct deposits (NAM returns) never join the death-drop batch.
At capacity, the oldest admitted pickup is retired and its object reused for
the new drop, with a fresh timer/position/flight state. Swap-removal order does
not determine oldest age. Saturation intentionally loses the replaced value,
as the Administrator selected; ordinary partial collection continues conserving all value.

Pickups expire after 10 simulation seconds, including while fuel is full.
Pause and stopped simulation preserve the timer; Chrono/OVR slow decay with the
world, while T09 attraction still uses elapsed/player time. EXP has no new expiry.
During the last 60% of life, shimmer frequency rises linearly from 1 to 6 Hz
(integrated phase, so the instantaneous frequency is the stated rate) and its
envelope fades toward zero. Existing diamond geometry/color and 160-visible-
crystal budget remain; opacity is quantized into at most eight fill batches.
Draw scratch storage is fixed; pickup objects are pooled. Overflow searches
at most 384 pickups for oldest admission, never the enemy population.

## Validation

- Starting-main, candidate and post-main-merge `python3 tools/smoke.py`: SMOKE PASS (final output in `T12/integration-smoke.txt`).
- `python3 tests/hardening/run.py --scenario nvn_economy.js --repeat --json docs/audit/T12/economy.json`: 9 economy contracts PASS, repeat-stable digest `141259f57ddd956d`; 983/4,000 ordinary drops (24.575%), retained rolled-value sum 490.9463703702062. Covers protected reserves, debit-once, shared versus separate timers, pause/world-clock expiry, partial credit, recycling, oldest replacement and ≤8 fill calls.
- Existing `pickup_flight.js` with `--repeat`: PASS, unchanged digest `6ac5981494bf2af6` (23 contracts; flight collection 0.233–0.333 elapsed seconds).
- `python3 tests/response/run.py --json docs/audit/T12/response.json`: 58/58 PASS.
- `python3 tools/equiv.py --ref ec60972`: EQUIVALENT, `345df92156a212f6`, no page errors. This standard scenario does not exercise all economy changes; the focused contracts above do.
- Default 1280×720 `bmr-4000` using the existing `tools/bench_pairs.py --once` adapter, run serially: baseline attempts INVALID (worst rAF 683.4/683.3 ms), candidate attempts INVALID (849.9/700 ms); all four retained in `T12/bench-before.json` and `bench-after.json`. No page errors, WebGL2, quality 100%, 4,000 probes. CPU sim/draw observations before: 13.17/20.52 then 9.99/6.94 ms; after: 10.76/14.72 then 7.38/8.29 ms. INVALID rows do not establish unchanged performance or a speedup. Several initial standalone startup attempts hit the 30 s navigation timeout and produced no timing rows; the existing adapter raises startup timeout to 120 s without changing the measurement window.
- Serial reduced-viewport follow-up: `python3 tools/drawprof.py bmr-4000 --canonical --view 640x360@1 --root /tmp/nmb-t12-before --json docs/audit/T12/bench-small-before.json`, then the same command against this checkout without `--root`. Both VALID, no page errors, no draw wrappers/CPU sampling/allocation/readback hooks requested. Before → after: sim 12.94 → 9.38 ms, draw 8.43 → 5.60 ms, swarm GPU 28.12 → 28.32 ms (+0.7%, within noise). One serial pair under SwiftShader; favorable CPU changes are not attributed to this patch. The default-window invalidity is retained, not replaced by this smaller-viewport result.
- Canonical BMR enemies are invulnerable and do not produce a sustained pickup load. The focused economy contract verifies the 384-pickup bound and ≤8 visible fill batches, but does not establish device pickup-render cost. Default-size valid timings and pickup-load/device performance remain an explicit draft-PR review gate.
- `python3 tools/codemap.py`, JS syntax and `git diff --check`: PASS. Existing conformance pickup fixtures now arrange guaranteed elite drops rather than assuming a 100% ordinary drop probability; the full historical conformance audit was not rerun (its unrelated outstanding design mismatches are not acceptance gates for this task).

## Limits and handoff

These changes intentionally alter NVN collection, expiry, reserves and NAM's
fuel-derived blast. Whole-run simulation equivalence is not an acceptance claim.
T13/T14 still own the spawn/AI changes needed for the v55 economy target; this
patch alone does not establish 180 collected NVN by 3:00 or device FPS.
No Card Editor, visual tuner, deploy, version or design-doc edits.


T12 REVIEW [draft PR #40](https://github.com/rhope-ops/no-more-beyond/pull/40) with the performance limitations above. Next ready rows:
GPT T13; DESIGN T18; CLAUDE-ONLY T25 (T24 approval D13–D20 is recorded);
ADMINISTRATOR T01 (T06 also ready). CC has no ready TODO row: T20 requires
T12/T13/T14 DONE; T16 is already DONE on current main.

## Resume on current main (Nov 4)

Continued the existing branch and PR #40; merged main `3e2b899` normally.
Resolved only documentation conflicts, preserving the merged T16 and approved
T24 work. Regenerated CODEMAP.md. Distinguished the T12 saturation decision
from main's separately numbered SWP D11; neither approval changed.

Post-merge smoke PASS; economy 9/9 and flight 23/23 repeat-stable with their
original digests; response 58/58 PASS. Final smoke PASS; standard comparison
against current main `3e2b899` EQUIVALENT (`d5677cba7952c38e`). This standard
scenario does not replace the focused economy contracts. Raw results:
`T12/resume-*.json`, `T12/resume-smoke.txt`, `T12/resume-equivalence.txt`.

Extended the existing benchmark with `--pickups 384` / `&pickups=384`.
It seeds a saturated field near the player, holds fuel full and resets ages to
4–9.5 s on each benchmark callback, exercising shimmer throughout the window.
This is a render/maintenance diagnostic, not an ordinary economy simulation.
Both main and candidate use exactly the candidate benchmark adapter over their
own game code. No population/window/validity threshold changes. All attempts
are retained in `T12/t12-resume-*.json`; final pickup counts must match the
requested load. Historical invalid observations above remain retained.

Next prompts: GPT T13; DESIGN T18; CLAUDE-ONLY T25 (T24 D13–D20 approved);
ADMINISTRATOR T01 (T06 also ready). No CC TODO is ready: T20 waits for T12–T14 DONE.

Full-size 1280×720, WebGL2/SwiftShader, 4,000 probes, 100% quality:

| Tree | Pickup load | Attempts | Final status | sim ms | draw ms | swarm GPU ms |
|---|---:|---:|---|---:|---:|---:|
| main 3e2b899 | 0 | 2 | INVALID (500–550 ms stalls) | 10.58 | 6.62 | 60.66 |
| T12 | 0 | 1 | VALID | 11.01 | 10.55 | 90.26 |
| main 3e2b899 | 384 | 2 | VALID (retry) | 9.83 | 7.78 | 61.85 |
| T12 | 384 | 2 | VALID (retry) | 7.55 | 6.55 | 60.15 |

Both loaded final rows retain exactly 384 pickups and have no page errors.
The loaded pair has no observed regression (GPU −2.7%); its favorable CPU
changes are not attributed to T12. This supplies the previously missing
sustained-pickup diagnostic, with invalid first attempts retained. The ordinary
full-size reference is still invalid; it cannot support a clean before/after
claim. PR #40 remains draft for that performance gate and device validation.

Outstanding measurement candidates, with no design selection: serial canonical
pairs after the scheduling stalls are resolved; device Shift+B with and without
`&pickups=384` at the same viewport/zoom. No new gameplay or visual values chosen.
