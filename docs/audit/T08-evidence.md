# T08 evidence preparation: current baseline and unselected candidates

**Status: preparatory evidence, not T08 completion or Normal approval.** The Administrator
explicitly authorized this GPT work after asking whether T08 could proceed.
T08 remains DESIGN/T03-dependent. No runtime balance values or design.md edited.

Runtime measured: main `d56daa65009f7eecf24f88696f7e2c9c1a875fd3` (v54), with
**no unmerged T09 pickup fix** and no T04/T05/T07 implementation imported.
Pending intended design reviewed separately: PR #27 `d7f50b6` correcting PR #20.
The [vagueness/conflict inventory](T08-vagueness.md) and its source-block JSON
are preparatory; check the actual merged design before final T08 approval.

## What the current code actually does

| Topic | Current baseline / source | Meaning for T08 |
|---|---|---|
| Difficulty | No difficulty-mode selection or Normal table exists | Candidate sheet below is explicitly unselected; measurements use unchanged current code, not an authored Normal mode |
| First-run kit/fuel | Main starts BMR + SLC and 100/100 NVN (`index.html`, `nevenite.js`, `GAME.nevenite`) | Does not measure the approved future DSH/zero-fuel discovery tutorial |
| Spawn envelope | `updateHives` in `system-world.js`: density 1→5 over t=10…120 s, pulse max(0.3,1.1−0.007t), per-pulse pending batch and hatch throttles; live-Needle cap 1+floor(t/45), kill-driven awakening | Arrivals are not one enemies/s constant. Changing only a probe weight cannot select a whole spawn curve |
| Reactive births | `updateResponse`: intelligence ×18×(1+t/120)^1.5 extra births/s, bounded by 8/tick and shared/hive budgets; swarm events have their own cadence | Measured family arrivals include response/events, not just a static schedule |
| Final family choice | `designRoster` picks Shiver + two counters from investment; `makeEnemyAfterDesign` draws uniformly from that roster after the early Shiver bias, then applies unlock fallback | Torrent's `GAME.probes[7].weight=.008` is not its final birth share. Before 60 s, a 75% Shiver override applies; existing Torrent unlock is 65 s |
| Torrent motion | Base speed 66; orbit branch below `orbitRange[7]=550`; common fireRange=780; later response steering can modify trajectories | Neither 550 nor 780 is currently an artillery attack-range admission rule |
| Volley admission | `fireArtilleryVolley` gathers every live, emerged, uncaptured type-7 enemy, without distance gate; field size uses live count and 4096-cell budget | Define participation range before applying “×1.6 artillery range.” No ring cap or scripted early ramp is reintroduced |
| Shared barrage clock | `updateArtillery`: next beat = 4.6/(1+intelligence), hence **4.6→2.3 s** at intelligence 0→1; occupied fields can suppress an attempt | A proposed 10→8 s curve must replace this scaling, not be divided by (1+I) again; successful volley spacing differs from attempted beat |
| Impact warning | `fireArtilleryVolley`: max(floor(I),1.5×(1−0.55I)×(1−min(.35,eliteFraction×.35))); floor=.45 below I=2/3, 1.2 at/above it | Warning-to-impact differs from between-barrage cooldown. High-intelligence safe-pocket floor and elite modifiers need separate checks |
| Current NVN | Every settled death calls nvnDrop; ordinary internal reserve base 1 with 0.75…1.25 deterministic variation, intelligence reward ×(1+0.18I); elites/boss/type-3 use other bases | Current ordinary drop probability is effectively 100%, not a hidden low-rate roll. D1's new 0.5 base does not itself select a lower probability |
| Fuel partition | Main nvnDrop deposits internal reserve; NAM's current siphon model does not yet match the approved external-only partition | Do not infer future NAM/external death income from an ordinary-kill-only budget. T21 migration remains |
| Full pool/collection | Main gates NVN flight on p.nvn<capacity; no 10 s decay, and deposits merge over time in a 48-unit cell | A collected/deposited ratio is capacity/controller-dependent, not a drop-rate probability. T09 fixes flight in PR #33; T12 owns D1/D2/decay |
| Costs already chosen | D1: SLC30, CLR50, NAM75, OVR100, DAB90 unchanged; ordinary base **0.5** | Not candidates to vote on again; queue T12's 0.1 title is stale |

At default `p.speed=215`, current unencumbered running is 311.75 units/s
(1.45×) and firing movement is 176.3 (0.82×). Any “0.9× player speed” rule needs
to specify which of these or the speed stat itself it references, and how
upgrades/time dilation affect it. These are current source values, not new ones.

