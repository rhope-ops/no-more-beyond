# T08 observed curves (unmodified main)

Source/runtime and controller limits: [evidence report](T08-evidence.md). Final healed-first has seeds 11/29/47; healed-loot is the targeted seed 29 regression case. All are diagnostic healing runs, not natural survival. Preliminary 15-run source data is retained under T08/preliminary; its factory-stage family and birth-HP fields are withdrawn. Natural runs are censored at death. Healed runs are conditional diagnostics, not survival or typical income. No candidate change was simulated.

Families: IDs: 0 Shiver, 1 Scythe, 2 Rampart, 3 legacy Watcher, 4 Lancer, 5 Vector, 6 Hierarch, 7 Torrent. Counts below are sums across the available seeds in that cohort; Full runs states the denominator. Final-family observation includes caller-side swarm reconfiguration and reconciles births/deaths/live per family. Pooled births/s divides the summed births by the sum of observed full-window durations. Level/alive use median[min,max]. Partial death windows remain in raw JSON; they do not masquerade as full 30 s windows.

## healed-first

| Seed | End clock/state | Level/kills | First Torrent / volley (count) | NVN deposit / collected / spent | Peak alive/hostile | Budget ticks |
|---|---|---|---|---|---|---|
| 11 | 180.00 / play | 10 / 2414 | 84.12 / 87.70 (3) | 2554.52 / 450.00 / 450.00 | 25102 / 1800 | 80 |
| 29 | 180.00 / play | 10 / 2461 | 87.30 / 92.32 (118) | 2622.19 / 420.00 / 420.00 | 26981 / 1800 | 4 |
| 47 | 180.00 / play | 12 / 4884 | 84.37 / 87.70 (62) | 5239.11 / 540.00 / 540.00 | 21967 / 1800 | 97 |

| Window s | Full runs | Births/s | Shiver | Scythe | Rampart | Watcher | Lancer | Vector | Hierarch | Torrent | Torrent share | Level med[min,max] | Alive med[min,max] | SpawnHP/s | DealtDPS | EXP dropped/collected |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0–30 | 3 | 0.60 | 49 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00% | 1[1,1] | 0[0,0] | 33.5 | 33.5 | 3.26/0.00 |
| 30–60 | 3 | 4.88 | 370 | 56 | 9 | 0 | 1 | 2 | 1 | 0 | 0.00% | 1[1,1] | 132[93,150] | 523.2 | 48.7 | 7.26/0.00 |
| 60–90 | 3 | 24.33 | 706 | 201 | 294 | 0 | 251 | 276 | 313 | 149 | 6.80% | 2[2,2] | 769[763,920] | 6895.0 | 219.7 | 14.46/2.76 |
| 90–120 | 3 | 65.49 | 2136 | 1435 | 81 | 0 | 308 | 1159 | 255 | 520 | 8.82% | 4[2,5] | 2655[2520,2782] | 17650.6 | 833.0 | 40.40/13.19 |
| 120–150 | 3 | 352.24 | 11782 | 5266 | 0 | 0 | 2679 | 7280 | 2690 | 2005 | 6.32% | 9[7,9] | 11511[11171,13144] | 142437.7 | 10883.3 | 316.91/299.51 |
| 150–180 | 3 | 483.67 | 15614 | 6863 | 0 | 0 | 3967 | 10637 | 3831 | 2618 | 6.01% | 10[10,12] | 25102[21967,26981] | 268376.2 | 22382.5 | 709.46/702.61 |

EXP columns are cumulative per-run means at the window end. Spawn HP is measured at birth, so it does not include subsequent regeneration/linked gains. Budget ticks mean at least one population/projectile limit was reached; do not assume unconstrained hostile pressure in those runs.

| Drop probability candidate | Ordinary-only gross NVN, at each observed all-kill count treated hypothetically as ordinary | Gross SLC-equivalent casts |
|---|---|---|
| 0.25 | 301.75 / 307.62 / 610.50 | 10 / 10 / 20 |
| 0.5 | 603.50 / 615.25 / 1221.00 | 20 / 20 / 40 |
| 0.75 | 905.25 / 922.88 / 1831.50 | 30 / 30 / 61 |

This last table is sensitivity arithmetic, **not** an implemented economy or typical-player budget: all kills are hypothetically treated as ordinary, starting fuel is excluded, and collection/decay/full-pool losses plus elite/external/NAM rules are omitted. Healing can enable kills after the natural run already died.

## healed-loot

| Seed | End clock/state | Level/kills | First Torrent / volley (count) | NVN deposit / collected / spent | Peak alive/hostile | Budget ticks |
|---|---|---|---|---|---|---|
| 29 | 180.00 / play | 22 / 44430 | 65.60 / 67.42 (32) | 75171.34 / 1080.00 / 1080.00 | 5400 / 609 | 0 |

| Window s | Full runs | Births/s | Shiver | Scythe | Rampart | Watcher | Lancer | Vector | Hierarch | Torrent | Torrent share | Level med[min,max] | Alive med[min,max] | SpawnHP/s | DealtDPS | EXP dropped/collected |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0–30 | 1 | 8.53 | 221 | 35 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00% | 5[5,5] | 32[32,32] | 604.2 | 519.8 | 42.05/42.05 |
| 30–60 | 1 | 55.50 | 1346 | 108 | 62 | 0 | 28 | 121 | 0 | 0 | 0.00% | 9[9,9] | 374[374,374] | 6501.6 | 4637.6 | 314.95/314.95 |
| 60–90 | 1 | 168.00 | 2268 | 860 | 194 | 0 | 36 | 1650 | 0 | 32 | 0.63% | 13[13,13] | 966[966,966] | 26381.9 | 20989.8 | 1342.06/1342.06 |
| 90–120 | 1 | 340.43 | 5520 | 1215 | 85 | 0 | 72 | 3321 | 0 | 0 | 0.00% | 16[16,16] | 1681[1681,1681] | 73760.8 | 65122.0 | 3753.79/3753.79 |
| 120–150 | 1 | 462.73 | 7842 | 1838 | 69 | 0 | 36 | 4066 | 0 | 31 | 0.22% | 19[19,19] | 2758[2758,2758] | 178741.6 | 133849.0 | 7097.15/7097.15 |
| 150–180 | 1 | 548.13 | 7351 | 4176 | 5 | 0 | 30 | 4849 | 33 | 0 | 0.00% | 22[22,22] | 3070[3070,3070] | 429315.4 | 409786.7 | 12386.29/12386.29 |

EXP columns are cumulative per-run means at the window end. Spawn HP is measured at birth, so it does not include subsequent regeneration/linked gains. Budget ticks mean at least one population/projectile limit was reached; do not assume unconstrained hostile pressure in those runs.

| Drop probability candidate | Ordinary-only gross NVN, at each observed all-kill count treated hypothetically as ordinary | Gross SLC-equivalent casts |
|---|---|---|
| 0.25 | 5553.75 | 185 |
| 0.5 | 11107.50 | 370 |
| 0.75 | 16661.25 | 555 |

This last table is sensitivity arithmetic, **not** an implemented economy or typical-player budget: all kills are hypothetically treated as ordinary, starting fuel is excluded, and collection/decay/full-pool losses plus elite/external/NAM rules are omitted. Healing can enable kills after the natural run already died.

