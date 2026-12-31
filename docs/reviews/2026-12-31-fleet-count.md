# Fleet Count and Class-0 Strength Repair (2026-12-31)

## Part A: Strength table repair (`previews/westerlund/strength.js`)
- `STRENGTH.asi.level[0]`: `3.24 -> 1.84` (1 `asi` vs 2 `exu`, size 0: `100%` [N=60] -> `57%` [N=100]; `nmb` vs `asi` size 0 in `strength.test.mjs`: `31% -> 100%`).
- `STRENGTH.jsn.level[0]`: `2.65 -> 1.44` (2 `jsn` vs 3 `exu`, size 0: `100%` [N=60] -> `47%` [N=100]; `nmb` vs `jsn` size 0: `65% -> 100%`).
- Stored table broken by Part A (unrepaired per brief): `intel.test.mjs:10` (`intel-odds.js` has 2 of 16 pairs old; needs `node intel-odds.mjs`). `cooling.test.mjs:77` also reports `jsn-A-ship1` 4 heat stops in 10 fights (limit `<= 3`) at its lower `level[0] = 1.44`; `one-battle.test.mjs`, `research.test.mjs`, and `intel-answer.test.mjs` still pass.

## Part C: Fleet count tables (`fleet-count.mjs`, 206 matchups / 10,780 fights on 4 cores in 382.0 s)
**Typical warships & Table 3 substitutions (24-ship fleet = 1 DN, 2 BC, 1 Carrier, 8 Cr, 12 Fr + fighters):** Mainline armed hulls with non-blind primary weapons (avoiding buried spines on `exu-P-ship1/2/4`; `exu-P-ship3` kept as Union DN for its 19 twin rails; Sovereigns match `docs/westerlund/ships.md`). Union lacks armed hulls in 251–500 m (Frigate) and 801–1300 m (BC), so Union slots use `exu-P-role3` [Frigate], `exu-P-role8` [BC], and `exu-P-role7` [BC Carrier, +48f]. Other missing slots fall back to Union: `nmb` (Carrier), `spc` (BC), `uic` (BC, Carrier, Ftr), `asi` (Fr, Carrier), `xft` (Fr, BC, Carrier, Ftr).

### Table 1: 1v1 by class (N=60, max SE ±6.5%; selected vs `exu` + mirrors)
| Class | Mirror (`exu` / `nmb` / `jsn`) | `nmb` vs `exu` | `jsn` vs `exu` | `gfd` vs `exu` | `mma` / `cng` / `asi` vs `exu` |
|---|---|---|---|---|---|
| Fighter | 46.7% (36s) / 54.2% (10s) / 46.7% (72s) | 96.7% 13s (72/2%hp) | 17.5% 46s (7/47%hp) | 0.0% 50s (0/100%) | 0.0% / 0.0% / 20.8% (`spc` 13.3%) |
| Corvette | 37.5% (34s) / 47.5% (2s) / 55.8% (21s) | 100.0% 2s (100/0%) | 95.0% 24s (59/1%) | 47.5% 34s (9/25%) | 0.0% / 55.8% / 55.0% (`spc` 95.8%, `xft` 1.7%) |
| Frigate | — / 51.7% (27s) / 46.7% (29s) | (`exu` has no 251–500 m hull) | — | — | — |
| Cruiser | 53.3% (64s) / 54.2% (43s) / 45.8% (50s) | 100.0% 44s (100/0%) | 1.7% 51s (0/84%) | 65.8% 62s (24/16%) | 68.3% / 100.0% / 61.7% (`spc` 0.8%, `xft` 0%) |
| BC | — / 48.3% (290s) / 50.0% (39s) | (`exu` has no 801–1300 m hull) | — | — | — |
| Dreadnought | 50.0% (150s) / 50.0% (73s) / 45.0% (132s) | 100.0% 73s (100/0%) | 0.0% 106s (0/100%) | 0.0% 150s (0/52%) | 0.0% / 0.0% / 0.0% (`spc` 0%, `xft` 0%) |
| Sovereign | 50.0% (603s) / 50.0% (65s) / 50.0% (258s) | 100.0% 65s (100/0%) | 100.0% 258s (79/0%) | 100.0% 156s (100/0%) | 100.0% / 0.0% / 0.0% (`spc` 100%, `xft` 100%) |