## Measurement method and limits

Extended the existing `tests/rebuild/earned.py` driver with `--curve`, exposed
through `tools/balance_sim.py` without duplicating the game or legacy simulator.
Fresh contexts/seeds; empty permanent skills; actual starting kit, real earned
draft buttons, default first-offer or focused-BMR selection. Fixed 1/60 s world
steps, actual update/camera, no RAF/drawing or FPS claim. Landing is retained.
Current runClock starts after landing, first hostile is measured separately;
this is not the unimplemented authored opening.

BMR targets the nearest emerged living enemy. Optional SLC commits whenever
charged and affordable at that target; other manual weapons are not exercised.
Loop movement rotates WASD at 0.15 rad/s. A separate loot controller heads toward
the nearest non-attracted EXP or the nearest target when no such EXP exists,
using eight-direction WASD. Neither controller is a skilled human or a full
weapon bot. Draft policy is a proxy, not a claim of a “fair” build.

Natural runs end at death; later windows are censored, never filled with zero.
Explicit `--immortal` diagnostics restore HP after accepted hits while preserving
hit invulnerability/counters. They measure conditional pressure/income, **not
survival**, and strongly overstate achievable income after a natural death.
All runs retain budgets; budget saturation is reported. Spawned HP is sampled
at birth and excludes later healing/linked enhancement; a damage/arrival ratio
is a diagnostic rather than a full health-accounting model.

Each 30 s window retains births/deaths by code family, total maxHP at birth,
damage, alive population, EXP generated/collected, NVN deposited/collected/spent,
health loss, intelligence, live Needles and Torrent distance. Successful volleys
retain clock/count/warning/intelligence. Collection/payment and field ledgers
must balance; top-level runtime JS/MJS and index.html must remain fingerprint-identical throughout the report. Imported audio assets/styles are not included in that simulation-source fingerprint.
No cap is lifted and no artificial enemy population is inserted.

### Current observations

The first three unhealed **loop** runs (seeds 11/29/47) died at
**126.58 / 107.18 / 104.30 s**, LVL **4 / 2 / 3**, kills **187 / 170 / 107**.
The preliminary factory-stage first-Torrent timestamps are withdrawn; swarm-event post-configuration was not yet included. Corrected birth times are in the final curve tables. At minute one all three were
LVL 1 with **40 / 41 / 37 kills** and **zero EXP collected**, although
**7.39 / 7.57 / 6.82 EXP** had been dropped. This controller's collection failure
prevents attributing its low level solely to the spawn/EXP curve. The independent volley observer recorded first successful
volleys were at **87.70 / 92.32 / 87.70 s** with **3 / 118 / 62** live emerged
Torrents, all intelligence0 and warning1.5 s. No manual SWP is used, so survival
of those Torrents is controller-dependent. These counts do not establish a
normal-player barrage size or authorize a ring cap; births and accumulated
survivors must be distinguished.

Healed loops reach three minutes, but that must not turn their thousands of
later kills into a “typical 3-minute” estimate. Corrected final-family 30-second tables are retained in [the curve tables](T08-curves.md). The original 15 runs remain in `T08/preliminary/`: their progression, ledgers, natural deaths and independent volley observations remain useful, but their factory-stage family counts, first-Torrent times and spawned HP must not be used. The final observer defers birth classification until the caller has finished configuring event units, finalizes before any death recycling, and independently reconciles live counts per family. A volley cannot precede its first observed Torrent birth. The EXP-seeking natural bots all reached LVL3 but died in 10.23–12.52 s, confirming the collection/survival tradeoff in these simplistic controllers. Healed loot-seeking seeds can produce radically different counter rosters and tens of thousands of kills; those cannot be used as a typical-player income fit. Keep the bot/seed variability visible.

## Candidate sheet — nothing selected

D1/D2 are existing decisions. Everything marked candidate below remains a
proposal for Claude/the Administrator to adopt, reject or refine after T03 and human checks.
Candidate ranges are experimental comparison points, not authored Normal rules.

