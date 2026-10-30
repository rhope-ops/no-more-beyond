# Performance profile

Source commit: `ce4642b15a3c9369289116fb46c9496ed7c76200`. Browser: headless Chromium / SwiftShader; see userAgent. Seed: `0x4e4d42`.

Run `python3 bench/profile.py --json docs/audit/profile-data.json`. Default: seven scenarios, two independent contexts each, 60 simulated seconds at 60 ticks/s after three simulated seconds of warm-up, 4,000 invulnerable probes, 640×360 viewport. All three paths are taken to rank 10 at Planetary rarity; no advanced cards.

Uses the actual #bench setup/hold functions exposed through a test-only served response, with the automatic benchmark scheduler disabled. Game files are unchanged. RAF and time are deterministic; CPU intervals use a saved native performance clock. Active weapons commit manual casts whenever naturally ready; BLK fires continuously without CLR holding. Enemy refills needed after NAM capture occur outside update/draw timing (still visible to the CPU profiler). Player invulnerability, NVN supply and upgrade suppression follow the fixed workload intent.

Update includes manual cast admission, update and updateCamera; draw is CPU drawing/submission, not GPU completion. No frame pacing, display/compositing FPS or real-device capability is inferred. The profiler includes harness, refills and browser idle time; top self-time percentages are of all sampled time and are not causal savings. Sampled allocations include collected objects when Chromium supports those flags, not every allocation; heap delta is not a leak verdict. Quality is frozen, so adaptive cosmetic shedding does not mask cost.

RNG is restored/reset to the same seed immediately before each setup, independent of asset initialization. Append observers track transient pool peaks inside update as well as frame samples; their small overhead is included in all timings. Repeat state digests (damage, casts, peaks, population and ranks) must match or the runner fails. Native Canvas functions have no JavaScript source location.

## Timing and run-to-run spread

| Scenario | Repeat | Update mean / p95 ms | Draw mean / p95 ms | Combined / BLK | Enemy min–max | Wall s |
|---|---|---|---|---|---|---|
| BLK | 1 | 3.513 / 7.300 | 1.721 / 5.900 | 0.95× | 4000–4000 | 22.426 |
| BLK | 2 | 3.824 / 8.300 | 1.945 / 6.900 | 1.05× | 4000–4000 | 23.948 |
| SLC | 1 | 2.366 / 4.600 | 2.558 / 8.500 | 0.90× | 4000–4000 | 21.577 |
| SLC | 2 | 1.930 / 3.700 | 2.282 / 7.700 | 0.77× | 4000–4000 | 18.448 |
| SWP | 1 | 2.201 / 4.200 | 1.706 / 6.200 | 0.71× | 4000–4000 | 17.303 |
| SWP | 2 | 2.211 / 3.900 | 1.706 / 5.900 | 0.71× | 4000–4000 | 17.652 |
| NAM | 1 | 1.409 / 3.500 | 2.031 / 6.500 | 0.63× | 4000–4000 | 16.068 |
| NAM | 2 | 1.474 / 3.800 | 2.021 / 6.700 | 0.64× | 4000–4000 | 16.507 |
| DRN | 1 | 2.640 / 4.600 | 1.760 / 5.900 | 0.80× | 4000–4000 | 20.116 |
| DRN | 2 | 2.914 / 5.300 | 1.889 / 6.400 | 0.87× | 4000–4000 | 21.242 |
| CLR | 1 | 2.140 / 3.700 | 1.649 / 5.700 | 0.69× | 4000–4000 | 16.768 |
| CLR | 2 | 2.029 / 3.200 | 1.603 / 5.500 | 0.66× | 4000–4000 | 16.16 |
| ALL | 1 | 1.945 / 5.100 | 2.371 / 7.400 | 0.78× | 4000–4000 | 19.25 |
| ALL | 2 | 2.066 / 5.300 | 2.411 / 7.400 | 0.81× | 4000–4000 | 19.982 |

| Scenario | Combined mean range ms | Relative spread |
|---|---|---|
| BLK | 5.233–5.768 | 9.7% |
| SLC | 4.212–4.924 | 15.6% |
| SWP | 3.907–3.917 | 0.3% |
| NAM | 3.441–3.495 | 1.6% |
| DRN | 4.401–4.802 | 8.7% |
| CLR | 3.632–3.790 | 4.2% |
| ALL | 4.316–4.477 | 3.7% |

