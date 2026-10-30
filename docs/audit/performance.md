# Performance profile

Source commit: `9608623e42001b78571cb4ed52ed4ba626368545`. Browser: headless Chromium / SwiftShader; see userAgent. Seed: `0x4e4d42`.

Run `python3 bench/profile.py --json docs/audit/profile-data.json`. Default: seven scenarios, two independent contexts each, 60 simulated seconds at 60 ticks/s after three simulated seconds of warm-up, 4,000 invulnerable probes, 640×360 viewport. All three paths are taken to rank 10 at Planetary rarity; no advanced cards.

Uses the actual #bench setup/hold functions exposed through a test-only served response, with the automatic benchmark scheduler disabled. Game files are unchanged. RAF and time are deterministic; CPU intervals use a saved native performance clock. Active weapons commit manual casts whenever naturally ready; BLK fires continuously without CLR holding. Enemy refills needed after NAM capture occur outside update/draw timing (still visible to the CPU profiler). Player invulnerability, NVN supply and upgrade suppression follow the fixed workload intent.

Update includes manual cast admission, update and updateCamera; draw is CPU drawing/submission, not GPU completion. No frame pacing, display/compositing FPS or real-device capability is inferred. The profiler includes harness, refills and browser idle time; top self-time percentages are of all sampled time and are not causal savings. Sampled allocations include collected objects when Chromium supports those flags, not every allocation; heap delta is not a leak verdict. Quality is frozen, so adaptive cosmetic shedding does not mask cost.

RNG is restored/reset to the same seed immediately before each setup, independent of asset initialization. Append observers track transient pool peaks inside update as well as frame samples; their small overhead is included in all timings. Repeat state digests (damage, casts, peaks, population and ranks) must match or the runner fails. Native Canvas functions have no JavaScript source location.

## Timing and run-to-run spread

| Scenario | Repeat | Update mean / p95 ms | Draw mean / p95 ms | Combined / BLK | Enemy min–max | Wall s |
|---|---|---|---|---|---|---|
| BLK | 1 | 3.581 / 7.300 | 1.768 / 6.000 | 1.01× | 4000–4000 | 22.566 |
| BLK | 2 | 3.520 / 7.100 | 1.767 / 6.100 | 0.99× | 4000–4000 | 22.282 |
| SLC | 1 | 1.804 / 3.300 | 2.108 / 6.900 | 0.74× | 4000–4000 | 17.237 |
| SLC | 2 | 1.870 / 3.400 | 2.162 / 7.100 | 0.76× | 4000–4000 | 17.938 |
| SWP | 1 | 2.845 / 5.500 | 1.920 / 6.800 | 0.90× | 4000–4000 | 20.366 |
| SWP | 2 | 2.426 / 4.300 | 1.791 / 6.400 | 0.79× | 4000–4000 | 18.438 |
| NAM | 1 | 1.406 / 3.600 | 1.943 / 6.500 | 0.63× | 4000–4000 | 15.339 |
| NAM | 2 | 1.435 / 3.600 | 1.931 / 6.300 | 0.63× | 4000–4000 | 15.603 |
| DRN | 1 | 2.212 / 3.800 | 1.638 / 5.600 | 0.72× | 4000–4000 | 17.105 |
| DRN | 2 | 2.636 / 4.500 | 1.696 / 5.700 | 0.81× | 4000–4000 | 18.799 |
| CLR | 1 | 3.047 / 6.100 | 2.160 / 8.300 | 0.98× | 4000–4000 | 22.219 |
| CLR | 2 | 2.473 / 4.300 | 1.899 / 6.700 | 0.82× | 4000–4000 | 20.684 |
| ALL | 1 | 2.516 / 6.700 | 2.818 / 8.700 | 1.00× | 4000–4000 | 23.262 |
| ALL | 2 | 1.846 / 4.800 | 2.329 / 7.200 | 0.79× | 4000–4000 | 18.335 |

| Scenario | Combined mean range ms | Relative spread |
|---|---|---|
| BLK | 5.287–5.349 | 1.2% |
| SLC | 3.911–4.033 | 3.1% |
| SWP | 4.217–4.765 | 12.2% |
| NAM | 3.349–3.366 | 0.5% |
| DRN | 3.850–4.332 | 11.8% |
| CLR | 4.372–5.206 | 17.4% |
| ALL | 4.175–5.334 | 24.4% |

