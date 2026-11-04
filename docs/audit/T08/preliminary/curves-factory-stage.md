**WITHDRAWN FAMILY/HP TABLES: factory-stage observation missed caller-side swarm reconfiguration. Retained as investigation history; use final T08-curves.md. Progression/ledgers and independent volley observer were unaffected.**

# T08 observed curves (unmodified main)

Source/runtime and controller limits: [evidence report](T08-evidence.md). Each source has three seeds11/29/47. Natural runs are censored at death. Healed runs are conditional diagnostics, not survival or typical income. No candidate change was simulated.

Families: ids0 Shiver,1 Scythe,2 Rampart,3 legacy Watcher,4 Lancer,5 Vector,6 Hierarch,7 Torrent. Counts below are sums across the three seeds, not per-run counts. Pooled births/s divides the summed births by the sum of observed full-window durations. Level/alive use median[min,max]. Partial death windows remain in raw JSON; they do not masquerade as full30 s windows.

## natural-first

| Seed | End clock/state | Level/kills | First Torrent / volley (count) | NVN deposit / collected / spent | Peak alive/hostile | Budget ticks |
|---|---|---|---|---|---|---|
| 11 | 126.58 / end | 4 / 187 | 84.12 / 87.70 (3) | 184.62 / 62.02 / 150.00 | 3300 / 1800 | 1 |
| 29 | 107.18 / end | 2 / 170 | 87.30 / 92.32 (118) | 168.52 / 11.09 / 90.00 | 1911 / 792 | 0 |
| 47 | 104.30 / end | 3 / 107 | 84.37 / 87.70 (62) | 104.34 / 20.00 / 90.00 | 1476 / 658 | 0 |

| Window s | Full runs | Births/s | Shiver | Scythe | Rampart | Watcher | Lancer | Vector | Hierarch | Torrent | Torrent share | Level med[min,max] | Alive med[min,max] | SpawnHP/s | DealtDPS | EXP dropped/collected |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0–30 | 3 | 0.60 | 49 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00% | 1[1,1] | 0[0,0] | 33.5 | 33.5 | 3.26/0.00 |
| 30–60 | 3 | 4.88 | 402 | 24 | 9 | 0 | 1 | 2 | 1 | 0 | 0.00% | 1[1,1] | 132[93,150] | 536.9 | 48.7 | 7.26/0.00 |
| 60–90 | 3 | 24.33 | 724 | 195 | 297 | 0 | 241 | 277 | 307 | 149 | 6.80% | 2[2,2] | 769[763,920] | 6897.9 | 219.7 | 14.46/2.76 |
| 90–120 | 1 | 62.30 | 620 | 506 | 0 | 0 | 0 | 636 | 107 | 0 | 0.00% | 4[4,4] | 2520[2520,2520] | 12359.2 | 803.1 | 36.67/12.52 |

EXP columns are cumulative per-run means at the window end. Spawn HP is measured at birth, so it does not include subsequent regeneration/linked gains. Budget ticks mean at least one population/projectile limit was reached; do not assume unconstrained hostile pressure in those runs.

## healed-first

| Seed | End clock/state | Level/kills | First Torrent / volley (count) | NVN deposit / collected / spent | Peak alive/hostile | Budget ticks |
|---|---|---|---|---|---|---|
| 11 | 180.00 / play | 10 / 2414 | 84.12 / 87.70 (3) | 2554.52 / 450.00 / 450.00 | 25102 / 1800 | 80 |
| 29 | 180.00 / play | 10 / 2461 | 87.30 / 92.32 (118) | 2622.19 / 420.00 / 420.00 | 26981 / 1800 | 4 |
| 47 | 180.00 / play | 12 / 4884 | 84.37 / 87.70 (62) | 5239.11 / 540.00 / 540.00 | 21967 / 1800 | 97 |

| Window s | Full runs | Births/s | Shiver | Scythe | Rampart | Watcher | Lancer | Vector | Hierarch | Torrent | Torrent share | Level med[min,max] | Alive med[min,max] | SpawnHP/s | DealtDPS | EXP dropped/collected |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0–30 | 3 | 0.60 | 49 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00% | 1[1,1] | 0[0,0] | 33.5 | 33.5 | 3.26/0.00 |
| 30–60 | 3 | 4.88 | 402 | 24 | 9 | 0 | 1 | 2 | 1 | 0 | 0.00% | 1[1,1] | 132[93,150] | 536.9 | 48.7 | 7.26/0.00 |
| 60–90 | 3 | 24.33 | 724 | 195 | 297 | 0 | 241 | 277 | 307 | 149 | 6.80% | 2[2,2] | 769[763,920] | 6897.9 | 219.7 | 14.46/2.76 |
| 90–120 | 3 | 65.49 | 2151 | 1427 | 81 | 0 | 312 | 1162 | 239 | 522 | 8.86% | 4[2,5] | 2655[2520,2782] | 17645.6 | 833.0 | 40.40/13.19 |
| 120–150 | 3 | 352.24 | 11826 | 5262 | 0 | 0 | 2674 | 7318 | 2644 | 1978 | 6.24% | 9[7,9] | 11511[11171,13144] | 141969.0 | 10883.3 | 316.91/299.51 |
| 150–180 | 3 | 483.67 | 15675 | 6781 | 0 | 0 | 3923 | 10680 | 3843 | 2628 | 6.04% | 10[10,12] | 25102[21967,26981] | 268708.6 | 22382.5 | 709.46/702.61 |