## BLK / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 177, "bullets": 177, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 127, "particles": 127, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"BLK": 0}`. Damage ledger: `{"BLK": 13919185.65923425, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 4161.971 | 1.1561 | 21.514 |
| restore | (native/runtime) | 2852.627 | 0.7924 | 14.745 |
| update__base | index.html:90 | 2743.684 | 0.76213 | 14.182 |
| drawImage | (native/runtime) | 1593.148 | 0.44254 | 8.235 |
| updateSpatialGrid | density.js?v=35:30 | 1487.059 | 0.41307 | 7.687 |
| segmentDistSq | index.html:154 | 1123.872 | 0.31219 | 5.809 |
| resolveRocks | index.html:30 | 968.088 | 0.26891 | 5.004 |
| resolveRocksBase | index.html:104 | 868.347 | 0.24121 | 4.489 |
| drawSwarm | index.html:123 | 832.641 | 0.23129 | 4.304 |
| update__Nevenite | system-combat.js?v=1:11 | 279.138 | 0.07754 | 1.443 |
| (idle) | (native/runtime) | 274.778 | 0.07633 | 1.42 |
| (program) | (native/runtime) | 185.608 | 0.05156 | 0.959 |
| closePath | (native/runtime) | 144.546 | 0.04015 | 0.747 |
| drawBase | index.html:93 | 136.838 | 0.03801 | 0.707 |
| markGridDirty | density.js?v=35:35 | 117.887 | 0.03275 | 0.609 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 738069752 |
| resolveRocksBase | index.html:104 | 129970464 |
| update__base | index.html:90 | 57773848 |
| hypot | (native/runtime) | 45457536 |
| next | (native/runtime) | 41005320 |
| segmentDistSq | index.html:154 | 27759588 |
| drawSwarm | index.html:123 | 9734020 |
| drawBase | index.html:93 | 6096196 |
| processRingEffects | ring.js?v=35:53 | 5146176 |
| updateCollisionRadii | system-world.js?v=1:86 | 3539732 |
| drawRocks | system-world.js?v=1:68 | 3103800 |
| entries | (native/runtime) | 3048672 |
| ringDamage | ring.js?v=35:45 | 2753316 |
| emitRingBullets | weapon-blk.js?v=1:3 | 2693712 |
| sample | (native/runtime) | 2688096 |

## BLK / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 177, "bullets": 177, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 127, "particles": 127, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"BLK": 0}`. Damage ledger: `{"BLK": 13919185.65923425, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 4505.153 | 1.25143 | 21.177 |
| restore | (native/runtime) | 3195.069 | 0.88752 | 15.019 |
| update__base | index.html:90 | 3088.116 | 0.85781 | 14.516 |
| drawImage | (native/runtime) | 1738.605 | 0.48295 | 8.173 |
| updateSpatialGrid | density.js?v=35:30 | 1688.593 | 0.46905 | 7.938 |
| segmentDistSq | index.html:154 | 1156.103 | 0.32114 | 5.434 |
| resolveRocks | index.html:30 | 1037.67 | 0.28824 | 4.878 |
| drawSwarm | index.html:123 | 953.773 | 0.26494 | 4.483 |
| resolveRocksBase | index.html:104 | 891.568 | 0.24766 | 4.191 |
| (idle) | (native/runtime) | 274.901 | 0.07636 | 1.292 |
| update__Nevenite | system-combat.js?v=1:11 | 274.337 | 0.0762 | 1.29 |
| (program) | (native/runtime) | 184.142 | 0.05115 | 0.866 |
| closePath | (native/runtime) | 142.918 | 0.0397 | 0.672 |
| settleSiegeDeaths | siege.js?v=35:89 | 141.357 | 0.03927 | 0.664 |
| rebuildEnemyGrid | index.html:121 | 138.164 | 0.03838 | 0.649 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 741866380 |
| resolveRocksBase | index.html:104 | 129288556 |
| update__base | index.html:90 | 48308324 |
| hypot | (native/runtime) | 44534492 |
| next | (native/runtime) | 38026220 |
| segmentDistSq | index.html:154 | 21487776 |
| drawSwarm | index.html:123 | 9570152 |
| drawBase | index.html:93 | 6194544 |
| processRingEffects | ring.js?v=35:53 | 4982292 |
| updateCollisionRadii | system-world.js?v=1:86 | 3474152 |
| ringDamage | ring.js?v=35:45 | 3441636 |
| emitRingBullets | weapon-blk.js?v=1:3 | 3086964 |
| drawRocks | system-world.js?v=1:68 | 3015432 |
| entries | (native/runtime) | 2753640 |
| sample | (native/runtime) | 1901308 |

## SLC / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 5, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 1, "particles": 1, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"SLC": 81}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 659054734.2170817, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 4421.061 | 1.22807 | 23.933 |
| restore | (native/runtime) | 3326.122 | 0.92392 | 18.006 |
| drawImage | (native/runtime) | 2906.555 | 0.80738 | 15.735 |
| drawSwarm | index.html:123 | 1453.688 | 0.4038 | 7.869 |
| updateSpatialGrid | density.js?v=35:30 | 1118.6 | 0.31072 | 6.055 |
| resolveRocks | index.html:30 | 1078.67 | 0.29963 | 5.839 |
| resolveRocksBase | index.html:104 | 592.83 | 0.16468 | 3.209 |
| closePath | (native/runtime) | 571.205 | 0.15867 | 3.092 |
| (idle) | (native/runtime) | 452.604 | 0.12572 | 2.45 |
| (program) | (native/runtime) | 237.574 | 0.06599 | 1.286 |
| update__base | index.html:90 | 189.42 | 0.05262 | 1.025 |
| clearRect | (native/runtime) | 149.615 | 0.04156 | 0.81 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 149.575 | 0.04155 | 0.81 |
| save | (native/runtime) | 123.439 | 0.03429 | 0.668 |
| settleSiegeDeaths | siege.js?v=35:89 | 107.446 | 0.02985 | 0.582 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 595184936 |
| resolveRocksBase | index.html:104 | 35801436 |
| next | (native/runtime) | 34585780 |
| ringDamage | ring.js?v=35:45 | 29073888 |
| drawSwarm | index.html:123 | 14846732 |
| hypot | (native/runtime) | 12093600 |
| processRingEffects | ring.js?v=35:53 | 4523388 |
| ringList | ring.js?v=35:31 | 4010744 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 3671884 |
| updateCollisionRadii | system-world.js?v=1:86 | 3310332 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 3244620 |
| entries | (native/runtime) | 3081360 |
| sliceCast | weapon-slc.js?v=1:9 | 2786072 |
| drawRocks | system-world.js?v=1:68 | 2758820 |
| sample | (native/runtime) | 2753780 |