### Table 2: Steps of `docs/westerlund/ships.md` (N=100, goal 40–60%)
| Step | `exu` | `jsn` | `gfd` | `nmb` | `mma` | `cng` |
|---|---|---|---|---|---|---|
| 1 Cr vs 2 Fr | 100.0% ±0.0% 60s 97/0%hp 0/2L | 0.0% ±0.0% 30s 0/86% 1/0L | 5.0% ±2.2% 43s 2/50% 0.9/0.7L | 94.0% ±2.4% 38s 67/1% 0.1/1.9L | 85.5% ±3.5% 55s 25/5% 0.2/1.9L | 100.0% ±0.0% 149s 100/0% 0/2L |
| 1 BC vs 3 Cr | 87.5% ±3.3% 97s 64/7%hp 0.1/2.7L | 77.0% ±4.2% 64s 67/15% 0.2/2.5L | 100.0% ±0.0% 57s 100/0% 0/3L | 0.0% ±0.0% 56s 0/100% 1/0L | 0.0% ±0.0% 110s 0/66% 1/0.1L | 0.0% ±0.0% 110s 0/100% 1/0L |
| 1 DN vs 4 BC | 0.0% ±0.0% 72s 0/80%hp 1/0L | 0.0% ±0.0% 13s 0/100% 1/0L | 0.0% ±0.0% 62s 0/100% 1/0L | 100.0% ±0.0% 88s 99/0% 0/4L | 17.0% ±3.8% 284s 1/35% 0.8/1.7L | 50.0% ±5.0% 1800s 86/90% 0/0L (draw) |

### Table 4: Each Sovereign alone vs 1, 2, 3, 4 Union fleets (N=40; goal: beat 1, mostly beat 2 badly hurt, die to 3)
| Sovereign | vs 1 `exu` fleet | vs 2 `exu` fleets | vs 3 `exu` fleets | vs 4 `exu` fleets |
|---|---|---|---|---|
| `nmb-P-role10` | **100.0% ±0.0%** 102s 99/0%hp 0/24L | 0.0% ±0.0% 85s 0/78% 1/37.1L | 0.0% 77s 0/91% 1/36.4L | 0.0% 75s 0/94% 1/36.9L |
| `exu-P-ship5` | 0.0% ±0.0% 86s 0/96%hp 1/6.1L | 0.0% 84s 0/98% 1/6.2L | 0.0% 83s 0/98% 1/8.8L | 0.0% 82s 0/99% 1/7.3L |
| `jsn-A-ship4` | 0.0% ±0.0% 86s 0/95%hp 1/4.0L | 0.0% 84s 0/98% 1/4.4L | 0.0% 83s 0/99% 1/3.5L | 0.0% 82s 0/99% 1/3.3L |
| `gfd-A-ship4` | 0.0% ±0.0% 81s 0/96%hp 1/6.3L | 0.0% 80s 0/98% 1/6.0L | 0.0% 79s 0/99% 1/5.6L | 0.0% 76s 0/99% 1/5.8L |
| `spc`/`mma`/`cng`/`asi`/`xft` | all 0.0% 79–109s (0.1–5.2L) | all 0.0% 76–103s (0.1–5.4L) | all 0.0% 65–102s (0.1–5.7L) | all 0.0% 62–102s (0.1–5.5L) |

### Table 5: 3 fleets + Sovereign vs 3 fleets (N=20, goal > 50%; `sovSolo` = survival after escorts die)
- `exu` 100.0% (186s, 48/0%hp, 67.9/72L); `jsn` 95.0% ±4.9% (307s, 40/0.4%, 66.0/71.8L, `sovSolo=0.0s` 1/20); `gfd` 100.0% (147s, 64/0%, 65.4/72L); `nmb` 100.0% (176s, 64/0%, 65.7/72L); `spc` 100.0% (351s, 53/0%, 62.3/72L); `mma` 100.0% (233s, 66/0%, 61.1/72L); `asi` 100.0% (433s, 56/0%, 49.8/72L); `xft` 100.0% (284s, 48/0%, 64.5/72L); `cng` 50.0% ±11.2% (1800s timeout, 71/0%hp, 5.6/72L — enemy warships all dead, 252 enemy fighters linger). In 8/9 factions the Sovereign never lost all escorts first (`sovSolo` triggered only 1/20 on `jsn` where Sov died before escorts).

### Table 6: Tactical toggles on 1v1 fleets (N=40, max SE ±7.9%)
| Matchup | Base (focus, F+T) | No fighters | No torpedoes | A=focus vs B=spread | Both spread |
|---|---|---|---|---|---|
| `exu` vs `exu` | 52.5% 284s (5/3%hp, 23.6/23.6L) | 55.0% 194s (23/16%) | 50.0% 243s (3/3%) | **100.0%** 196s (74/0%, 19/24L) | 62.5% 370s (19/11%) |
| `jsn` vs `exu` | 0.0% 103s (0/79%, 24/16.4L) | 2.5% 130s (0/70%) | 0.0% 107s (0/82%) | **100.0%** 220s (55/0%, 20/24L) | 2.5% 275s (0/55%) |
| `gfd` vs `exu` | 5.0% 131s (0/53%, 23.9/22L) | **100.0%** 141s (51/0%) | 27.5% 253s (6/3%) | **100.0%** 174s (67/0%, 20/24L) | 50.0% 427s (9/15%) |
| `nmb` vs `exu` | 100.0% 115s (44/0%, 21/24L) | 100.0% 113s (62/0%) | 97.5% 128s (20/0%) | 100.0% 157s (76/0%, 15.9/24L) | 100.0% 293s (55/0%) |
| `exu`+Sov vs `exu` | 100.0% 139s (71/0%, 22/24L) | 100.0% 146s (75/0%) | 100.0% 141s (66/0%) | 100.0% 198s (89/0%, 18.4/24L) | 100.0% 229s (86/0%) |

