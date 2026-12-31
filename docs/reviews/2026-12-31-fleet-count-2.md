# Second Fleet Count (`RULES_2`) and Part A Test Repairs (2026-12-31)

## Part A: Three red tests before and after
- **`gun-list.test.mjs`:** Before: RED (`unexpected gun-list.js references: fleet-count.mjs, fleet-count.test.mjs`). Allowed the 4 fleet-count files by name; proved it still fails on an extra temp file (`_tmp_gun_probe.js`), removed temp file; after: **PASS (7/7, `THREE_DIR` set)**.
- **`intel.test.mjs`:** Before: RED (`2 of 16 pairs are old`). Ran `node previews/westerlund/intel-odds.mjs` and kept its generated `intel-odds.js`; after: **PASS (12/12)**.
- **`cooling.test.mjs`:** Before: RED (`jsn-A-ship1` 4 heat stops in 10 fights vs `<= 3` at `jsn.level[0] = 1.44`). Swept `jsn.level[0]`: `1.52` lowers `jsn-A-ship1` to `1` stop, but `asi-A-ship1` then fails with `9` heat stops at `asi.level[0] = 1.84` (`asi` needs `>= 2.0`, outside Part A.3's `jsn`-only scope). Restored `1.44` and left `cooling.test.mjs` **RED**.

## Part E: `RULES_2` tables (354 matchups / 8,592 final fights on 4 cores in 852.8 s = 14.2 min < 15 min)
Screening: duels 4 seeds/pair (`duelSearch`); Table 9 duels 2 seeds/pair + top 2×2 refined to 4; Sovereign & fleet 6×6 pairs 1 seed/pair + top 2×2 refined to 4.

### Table 1: Steps ±1 ship (goal: 40–60% at step with slope; std N=60, drawn N=40)
| Step | Standard (`std`) | Drawn `exu` | Drawn `jsn` | Drawn `gfd` | Drawn `nmb` |
|---|---|---|---|---|---|
| 1Cr vs 1/2/3 Fr | 53.3% ±6.5% (130s ch/kt) / **11.7%** (61s ch/hd) / 0% (37s) | 77.5%d18 / 0% / 0% | 2.5% / 0% / 0% | 95.0% / 0% / 0% | 25.0% / 0% / 0% |
| 1BC vs 2/3/4 Cr | 67.5%d39 (hd/hr) / **61.7% ±6.3%** (126s hd/hd) / 0% | 71.3%d23 / 30.0% / 0% | 75.0% / 15.0% / 0% | 100% / 75.0% / 50%d40 | 0% / 0% / 0% |
| 1DN vs 3/4/5 BC | 51.7%d58 (ch/hr) / **35.0% ±6.2%** (202s hd/kt) / 0% | 0% / 0% / 0% | 0% / 0% / 0% | 0% / 0% / 0% | 100% / 98.8% / 100% |

### Table 2: Lone Sovereign vs 1, 2, 3 fleets (crews 5/7/10, F & noF; std N=24, drawn N=20; goal: beat 1, beat 2 hurt, die to 3)
| Sovereign | vs 1 fleet (c5 / c7 / c10) | vs 2 fleets (c5 / c7 / c10) | vs 3 fleets (c5 / c7 / c10) |
|---|---|---|---|
| `std` Sov (F) | 50%d24 / 50%d24 / 50%d24 (1800s `cB/kB`, 100/8.5%hp, 15L) | 50%d24 / 50%d24 / 50%d24 (1800s `cB/kB`, 100/11%hp, 25L) | 2.1%d1 (175s) / 0% (69s) / 0% (127s) |
| `std` Sov (noF) | 50%d24 / 50%d24 / 50%d24 (1800s `cB/kB`, 100/8.8%hp, 15L) | 50%d24 / 50%d24 / 50%d24 (1800s `cB/kB`, 100/11%hp, 25L) | 10.4%d5 (641s) / 0% (69s) / 0% (69s) |
| `exu-P-ship5` (F) | 0% / 0% / 0% (497/275/92s; noF c5: 0% 606s) | 0% / 0% / 0% (95/94/223s `hSB/cB`) | 0% / 0% / 0% (88/189/188s) |
| `nmb-P-role10` (F) | 50%d20 / 50%d20 / 50%d20 (`cB/kB`, 100/3%hp, 21L) | 10.0%d4 / 20.0%d8 / 40.0%d16 (noF c5: 35%d14 `kB/cS`) | 0% / 0% / 0% (83–87s `cB/cB`, 8–15L) |
| `jsn`/`gfd` (F, c5) | `jsn` 50%d20 (`cB/kB`, 15L); `gfd` 50%d20 (`cB/kB`, 13L) | `jsn` 0% (85s); `gfd` 0% (92s) | `jsn` 0% (104s); `gfd` 0% (81s) |

### Table 3: 3 fleets + Sovereign vs 3, 4, 5 fleets (std N=16, drawn N=12)
- `std`: vs 3 **100%** (201s, 100%hp `cB/hSB`), vs 4 **96.9% ±3.1%** (1186s, 73%hp `cB/hIS`), vs 5 **50%d16** (1800s, 90/4%hp `hSB/kB`).
- Drawn: `exu` **100% / 100% / 79.2% ±7.4%** (172/229/1078s, `sovSolo=606s`); `jsn` **100% / 95.8% / 0%** (320/479/167s); `nmb` **100% / 100% / 0%** (117/162/186s).

### Table 4: Hit-and-run and kite vs lone Sovereign (std N=24, drawn N=20; what stops it?)
- **`kite` (1/3 reverse = 40–70 m/s < Sov 80 m/s):** **Speed stops `kite`** on `std`: charging `std` Sov wipes `std 1f(kite)` **0.0%** in `778–786s` (`24/24L`, `100%hp`) both F and noF.
- **`hitAndRun` (run to 25 km at 120–210 m/s):** `std 1f(hitAndRun)` forces **50% draws (24/24, 1800s)** vs `std` Sov and `Sov+Car` across `F`, `noF`, `noTorps`, `noMove`, `hold` (high PD shreds 40 fighters; 17 km reach & 10 km torps cannot reach 25 km). On drawn `exu` (weaker PD), **fighters (600 m/s) stop both**: `exu 1f` drops to **0.0%** wiped (`291s` `hitAndRun`, `356s` `kite`) vs `exu Sov+Car (F)`.

### Table 5: Focus vs spread (1vMany N=40, fleets N=24, `hold vs hold`)
- **1vMany (`std`):** Focus beats Spread on `1BC vs 3Cr` (`42.5% -> 22.5%`) and `1DN vs 4BC` (`57.5% -> 7.5%`); on `1Sov vs 1f`, **Spread helps Sovereign** (`S vs F` **68.8%**, `68%hp`, `19L` vs `F vs F` `50%d24`, `24%hp`, `15.6L`).
- **Fleet vs Fleet:** Focus crushes Spread **100.0% vs 0.0%** (`std` `160s`, `83/0%hp`; `exu` `229s`, `29/0%hp`).

### Table 6: Ambush (3 km astern, 12 s sleep, 50% shield, +180° turret turn, 1.5× torp <= 25 s; N=24–40)
- `std Cr(7t)` vs DN: c5 **57.5% ±7.9%** (23s), c7 **85.0% ±5.7%** (12s), c10 **100%** (6.8s). `Cr(17t)`: **100%** all crews (`6.8–8.1s`).
- `exu Cr(7t)` vs DN: c5 **36.7%** (23s), c7 **80.0%** (12s), c10 **100%** (6.8s). `Cr(17t)`: **100%** all crews (`6.8–8.4s`).
- `1 fleet` vs sleeping Sov (`chargeBig` echelon): `std` c5 **47.9% ±2.1%** (`23` draws, `17%hp` Sov), c7 **62.5% ±4.5%** (`18` draws, `2.8%hp`), c10 **100%** (10.5s); `exu` vs `exu`/`nmb` Sov: **100%** all crews (`13–16s`).

### Table 7: Battle durations (goals: Fr 30s, Cr/BC 60s, DN 120s, 72v72 <= 300s)
- `std`: Fr `42.2s` (+12s), Cr `85.8s` (+26s), BC `115.1s` (+55s), DN `1761s` (`37/40` draws `ch/hr`; `hold vs hold` Table 5 `1DN vs 4BC` = `116.8s`), Sov `1800s` (draws), `72v72` **`395.7s`** (miss +96s).
- Drawn `72v72` all meet `<= 300s`: `exu` **`294.7s`** (`50.0%`), `jsn` **`192.5s`**, `nmb` **`163.2s`** (`exu` DN `212s`, `nmb` Fr `15.9s`, Cr `36.9s`, DN `138.1s`).

### Table 8: 70-point mixes (Fr 1, Cr 2, BC/Car 6, DN 24; 8 mixes, 28 std pairs N=16, 7 exu pairs N=16; goal 40–60%)
- **Std avg win vs 7 foes (MISSED):** `FrigateSwarm(1C,64Fr)` **100.0%**, `MidLine` **62.1%**, `Balanced` **61.6%**, `AllBC` **59.8%**, `CruiserSwarm` **36.6%**, `DoubleDN` **32.1%**, `BCHeavy` **24.1%**, `CarrierWing(1DN,5C,8Cr)` **23.7%**.
- **Drawn `exu` vs `Balanced`:** `Balanced` ties `DoubleDN` (`50%`), beats `CruiserSwarm`/`FrigateSwarm`/`MidLine` (`100%`), loses `0%` to `BCHeavy`/`AllBC`/`CarrierWing`.

### Table 9: All 122 drawn warships vs standard step (working barrels & PD delta vs Part C standard; N=12–20)
- **Too strong (>= 40%):** `exu-P-role7` DN (**100%**, `-23 bar / -3 pd`, 48f), `jsn-R-role7` BC (**100%**, `-2/-3`, 30f), `gfd-B-carrier1` BC (**80%**, `+7/+4`, 36f), `gfd-B-ship2` Cr (**60%**, `+22/-1`); `gfd-B-ship4` & `gfd-R-role10` Sov hold **50%** draws (`+32/-28`, `+45/-18`).
- **Too weak across all 4 classes:**
  - **Cruisers (50 hulls, std 12/6):** 1/50 >= 40%; median **`-8 bar / -4 pd`** (`-12..+35` bar, `-6..+6` pd).
  - **Battlecruisers (14 hulls, std 14/8):** non-carriers <= 5%; median **`-12 bar / -4 pd`** (`-14..+14`, `-8..+4`).
  - **Dreadnoughts (34 hulls, std 36/12):** non-carriers <= 10%; median **`-30 bar / -10 pd`** (`-36..+14`, `-12..+2`).
  - **Sovereigns (24 hulls, std 48/36):** 0/24 beat 2 std fleets (`nmb-P-role10` `16.7%`, `jsn-P-ship4` `12.5%`); **every** Sovereign lacks PD (`-36..-4`, median **`-24 pd`**), median **`-26 bar`** (surplus barrels on `nmb-P-role10` `+58`, `exu-P-role10` `+56`, `exu-P-ship4` `+49`, `gfd-R-role10` `+45`, `gfd-B-ship4` `+32`, `exu-P-ship5` `+29`).

## Missed goals (smallest 1-number changes; nothing tuned) & winning plan
- **Best plan & counter:** **`chargeBig`** (charge + echelon + salvo + largest) and **`holdEchSalvoB`** dominated fleet battles; **`kiteBig`**/`hitRunBig` forced draws against `80 m/s` Sovereigns (stopped by `600 m/s` fighters when PD is low, e.g. `exu Sov+Car`, while `kite` is caught by `1/3` reverse speed when charging head-on).
- **Table 1 (`1Cr vs 2Fr` = 11.7%) & Table 8 (`FrigateSwarm` 100%):** Lower `SPINAL_GUNS[0].dmg` (`small`) from `50` to `25` (or raise `POINTS.Frigate` from `1` to `2`).
- **Table 2 (`std Sov vs 1–2f` = 50% draws, `exu Sov` = 0%):** Raise `Sovereign` `speed` from `80` to `105` m/s (or `Sovereign` `armor` from `14` to `20`) so a Sovereign can close down kiting fleets.
- **Table 7 (`std 72v72` = 396s > 300s):** Raise `CREW.hitBase` from `0.40` to `0.55`.

## Review findings
- **Review 1 (`51eef916`, 3 MAJOR, 2 MINOR) — all 5 repaired + 1 mirror-symmetry bug fixed:**
  - MAJOR 1 (`fleet-fight.js`): Maintained echelon lag (`1/3/4 km`) behind lead class during approach and exempted echelon from centroid cohesion pull; added 55 s approach spacing test.
  - MAJOR 2 (`fleet-fight.js`): Stored `spinalBearing` on blueprint and aimed working spinal in `hitAndRun` attack phase; added broadside-heavy spinal hit-and-run test.
  - MAJOR 3 (`fleet-count.mjs`): Gave lone Sovereigns full `FLEET_PLANS` (`largest`/`smallest`, `salvo`/`immediate`) in Tables 2 & 9 and re-ran all tables.
  - MINOR 1 (`fleet-count.mjs`): Added 2-stage screening refinement (`refineN: 4` on top 2×2 leading pairs) and stated screening counts above.
  - MINOR 2 (`fleet-count.test.mjs`): Restored single-target spread, stranded-fighter, and great-gun closing tests on `RULES_2`.
  - Extra fix (`fleet-fight.js`): Fixed `cos(±π/2) = +6e-17` reverse-speed asymmetry (`moveMode === 'kite' || fdot < -1e-6`), confirmed `exu 72v72` moved from `0%` to `50.0%`, and added broadside mirror test.
- **Review 2:** Pending (to be run on this repair commit).

## Not run and not proved
- **Red (unrepaired per Part A.3):** `cooling.test.mjs:77` (`jsn-A-ship1` 4 heat stops at `1.44`, `asi-A-ship1` 9 heat stops at `1.84`).
- **Verified PASS (0 skipped, `THREE_DIR` set):** `fleet-count.test.mjs` (10/10, `15.6s` < `60s`), `gun-list.test.mjs` (7/7), `intel.test.mjs` (12/12), `strength.test.mjs` (10/10), `battle.test.mjs` (66/66), `tools/check.py --lint`, `scripts/check_content.py --all`.