## SLC / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 5, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 1, "particles": 1, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"SLC": 81}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 659054734.2170817, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 3624.497 | 1.0068 | 22.988 |
| restore | (native/runtime) | 3157.855 | 0.87718 | 20.028 |
| drawImage | (native/runtime) | 2483.094 | 0.68975 | 15.749 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 1324.042 | 0.36779 | 8.398 |
| drawSwarm | index.html:123 | 1175.373 | 0.32649 | 7.455 |
| updateSpatialGrid | density.js?v=35:30 | 973.114 | 0.27031 | 6.172 |
| closePath | (native/runtime) | 564.44 | 0.15679 | 3.58 |
| (idle) | (native/runtime) | 376.333 | 0.10454 | 2.387 |
| (program) | (native/runtime) | 186.021 | 0.05167 | 1.18 |
| update__base | index.html:90 | 166.02 | 0.04612 | 1.053 |
| markGridDirty | density.js?v=35:35 | 115.338 | 0.03204 | 0.732 |
| drawBase | index.html:93 | 100.258 | 0.02785 | 0.636 |
| admitSprite | performance.js?v=35:11 | 93.946 | 0.0261 | 0.596 |
| settleSiegeDeaths | siege.js?v=35:89 | 91.562 | 0.02543 | 0.581 |
| clearRect | (native/runtime) | 90.404 | 0.02511 | 0.573 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 555073156 |
| next | (native/runtime) | 34253060 |
| ringDamage | ring.js?v=35:45 | 27468000 |
| drawSwarm | index.html:123 | 15404008 |
| hypot | (native/runtime) | 11340048 |
| processRingEffects | ring.js?v=35:53 | 4818360 |
| updateCollisionRadii | system-world.js?v=1:86 | 3834704 |
| damageEnemy | system-combat.js?v=1:4 | 3572364 |
| hitCircle | index.html:156 | 3540068 |
| ringList | ring.js?v=35:31 | 3540012 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 3442368 |
| sliceCast | weapon-slc.js?v=1:9 | 3376072 |
| sample | (native/runtime) | 3015956 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 3015216 |
| entries | (native/runtime) | 2556984 |

## SWP / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 3, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 2}`.

Manual activations: `{"SWP": 15}`. Damage ledger: `{"BLK": 0, "SWP": 1061274954.6554381, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 3790.705 | 1.05297 | 26.037 |
| restore | (native/runtime) | 2989.526 | 0.83042 | 20.534 |
| drawImage | (native/runtime) | 1551.999 | 0.43111 | 10.66 |
| updateSpatialGrid | density.js?v=35:30 | 1334.782 | 0.37077 | 9.168 |
| resolveRocks | index.html:30 | 954.092 | 0.26503 | 6.553 |
| resolveRocksBase | index.html:104 | 792.037 | 0.22001 | 5.44 |
| drawSwarm | index.html:123 | 761.932 | 0.21165 | 5.233 |
| (idle) | (native/runtime) | 265.522 | 0.07376 | 1.824 |
| (program) | (native/runtime) | 187.658 | 0.05213 | 1.289 |
| update__base | index.html:90 | 173.229 | 0.04812 | 1.19 |
| closePath | (native/runtime) | 150.44 | 0.04179 | 1.033 |
| rebuildEnemyGrid | index.html:121 | 115.555 | 0.0321 | 0.794 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 97.494 | 0.02708 | 0.67 |
| settleSiegeDeaths | siege.js?v=35:89 | 95.625 | 0.02656 | 0.657 |
| save | (native/runtime) | 95.063 | 0.02641 | 0.653 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 741951852 |
| resolveRocksBase | index.html:104 | 127303012 |
| hypot | (native/runtime) | 43392780 |
| next | (native/runtime) | 35400300 |
| ringDamage | ring.js?v=35:45 | 19142292 |
| drawSwarm | index.html:123 | 10979512 |
| processRingEffects | ring.js?v=35:53 | 5670632 |
| updateCollisionRadii | system-world.js?v=1:86 | 3539708 |
| drawRocks | system-world.js?v=1:68 | 3171244 |
| hitSegmentBase | index.html:155 | 2786144 |
| entries | (native/runtime) | 2720672 |
| damageEnemy | system-combat.js?v=1:4 | 2523600 |
| sample | (native/runtime) | 2458576 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 2163724 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 2031996 |

## SWP / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 3, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 2}`.