EXP columns are cumulative per-run means at the window end. Spawn HP is measured at birth, so it does not include subsequent regeneration/linked gains. Budget ticks mean at least one population/projectile limit was reached; do not assume unconstrained hostile pressure in those runs.

| Drop probability candidate | Ordinary-only gross NVN, at each observed all-kill count treated hypothetically as ordinary | Gross SLC-equivalent casts |
|---|---|---|
| 0.25 | 301.75 / 307.62 / 610.50 | 10 / 10 / 20 |
| 0.5 | 603.50 / 615.25 / 1221.00 | 20 / 20 / 40 |
| 0.75 | 905.25 / 922.88 / 1831.50 | 30 / 30 / 61 |

This last table is sensitivity arithmetic, **not** an implemented economy or typical-player budget: all kills are hypothetically treated as ordinary, starting fuel is excluded, and collection/decay/full-pool losses plus elite/external/NAM rules are omitted. Healing can enable kills after the natural run already died.

## healed-focused

| Seed | End clock/state | Level/kills | First Torrent / volley (count) | NVN deposit / collected / spent | Peak alive/hostile | Budget ticks |
|---|---|---|---|---|---|---|
| 11 | 180.00 / play | 10 / 2414 | 84.12 / 87.70 (3) | 2554.52 / 450.00 / 450.00 | 25102 / 1800 | 80 |
| 29 | 180.00 / play | 8 / 1408 | 87.30 / 92.32 (118) | 1494.88 / 390.00 / 390.00 | 28110 / 1800 | 10 |
| 47 | 180.00 / play | 12 / 4614 | 84.37 / 87.70 (62) | 5590.80 / 540.00 / 540.00 | 23625 / 1800 | 34 |

| Window s | Full runs | Births/s | Shiver | Scythe | Rampart | Watcher | Lancer | Vector | Hierarch | Torrent | Torrent share | Level med[min,max] | Alive med[min,max] | SpawnHP/s | DealtDPS | EXP dropped/collected |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0–30 | 3 | 0.60 | 49 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0.00% | 1[1,1] | 0[0,0] | 33.5 | 33.5 | 3.26/0.00 |
| 30–60 | 3 | 4.88 | 402 | 24 | 9 | 0 | 1 | 2 | 1 | 0 | 0.00% | 1[1,1] | 132[93,150] | 536.9 | 48.7 | 7.26/0.00 |
| 60–90 | 3 | 24.33 | 724 | 195 | 297 | 0 | 241 | 277 | 307 | 149 | 6.80% | 2[2,2] | 769[763,920] | 6897.9 | 219.7 | 14.46/2.76 |
| 90–120 | 3 | 65.49 | 2151 | 1430 | 81 | 0 | 312 | 1165 | 233 | 522 | 8.86% | 4[2,5] | 2650[2520,2782] | 17627.1 | 843.2 | 40.74/13.60 |
| 120–150 | 3 | 354.94 | 14593 | 4095 | 0 | 0 | 1368 | 6102 | 3760 | 2027 | 6.35% | 9[7,10] | 11511[11267,13311] | 148567.0 | 11148.9 | 322.17/300.82 |
| 150–180 | 3 | 497.23 | 20128 | 5906 | 0 | 0 | 1196 | 9714 | 5231 | 2576 | 5.76% | 10[8,12] | 25102[23625,28110] | 288277.1 | 19296.2 | 634.00/612.23 |

EXP columns are cumulative per-run means at the window end. Spawn HP is measured at birth, so it does not include subsequent regeneration/linked gains. Budget ticks mean at least one population/projectile limit was reached; do not assume unconstrained hostile pressure in those runs.

| Drop probability candidate | Ordinary-only gross NVN, at each observed all-kill count treated hypothetically as ordinary | Gross SLC-equivalent casts |
|---|---|---|
| 0.25 | 301.75 / 176.00 / 576.75 | 10 / 5 / 19 |
| 0.5 | 603.50 / 352.00 / 1153.50 | 20 / 11 / 38 |
| 0.75 | 905.25 / 528.00 / 1730.25 | 30 / 17 / 57 |