## BLK / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 177, "bullets": 177, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 127, "particles": 127, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"BLK": 0}`. Damage ledger: `{"BLK": 13919185.65923425, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 4398.348 | 1.22176 | 22.241 |
| restore | (native/runtime) | 2916.633 | 0.81018 | 14.748 |
| update__base | index.html:90 | 2694.088 | 0.74836 | 13.623 |
| drawImage | (native/runtime) | 1606.644 | 0.44629 | 8.124 |
| updateSpatialGrid | density.js?v=35:30 | 1535.767 | 0.4266 | 7.766 |
| segmentDistSq | index.html:154 | 1126.243 | 0.31285 | 5.695 |
| resolveRocksBase | index.html:104 | 985.976 | 0.27388 | 4.986 |
| resolveRocks | index.html:30 | 907.767 | 0.25216 | 4.59 |
| drawSwarm | index.html:123 | 834.233 | 0.23173 | 4.218 |
| (idle) | (native/runtime) | 299.176 | 0.0831 | 1.513 |
| update__Nevenite | system-combat.js?v=1:11 | 292.19 | 0.08116 | 1.478 |
| (program) | (native/runtime) | 182.677 | 0.05074 | 0.924 |
| closePath | (native/runtime) | 162.115 | 0.04503 | 0.82 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 125.414 | 0.03484 | 0.634 |
| drawBase | index.html:93 | 123.618 | 0.03434 | 0.625 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 736197680 |
| resolveRocksBase | index.html:104 | 130062024 |
| update__base | index.html:90 | 48116388 |
| hypot | (native/runtime) | 42311244 |
| next | (native/runtime) | 37301360 |
| segmentDistSq | index.html:154 | 21192088 |
| drawSwarm | index.html:123 | 8881864 |
| drawBase | index.html:93 | 5539028 |
| processRingEffects | ring.js?v=35:53 | 4523368 |
| updateCollisionRadii | system-world.js?v=1:86 | 3080904 |
| ringDamage | ring.js?v=35:45 | 2917236 |
| entries | (native/runtime) | 2819172 |
| drawRocks | system-world.js?v=1:68 | 2810532 |
| sample | :14 | 2458472 |
| emitRingBullets | weapon-blk.js?v=1:3 | 1839468 |

## BLK / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 177, "bullets": 177, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 127, "particles": 127, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"BLK": 0}`. Damage ledger: `{"BLK": 13919185.65923425, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 4235.681 | 1.17658 | 21.697 |
| restore | (native/runtime) | 2964.751 | 0.82354 | 15.187 |
| update__base | index.html:90 | 2750.901 | 0.76414 | 14.091 |
| drawImage | (native/runtime) | 1577.236 | 0.43812 | 8.079 |
| updateSpatialGrid | density.js?v=35:30 | 1513.342 | 0.42037 | 7.752 |
| segmentDistSq | index.html:154 | 1176.1 | 0.32669 | 6.024 |
| resolveRocks | index.html:30 | 928.473 | 0.25791 | 4.756 |
| drawSwarm | index.html:123 | 923.505 | 0.25653 | 4.731 |
| resolveRocksBase | index.html:104 | 860.754 | 0.2391 | 4.409 |
| (idle) | (native/runtime) | 284.586 | 0.07905 | 1.458 |
| update__Nevenite | system-combat.js?v=1:11 | 255.139 | 0.07087 | 1.307 |
| (program) | (native/runtime) | 167.083 | 0.04641 | 0.856 |
| closePath | (native/runtime) | 140.317 | 0.03898 | 0.719 |
| rebuildEnemyGrid | index.html:121 | 122.413 | 0.034 | 0.627 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 110.027 | 0.03056 | 0.564 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 734553488 |
| resolveRocksBase | index.html:104 | 128897288 |
| update__base | index.html:90 | 61096372 |
| hypot | (native/runtime) | 40871848 |
| next | (native/runtime) | 35564968 |
| segmentDistSq | index.html:154 | 30315960 |
| drawSwarm | index.html:123 | 8914624 |
| drawBase | index.html:93 | 5309580 |
| processRingEffects | ring.js?v=35:53 | 4851148 |
| ringDamage | ring.js?v=35:45 | 3605460 |
| updateCollisionRadii | system-world.js?v=1:86 | 3441376 |
| drawRocks | system-world.js?v=1:68 | 3278420 |
| entries | (native/runtime) | 2884688 |
| sample | :14 | 2622412 |
| emitRingBullets | weapon-blk.js?v=1:3 | 2495712 |