Manual activations: `{"SWP": 15}`. Damage ledger: `{"BLK": 0, "SWP": 1061274954.6554381, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 3680.0 | 1.02222 | 25.177 |
| restore | (native/runtime) | 2979.964 | 0.82777 | 20.387 |
| drawImage | (native/runtime) | 1537.209 | 0.427 | 10.517 |
| updateSpatialGrid | density.js?v=35:30 | 1341.342 | 0.37259 | 9.177 |
| resolveRocks | index.html:30 | 964.259 | 0.26785 | 6.597 |
| resolveRocksBase | index.html:104 | 785.746 | 0.21826 | 5.376 |
| drawSwarm | index.html:123 | 716.812 | 0.19911 | 4.904 |
| (idle) | (native/runtime) | 302.886 | 0.08414 | 2.072 |
| (program) | (native/runtime) | 187.773 | 0.05216 | 1.285 |
| update__base | index.html:90 | 180.334 | 0.05009 | 1.234 |
| closePath | (native/runtime) | 159.594 | 0.04433 | 1.092 |
| rebuildEnemyGrid | index.html:121 | 149.468 | 0.04152 | 1.023 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 136.588 | 0.03794 | 0.934 |
| admitSprite | performance.js?v=35:11 | 113.382 | 0.03149 | 0.776 |
| drawBase | index.html:93 | 99.675 | 0.02769 | 0.682 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 743672924 |
| resolveRocksBase | index.html:104 | 131639160 |
| hypot | (native/runtime) | 43294812 |
| ringDamage | ring.js?v=35:45 | 19797828 |
| drawSwarm | index.html:123 | 10815548 |
| processRingEffects | ring.js?v=35:53 | 4851168 |
| updateCollisionRadii | system-world.js?v=1:86 | 3080872 |
| entries | (native/runtime) | 2950240 |
| drawRocks | system-world.js?v=1:68 | 2925928 |
| hitSegmentBase | index.html:155 | 2556684 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 2458756 |
| sample | (native/runtime) | 2393084 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 2359728 |
| next | (native/runtime) | 2065080 |
| damageEnemy | system-combat.js?v=1:4 | 1999212 |

## NAM / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 12, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"NAM": 10}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 289861145.5912284, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| restore | (native/runtime) | 3614.901 | 1.00414 | 27.581 |
| updateSiegeSwarm | system-world.js?v=1:109 | 2858.359 | 0.79399 | 21.809 |
| drawImage | (native/runtime) | 1958.175 | 0.54394 | 14.94 |
| drawSwarm | index.html:123 | 725.394 | 0.2015 | 5.535 |
| updateSpatialGrid | density.js?v=35:30 | 715.142 | 0.19865 | 5.456 |
| (idle) | (native/runtime) | 488.329 | 0.13565 | 3.726 |
| resolveRocksBase | index.html:104 | 249.276 | 0.06924 | 1.902 |
| (program) | (native/runtime) | 193.544 | 0.05376 | 1.477 |
| closePath | (native/runtime) | 178.706 | 0.04964 | 1.363 |
| unlinkGrid | density.js?v=35:29 | 166.979 | 0.04638 | 1.274 |
| save | (native/runtime) | 157.925 | 0.04387 | 1.205 |
| update__base | index.html:90 | 116.475 | 0.03235 | 0.889 |
| markGridDirty | density.js?v=35:35 | 110.521 | 0.0307 | 0.843 |
| nearbyRocks | index.html:120 | 101.513 | 0.0282 | 0.775 |
| settleSiegeDeaths | siege.js?v=35:89 | 99.215 | 0.02756 | 0.757 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 412229228 |
| next | (native/runtime) | 37302024 |
| hypot | (native/runtime) | 21561880 |
| drawSiegeNAM | weapon-nam.js?v=1:32 | 11438488 |
| drawSwarm | index.html:123 | 10389472 |
| processRingEffects | ring.js?v=35:53 | 4523388 |
| updateCollisionRadii | system-world.js?v=1:86 | 3506980 |
| drawNabIntake | weapon-nam.js?v=1:5 | 3441532 |
| detonateConvergenceNAM | weapon-nam.js?v=1:14 | 2850888 |
| drawRocks | system-world.js?v=1:68 | 2589380 |
| sample | (native/runtime) | 2524328 |
| entries | (native/runtime) | 2491424 |
| ringDamage | ring.js?v=35:45 | 2425452 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 1868744 |
| captureRingNAM | weapon-nam.js?v=1:13 | 1638696 |

## NAM / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 12, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"NAM": 10}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 289861145.5912284, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| restore | (native/runtime) | 3587.643 | 0.99657 | 27.05 |
| updateSiegeSwarm | system-world.js?v=1:109 | 2942.393 | 0.81733 | 22.185 |
| drawImage | (native/runtime) | 1893.445 | 0.52596 | 14.276 |
| drawSwarm | index.html:123 | 787.123 | 0.21865 | 5.935 |
| updateSpatialGrid | density.js?v=35:30 | 784.867 | 0.21802 | 5.918 |
| (idle) | (native/runtime) | 450.629 | 0.12517 | 3.398 |
| resolveRocksBase | index.html:104 | 423.004 | 0.1175 | 3.189 |
| unlinkGrid | density.js?v=35:29 | 230.45 | 0.06401 | 1.738 |
| closePath | (native/runtime) | 199.107 | 0.05531 | 1.501 |
| (program) | (native/runtime) | 189.788 | 0.05272 | 1.431 |
| update__base | index.html:90 | 110.502 | 0.03069 | 0.833 |
| markGridDirty | density.js?v=35:35 | 102.578 | 0.02849 | 0.773 |
| save | (native/runtime) | 101.047 | 0.02807 | 0.762 |
| drawBase | index.html:93 | 95.864 | 0.02663 | 0.723 |
| settleSiegeDeaths | siege.js?v=35:89 | 75.768 | 0.02105 | 0.571 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 390385616 |
| resolveRocksBase | index.html:104 | 67488912 |
| next | (native/runtime) | 36088620 |
| hypot | (native/runtime) | 23171208 |
| drawSwarm | index.html:123 | 11733280 |
| drawSiegeNAM | weapon-nam.js?v=1:32 | 11372988 |
| processRingEffects | ring.js?v=35:53 | 5408388 |
| drawNabIntake | weapon-nam.js?v=1:5 | 3376008 |
| entries | (native/runtime) | 3146952 |
| drawRocks | system-world.js?v=1:68 | 3121496 |
| updateCollisionRadii | system-world.js?v=1:86 | 2785860 |
| sample | (native/runtime) | 2425712 |
| ringDamage | ring.js?v=35:45 | 2425488 |
| detonateConvergenceNAM | weapon-nam.js?v=1:14 | 2415500 |
| updateAbilityDock | moon.js?v=35:26 | 1934096 |

## DRN / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 1, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"DRN": 10}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 7538118.600111883, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 3874.35 | 1.07621 | 23.686 |
| restore | (native/runtime) | 2848.464 | 0.79124 | 17.414 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 1725.869 | 0.47941 | 10.551 |
| drawImage | (native/runtime) | 1697.649 | 0.47157 | 10.378 |
| updateSpatialGrid | density.js?v=35:30 | 1432.189 | 0.39783 | 8.756 |
| designDroneDamage | weapon-drn.js?v=1:5 | 1320.029 | 0.36667 | 8.07 |
| drawSwarm | index.html:123 | 798.71 | 0.22186 | 4.883 |
| (idle) | (native/runtime) | 275.596 | 0.07655 | 1.685 |
| update__base | index.html:90 | 233.881 | 0.06497 | 1.43 |
| (program) | (native/runtime) | 196.988 | 0.05472 | 1.204 |
| markGridDirty | density.js?v=35:35 | 168.051 | 0.04668 | 1.027 |
| closePath | (native/runtime) | 132.172 | 0.03671 | 0.808 |
| rebuildEnemyGrid | index.html:121 | 107.064 | 0.02974 | 0.655 |
| save | (native/runtime) | 103.313 | 0.0287 | 0.632 |
| drawBase | index.html:93 | 101.084 | 0.02808 | 0.618 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 784917256 |
| designDroneDamage | weapon-drn.js?v=1:5 | 177063492 |
| hypot | (native/runtime) | 101418428 |
| next | (native/runtime) | 29172460 |
| drawSwarm | index.html:123 | 12454396 |
| drawDrone | weapon-drn.js?v=1:29 | 7244264 |
| ringDamage | ring.js?v=35:45 | 5506704 |
| processRingEffects | ring.js?v=35:53 | 4883944 |
| updateCollisionRadii | system-world.js?v=1:86 | 3539732 |
| drawRocks | system-world.js?v=1:68 | 2982608 |
| entries | (native/runtime) | 2622392 |
| sample | (native/runtime) | 2360224 |
| ringList | ring.js?v=35:31 | 2199000 |
| siegeBeam | siege-art.js?v=35:89 | 1966440 |
| designProjectileStep | design.js?v=41:37 | 1507652 |

## DRN / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 1, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"DRN": 10}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 7538118.600111883, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 4478.475 | 1.24402 | 25.123 |
| restore | (native/runtime) | 3072.58 | 0.85349 | 17.236 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 1704.638 | 0.47351 | 9.563 |
| drawImage | (native/runtime) | 1683.74 | 0.46771 | 9.445 |
| updateSpatialGrid | density.js?v=35:30 | 1643.335 | 0.45648 | 9.219 |
| designDroneDamage | weapon-drn.js?v=1:5 | 1433.986 | 0.39833 | 8.044 |
| drawSwarm | index.html:123 | 893.503 | 0.2482 | 5.012 |
| (idle) | (native/runtime) | 289.957 | 0.08054 | 1.627 |
| (program) | (native/runtime) | 226.465 | 0.06291 | 1.27 |
| update__base | index.html:90 | 210.945 | 0.0586 | 1.183 |
| closePath | (native/runtime) | 166.625 | 0.04628 | 0.935 |
| markGridDirty | density.js?v=35:35 | 161.269 | 0.0448 | 0.905 |
| save | (native/runtime) | 123.094 | 0.03419 | 0.691 |
| (garbage collector) | (native/runtime) | 120.612 | 0.0335 | 0.677 |
| rebuildEnemyGrid | index.html:121 | 119.913 | 0.03331 | 0.673 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 782003528 |
| designDroneDamage | weapon-drn.js?v=1:5 | 173315732 |
| hypot | (native/runtime) | 100925616 |
| next | (native/runtime) | 33433600 |
| drawSwarm | index.html:123 | 9209648 |
| drawDrone | weapon-drn.js?v=1:29 | 8194820 |
| ringDamage | ring.js?v=35:45 | 5932752 |
| processRingEffects | ring.js?v=35:53 | 4818372 |
| updateCollisionRadii | system-world.js?v=1:86 | 3605272 |
| drawRocks | system-world.js?v=1:68 | 3539788 |
| ringList | ring.js?v=35:31 | 2800228 |
| siegeBeam | siege-art.js?v=35:89 | 2654700 |
| entries | (native/runtime) | 2589752 |
| sample | (native/runtime) | 2360308 |
| designProjectileStep | design.js?v=41:37 | 1900940 |

## CLR / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 12, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 2, "particles": 2, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"CLR": 15}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 702774994.2960978, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 3635.806 | 1.00995 | 25.765 |
| restore | (native/runtime) | 2788.056 | 0.77446 | 19.757 |
| drawImage | (native/runtime) | 1479.536 | 0.41098 | 10.484 |
| updateSpatialGrid | density.js?v=35:30 | 1353.158 | 0.37588 | 9.589 |
| resolveRocks | index.html:30 | 847.629 | 0.23545 | 6.007 |
| resolveRocksBase | index.html:104 | 817.547 | 0.2271 | 5.793 |
| drawSwarm | index.html:123 | 811.568 | 0.22544 | 5.751 |
| (idle) | (native/runtime) | 270.925 | 0.07526 | 1.92 |
| (program) | (native/runtime) | 169.792 | 0.04716 | 1.203 |
| update__base | index.html:90 | 151.392 | 0.04205 | 1.073 |
| closePath | (native/runtime) | 147.226 | 0.0409 | 1.043 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 120.198 | 0.03339 | 0.852 |
| save | (native/runtime) | 108.709 | 0.0302 | 0.77 |
| rebuildEnemyGrid | index.html:121 | 103.403 | 0.02872 | 0.733 |
| markGridDirty | density.js?v=35:35 | 100.333 | 0.02787 | 0.711 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 741885660 |
| resolveRocksBase | index.html:104 | 130905988 |
| hypot | (native/runtime) | 43491096 |
| next | (native/runtime) | 35400260 |
| ringDamage | ring.js?v=35:45 | 14323860 |
| drawSwarm | index.html:123 | 8849116 |
| processRingEffects | ring.js?v=35:53 | 4621684 |
| updateCollisionRadii | system-world.js?v=1:86 | 3474148 |
| drawRocks | system-world.js?v=1:68 | 3020332 |
| entries | (native/runtime) | 2688184 |
| sample | (native/runtime) | 2229096 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 1508164 |
| damageEnemy | system-combat.js?v=1:4 | 1442064 |
| updateArsenal__Refinement | system-combat.js?v=1:34 | 1409484 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 1409292 |

## CLR / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 12, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 2, "particles": 2, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"CLR": 15}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 702774994.2960978, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 3404.457 | 0.94568 | 25.117 |
| restore | (native/runtime) | 2770.741 | 0.76965 | 20.442 |
| drawImage | (native/runtime) | 1448.331 | 0.40231 | 10.685 |
| updateSpatialGrid | density.js?v=35:30 | 1240.925 | 0.3447 | 9.155 |
| resolveRocks | index.html:30 | 882.643 | 0.24518 | 6.512 |
| resolveRocksBase | index.html:104 | 688.632 | 0.19129 | 5.081 |
| drawSwarm | index.html:123 | 685.371 | 0.19038 | 5.056 |
| (idle) | (native/runtime) | 283.101 | 0.07864 | 2.089 |
| (program) | (native/runtime) | 169.941 | 0.04721 | 1.254 |
| update__base | index.html:90 | 161.08 | 0.04474 | 1.188 |
| closePath | (native/runtime) | 155.085 | 0.04308 | 1.144 |
| markGridDirty | density.js?v=35:35 | 121.76 | 0.03382 | 0.898 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 118.539 | 0.03293 | 0.875 |
| save | (native/runtime) | 111.666 | 0.03102 | 0.824 |
| rebuildEnemyGrid | index.html:121 | 109.931 | 0.03054 | 0.811 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 744240348 |
| resolveRocksBase | index.html:104 | 125183960 |
| hypot | (native/runtime) | 45228132 |
| next | (native/runtime) | 33400840 |
| ringDamage | ring.js?v=35:45 | 13668396 |
| drawSwarm | index.html:123 | 9176828 |
| processRingEffects | ring.js?v=35:53 | 5703368 |
| updateCollisionRadii | system-world.js?v=1:86 | 3441384 |
| drawRocks | system-world.js?v=1:68 | 2982616 |
| sample | (native/runtime) | 2655312 |
| entries | (native/runtime) | 2458608 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 1573152 |
| updateArsenal__Refinement | system-combat.js?v=1:34 | 1475048 |
| damageEnemy | system-combat.js?v=1:4 | 1442052 |
| updateAbilityDock | moon.js?v=35:26 | 1344048 |

## ALL / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 179, "bullets": 179, "castJobs": 20, "designFragments": 0, "designReflections": 0, "designSnipers": 1, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 12, "nvnLoot": 0, "nvnPool": 0, "particlePool": 92, "particles": 92, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 2}`.

