# T12 — NVN economy, lifetime and drop-time merging

Branch `gpt/t12-nvn-economy`, started from current main `ec60972`.
Authority: design.md §2 “Normal difficulty”, T12, D1/D2, and Tyler's Nov 4 answer:
“Replace the oldest pickup with the new drop” at the 384-pickup cap (D11).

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
as Tyler selected; ordinary partial collection continues conserving all value.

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

- Starting-main and candidate `python3 tools/smoke.py`: SMOKE PASS.
- `python3 tests/hardening/run.py --scenario nvn_economy.js --repeat --json docs/audit/T12/economy.json`: 9 economy contracts PASS, repeat-stable digest `141259f57ddd956d`; 983/4,000 ordinary drops (24.575%), retained rolled-value sum 490.9463703702062. Covers protected reserves, debit-once, shared versus separate timers, pause/world-clock expiry, partial credit, recycling, oldest replacement and ≤8 fill calls.
- Existing `pickup_flight.js` with `--repeat`: PASS, unchanged digest `6ac5981494bf2af6` (23 contracts; flight collection 0.233–0.333 elapsed seconds).
- `python3 tests/response/run.py --json docs/audit/T12/response.json`: 58/58 PASS.
- Benchmark/equivalence results follow before publication. Standalone bench startup timed out at 30 s; use the existing `tools/bench_pairs.py --once` startup adapter (queue 64, navigation 120 s), preserving the production measurement window.

## Limits and handoff

These changes intentionally alter NVN collection, expiry, reserves and NAM's
fuel-derived blast. Whole-run simulation equivalence is not an acceptance claim.
T13/T14 still own the spawn/AI changes needed for the v55 economy target; this
patch alone does not establish 180 collected NVN by 3:00 or device FPS.
No Card Editor, visual tuner, deploy, version or design-doc edits.