## SLC / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 5, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 1, "particles": 1, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"SLC": 81}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 659054734.2170817, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 3358.494 | 0.93292 | 22.915 |
| restore | (native/runtime) | 2912.07 | 0.80891 | 19.869 |
| drawImage | (native/runtime) | 2409.796 | 0.66939 | 16.442 |
| drawSwarm | index.html:123 | 992.687 | 0.27575 | 6.773 |
| updateSpatialGrid | density.js?v=35:30 | 837.583 | 0.23266 | 5.715 |
| resolveRocks | index.html:30 | 783.923 | 0.21776 | 5.349 |
| closePath | (native/runtime) | 535.08 | 0.14863 | 3.651 |
| resolveRocksBase | index.html:104 | 522.894 | 0.14525 | 3.568 |
| (idle) | (native/runtime) | 376.236 | 0.10451 | 2.567 |
| (program) | (native/runtime) | 167.15 | 0.04643 | 1.14 |
| update__base | index.html:90 | 139.372 | 0.03871 | 0.951 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 109.292 | 0.03036 | 0.746 |
| settleSiegeDeaths | siege.js?v=35:89 | 105.471 | 0.0293 | 0.72 |
| clearRect | (native/runtime) | 95.486 | 0.02652 | 0.652 |
| drawBase | index.html:93 | 94.366 | 0.02621 | 0.644 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 597888000 |
| resolveRocksBase | index.html:104 | 37985064 |
| next | (native/runtime) | 33083244 |
| ringDamage | ring.js?v=35:45 | 30122904 |
| drawSwarm | index.html:123 | 14453344 |
| hypot | (native/runtime) | 12978492 |
| processRingEffects | ring.js?v=35:53 | 4490592 |
| updateCollisionRadii | system-world.js?v=1:86 | 4031312 |
| ringList | ring.js?v=35:31 | 3774468 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 3277404 |
| entries | (native/runtime) | 3179680 |
| damageEnemy | system-combat.js?v=1:4 | 2949660 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 2885044 |
| sliceCast | weapon-slc.js?v=1:9 | 2654956 |
| hitCircle | index.html:156 | 2622264 |

## SLC / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 5, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 1, "particles": 1, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"SLC": 81}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 659054734.2170817, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 3446.561 | 0.95738 | 22.867 |
| restore | (native/runtime) | 2932.628 | 0.81462 | 19.457 |
| drawImage | (native/runtime) | 2386.502 | 0.66292 | 15.834 |
| drawSwarm | index.html:123 | 1186.74 | 0.32965 | 7.874 |
| updateSpatialGrid | density.js?v=35:30 | 964.971 | 0.26805 | 6.402 |
| resolveRocks | index.html:30 | 824.859 | 0.22913 | 5.473 |
| resolveRocksBase | index.html:104 | 585.258 | 0.16257 | 3.883 |
| closePath | (native/runtime) | 544.378 | 0.15122 | 3.612 |
| (idle) | (native/runtime) | 364.258 | 0.10118 | 2.417 |
| (program) | (native/runtime) | 167.694 | 0.04658 | 1.113 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 100.934 | 0.02804 | 0.67 |
| update__base | index.html:90 | 97.648 | 0.02712 | 0.648 |
| clearRect | (native/runtime) | 91.694 | 0.02547 | 0.608 |
| settleSiegeDeaths | siege.js?v=35:89 | 89.952 | 0.02499 | 0.597 |
| drawBase | index.html:93 | 88.831 | 0.02468 | 0.589 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 594492344 |
| resolveRocksBase | index.html:104 | 39236036 |
| next | (native/runtime) | 34417364 |
| ringDamage | ring.js?v=35:45 | 28451496 |
| drawSwarm | index.html:123 | 14453444 |
| hypot | (native/runtime) | 12421344 |
| processRingEffects | ring.js?v=35:53 | 5310068 |
| ringList | ring.js?v=35:31 | 3496384 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 3311200 |
| updateCollisionRadii | system-world.js?v=1:86 | 3310284 |
| sliceCast | weapon-slc.js?v=1:9 | 3179376 |
| hitCircle | index.html:156 | 3015620 |
| sample | :14 | 2917512 |
| damageEnemy | system-combat.js?v=1:4 | 2884116 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 2818560 |

## SWP / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 3, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 2}`.

Manual activations: `{"SWP": 15}`. Damage ledger: `{"BLK": 0, "SWP": 1061274954.6554381, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 4873.358 | 1.35371 | 27.548 |
| restore | (native/runtime) | 3131.592 | 0.86989 | 17.702 |
| updateSpatialGrid | density.js?v=35:30 | 1822.551 | 0.50626 | 10.303 |
| drawImage | (native/runtime) | 1688.523 | 0.46903 | 9.545 |
| resolveRocks | index.html:30 | 1125.533 | 0.31265 | 6.362 |
| resolveRocksBase | index.html:104 | 1062.022 | 0.29501 | 6.003 |
| drawSwarm | index.html:123 | 1047.937 | 0.29109 | 5.924 |
| (idle) | (native/runtime) | 319.604 | 0.08878 | 1.807 |
| update__base | index.html:90 | 184.278 | 0.05119 | 1.042 |
| (program) | (native/runtime) | 179.958 | 0.04999 | 1.017 |
| closePath | (native/runtime) | 157.785 | 0.04383 | 0.892 |
| save | (native/runtime) | 145.737 | 0.04048 | 0.824 |
| markGridDirty | density.js?v=35:35 | 143.163 | 0.03977 | 0.809 |
| rebuildEnemyGrid | index.html:121 | 137.155 | 0.0381 | 0.775 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 131.178 | 0.03644 | 0.742 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 746706256 |
| resolveRocksBase | index.html:104 | 129578032 |
| hypot | (native/runtime) | 45396404 |
| next | (native/runtime) | 33799952 |
| ringDamage | ring.js?v=35:45 | 19764960 |
| drawSwarm | index.html:123 | 8521308 |
| processRingEffects | ring.js?v=35:53 | 4293952 |
| updateCollisionRadii | system-world.js?v=1:86 | 3769176 |
| entries | (native/runtime) | 3114128 |
| hitSegmentBase | index.html:155 | 3015584 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 2458044 |
| sample | :14 | 2360404 |
| drawRocks | system-world.js?v=1:68 | 2303408 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 2163712 |
| damageEnemy | system-combat.js?v=1:4 | 1933668 |

## SWP / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 3, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 2}`.

