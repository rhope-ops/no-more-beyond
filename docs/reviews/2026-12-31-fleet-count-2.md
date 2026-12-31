# Second Fleet Count (`RULES_2`) and Part A Test Repairs (2026-12-31)

## Part A: Three red tests before and after
- **`gun-list.test.mjs`:** Before: RED (`unexpected gun-list.js references: fleet-count.mjs, fleet-count.test.mjs`). Allowed the 4 fleet-count files by name; proved it still fails on an extra temp file (`_tmp_gun_probe.js`), removed temp file; after: **PASS (7/7, `THREE_DIR` set)**.
- **`intel.test.mjs`:** Before: RED (`2 of 16 pairs are old`). Ran `node previews/westerlund/intel-odds.mjs` and kept its generated `intel-odds.js`; after: **PASS (12/12)**.
- **`cooling.test.mjs`:** Before: RED (`jsn-A-ship1` 4 heat stops in 10 fights vs `<= 3` at `jsn.level[0] = 1.44`). Swept `jsn.level[0]`: `1.52` lowers `jsn-A-ship1` to `1` stop, but the next check (`asi-A-ship1`) then fails with `9` heat stops at `asi.level[0] = 1.84` (`asi` needs `>= 2.0` to drop to `1` stop, outside Part A.3's `jsn`-only scope). Per Part A.3, restored `jsn.level[0] = 1.44` and left `cooling.test.mjs` **RED**.

## Part E: `RULES_2` tables (354 matchups / 8,856 final fights on 4 cores in ~10.1 min < 15 min)

### Table 1: Steps ±1 ship (goal: 40–60% at step with slope; standard N=60, drawn N=40)
| Step | Standard (`std`) | Drawn `exu` | Drawn `jsn` | Drawn `gfd` | Drawn `nmb` |
|---|---|---|---|---|---|
| 1Cr vs 1/2/3 Fr | 53.3% (130s ch/kt) / **11.7%** (61s ch/hd) / 0% (37s) | 77.5%d18 / 0% / 0% | 2.5% / 0% / 0% | 95.0% / 0% / 0% | 25.0% / 0% / 0% |
| 1BC vs 2/3/4 Cr | 66.7%d40 (hd/hr) / **36.7% ±6.3%** (124s ch/ch) / 0% | 71.3%d23 / 30.0% / 0% | 75.0% / 15.0% / 0% | 100% / 50%d40 / 82.5% | 0% / 0% / 0% |
| 1DN vs 3/4/5 BC | 52.5%d57 (ch/hr) / **33.3% ±6.1%** (204s hd/kt) / 0% | 0% / 0% / 0% | 0% / 0% / 0% | 0% / 0% / 0% | 100% / 98.8% / 100% |

### Table 2: Lone Sovereign vs 1, 2, 3 fleets (crews 5/7/10, F & noF; std N=24, drawn N=20; goal: beat 1, beat 2 hurt, die to 3)
| Sovereign | vs 1 fleet (c5 / c7 / c10) | vs 2 fleets (c5 / c7 / c10) | vs 3 fleets (c5 / c7 / c10) |
|---|---|---|---|
| `std` Sov (F) | 50%d24 / 50%d24 / 50%d24 (1800s `ch/hr`, 100%hp, 3.6–4.8L) | 0% (357s `ch/hSB`) / 0% (221s) / 8.3% ±5.8% (153s `ch/cB`) | 0% / 0% / 0% (55–56s `ch/cB`, 3–3.5L) |
| `std` Sov (noF) | 50%d24 / 50%d24 / 50%d24 (1800s `ch/hr`, 100%hp, 3.5–4.6L) | 0% (432s) / 0% (310s) / 0% (185s, `ch/hSB`, 8.5–13.4L) | 0% / 0% / 0% (55–56s `ch/cB`, 3–3.3L) |
| `exu-P-ship5` (F) | 0% / 0% / 0% (479/284/95s `ch/cB`; noF c5: 0% 558s) | 0% / 0% / 0% (100–102s `kt/cB`, 0L) | 0% / 0% / 0% (94–96s `kt/cB`) |
| `nmb-P-role10` (F) | 50%d20 (20.4L) / **100%** (202s 53%hp) / **82.5%d7** (`ch/kt`) | 0% / 0% / 0% (58–59s `ch/cB`, 8–16L) | 0% / 0% / 0% (56–57s, 6–13L) |
| `jsn`/`gfd` (F, c5) | `jsn` 50%d20 (`ch/hr`, 2L); `gfd` 50%d20 (`ch/kt`, 10.6L) | `jsn` 0% (58s); `gfd` 0% (59s) | `jsn` 0% (66s); `gfd` 0% (60s) |

### Table 3: 3 fleets + Sovereign vs 3, 4, 5 fleets (std N=16, drawn N=12)
- `std`: vs 3 **100%** (195s, 100%hp, `cB/hSB`), vs 4 **100%** (809s, 98%hp, `cB/cB`), vs 5 **100%** (638s, 94%hp, `cB/cB`).
- Drawn: `exu` **100%** vs 3/4/5 (174/278/548s, 89/74/36%hp, `cB/cB`); `nmb` **100%** vs 3/4/5 (116/150/317s, 93/88/31%hp); `jsn` **100%** vs 3 (151s, 90%hp), **16.7% ±11.2%** vs 4 (262s, `sovSolo=0s`), **0%** vs 5 (189s).

### Table 4: Hit-and-run and kite vs lone Sovereign (std N=24, drawn N=20; what stops it?)
- **`kite` (1/3 reverse speed = 40–70 m/s < Sov 80 m/s):** **Speed stops `kite`!** Charging `std` Sov wipes `std 1f(kite)` **0.0%** in `777–786s` (`24/24L`, Sov `100%hp`) both F and noF.
- **`hitAndRun` (turn & run to 25 km at 120–210 m/s):** `std 1f(hitAndRun)` forces **50% draws (24/24, 1800s)** vs lone `std` Sov AND `Sov+Car` across `F`, `noF`, `noTorps`, `noMove`, and `hold` (high PD shreds 40 fighters; 17 km reach & 10 km torps cannot reach 25 km). On drawn `exu` (weaker PD), **fighters stop it**: `exu 1f(hitAndRun)` drops from 50% draw (`94%hp`) to **0.0%** wiped in `338s` (`24/24L`) vs `exu Sov+Car (F)` (`kite`: `0%` in `882s`).

### Table 5: Focus vs spread (1vMany N=40, fleets N=24, `hold vs hold`)
- **1vMany (`std`):** Focus beats Spread on `1BC vs 3Cr` (`42.5% -> 22.5%`) and `1DN vs 4BC` (`57.5% -> 7.5%`), but on `1Sov vs 1f` **Spread helps the Sovereign** (`S vs F` **68.8%**, `68%hp`, `19L` vs `F vs F` `50%d24`, `24%hp`, `15.6L`) due to low `8%` Sovereign spread penalty across 48 great guns.
- **Fleet vs Fleet:** Focus crushes Spread **100.0% vs 0.0%** on both `std` (`160s`, `83/0%hp`) and `exu` (`229s`, `29/0%hp`).

### Table 6: Ambush (attacker 3 km astern, 12 s sleep, 50% shield, +180° turret turn, 1.5× torp <=25 s; N=24–40)
- `std Cr(7t)` vs DN: c5 **57.5% ±7.9%** (23s), c7 **85.0% ±5.7%** (12s), c10 **100%** (6.8s). `std Cr(17t)` vs DN: **100%** all crews (`6.8–8.1s`, `100%hp`).
- `exu Cr(7t)` vs DN: c5 **36.7%** (23s), c7 **80.0%** (12s), c10 **100%** (6.8s). `exu Cr(17t)` vs DN: **100%** all crews (`6.8–8.4s`).
- `1 fleet` vs sleeping Sov: `std` c5 **91.7% ±3.9%** (4 draws), c7 **100%** (128s, `97%hp`), c10 **100%** (10.3s); `exu` vs `exu`/`nmb` Sov: **100%** all crews (`12–15s`).

### Table 7: Battle durations (goals: Fr 30s, Cr/BC 60s, DN 120s, 72v72 <= 300s)
- `std`: Fr `42.2s` (+12s), Cr `85.8s` (+26s), BC `115.1s` (+55s), DN `1761s` (`37/40` draws `ch/hr`; `hold vs hold` Table 5 `1DN vs 4BC` is `116.8s`), Sov `1800s` (draws), `72v72` **`429.6s`** (miss +130s).
- Drawn `72v72` all meet `<= 300s`: `exu` **`226.2s`**, `jsn` **`253.6s`**, `nmb` **`174.8s`** (`nmb` Fr `15.9s`, Cr `36.9s`, DN `138.1s`; `jsn` DN `147.8s`; `exu` BC `68.2s`; several drawn 1v1 mirrors kite to `1800s` draws).

### Table 8: 70-point fleet mixes (Fr 1, Cr 2, BC/Car 6, DN 24; 8 mixes, 28 std pairs N=16, 7 exu pairs N=16; goal 40–60%)
- **Std avg win vs 7 opponents (MISSED):** `FrigateSwarm(1C,64Fr)` **98.2%**, `CruiserSwarm(1C,32Cr)` **83.0%**, `MidLine` **61.2%**, `AllBC` **50.9%**, `Balanced` **45.1%**, `BCHeavy` **32.1%**, `DoubleDN` **29.5%**, `CarrierWing(1DN,5C,8Cr)` **0.0%**.
- **Drawn `exu` vs `Balanced`:** `Balanced` beats `DoubleDN` (`100%`), `FrigateSwarm` (`100%`), `MidLine` (`100%`), `CruiserSwarm` (`93.8%`), and loses `0%` to `BCHeavy`, `AllBC`, and `CarrierWing`.

### Table 9: All 122 drawn warships vs standard step (working turret barrels & PD delta vs Part C standard; N=12–20)
- **Too strong (beat step >= 40%; all 3 are fighter-launching carriers):** `exu-P-role7` DN (**100%**, `-23 bar / -3 pd`, 48f), `gfd-B-carrier1` BC (**72.5%**, `+7 bar / +4 pd`, 36f), `jsn-R-role7` BC (**65.0%**, `-2 bar / -3 pd`, 30f). Best non-carriers: `nmb-P-ship4` Cr (`35.0%`, `+0/-1`), `gfd-R-role5` Cr (`15.0%`, `+35/+1`), `gfd-R-role8` DN (`10.0%`, `+5/+0`).
- **Too weak across all 4 classes (non-carriers 0–35% vs standard step):**
  - **Cruisers (50 hulls, std 12 bar / 6 pd):** 0/50 >= 40%; median **`-8 bar / -4 pd`** (range `-12..+35` bar, `-6..+6` pd); surplus barrels on `gfd-R-role5` (`+35`), `gfd-B-ship2` (`+22`), `jsn-P-carrier1` (`+14`), `cng-O/R-role2` (`+12`), `gfd-A-ship2` (`+8`).
  - **Battlecruisers (14 hulls, std 14/8):** non-carriers <= 5%; median **`-12 bar / -4 pd`** (`-14..+14` bar, `-8..+4` pd); surplus barrels on `jsn-A-ship3` (`+14/+4`), `jsn-P-ship3` (`+10/+0`), `gfd-B-carrier1` (`+7/+4`), `jsn-R-role8` (`+6/+0`).
  - **Dreadnoughts (34 hulls, std 36/12):** non-carriers <= 10%; median **`-30 bar / -10 pd`** (`-36..+14` bar, `-12..+2` pd); surplus barrels on `gfd-B-ship3` (`+14/-5`), `spc-R-role7` (`+8/-7`), `gfd-R-role8` (`+5/+0`), `exu-P-ship3` (`+4/+0`).
  - **Sovereigns (24 hulls, std 48/36):** 0/24 > 0%; **every** drawn Sovereign lacks PD (`-36..-4`, median **`-24 pd`**); median **`-26 bar`**; surplus barrels on `nmb-P-role10` (`+58/-30`), `exu-P-role10` (`+56/-4`), `exu-P-ship4` (`+49/-12`), `gfd-R-role10` (`+45/-18`), `gfd-B-ship4` (`+32/-28`), `exu-P-ship5` (`+29/-12`).

## Missed goals (smallest 1-number changes; nothing tuned) & winning plan
- **Best plan & counter:** In fleet battles, **`chargeBig`** (charge + echelon + salvo + largest) won most decisively; in 1vMany/lone-Sov fights, **`hitRunBig`** forced draws by outrunning `80 m/s` Sovereigns to 25 km (stopped by `600 m/s` fighters when PD is low, e.g. `exu Sov+Car`, while `kite` is stopped by `1/3` reverse speed).
- **Table 1 (`1Cr vs 2Fr` = 11.7%):** Lower `SPINAL_GUNS[0].dmg` (`small` spinal) from `50` to `25` (also brings Table 8 `FrigateSwarm` down).
- **Table 2 (`std Sov vs 2f` = 0–8.3%):** Raise `Sovereign` `armor` from `14` to `20` (cuts `depth 10` torpedo hull pen from `36.4%` to `12.5%`).
- **Table 7 (`std 72v72` = 430s > 300s):** Raise `CREW.hitBase` from `0.40` to `0.55` (speeds up standard gun kills across all classes ~25%).
- **Table 8 (`FrigateSwarm` 98.2%, `CarrierWing` 0%):** Raise `POINTS.Frigate` from `1` to `2`.

## Review findings
- **Review 1:** Pending (to be run on this commit).

## Not run and not proved
- **Red (unrepaired per Part A.3):** `cooling.test.mjs:77` (`jsn-A-ship1` 4 heat stops at `1.44`, `asi-A-ship1` 9 heat stops at `1.84`).
- **Verified PASS (0 skipped, `THREE_DIR` set):** `fleet-count.test.mjs` (10/10, `14.9s` < `60s`), `gun-list.test.mjs` (7/7), `intel.test.mjs` (12/12), `strength.test.mjs` (10/10), `battle.test.mjs` (66/66), `tools/check.py --lint`, `scripts/check_content.py --all`.