This last table is sensitivity arithmetic, **not** an implemented economy or typical-player budget: all kills are hypothetically treated as ordinary, starting fuel is excluded, and collection/decay/full-pool losses plus elite/external/NAM rules are omitted. Healing can enable kills after the natural run already died.

## natural-loot

| Seed | End clock/state | Level/kills | First Torrent / volley (count) | NVN deposit / collected / spent | Peak alive/hostile | Budget ticks |
|---|---|---|---|---|---|---|
| 11 | 12.52 / end | 3 / 30 | none / none | 29.02 / 29.02 / 60.00 | 12 / 0 | 0 |
| 29 | 10.23 / end | 3 / 27 | none / none | 26.33 / 26.33 / 60.00 | 13 / 0 | 0 |
| 47 | 11.83 / end | 3 / 36 | none / none | 35.27 / 35.27 / 60.00 | 13 / 0 | 0 |

| Window s | Full runs | Births/s | Shiver | Scythe | Rampart | Watcher | Lancer | Vector | Hierarch | Torrent | Torrent share | Level med[min,max] | Alive med[min,max] | SpawnHP/s | DealtDPS | EXP dropped/collected |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|

EXP columns are cumulative per-run means at the window end. Spawn HP is measured at birth, so it does not include subsequent regeneration/linked gains. Budget ticks mean at least one population/projectile limit was reached; do not assume unconstrained hostile pressure in those runs.

## healed-loot

| Seed | End clock/state | Level/kills | First Torrent / volley (count) | NVN deposit / collected / spent | Peak alive/hostile | Budget ticks |
|---|---|---|---|---|---|---|
| 11 | 180.00 / play | 14 / 7823 | 65.08 / 67.92 (98) | 8606.25 / 1080.00 / 1080.00 | 37126 / 1800 | 28 |
| 29 | 180.00 / play | 22 / 44430 | none / 67.42 (32) | 75171.34 / 1080.00 / 1080.00 | 5400 / 609 | 0 |
| 47 | 180.00 / play | 20 / 33452 | 65.08 / 67.37 (34) | 38349.41 / 1140.00 / 1140.00 | 15270 / 1799 | 0 |

| Window s | Full runs | Births/s | Shiver | Scythe | Rampart | Watcher | Lancer | Vector | Hierarch | Torrent | Torrent share | Level med[min,max] | Alive med[min,max] | SpawnHP/s | DealtDPS | EXP dropped/collected |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 0–30 | 3 | 8.62 | 711 | 44 | 0 | 0 | 21 | 0 | 0 | 0 | 0.00% | 5[5,6] | 32[24,37] | 633.1 | 531.8 | 43.26/43.26 |
| 30–60 | 3 | 54.22 | 4331 | 201 | 101 | 0 | 68 | 179 | 0 | 0 | 0.00% | 9[9,9] | 368[352,374] | 6207.7 | 4536.4 | 315.62/315.62 |
| 60–90 | 3 | 161.42 | 6178 | 2525 | 466 | 0 | 791 | 2508 | 0 | 2060 | 14.18% | 12[11,13] | 1675[966,3364] | 36650.5 | 15801.2 | 1061.44/1061.44 |
| 90–120 | 3 | 332.30 | 14343 | 4472 | 121 | 0 | 1152 | 4526 | 952 | 4341 | 14.51% | 15[12,16] | 4142[1681,11877] | 108005.1 | 41846.1 | 2578.43/2578.43 |
| 120–150 | 3 | 451.32 | 19401 | 5876 | 74 | 0 | 1809 | 5418 | 1763 | 6278 | 15.46% | 18[12,19] | 8920[2758,24325] | 229328.8 | 75205.7 | 4478.20/4478.20 |
| 150–180 | 3 | 532.29 | 20433 | 8412 | 11 | 0 | 2396 | 6959 | 2485 | 7210 | 15.05% | 20[14,22] | 13266[3070,36575] | 421590.8 | 205186.0 | 7543.10/7543.10 |

EXP columns are cumulative per-run means at the window end. Spawn HP is measured at birth, so it does not include subsequent regeneration/linked gains. Budget ticks mean at least one population/projectile limit was reached; do not assume unconstrained hostile pressure in those runs.

| Drop probability candidate | Ordinary-only gross NVN, at each observed all-kill count treated hypothetically as ordinary | Gross SLC-equivalent casts |
|---|---|---|
| 0.25 | 977.88 / 5553.75 / 4181.50 | 32 / 185 / 139 |
| 0.5 | 1955.75 / 11107.50 / 8363.00 | 65 / 370 / 278 |
| 0.75 | 2933.62 / 16661.25 / 12544.50 | 97 / 555 / 418 |

This last table is sensitivity arithmetic, **not** an implemented economy or typical-player budget: all kills are hypothetically treated as ordinary, starting fuel is excluded, and collection/decay/full-pool losses plus elite/external/NAM rules are omitted. Healing can enable kills after the natural run already died.