Manual activations: `{"SWP": 15}`. Damage ledger: `{"BLK": 0, "SWP": 1061274954.6554381, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 4155.984 | 1.15444 | 26.479 |
| restore | (native/runtime) | 3022.915 | 0.8397 | 19.26 |
| drawImage | (native/runtime) | 1640.295 | 0.45564 | 10.451 |
| updateSpatialGrid | density.js?v=35:30 | 1526.977 | 0.42416 | 9.729 |
| resolveRocks | index.html:30 | 978.456 | 0.27179 | 6.234 |
| drawSwarm | index.html:123 | 977.637 | 0.27157 | 6.229 |
| resolveRocksBase | index.html:104 | 930.96 | 0.2586 | 5.931 |
| (idle) | (native/runtime) | 290.866 | 0.0808 | 1.853 |
| (program) | (native/runtime) | 186.368 | 0.05177 | 1.187 |
| markGridDirty | density.js?v=35:35 | 173.417 | 0.04817 | 1.105 |
| update__base | index.html:90 | 169.378 | 0.04705 | 1.079 |
| closePath | (native/runtime) | 148.58 | 0.04127 | 0.947 |
| rebuildEnemyGrid | index.html:121 | 132.205 | 0.03672 | 0.842 |
| save | (native/runtime) | 117.934 | 0.03276 | 0.751 |
| drawBase | index.html:93 | 90.463 | 0.02513 | 0.576 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 737945468 |
| resolveRocksBase | index.html:104 | 129236388 |
| hypot | (native/runtime) | 45720552 |
| next | (native/runtime) | 33663060 |
| ringDamage | ring.js?v=35:45 | 20355132 |
| drawSwarm | index.html:123 | 11012204 |
| processRingEffects | ring.js?v=35:53 | 4031712 |
| drawRocks | system-world.js?v=1:68 | 3752464 |
| updateCollisionRadii | system-world.js?v=1:86 | 3506968 |
| entries | (native/runtime) | 2622432 |
| hitSegmentBase | index.html:155 | 2458340 |
| sample | :14 | 2294660 |
| damageEnemy | system-combat.js?v=1:4 | 2294184 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 1966440 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 1835884 |

## NAM / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 12, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"NAM": 10}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 289861145.5912284, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| restore | (native/runtime) | 3455.436 | 0.95984 | 27.156 |
| updateSiegeSwarm | system-world.js?v=1:109 | 2808.591 | 0.78016 | 22.072 |
| drawImage | (native/runtime) | 1873.585 | 0.52044 | 14.724 |
| drawSwarm | index.html:123 | 780.405 | 0.21678 | 6.133 |
| updateSpatialGrid | density.js?v=35:30 | 723.285 | 0.20091 | 5.684 |
| (idle) | (native/runtime) | 469.427 | 0.1304 | 3.689 |
| resolveRocksBase | index.html:104 | 441.992 | 0.12278 | 3.474 |
| unlinkGrid | density.js?v=35:29 | 205.361 | 0.05704 | 1.614 |
| closePath | (native/runtime) | 184.975 | 0.05138 | 1.454 |
| (program) | (native/runtime) | 141.961 | 0.03943 | 1.116 |
| update__base | index.html:90 | 94.882 | 0.02636 | 0.746 |
| markGridDirty | density.js?v=35:35 | 94.27 | 0.02619 | 0.741 |
| settleSiegeDeaths | siege.js?v=35:89 | 88.834 | 0.02468 | 0.698 |
| drawBase | index.html:93 | 84.611 | 0.0235 | 0.665 |
| save | (native/runtime) | 81.543 | 0.02265 | 0.641 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 392596180 |
| resolveRocksBase | index.html:104 | 71106948 |
| next | (native/runtime) | 35170840 |
| hypot | (native/runtime) | 20909808 |
| drawSwarm | index.html:123 | 11077692 |
| drawSiegeNAM | weapon-nam.js?v=1:32 | 10029268 |
| processRingEffects | ring.js?v=35:53 | 4949508 |
| updateCollisionRadii | system-world.js?v=1:86 | 4064120 |
| drawNabIntake | weapon-nam.js?v=1:5 | 3310572 |
| drawRocks | system-world.js?v=1:68 | 3280552 |
| detonateConvergenceNAM | weapon-nam.js?v=1:14 | 2723584 |
| entries | (native/runtime) | 2622432 |
| sample | :14 | 2294728 |
| ringDamage | ring.js?v=35:45 | 2228808 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 1639204 |

## NAM / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 12, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"NAM": 10}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 289861145.5912284, "DRN": 0, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| restore | (native/runtime) | 3424.084 | 0.95113 | 26.773 |
| updateSiegeSwarm | system-world.js?v=1:109 | 2877.803 | 0.79939 | 22.501 |
| drawImage | (native/runtime) | 1908.471 | 0.53013 | 14.922 |
| drawSwarm | index.html:123 | 760.635 | 0.21129 | 5.947 |
| updateSpatialGrid | density.js?v=35:30 | 653.519 | 0.18153 | 5.11 |
| (idle) | (native/runtime) | 462.959 | 0.1286 | 3.62 |
| resolveRocksBase | index.html:104 | 449.434 | 0.12484 | 3.514 |
| unlinkGrid | density.js?v=35:29 | 218.66 | 0.06074 | 1.71 |
| closePath | (native/runtime) | 182.511 | 0.0507 | 1.427 |
| (program) | (native/runtime) | 167.811 | 0.04661 | 1.312 |
| markGridDirty | density.js?v=35:35 | 120.254 | 0.0334 | 0.94 |
| save | (native/runtime) | 119.638 | 0.03323 | 0.935 |
| update__base | index.html:90 | 105.036 | 0.02918 | 0.821 |
| settleSiegeDeaths | siege.js?v=35:89 | 101.875 | 0.0283 | 0.797 |
| drawBase | index.html:93 | 80.537 | 0.02237 | 0.63 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 390259228 |
| resolveRocksBase | index.html:104 | 68409848 |
| next | (native/runtime) | 36776980 |
| hypot | (native/runtime) | 23957796 |
| drawSwarm | index.html:123 | 11864372 |
| drawSiegeNAM | weapon-nam.js?v=1:32 | 11438460 |
| processRingEffects | ring.js?v=35:53 | 4457824 |
| drawNabIntake | weapon-nam.js?v=1:5 | 3572748 |
| updateCollisionRadii | system-world.js?v=1:86 | 3441412 |
| detonateConvergenceNAM | weapon-nam.js?v=1:14 | 2920868 |
| drawRocks | system-world.js?v=1:68 | 2641648 |
| entries | (native/runtime) | 2589472 |
| sample | :14 | 2425872 |
| captureRingNAM | weapon-nam.js?v=1:13 | 2130312 |
| ringDamage | ring.js?v=35:45 | 1671636 |

## DRN / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 1, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"DRN": 10}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 7538118.600111883, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 3093.862 | 0.85941 | 21.565 |
| restore | (native/runtime) | 2795.32 | 0.77648 | 19.484 |
| drawImage | (native/runtime) | 1551.65 | 0.43101 | 10.815 |
| designDroneDamage | weapon-drn.js?v=1:5 | 1232.017 | 0.34223 | 8.587 |
| updateSpatialGrid | density.js?v=35:30 | 1163.986 | 0.32333 | 8.113 |
| resolveRocks | index.html:30 | 764.852 | 0.21246 | 5.331 |
| resolveRocksBase | index.html:104 | 680.984 | 0.18916 | 4.747 |
| drawSwarm | index.html:123 | 680.18 | 0.18894 | 4.741 |
| (idle) | (native/runtime) | 275.745 | 0.0766 | 1.922 |
| update__base | index.html:90 | 178.085 | 0.04947 | 1.241 |
| (program) | (native/runtime) | 173.631 | 0.04823 | 1.21 |
| markGridDirty | density.js?v=35:35 | 124.524 | 0.03459 | 0.868 |
| save | (native/runtime) | 118.48 | 0.03291 | 0.826 |
| closePath | (native/runtime) | 117.741 | 0.03271 | 0.821 |
| rebuildEnemyGrid | index.html:121 | 108.189 | 0.03005 | 0.754 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 738715656 |
| designDroneDamage | weapon-drn.js?v=1:5 | 173903196 |
| resolveRocksBase | index.html:104 | 130621360 |
| hypot | (native/runtime) | 97502640 |
| next | (native/runtime) | 32024160 |
| drawSwarm | index.html:123 | 9111260 |
| drawDrone | weapon-drn.js?v=1:29 | 8489980 |
| ringDamage | ring.js?v=35:45 | 5965548 |
| processRingEffects | ring.js?v=35:53 | 4883932 |
| drawRocks | system-world.js?v=1:68 | 3609416 |
| updateCollisionRadii | system-world.js?v=1:86 | 3048088 |
| entries | (native/runtime) | 2851816 |
| ringList | ring.js?v=35:31 | 2758476 |
| sample | :14 | 2261880 |
| siegeBeam | siege-art.js?v=35:89 | 2097540 |

## DRN / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 0, "designFragments": 0, "designReflections": 0, "designSnipers": 1, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 3, "particles": 3, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"DRN": 10}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 7538118.600111883, "CLR": 0, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 3810.846 | 1.05857 | 23.725 |
| restore | (native/runtime) | 2788.384 | 0.77455 | 17.359 |
| drawImage | (native/runtime) | 1576.54 | 0.43793 | 9.815 |
| updateSpatialGrid | density.js?v=35:30 | 1484.152 | 0.41226 | 9.24 |
| designDroneDamage | weapon-drn.js?v=1:5 | 1342.148 | 0.37282 | 8.356 |
| resolveRocksBase | index.html:104 | 889.125 | 0.24698 | 5.535 |
| resolveRocks | index.html:30 | 870.497 | 0.2418 | 5.419 |
| drawSwarm | index.html:123 | 804.678 | 0.22352 | 5.01 |
| (idle) | (native/runtime) | 255.819 | 0.07106 | 1.593 |
| (program) | (native/runtime) | 183.296 | 0.05092 | 1.141 |
| markGridDirty | density.js?v=35:35 | 154.672 | 0.04296 | 0.963 |
| update__base | index.html:90 | 146.275 | 0.04063 | 0.911 |
| closePath | (native/runtime) | 132.037 | 0.03668 | 0.822 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 126.013 | 0.035 | 0.785 |
| rebuildEnemyGrid | index.html:121 | 124.51 | 0.03459 | 0.775 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 724548076 |
| designDroneDamage | weapon-drn.js?v=1:5 | 173315304 |
| resolveRocksBase | index.html:104 | 129238388 |
| hypot | (native/runtime) | 98322156 |
| next | (native/runtime) | 33564700 |
| drawSwarm | index.html:123 | 9963428 |
| drawDrone | weapon-drn.js?v=1:29 | 9079676 |
| ringDamage | ring.js?v=35:45 | 6424392 |
| drawRocks | system-world.js?v=1:68 | 4236296 |
| processRingEffects | ring.js?v=35:53 | 4228356 |
| updateCollisionRadii | system-world.js?v=1:86 | 3343060 |
| siegeBeam | siege-art.js?v=35:89 | 2654700 |
| sample | :14 | 2556872 |
| ringList | ring.js?v=35:31 | 2430616 |
| entries | (native/runtime) | 2392856 |

## CLR / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 12, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 2, "particles": 2, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"CLR": 15}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 702774994.2960978, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 5306.213 | 1.47395 | 27.477 |
| restore | (native/runtime) | 3723.369 | 1.03427 | 19.281 |
| drawImage | (native/runtime) | 1902.877 | 0.52858 | 9.854 |
| updateSpatialGrid | density.js?v=35:30 | 1873.423 | 0.5204 | 9.701 |
| resolveRocks | index.html:30 | 1224.937 | 0.34026 | 6.343 |
| drawSwarm | index.html:123 | 1142.64 | 0.3174 | 5.917 |
| resolveRocksBase | index.html:104 | 1106.593 | 0.30739 | 5.73 |
| (idle) | (native/runtime) | 316.237 | 0.08784 | 1.638 |
| (program) | (native/runtime) | 225.528 | 0.06265 | 1.168 |
| update__base | index.html:90 | 214.878 | 0.05969 | 1.113 |
| markGridDirty | density.js?v=35:35 | 166.587 | 0.04627 | 0.863 |
| settleSiegeDeaths | siege.js?v=35:89 | 159.301 | 0.04425 | 0.825 |
| rebuildEnemyGrid | index.html:121 | 153.91 | 0.04275 | 0.797 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 145.8 | 0.0405 | 0.755 |
| closePath | (native/runtime) | 131.334 | 0.03648 | 0.68 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 736035644 |
| resolveRocksBase | index.html:104 | 129527964 |
| hypot | (native/runtime) | 43589428 |
| next | (native/runtime) | 34613600 |
| ringDamage | ring.js?v=35:45 | 15438420 |
| drawSwarm | index.html:123 | 8783532 |
| processRingEffects | ring.js?v=35:53 | 4949464 |
| updateCollisionRadii | system-world.js?v=1:86 | 3539776 |
| entries | (native/runtime) | 3015732 |
| drawRocks | system-world.js?v=1:68 | 2797488 |
| sample | :14 | 1999712 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 1835340 |
| damageEnemy | system-combat.js?v=1:4 | 1769808 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 1606420 |
| spireHeight__base | index.html:137 | 1507608 |

## CLR / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 0, "bullets": 0, "castJobs": 12, "designFragments": 0, "designReflections": 0, "designSnipers": 0, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 0, "nvnLoot": 0, "nvnPool": 0, "particlePool": 2, "particles": 2, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 0}`.

