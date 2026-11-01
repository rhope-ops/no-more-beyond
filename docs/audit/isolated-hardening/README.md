# Isolated hardening — November 1, 2026

User-authorized additional engineering block, isolated branch `gpt/isolated-hardening` based on `371cba8`. Parent checkout and PR #8 are unchanged. Card migration, balance decisions and publication remain Claude's work.

## DRN allocation checkpoint

Both DRN sniper/reflection projectiles now reuse an object and hit-history Set. Expiry, oldest-reflection eviction and new-run reset return objects to a bounded free list. The retention budget is derived from the existing reflection limit; live sniper admission is not capped. Fractional/invalid private retention budgets are normalized safely without changing the original live-admission policy. Every live scalar and hit history is reset on reuse.

`designProjectileStep` moves to `weapon-drn.js`, its actual owner. Its old query allocated a complete candidate array even though a round stops on the first collision. `droneProjectileTarget` visits cells and bucket members in exactly the old order, returns the first eligible collision, then invokes damage outside the search. No callback occurs during traversal, so nested damage cannot corrupt shared scratch or alter the remaining traversal. Expiry still follows the original movement/collision/retirement order; no range or damage policy changed.

The initial scratch-buffer prototype was rejected: exact behavior matched but allocation/CPU improvements were weak. Its measured summary remains in `projectile-scratch-experiment.json`. Final code has no shared query scratch.

### Reproducible measurement

Controlled DRN subsystem fixture: 600 fixed-health targets, twelve normal Conclave pulse sources, actual DRN Generation unlock and rank-2 Diffraction via existing `takeOffer`. Nominal cadence is twelve five-round pulses every 3.4 seconds. The dense diagnostic deliberately forces 120 firing calls from those twelve sources every .5 seconds, retaining existing hostile and reflection admission limits. This is not natural gameplay, balance acceptance, capacity or device FPS. Profiles use 240 warmup and 1800 measured 1/60-second ticks, native CPU clock plus collected-object allocation sampling, two repeats per tree in alternating/reversed order.

| Scene | Reference mean CPU ms/tick | Current mean CPU ms/tick |
|---|---|---|
| Nominal | .00650, .00717 | .00611, .00544 |
| Dense diagnostic | .09544, .10850 | .08344, .08378 |

All exact damage/target/projectile/cast outcomes match in each scene (`05217e76e326f446` nominal, `99ddf08cdfb1466d` dense). Dense peak is 390 reflected shots; sniper peak is one. The narrower CPU result is encouraging but is not an overall game FPS claim.

Dense baseline sampled bytes attributed to `designProjectileStep`: 19.01/18.96 MB. Current query: 3.02/3.23 MB; current step: .20/3.64 MB. Other attribution, including interception and Set clearing, is preserved in `projectile-paired.json`. These are stochastic cumulative temporary allocations, not retained heap or proof of leak freedom; missing top-15 entries are not zeros. Source fingerprints are recorded in that file.

Required rifle benchmark: 4.00 ms simulation / .68 ms drawing at 4,000 probes; earlier same-change sample 3.87/.65. Treat this as no demonstrated regression, not a speedup (the rifle fixture does not activate this reflection workload).

### Validation

- Baseline and post-change SMOKE PASS; basic digest `57434db69b158a82` EQUIVALENT to `371cba8`.
- All 55 existing focused checks PASS.
- All seven broad scenarios repeat-stable in both trees and equivalent to `371cba8`.
- 720-tick dense trace repeat-stable in both trees and identical: `cb3cc3dd6b7a03e0`.
- Eight lifecycle contracts pass: object/scalar/hit reset, free-list bound without live cap, expiry ordering, run reset, nested callbacks, exceptions, oldest eviction and retention tuning.
- 6,000 randomized first-hit queries match the old snapshot oracle; repeat-stable.
- 12,000 grid lifecycle operations pass twice, including 1,573 births, 1,333 retirements/reuses, 5,335 moves and 1,333 clears, plus capture/emergence/cell boundaries.

## Further lifecycle work in progress

The extended response recycling fixture exposed duplicate/stale Prime role registration. A separate real-factory regression is being verified; the fixture is not reported as passing yet. A Battery owner-reuse test also fails because threat-line rendering ignores stored source IDs. Fixing these confirmed lifecycle defects, validating long cycles and completing the successor PR/handoff are the next checkpoint.
