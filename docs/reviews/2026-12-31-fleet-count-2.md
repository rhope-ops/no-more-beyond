# Second Fleet Count (`RULES_2`) and Part A Test Repairs (2026-12-31)

## Part A: Three red tests before and after
- **`gun-list.test.mjs`:** Before: RED (`unexpected gun-list.js references: fleet-count.mjs, fleet-count.test.mjs`). Allowed the 4 fleet-count files by name; proved failure on an extra temp file (`_tmp_gun_probe.js`), removed temp file; after: **PASS (7/7, `THREE_DIR` set)**.
- **`intel.test.mjs`:** Before: RED (`2 of 16 pairs are old`). Ran `node previews/westerlund/intel-odds.mjs` and kept its generated `intel-odds.js`; after: **PASS (12/12)**.
- **`cooling.test.mjs`:** Before: RED (`jsn-A-ship1` 4 heat stops in 10 fights vs `<= 3` at `jsn.level[0] = 1.44`). Swept `jsn.level[0]`: `1.52` lowers `jsn-A-ship1` to `1` stop, but `asi-A-ship1` then fails with `9` heat stops at `asi.level[0] = 1.84` (`asi` needs `>= 2.0`, outside Part A.3's `jsn`-only scope). Restored `1.44` and left `cooling.test.mjs` **RED**.

## Part E: `RULES_2` tables (354 matchups / 7,032 final fights on 4 cores in 719.7 s = 12.0 min < 15 min)
Screening: Table 1/7 duels 4 seeds/pair; Table 5/6/9 duels 2 seeds/pair + top 2×2 refined to 4; Sovereign & fleet 6×6 pairs 1 seed/pair + top 2×2 refined to 3.

### Table 1: Steps ±1 ship (goal: 40–60% at step with slope; std N=60, drawn N=40)
| Step | Standard (`std`) | Drawn `exu` | Drawn `jsn` | Drawn `gfd` | Drawn `nmb` |
|---|---|---|---|---|---|
| 1Cr vs 1/2/3 Fr | 53.3% ±6.5% (130s ch/kt) / **11.7%** (61s ch/hd) / 0% | 77.5%d18 / 0% / 0% | 2.5% / 0% / 0% | 95.0% / 0% / 0% | 25.0% / 0% / 0% |
| 1BC vs 2/3/4 Cr | 67.5%d39 (hd/hr) / **61.7% ±6.3%** (126s hd/hd) / 0% | 71.3%d23 / 30.0% / 0% | 75.0% / 15.0% / 0% | 100% / 75.0% / 50%d40 | 0% / 0% / 0% |
| 1DN vs 3/4/5 BC | 51.7%d58 (ch/hr) / **35.0% ±6.2%** (202s hd/kt) / 0% | 0% / 0% / 0% | 0% / 0% / 0% | 0% / 0% / 0% | 100% / 98.8% / 100% |

### Table 2: Lone Sovereign vs 1, 2, 3 fleets (crews 5/7/10, F & noF; std N=16, drawn N=12; goal: beat 1, beat 2 hurt, die to 3)
| Sovereign | vs 1 fleet (c5 / c7 / c10) | vs 2 fleets (c5 / c7 / c10) | vs 3 fleets (c5 / c7 / c10) |
|---|---|---|---|
| `std` Sov (F) | 50%d16 / 50%d16 / 50%d16 (1800s `cB/kB`, 100/8.5%hp, 15L) | 50%d16 / 50%d16 / 50%d16 (1800s `cB/kB`, 100/11%hp, 25L) | 0% (70s) / 0% (69s) / 0% (127s) |
| `std` Sov (noF) | 50%d16 / 50%d16 / 50%d16 (1800s `cB/kB`, 100/8.8%hp, 15L) | 50%d16 / 50%d16 / 50%d16 (1800s `cB/kB`, 100/11%hp, 25L) | 12.5%d4 (869s) / 0% (96s) / 0% (69s) |
| `exu-P-ship5` (F) | 0% / 0% / 0% (472/170/88s; noF c5: 0% 608s) | 0% / 0% / 0% (81/79/132s) | 0% / 0% / 0% (131–132s) |
| `nmb-P-role10` (F) | 50%d12 / 50%d12 / 50%d12 (`cB/kB`, 100/3%hp, 21L) | 0% / 0% / 0% (71–133s, 7–16L; noF c5: 0% 73s) | 0% / 0% / 0% (68–69s, 4–9L) |
| `jsn`/`gfd` (F, c5) | `jsn` 50%d12 (`cB/kB`, 14L); `gfd` 50%d12 (`cB/kB`, 13L) | `jsn` 0% (71s); `gfd` 0% (104s) | `jsn` 0% (95s); `gfd` 0% (69s) |

### Table 3: 3 fleets + Sovereign vs 3, 4, 5 fleets (std N=12, drawn N=10)
- `std`: vs 3 **100%** (337s, 99%hp `cS/hrB`), vs 4 **50%d12** (1800s, 81/41%hp `hSB/hrB`), vs 5 **50%d12** (1800s, 78/6%hp `cB/kB`).
- Drawn: `exu` **100% / 100% / 100%** (175/213/297s `cB/hSB`); `jsn` **100% / 100% / 0%** (167/220/170s); `nmb` **100% / 100% / 0%** (117/195/180s).

### Table 4: Hit-and-run and kite vs lone Sovereign (std N=24, drawn N=20; what stops it?)
- **`kite` (1/3 reverse = 40–70 m/s < Sov 80 m/s):** **Speed stops `kite`** on `std`: charging `std` Sov wipes `std 1f(kite)` **0.0%** in `778–786s` (`24/24L`, `100%hp`) both F and noF.
- **`hitAndRun` (run to 25 km at 120–210 m/s):** `std 1f(hitAndRun)` forces **50% draws (24/24, 1800s)** vs `std` Sov and `Sov+Car` across `F`, `noF`, `noTorps`, `noMove`, `hold` (high PD shreds 40 fighters; 17 km reach & 10 km torps cannot reach 25 km). On drawn `exu` (weaker PD), **fighters (600 m/s) stop both**: `exu 1f` drops to **0.0%** wiped (`291s` `hitAndRun`, `356s` `kite`) vs `exu Sov+Car (F)`.

### Table 5: Focus vs spread (Part D plan search; 1vMany N=24, fleets N=16)
- **1vMany (`std`):** Focus beats Spread on `1BC vs 3Cr` (`F vs F` **75.0%** vs `S vs F` **20.8%**) and `1DN vs 4BC` (`29.2%` vs `0.0%`; `F vs S` **66.7%**); `1Sov vs 1f` draws `50%d16` (`cB/kB`) across all four modes.
- **Fleet vs Fleet:** On `exu 1f`, Focus crushes Spread (**100.0%** `F vs S` vs **0.0%** `S vs F`); on `std 1f`, the Spread side switches to `hitRunBig` to force `50%d16` draws (`25%` vs `99%` hull).

### Table 6: Ambush (all ambushers at 3 km astern, 12 s sleep, 50% shield, +180° turn, 1.5× torp <= 25 s; Part D plan search, N=16–24)
- `std Cr(7t)` vs DN: c5 **41.7% ±10.3%** (`kt/hr`), c7 **79.2% ±8.5%** (`ch/hd`), c10 **100%** (6.8s). `Cr(17t)`: **100%** all crews (`6.8–8.2s`).
- `exu Cr(7t)` vs DN: c5 **33.3%** (`hr/ch`), c7 **83.3%** (`ch/kt`), c10 **100%** (6.8s). `Cr(17t)`: **100%** all crews (`6.8–8.3s`).
- `1 fleet` vs sleeping Sov: `std` c5/c7 **50%d16** (`hrB/cB`, Sov `23%`/`9.3%` hp), c10 **100%** (`8.3s`); `exu` vs `exu`/`nmb` Sov: **100%** all crews (`10.5–13.7s`).

### Table 7: Battle durations (goals: Fr 30s, Cr/BC 60s, DN 120s, 72v72 <= 300s)
- `std`: Fr `42.2s` (+12s), Cr `85.8s` (+26s), BC `115.1s` (+55s), DN **`144.3s`** (`50%` decided `ch/hd`), Sov `1800s` (draws), `72v72` **`381.4s`** (miss +81s).
- Drawn `72v72` all meet `<= 300s`: `exu` **`206.3s`**, `jsn` **`206.4s`**, `nmb` **`169.4s`** (`exu` DN `214s`, `nmb` Fr `15.9s`, Cr `36.9s`, DN `138.1s`).

### Table 8: 70-point mixes (Fr 1, Cr 2, BC/Car 6, DN 24; 8 mixes, 28 std pairs N=12, 7 exu pairs N=12; goal 40–60%)
- **Std avg win vs 7 foes (MISSED):** `FrigateSwarm(1C,64Fr)` **100.0%**, `MidLine` **70.8%**, `Balanced` **66.1%**, `AllBC` **44.0%**, `CruiserSwarm` **44.0%**, `BCHeavy` **39.3%**, `DoubleDN` **26.2%**, `CarrierWing(1DN,5C,8Cr)` **9.5%**.
- **Drawn `exu` vs `Balanced`:** `Balanced` gets `41.7%` vs `DoubleDN`, beats `CruiserSwarm`/`FrigateSwarm`/`MidLine` (`100%`), loses `0%` to `BCHeavy`/`AllBC`/`CarrierWing`.

### Table 9: All 122 drawn warships vs standard step (working barrels & PD delta vs Part C standard; N=10–16)
- **Too strong (>= 40%):** `exu-P-role7` DN (**100%**, `-23 bar / -3 pd`, 48f), `jsn-R-role7` BC (**100%**, `-2/-3`, 30f), `gfd-B-carrier1` BC (**75%**, `+7/+4`, 36f), `jsn-A-ship3` BC (**50%**, `+14/+4`); `gfd-B-ship4` & `gfd-R-role10` Sov hold **50%** draws (`+32/-28`, `+45/-18`).
- **Too weak across all 4 classes:**
  - **Cruisers (50 hulls, std 12/6):** 0/50 >= 40% (`nmb-P-ship4` `37.5%`, `jsn-P-carrier1` `31.3%`); median **`-8 bar / -4 pd`** (`-12..+35`, `-6..+6`).
  - **Battlecruisers (14 hulls, std 14/8):** 11/14 <= 12.5%; median **`-12 bar / -4 pd`** (`-14..+14`, `-8..+4`).
  - **Dreadnoughts (34 hulls, std 36/12):** non-carriers <= 12.5%; median **`-30 bar / -10 pd`** (`-36..+14`, `-12..+2`).
  - **Sovereigns (24 hulls, std 48/36):** 0/24 beat 2 std fleets (`nmb-P-role10` `10%`, `gfd-A-ship4` `10%`); **every** Sovereign lacks PD (`-36..-4`, median **`-24 pd`**), median **`-26 bar`** (surplus barrels on `nmb-P-role10` `+58`, `exu-P-role10` `+56`, `exu-P-ship4` `+49`, `gfd-R-role10` `+45`, `gfd-B-ship4` `+32`, `exu-P-ship5` `+29`).

## Missed goals (smallest 1-number changes; nothing tuned) & winning plan
- **Best plan & counter:** **`chargeBig`** (charge + echelon + salvo + largest) and **`holdEchSalvoB`** dominated fleet battles; **`kiteBig`/`hitRunBig`** forced draws against `80 m/s` Sovereigns (stopped by `600 m/s` fighters when PD is low, e.g. `exu Sov+Car`, while `kite` is caught by `1/3` reverse speed when charging head-on).
- **Table 1 (`1Cr vs 2Fr` = 11.7%) & Table 8 (`FrigateSwarm` 100%):** Lower `SPINAL_GUNS[0].dmg` (`small`) from `50` to `25` (or raise `POINTS.Frigate` from `1` to `2`).
- **Table 2 (`std Sov vs 1–2f` = 50% draws, `exu Sov` = 0%):** Raise `Sovereign` `speed` from `80` to `105` m/s so a Sovereign catches kiting fleets.
- **Table 7 (`std 72v72` = 381s > 300s):** Raise `CREW.hitBase` from `0.40` to `0.55`.

## Review findings (2 reviews used, total $1.17)
- **Review 1 (`51eef916`, 3 MAJOR, 2 MINOR) — all repaired:** echelon approach spacing & cohesion exemption (`fleet-fight.js`), `hitAndRun` `spinalBearing` aim (`fleet-fight.js`), full `FLEET_PLANS` for lone Sovereigns (`fleet-count.mjs`), 2-stage screening refinement (`fleet-count.mjs`), restored 3 `RULES_2` tests (`fleet-count.test.mjs`), plus broadside `cos(±π/2)` mirror symmetry fix.
- **Review 2 (`d873939b`, 3 MAJOR, 3 MINOR) — all 6 repaired after Review 2:**
  - MAJOR 1 (`fleet-fight.js`): Made `pickTargets` reach-aware so `largest`/`smallest` always shoots reachable enemies first; added test.
  - MAJOR 2 (`fleet-fight.js`): Disabled echelon offset/hold during ambush so all ambushers start near 3 km astern; added test.
  - MAJOR 3 (`fleet-count.mjs`): Added Part D plan search to Tables 5 and 6 and re-ran all 9 tables (`719.7s` = `12.0 min`).
  - MINOR 1–3: Subtracted `minDepth` in echelon start placement (`fleet-fight.js`); smoothly scaled reverse speed from `1.0` abeam to `1/3` astern (`fleet-fight.js`); counted wins & draws separately in Proof 5 (`fleet-count.test.mjs`, >= 90% decided).

## Not run and not proved
- **Red (unrepaired per Part A.3):** `cooling.test.mjs:77` (`jsn-A-ship1` 4 heat stops at `1.44`, `asi-A-ship1` 9 heat stops at `1.84`).
- **No 3rd API review:** The 6 Review 2 repairs were committed and verified locally by tests, lint, content check, and re-running all 9 tables, without a 3rd API review (2-review cap reached).
- **Verified PASS on HEAD (0 skipped, `THREE_DIR` set):** `fleet-count.test.mjs` (10/10, `< 10s`), `gun-list.test.mjs` (7/7), `intel.test.mjs` (12/12), `strength.test.mjs` (10/10), `battle.test.mjs` (66/66), `tools/check.py --lint`, `scripts/check_content.py --all`.