Manual activations: `{"CLR": 15}`. Damage ledger: `{"BLK": 0, "SWP": 0, "SLC": 0, "NAM": 0, "DRN": 0, "CLR": 702774994.2960978, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 4428.564 | 1.23016 | 27.206 |
| restore | (native/runtime) | 3286.844 | 0.91301 | 20.192 |
| resolveRocksBeforeRing | ring.js?v=35:190 | 1713.205 | 0.47589 | 10.525 |
| drawImage | (native/runtime) | 1682.139 | 0.46726 | 10.334 |
| updateSpatialGrid | density.js?v=35:30 | 1591.356 | 0.44204 | 9.776 |
| drawSwarm | index.html:123 | 915.852 | 0.2544 | 5.626 |
| (idle) | (native/runtime) | 310.285 | 0.08619 | 1.906 |
| update__base | index.html:90 | 240.844 | 0.0669 | 1.48 |
| (program) | (native/runtime) | 193.925 | 0.05387 | 1.191 |
| closePath | (native/runtime) | 171.693 | 0.04769 | 1.055 |
| rebuildEnemyGrid | index.html:121 | 135.925 | 0.03776 | 0.835 |
| admitSprite | performance.js?v=35:11 | 125.282 | 0.0348 | 0.77 |
| markGridDirty | density.js?v=35:35 | 124.731 | 0.03465 | 0.766 |
| save | (native/runtime) | 99.773 | 0.02771 | 0.613 |
| settleSiegeDeaths | siege.js?v=35:89 | 99.141 | 0.02754 | 0.609 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 793058652 |
| hypot | (native/runtime) | 43861424 |
| next | (native/runtime) | 33204140 |
| ringDamage | ring.js?v=35:45 | 14160108 |
| drawSwarm | index.html:123 | 8652424 |
| processRingEffects | ring.js?v=35:53 | 4359468 |
| updateCollisionRadii | system-world.js?v=1:86 | 3441416 |
| drawRocks | system-world.js?v=1:68 | 3316496 |
| sample | :14 | 2458648 |
| updateAbilityDock | moon.js?v=35:26 | 2163488 |
| entries | (native/runtime) | 1999640 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 1638696 |
| updateArsenal__Refinement | system-combat.js?v=1:34 | 1507816 |
| damageEnemy | system-combat.js?v=1:4 | 1343736 |
| drawConvergenceAftermath | convergence-art.js?v=37:13 | 1278624 |

## ALL / repeat 1

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 179, "bullets": 179, "castJobs": 20, "designFragments": 0, "designReflections": 0, "designSnipers": 1, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 12, "nvnLoot": 0, "nvnPool": 0, "particlePool": 92, "particles": 92, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 2}`.