| Topic | Unselected candidates / existing direction | Rationale | Measurement that confirms/rejects |
|---|---|---|---|
| Normal definition | Name current no-mode gameplay as reference; author a separate provisional Normal table after choosing the following values | Avoid mixing current implementation, future first-run tutorial and difficulty variants | Record kit/save state and every overridden owner value in each playtest |
| Early arrivals | Compare unchanged first 60 s with **0.75× or 0.50×** measured 60–180 s birth envelope; retain current reference as control | Reduce the steep later opening ramp while keeping a measurable baseline; fewer births can also reduce earned EXP | Natural-death time, LVL/EXP collection at 60/120/180 s, spawned HP/s, human escape-space acceptance; do not merely lower population until a weak bot survives |
| Torrent first group/share | Compare **90 s + 0.75×**, **90 s + 0.50×**, or **120 s + 0.50×** current final-family share after admission | Every option reduces/delays early Torrents; 90 s reflects the existing queue proposal, 120 s is a slower comparison | First birth, first emerged group and first successful volley; Torrent fraction and per-volley count by 30 s; preserve truthful announced three-type Needle rosters and no ring cap |
| Torrent range reference | If ×1.6 means current orbit550: new range **880**, proposed 0.8–1.0 band **704–880**. If it means generic780: range **1248**, band **998.4–1248**. Alternatively author an independent range | Neither reference is currently an attack admission range; larger distance is not automatically better inside a finite swarm | Specify volley eligibility; median/10th/90th distance, player catch time, within-swarm fraction, obstacle/ring behavior, artillery participation. Define “within swarm” and spacing metric before a pass/fail assertion |
| Torrent retreat | Existing queue candidate **0.9×** a specified player-speed reference; compare base-speed-stat reference with actual running-speed reference | “Catchable” differs while firing versus running and after upgrades. 0.9×215=193.5 vs 0.9×311.75=280.575 at base | Continuous chase with no/with movement upgrades; distance band/spacing under both movement states; no hidden difficulty multipliers |
| Barrage interval | Queue direction **10 s at I0 → 8 s at I1**; candidate linear `10−2I` versus a separately authored nonlinear interpolation | Longer beat from current 4.6→2.3; interpolation shape not yet selected. Warning time is separate | Log attempts and successful volleys at fixed I0/.5/1, normal/elite groups, occupied-field behavior and resource recovery; no second intelligence divisor |
| NVN 3-minute budget | Compare **6 / 9 / 12 SLC-equivalent casts**, i.e. **180 / 270 / 360 collected NVN**, with zero start. Alternatively author a named mixed-loadout budget using the unchanged costs | Those represent one SLC-equivalent activation per30/20/15 s; they are candidate interpretations of “regular but judicious,” not an approval or predicted result | Track actual named casts, waste/expiration, time to first cast and idle/full-pool time; ensure higher-cost CLR/NAM/OVR uses fit the chosen mixture |
| NVN income | Apply D1 0.5 and unchanged costs. Compare lower drop probabilities **0.25 / 0.50 / 0.75** only as a sensitivity table; choose an explicit 3-minute cast budget from gathered human/competent-controller income | Rates must follow actual kills, collection, full pools and planned10 s decay. Starting100 must not be counted as earned income | Gross and collected fuel, full-pool idle time, expiration loss, named cast mix and time-to-first affordable SLC under future zero start; elite/external/NAM partition measured separately |
| Pickup curve | PR #33 implements specified floor max(base,1.5×speed stat) and existing acceleration2200 on elapsed flight time; no new curve selected here | Reuse completed T09 rather than re-tune around its absence on main | Its repeated chase tests collected in 0.233–0.333 s; remeasure actual collection share after merge under the same seed/controller. No claim that the T08 data already includes T09 |
| Decay/merge/shimmer | Keep T12's10 s lifetime and D2 same-moment multikill-only merge direction; terminal shimmer ~1→6 Hz is its visual proposal | Prevent older merged drops resetting timers; do not let an economic candidate revive continuous merging | Deposit-time conservation/timers, expired/collected fractions; CC checks the visual frequency/readability |

For probability p and **ordinary unenhanced** kills K, prospective gross fuel
is approximately `0.5*p*K`, before collection/decay/full-pool loss, aggression
reward or elite/external/NAM differences. With zero start, SLC-equivalent gross
casts are `floor(0.5*p*K/30)`. A chosen target of N such casts needs at least
`60*N/p` ordinary kills even at 100% recovery. Real recovery can only lower that
budget. At candidate p=0.25/0.50/0.75, six SLC-equivalent casts need at least
1440/720/480 ordinary kills; nine need 2160/1080/720; twelve need 2880/1440/960.
These are loss-free arithmetic thresholds, not first-three-minute kill targets. This arithmetic is not a simulation of the future economy.

## Validation / handoff