Manual activations: `{"BLK": 0, "SLC": 55, "SWP": 15, "NAM": 10, "DRN": 10, "CLR": 15}`. Damage ledger: `{"BLK": 4564359.325307852, "SWP": 45581193.6449396, "SLC": 499862376.10731155, "NAM": 269547150.79192305, "DRN": 49156853.32103978, "CLR": 351051733.40122455, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| restore | (native/runtime) | 3304.639 | 0.91796 | 20.319 |
| updateSiegeSwarm | system-world.js?v=1:109 | 2845.338 | 0.79037 | 17.495 |
| drawImage | (native/runtime) | 2436.191 | 0.67672 | 14.979 |
| drawSwarm | index.html:123 | 871.082 | 0.24197 | 5.356 |
| updateSpatialGrid | density.js?v=35:30 | 758.129 | 0.21059 | 4.661 |
| closePath | (native/runtime) | 725.903 | 0.20164 | 4.463 |
| designDroneDamage | weapon-drn.js?v=1:5 | 639.509 | 0.17764 | 3.932 |
| update__base | index.html:90 | 637.187 | 0.177 | 3.918 |
| (idle) | (native/runtime) | 477.758 | 0.13271 | 2.938 |
| resolveRocksBase | index.html:104 | 473.62 | 0.13156 | 2.912 |
| (program) | (native/runtime) | 203.874 | 0.05663 | 1.254 |
| save | (native/runtime) | 173.888 | 0.0483 | 1.069 |
| ringDamage | ring.js?v=35:45 | 142.119 | 0.03948 | 0.874 |
| clearRect | (native/runtime) | 124.014 | 0.03445 | 0.763 |
| drawBase | index.html:93 | 119.452 | 0.03318 | 0.734 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 356379300 |
| designDroneDamage | weapon-drn.js?v=1:5 | 93334140 |
| ringDamage | ring.js?v=35:45 | 80699208 |
| resolveRocksBase | index.html:104 | 71752812 |
| next | (native/runtime) | 56135904 |
| hypot | (native/runtime) | 54602400 |
| update__base | index.html:90 | 40838192 |
| drawSwarm | index.html:123 | 18419116 |
| drawSiegeNAM | weapon-nam.js?v=1:32 | 11307320 |
| segmentDistSq | index.html:154 | 10586244 |
| drawDrone | weapon-drn.js?v=1:29 | 8850296 |
| damageEnemy | system-combat.js?v=1:4 | 8390160 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 7964076 |
| processRingEffects | ring.js?v=35:53 | 4523388 |
| drawRocks | system-world.js?v=1:68 | 4374216 |

## ALL / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 179, "bullets": 179, "castJobs": 20, "designFragments": 0, "designReflections": 0, "designSnipers": 1, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 12, "nvnLoot": 0, "nvnPool": 0, "particlePool": 92, "particles": 92, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 2}`.