Manual activations: `{"BLK": 0, "SLC": 55, "SWP": 15, "NAM": 10, "DRN": 10, "CLR": 15}`. Damage ledger: `{"BLK": 4564359.325307852, "SWP": 45581193.6449396, "SLC": 499862376.10731155, "NAM": 269547150.79192305, "DRN": 49156853.32103978, "CLR": 351051733.40122455, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| restore | (native/runtime) | 3900.09 | 1.08336 | 19.525 |
| updateSiegeSwarm | system-world.js?v=1:109 | 3793.176 | 1.05366 | 18.989 |
| drawImage | (native/runtime) | 2871.914 | 0.79775 | 14.377 |
| drawSwarm | index.html:123 | 1285.064 | 0.35696 | 6.433 |
| updateSpatialGrid | density.js?v=35:30 | 1065.615 | 0.296 | 5.335 |
| closePath | (native/runtime) | 806.452 | 0.22401 | 4.037 |
| designDroneDamage | weapon-drn.js?v=1:5 | 764.647 | 0.2124 | 3.828 |
| update__base | index.html:90 | 755.417 | 0.20984 | 3.782 |
| resolveRocksBase | index.html:104 | 614.209 | 0.17061 | 3.075 |
| (idle) | (native/runtime) | 523.996 | 0.14555 | 2.623 |
| ringDamage | ring.js?v=35:45 | 198.289 | 0.05508 | 0.993 |
| (program) | (native/runtime) | 186.704 | 0.05186 | 0.935 |
| save | (native/runtime) | 166.857 | 0.04635 | 0.835 |
| settleSiegeDeaths | siege.js?v=35:89 | 147.238 | 0.0409 | 0.737 |
| ringList | ring.js?v=35:31 | 145.593 | 0.04044 | 0.729 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 363765320 |
| designDroneDamage | weapon-drn.js?v=1:5 | 93322232 |
| ringDamage | ring.js?v=35:45 | 78863832 |
| resolveRocksBase | index.html:104 | 72813984 |
| hypot | (native/runtime) | 54155804 |
| update__base | index.html:90 | 41723076 |
| next | (native/runtime) | 36946204 |
| drawSwarm | index.html:123 | 15207244 |
| drawSiegeNAM | weapon-nam.js?v=1:32 | 11569712 |
| drawDrone | weapon-drn.js?v=1:29 | 9866464 |
| segmentDistSq | index.html:154 | 8733600 |
| damageEnemy | system-combat.js?v=1:4 | 8554032 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 8062404 |
| processRingEffects | ring.js?v=35:53 | 4588928 |
| drawRocks | system-world.js?v=1:68 | 4156484 |

## ALL / repeat 2

Peaks (active and pooled separately, append observers plus frame samples): `{"artilleryShells": 0, "bulletPool": 179, "bullets": 179, "castJobs": 20, "designFragments": 0, "designReflections": 0, "designSnipers": 1, "enemies": 4000, "enemyPool": 0, "gemPool": 0, "gems": 0, "hostile": 0, "namCores": 12, "nvnLoot": 0, "nvnPool": 0, "particlePool": 92, "particles": 92, "rifleEchoes": 0, "ringShadows": 0, "sweepEchoes": 2}`.

Manual activations: `{"BLK": 0, "SLC": 55, "SWP": 15, "NAM": 10, "DRN": 10, "CLR": 15}`. Damage ledger: `{"BLK": 4564359.325307852, "SWP": 45581193.6449396, "SLC": 499862376.10731155, "NAM": 269547150.79192305, "DRN": 49156853.32103978, "CLR": 351051733.40122455, "DISCHARGE": 0}`. Renderer: Canvas.

| Function | File:line | Self ms | ms / measured frame | % sampled time |
|---|---|---|---|---|
| restore | (native/runtime) | 3346.735 | 0.92965 | 21.317 |
| updateSiegeSwarm | system-world.js?v=1:109 | 2641.604 | 0.73378 | 16.826 |
| drawImage | (native/runtime) | 2377.444 | 0.6604 | 15.143 |
| drawSwarm | index.html:123 | 898.508 | 0.24959 | 5.723 |
| closePath | (native/runtime) | 724.2 | 0.20117 | 4.613 |
| updateSpatialGrid | density.js?v=35:30 | 717.564 | 0.19932 | 4.571 |
| designDroneDamage | weapon-drn.js?v=1:5 | 625.156 | 0.17365 | 3.982 |
| update__base | index.html:90 | 588.944 | 0.1636 | 3.751 |
| resolveRocksBase | index.html:104 | 461.85 | 0.12829 | 2.942 |
| (idle) | (native/runtime) | 443.526 | 0.1232 | 2.825 |
| (program) | (native/runtime) | 185.005 | 0.05139 | 1.178 |
| ringDamage | ring.js?v=35:45 | 167.085 | 0.04641 | 1.064 |
| save | (native/runtime) | 120.113 | 0.03336 | 0.765 |
| segmentDistSq | index.html:154 | 117.148 | 0.03254 | 0.746 |
| settleSiegeDeaths | siege.js?v=35:89 | 114.473 | 0.0318 | 0.729 |

Sampled allocations:

| Function | File:line | Sampled bytes |
|---|---|---|
| updateSiegeSwarm | system-world.js?v=1:109 | 365723924 |
| designDroneDamage | weapon-drn.js?v=1:5 | 93328812 |
| ringDamage | ring.js?v=35:45 | 80371536 |
| resolveRocksBase | index.html:104 | 75462212 |
| hypot | (native/runtime) | 56404564 |
| next | (native/runtime) | 43974640 |
| update__base | index.html:90 | 42771984 |
| drawSwarm | index.html:123 | 16157716 |
| drawSiegeNAM | weapon-nam.js?v=1:32 | 10881396 |
| damageEnemy | system-combat.js?v=1:4 | 8914536 |
| drawDrone | weapon-drn.js?v=1:29 | 8817584 |
| convergenceDamage | convergence-enemies.js?v=35:20 | 8750640 |
| segmentDistSq | index.html:154 | 8404252 |
| processRingEffects | ring.js?v=35:53 | 4490608 |
| drawRocks | system-world.js?v=1:68 | 3595468 |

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