Starting-main smoke PASS; pre-integration basic equivalence vs d56daa6 EQUIVALENT `044828a6cb938da1`. The original15 runs are retained with affected factory-stage fields withdrawn; four corrected three-minute runs and one corrected 90-second repeat include final caller configuration and per-family live reconciliation. All NVN wallet/field errors stay below 1e-6; total settled deaths equal kills; birth-minus-death equals live. Every non-birth-classification gameplay outcome matches the corresponding preliminary run exactly. The seed 29 loot regression changes missed firstTorrent=null into a 65.60 s birth preceding the 67.42 s volley; it does not change gameplay.

The original legacy JS is byte-identical, and all observed legacy gameplay fields match before/after driver extension, excluding CPU timing fields. Its natural run ends 84.90 s/LVL 3/164 kills in both drivers. Python compilation and CLI help pass. Raw assertions/results: `T08/validation.json`. Loop raw data predates the optional looter CLI addition; final repeat checks preserve those outcomes.

One concurrent post-main smoke attempt reported NAM damage 0 at game clock 2.58 s (sim 1.75 ms/draw 5.15 ms). No acceptance is claimed from it; serial post-merge smoke/equivalence results are retained in `T08/integration-smoke.txt` and `integration-equiv.txt`. Concurrency is a possible explanation, not a proven causal result. Authored runtime source diff against integration main must remain empty; no game benchmark is
needed for test-driver/documentation changes and no device speedup is claimed.

T08e is REVIEW in [PR #36](https://github.com/rhope-ops/no-more-beyond/pull/36); T08 itself stays TODO/DESIGN and T03-dependent.
After T03 merges, Claude reconciles C01–C17 and chooses/reviews the Normal values
with the Administrator, then writes small design.md edits. Only T08 DONE unblocks T12–T14.
T17 now has proposal PR #35 and is WAIT-ADMINISTRATOR; no CC implementation row currently qualifies. T01 is ready for the Administrator; the existing T17 proposal timing choices also need the Administrator, with no choice made here. T24 and T21 retain
their original design/Claude-only dependencies. Main `16d74be` added the independent GPT task T27 (SWP missile redesign) while this evidence was being prepared. It is next ready after T08e; its O-41/O-45 gaps must be raised rather than decided. T16 now depends on T27; T15 is DONE under the Administrator's authorization to port tuner defaults.

## Main update during preparation

Main advanced to `16d74be` via PR #34 (T15 visual defaults). The frozen measurements remain explicitly against `d56daa6`; do not relabel them as new-main playtests. Integration preserves the new art/defaults, T15 DONE, T16→T27 dependency and T27 GPT row. No art/default changes are authored by this evidence PR. Recheck T15-related implementation status in the preliminary d7f50b6 design inventory against the merged main; newer authorization to port the defaults is real, not a reason to re-request approval for that same action.

## Reproduce

```sh
python3 tools/balance_sim.py OUT.json --root /path/to/d56daa6 --curve --seconds 180 --seeds 11 29 47 --slc --immortal
python3 tools/balance_sim.py LOOT.json --root /path/to/d56daa6 --curve --seconds 180 --seeds 29 --slc --immortal --movement loot
python3 tools/balance_sim.py NATURAL.json --root /path/to/d56daa6 --curve --seconds 180 --seeds 11 29 47 --slc
python3 tools/balance_sim.py FOCUSED.json --root /path/to/d56daa6 --curve --seconds 180 --seeds 11 29 47 --slc --immortal --policy focused
python3 tests/rebuild/earned.py LEGACY.json --root /path/to/d56daa6
```

The final two three-minute commands reproduce controllers from the preliminary cohort with the **corrected** observer; their old family tables remain withdrawn rather than silently rewritten. `--dt` defaults 1/60; curve mode supports up to 300 s so T13 can reuse it for five-minute before/after reports. It does not implement the full 15-minute/five-policy O-33 brief. For a native human-playability result, use an actual playtest with the agreed save/kit and report collection behavior; none is claimed here.

**Post-integration serial result:** SMOKE PASS (NAM5744 damage, game clock9.02 s); equivalence vs main16d74be EQUIVALENT `044828a6cb938da1`. No authored runtime source or design.md diff versus integration main. The earlier failed concurrent attempt remains disclosed above; no causal timing/performance claim is inferred from the retry.

**Final queue recheck:** PR #35's Markdown already marks T17 WAIT-ADMINISTRATOR for the 0.70 s versus1.15 s door proposal. This branch copies that row/question rather than asking CC to repeat the proposal; it does not port or select timing. Next GPT remains T27. CC can review/merge #27 into #20 when asked, completing T03 before DESIGN T08.
