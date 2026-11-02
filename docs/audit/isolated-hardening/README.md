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

## Confirmed lifecycle defects

### Recycled Battery threat lines

A committed volley holds both Battery objects and their launch IDs. Drawing previously checked health but ignored IDs. Recycle the Battery object into a living ordinary probe while its volley is still active, and the unrelated replacement inherits a threat line. The fail-before/pass-after fixture uses the real factory/recycle path. Drawing now checks the stored launch ID. Fourteen committed markers, the volley object, warning timing and damage are unchanged; the test confirms marker coordinates survive the visual correction.

### Duplicate and stale role registrations

The real late-run factory applies `configureProbe` through more than one decorator. A reproducible Prime was registered twice. Demotion could leave Prime or shield membership behind; recycling removed only the first duplicate. `syncProbeRegistration` preserves the first registration's position, removes extra references, retires demoted roles and removes every matching reference at recycling. Existing distinct-unit budgets are unchanged. This can free slots that duplicate/demoted entries incorrectly consumed, so valid Prime/shield populations can differ from the defective code within the same original limits. That is an explicit defect correction, not a new balance choice.

The actual-factory test fails before the fix with two entries and passes afterward with one; demotion leaves both role lists empty. Additional contracts cover ordering, duplicate cleanup, existing Prime budget and shield transitions.

### WebGL restoration lifecycle

Actual `WEBGL_lose_context` events reproduced accumulating anonymous handler pairs. Across five restorations the old code retains 2/3/4/5/6 handler pairs and uploads the atlas 1/2/3/4/5 times per restoration. Native GL error 1282 also remains after each restoration because invalid cached handles survive loss.

Loss/restoration callbacks now have stable identities. Loss clears invalid program/buffer/VAO/uniform/texture references; restoration rebuilds from the existing art. Across five actual restorations, the fixed code keeps one handler pair, uploads exactly once each time, restores visible play rendering and has GL error zero. The fallback renderer is exercised while the context is lost. This is lifecycle correctness in headless Chromium/SwiftShader, not real-device GPU/FPS acceptance.

## Extended lifecycle and retention evidence

- The 240-cycle response fixture passes in two fresh contexts. Per observation it settles 23,040 retirements plus 240 direct elite-owner retirements, tests finite extraction/relinking and stale committed telegraphs, validates role/grid cleanup and restarts every twenty cycles. Final entity free list is 96 and telegraph free list is one. It originally exposed the role-registry defect and is not presented as an old-reference equivalence claim.
- The large-target fixture uses the actual late-run colossus factory and live BMR emitter/collision loop, with unrelated clocks frozen and terrain removed. It verifies an outside-cell fallback hit, no double hit when grid and fallback both see the target, retirement cleanup and reuse with pending dirty aliases. It is repeat-stable and equivalent to `371cba8`; it is component coverage, not a natural run or capacity test.
- Sixty active-run restarts in one browser/context leave 128 enemies, fifty reflected rounds and one sniper round before each next restart. Native live-handle accounting remains two buffers, one texture, one program, two shaders and one VAO. Post-GC JavaScript heap settles around 4.50 MB late in the run; backing storage remains 5,081,255 bytes. The sample includes instrumentation and lazy initialization. It is not a claim of general leak freedom, real driver memory or a wall-clock overnight soak.
- A first large-collision repeat attempt had a page-load timeout before gameplay evaluation; the complete rerun passes both reference/current repeats. No gameplay assertion was retried silently.

## Final validation

Final suites are complete. Card source/generated copy, per-rank values, numeric gameplay limits, base tuning and publication remain unchanged. Parent checkout/PR #8 remain untouched; successor review is PR #9 against `gpt/combat-systems`.



- Final production tree: SMOKE PASS; all 55 response checks pass; eight projectile contracts and three registry contracts pass (registry repeated).
- All seven broad scenarios repeat-stable in both trees and EQUIVALENT to `371cba8` (551.94 seconds under concurrent test load). Twelve save traces retain digest `bb689f20cb80d872`; six artillery warning/impact pixel phases match `f2f52e0` exactly when no owner reuse occurs.
- Executable conformance: 76 PASS / four MANUAL Force-policy reviews / zero blocking failures / zero page errors. Built/hard source-rule review remains 59 PASS / 201 MANUAL; this is not a claim of complete automatic design acceptance.
- The basic `equiv.py` intentionally differs only at its late finale phase: corrected digest `1db105cf94086246`, old `57434db69b158a82`. `tests/hardening/digest_causality.py` repeats the corrected run, then serves test-only old-role variants in fresh contexts. Restoring only old Prime registration reproduces the old digest exactly; restoring only shield handling keeps the corrected digest. This confirms the causal change in unique Prime slot accounting/RNG decisions. Do not label final basic comparison EQUIVALENT to the defective baseline. The DRN-only refactor checkpoint `f2f52e0` passed that exact equivalence before these intentional defect corrections.
- Required alternating bmr-4000 CPU samples, reference/working/working/reference: sim 7.58/7.96/7.88/8.47 ms; draw 1.19/1.29/1.34/1.30 ms. No demonstrated whole-game speedup or clear simulation regression. Earlier standalone final-tree 4.48/.73 is retained; host/load noise is substantial. The controlled DRN allocation reduction above remains the localized evidence.

## Review and remaining gates

PR #9 targets `gpt/combat-systems`; PR #8 and its checkout remain unchanged. Review the unique-role correction as an intentional late-run behavior fix within existing limits. Use this corrected checkpoint as a future basic-equivalence reference after review. Claude still owns Card Editor migration, merge and publication. Human warning/readability, earned-build balance, real-device performance and the four Force-policy decisions remain outstanding. No further mandatory implementation step in this isolated package is left half-done. These accelerated lifecycle fixtures do not establish a continuous two-hour or overnight soak.