Manual activations: `{"BLK": 0, "SLC": 55, "SWP": 15, "NAM": 10, "DRN": 10, "CLR": 15}`. Damage ledger: `{"BLK": 4564359.325307852, "SWP": 45581193.6449396, "SLC": 499862376.10731155, "NAM": 269547150.79192305, "DRN": 49156853.32103978, "CLR": 351051733.40122455, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| restore | (native/runtime) | 3396.062 | 0.94335 | 20.166 |
| updateSiegeSwarm | system-world.js?v=1:109 | 3116.661 | 0.86574 | 18.507 |
| drawImage | (native/runtime) | 2514.933 | 0.69859 | 14.934 |
| drawSwarm | index.html:123 | 898.049 | 0.24946 | 5.333 |
| updateSpatialGrid | density.js?v=35:30 | 784.619 | 0.21795 | 4.659 |
| closePath | (native/runtime) | 726.696 | 0.20186 | 4.315 |
| update__base | index.html:90 | 685.692 | 0.19047 | 4.072 |
| designDroneDamage | weapon-drn.js?v=1:5 | 640.706 | 0.17797 | 3.805 |
| resolveRocksBase | index.html:104 | 534.696 | 0.14853 | 3.175 |
| (idle) | (native/runtime) | 486.426 | 0.13512 | 2.888 |
| (program) | (native/runtime) | 186.483 | 0.0518 | 1.107 |
| ringDamage | ring.js?v=35:45 | 140.478 | 0.03902 | 0.834 |
| clearRect | (native/runtime) | 137.961 | 0.03832 | 0.819 |
| save | (native/runtime) | 133.055 | 0.03696 | 0.79 |
| ringList | ring.js?v=35:31 | 126.897 | 0.03525 | 0.754 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 366248620 |
| designDroneDamage | weapon-drn.js?v=1:5 | 93273780 |
| ringDamage | ring.js?v=35:45 | 79912596 |
| resolveRocksBase | index.html:104 | 73914764 |
| hypot | (native/runtime) | 55795824 |
| update__base | index.html:90 | 41067616 |
| next | (native/runtime) | 18552420 |
| drawSwarm | index.html:123 | 13732608 |
| drawSiegeNAM | weapon-nam.js?v=1:32 | 10422488 |
| segmentDistSq | index.html:154 | 9864972 |
| damageEnemy | system-combat.js?v=1:4 | 8980068 |
| drawDrone | weapon-drn.js?v=1:29 | 8751836 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 8619564 |
| processRingEffects | ring.js?v=35:53 | 4883912 |
| drawRocks | system-world.js?v=1:68 | 4362828 |

## Static allocation review and optimization estimates

These are review estimates, not implemented or measured speedups. Ranges are CPU milliseconds per frame on this headless machine at 4,000 enemies. They are bounded fractions of sampled self cost, overlap, and must not be added together. A real-device benchmark is still required. Native Canvas calls have no JavaScript source file; their callers must be inspected before changing rendering.

| Priority | Opportunity | Estimated saving / frame | Evidence and reasoning |
|---|---|---|---|
| 1 | Reduce repeated Canvas state changes and sprite submissions on the Canvas fallback | 0.25–0.45 ms | `index.html:93` / `index.html:123` and the weapon renderers. Native `restore` and `drawImage` together account for roughly 1.2–1.8 ms/frame across these runs. A conservative 15–25% reduction through batching/caching would yield this range. Native self time cannot identify one offending caller; a call-tree experiment is required. Preserve the approved art and HUD. |
| 2 | Reduce work in the staggered enemy update and ring collision path | 0.20–0.35 ms | `system-world.js:109`, `ring.js:190`, `index.html:104`. Enemy update is about 0.8–1.3 ms/frame before its callees. Repeated ring/rock resolution and per-enemy numeric operations are sampled heavily. Aim for 20–30% of this self cost by specializing the common ordinary-enemy case and avoiding redundant resolution. Do not remove collision behavior without equivalence evidence. |
| 3 | Reduce BLK broad-phase and repeated geometry work | 0.15–0.30 ms in BLK-heavy runs | `index.html:91`, `index.html:154`. BLK adds projectile traversal and segment tests; `segmentDistSq` alone is about 0.31–0.34 ms/frame in the initial runs, on top of the base update's 0.74–0.83 ms self cost. Reuse segment bounds, avoid duplicate boss candidates and measure a reusable candidate traversal. Savings estimate assumes eliminating roughly half the segment-test self cost, not half the entire update. |
| 4 | Avoid full enemy-grid inspection when the dirty list is sufficient | 0.10–0.20 ms | `density.js:30`, `density.js:36`, `index.html:91`. At 4,000 enemies the core performs a full grid inspection every tick, despite maintaining dirty entries. Grid self cost is roughly 0.21–0.46 ms/frame. A 30–45% reduction is plausible; first prove the grid is ready at every pre-weapon collision query and retain the maximum-radius/boss list semantics. |
| 5 | Simplify and reuse DRN ring-damage query work | 0.08–0.16 ms in DRN-active runs | `weapon-drn.js:5`, `ring.js:31`. DRN ring damage is around 0.39–0.40 ms/frame in its single-weapon scenario; it repeatedly builds candidate arrays and computes trigonometric distances. Reuse scratch candidates and cache per-tick ring/count geometry, targeting 20–40% of self cost. This has smaller general benefit when DRN is absent. |

The all-weapons scenario can cost less than BLK alone because SLC repositions the player and NAM captures/temporarily disables enemies. That is a different workload, not evidence that adding weapons makes the engine faster. The initial enemy mix comes from the benchmark's early-run factories: it has no ranged hostile fire in these runs. The performance evidence therefore does not cover late-game ranged storms, all advanced cards, boss volleys, 20k–60k populations, OVR, mobile browsers or GPU/compositor stalls.

### Allocation and capacity review

| Location | Finding | Bound / consequence |
|---|---|---|
| `system-world.js:126` | Sniper hostile rounds use new object literals; removal through `recycle(hostile, i)` does not supply a pool. | Explicit hostile admission ceiling 1,800; unpooled, not unbounded. This early-enemy benchmark does not exercise it. |
| `weapon-drn.js:12`, `design.js:37` | Passive sniper creates a projectile and a new `Set`, then removes it with `splice` without recycling. | No explicit array capacity. Lifetime ≤1.5 s and the ordinary passive timer floor 0.35 s provide a practical rate bound, not a hard safety cap. Do not describe this as an observed leak. |
| `weapon-drn.js:17` | Reflections allocate projectile objects and Sets; exceeding 1,800 shifts the array. | Hard cap 1,800, no reuse; `shift` also moves entries. Not exercised without Diffraction and hostile projectiles. |
| `ring.js:31` | Every `ringList` query constructs and fills a fresh result array. | Result bounded by the population, but repeated cast queries allocate in hot loops. Use scoped scratch buffers or visitors; nested/reentrant queries must remain safe. |
| `weapon-drn.js:30` | `drawDrone` builds a modes array and nested tuples each draw. | Tiny and bounded, but unpooled per-frame allocations. Not a leading CPU item by this profile. |
| `system-world.js:4`, `system-world.js:97` | Per-tick hive spread/filter and commander aura filter create temporary arrays. | Bounded source sets (normal Spires have a time-dependent cap ≤24); avoid claiming the Spire list grows without limit. A cached live count can remove the repeated arrays. |
| `weapon-swp.js:63`, `weapon-nam.js:56` | Admission counts use `.filter()` to construct arrays only to read `.length`. | Bounded pools, transient allocation; replace with counters only if equivalence and meaningful timings justify it. |
| `weapon-nam.js:56`, `weapon-nam.js:72`, `weapon-swp.js:64`, `convergence.js:45` | Cores, sweep descriptors and delayed jobs are newly allocated rather than pooled. | Explicit core/sweep/job budgets exist; returning objects to a pool would reduce churn but is not evidence of a current capacity leak. |
| `weapon-blk.js:5`, `index.html:86`, `index.html:91` | Friendly bullets, enemies and particles use free lists; high-water free-list storage persists until reused. | Peak active/free sizes are recorded separately. No monotonic growth is demonstrated in this fixed workload; heap sampling and a 60-second run cannot establish long-run leak freedom. |
| `drafting.js:110` (`takeOffer`, locate by symbol after edits) | `runMutations.push(...)` has no admission cap. Saved history copies only the last 100, but the live array retains every integration until the next run. | Strictly uncapped run-local array; growth is driven by upgrade purchases rather than every frame. Unbounded universal upgrades can keep extending it. Consider a ring buffer if older entries are never needed. |

Chrome's allocation sampler attributes considerable temporary allocation to the enemy loop and its callees, including boxed numeric/native operations. Those sampled byte estimates are cumulative allocations (including collected objects), not retained heap, and do not establish which source expression allocated an object. The explicit source findings above are separated from those estimates.