### Table 7: Sensitivity of Tables 2 (N=60) and 4 (N=30, vs 2 `exu` fleets)
- **T2 `jsn` 1BC vs 3Cr:** base `83.3%` -> `speed x0.5` `100.0%`, `speed x2` `63.3%`, `start 8km` `45.0%`, `start 25km` `93.3%`, `noMove` `100.0%`. (`nmb` 1Cr vs 2Fr: `98.3%` -> `81.7%` at 8km; other T2 cells stay 0% or 100%).
- **T4 `nmb-P-role10` vs 2 `exu`:** base `0.0%` (86s, 37.8L) -> **`speed x0.5` `100.0%`** (208s, 50%hp, 48L), **`start 25km` `66.7%`** (204s, 22%hp, 44.6L), `speed x2` `0.0%` (44s), `start 8km` `0.0%` (32s), `noMove` `50.0%` (1800s draw, 24/4%hp, 0/36L). Other 3 Sovereigns stay `0.0%` across all 6 variants.

## Missed goals, single-number proposals (none tuned), and biggest drivers
- **Table 4 missed (8/9 Sovereigns lose to 1 Union fleet; `nmb-P-role10` beats 1 at 99%hp but dies to 2 at 85s):** 1 Union fleet carries `219` torpedoes (`197,100` armor-ignoring damage arriving at `t ~ 80s`, vs `36,400` Sovereign HP+shield). Read-only check with `noTorps` flips `exu`/`jsn`/`gfd` to `100%` vs 1 fleet (`44/18/59%` hp) and `nmb-P-role10` to exact goal (`1f: 100% [99%hp]`, `2f: 100% [56%hp]`, `3f: 0%`). **Smallest 1-number change:** lower `TORPEDO.dmg` from `900` to `150` (or raise `TORPEDO.cellsPerTorp` from `8` to `32`).
- **Table 2 missed (only `cng` DN vs 4BC hits 50%, via 1800s draw):** Hull gun-count spread across models dominates class HP ratios (e.g. `jsn-P-ship3` BC has 28 guns vs `jsn-B-ship3` DN's 9 guns -> DN loses 0%; `nmb-P-ship3` DN beats 4 `nmb-P-role8` 100%; `exu` DN loses 0% to 4 torpedo-heavy BCs). **Smallest 1-number change:** raise `Dreadnought` `hp` from `6500` to `11000` (after lowering `TORPEDO.dmg`) so DN survives 4 BCs across torpedo factions.
- **What moved results most:** (1) **Torpedoes** (decided Table 4 completely at `t ~ 80s`), (2) **Focus vs Spread** (`A=focus` vs `B=spread` swung every matchup to `100%`, including `jsn`/`gfd` vs `exu` from `0–5%` to `100%`), (3) **Fighters** (`gfd` vs `exu` jumped `5% -> 100%` without fighters), (4) **Closing time** (halving speed or starting at 25 km gave `nmb-P-role10` time to wipe 2 fleets before 5 km torpedo launch).

## Review findings
- **Review 1:** Pending (to be run on this commit).

## Not run and not proved
- **Proof 7 partial red (outside allowed files; unrepaired per brief):** `gun-list.test.mjs:34` fails because its hardcoded allowlist `['gun-list.js', 'gun-list.mjs', 'gun-list.test.mjs']` flags `fleet-count.mjs` and `fleet-count.test.mjs` (the new tools that read `gun-list.js`; `fleet-fight.js` does not reference it); `cooling.test.mjs:77` fails on `jsn-A-ship1` (`4` heat stops in 10 fights vs `<= 3` limit) after Part A lowered `jsn.level[0]` from `2.65` to `1.44`; `intel.test.mjs:10` fails (`intel-odds.js` 2/16 pairs old after Part A).
- **Passed on this commit (`THREE_DIR` set, 0 skipped):** `fleet-count.test.mjs` (8/8, `17.5s` < `60s`), `strength.test.mjs` (10/10), `battle.test.mjs` (66/66), `tools/check.py --lint`, `scripts/check_content.py --all`; `fleet-count.mjs` all 7 tables (`382.0s` < `600s` on 4 cores).
