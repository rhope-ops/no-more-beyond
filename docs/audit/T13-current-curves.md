# T13 matched-current-main curves

Reference: `10fb74d`. Candidate runtime: `dae209e`. Both reports use the same fixture fingerprint and 1/60 s update steps.

Resume on main `3e2b899`: the main/candidate runtime hashes and curve fixture
are byte-identical to those measured below (`T13/resume-provenance.json`).
These are retained measurements validated against current source, not new runs.

Natural runs use loop movement, first earned offers, optional SLC and no healing. Five-minute curves use the same controller with explicit healing: conditional pressure only, not survival, human competence, economy acceptance or FPS. T12 is not included.

## Natural survival and early Torrents

| Seed | Before death (s) | After death (s) | First Torrent (s) | First volley | Early group sizes | Early births |
|---|---:|---:|---:|---:|---|---:|
| 11 | 104.05 | 114.82 | 90.067 | 6 | 6, 6 | 12 |
| 29 | 104.80 | 151.58 | 90.067 | 5 | 5, 6, 5 | 16 |
| 47 | 102.23 | 142.25 | 90.017 | 4 | 4, 6, 3 | 13 |

Median: **104.05 → 142.25 s; FAIL target ≥ 180 s**. The complete first-minute window objects match exactly for all three seeds. All observed early groups are 3–6 from one Needle, ≥ 20 s apart, beginning ≥ 90 s, totals ≤ 27; first volleys are 3–6. The controlled max-size contract additionally exercises6/6/6/6/3 =27.

## Five-minute family births (seed 11, healing)

Before/after peak population: **45,000 / 45,000**. Budget-limited ticks: 6,262 / 3,279 (population OR hostile-projectile limit; not a CPU/FPS metric). Capacity limits affect later windows. Each family cell is before→after. ID3 is the runtime legacy Watcher/boss-body ID, not a newly introduced Watcher.

| Window (s) | Before births/s | After births/s | Shiver | Scythe | Rampart | ID3 | Lancer | Vector | Hierarch | Torrent |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0–30 | 0.600 | 0.600 | 17→17 | 1→1 | 0→0 | 0→0 | 0→0 | 0→0 | 0→0 | 0→0 |
| 30–60 | 5.100 | 5.100 | 130→130 | 18→18 | 5→5 | 0→0 | 0→0 | 0→0 | 0→0 | 0→0 |
| 60–90 | 22.533 | 17.200 | 211→310 | 65→12 | 148→126 | 0→0 | 0→68 | 81→0 | 157→0 | 14→0 |
| 90–120 | 122.000 | 62.000 | 2288→1370 | 93→20 | 39→61 | 0→0 | 0→351 | 115→0 | 1125→46 | 0→12 |
| 120–150 | 371.667 | 174.533 | 7366→4309 | 730→28 | 0→0 | 0→0 | 388→751 | 0→0 | 2308→145 | 358→3 |
| 150–180 | 505.900 | 375.667 | 10169→9397 | 2474→28 | 0→0 | 0→0 | 1280→1121 | 0→0 | 0→713 | 1254→11 |
| 180–210 | 607.167 | 486.700 | 8337→8538 | 1931→4 | 0→0 | 1→1 | 2456→1283 | 1446→0 | 1379→28 | 2665→4747 |
| 210–240 | 2.367 | 464.000 | 42→8074 | 3→0 | 0→0 | 0→0 | 4→1203 | 1→0 | 2→0 | 19→4643 |
| 240–270 | 13.700 | 30.633 | 214→540 | 21→0 | 0→0 | 0→0 | 42→70 | 24→0 | 32→0 | 78→309 |
| 270–300 | 4.000 | 44.633 | 75→775 | 2→0 | 0→0 | 0→0 | 6→143 | 2→0 | 6→0 | 29→421 |

The healed candidate has **23** strictly pre-180 s Torrent births in groups 6/6/3/3/5. A closing 180 s sample can include the first legal post-gate frame; the strict early counter uses the same <180 boundary as production.

## Mapped-rate acceptance

For each 30-second candidate window [t0,t1], sum baseline 15-second birth bins over [s(t0),s(t1)] and divide by that baseline span; compare the resulting baseline births/s with candidate births/s. The mapped baseline spans end at 180 s, before the baseline population cap. Bin totals independently reconcile with final-family births; all first-minute windows match. This compares closed-loop trajectories, not identical actor/intelligence/Needle states.

| Candidate window | Baseline schedule span | Baseline births/s in span | Candidate births/s | Change | Within ±25% |
|---|---|---:|---:|---:|---|
| 0–30 | 0–30 | 0.600 | 0.600 | +0.0% | PASS |
| 30–60 | 30–60 | 5.100 | 5.100 | +0.0% | PASS |
| 60–90 | 60–75 | 0.800 | 17.200 | +2050.0% | FAIL |
| 90–120 | 75–90 | 44.267 | 62.000 | +40.1% | FAIL |
| 120–150 | 90–105 | 60.400 | 174.533 | +189.0% | FAIL |
| 150–180 | 105–120 | 183.600 | 375.667 | +104.6% | FAIL |
| 180–210 | 120–135 | 274.533 | 486.700 | +77.3% | FAIL |
| 210–240 | 135–150 | 468.867 | 464.000 | -1.0% | PASS |
| 240–270 | 150–165 | 497.133 | 30.633 | -93.8% | FAIL |
| 270–300 | 165–180 | 514.600 | 44.633 | -91.3% | FAIL |

**FAIL: 7/10 windows exceed ±25%.** Implementing the authored age curve does not force the feedback-driven run to equal the old trajectory at that age. The later candidate population cap also suppresses arrivals. No extra multiplier or behavior change was chosen to force the target.

## Acceptance and limits

- PASS: authored clock boundaries/readers, shared hatch admission, minimum/maximum groups, one-Needle source, cooldown/cap, event exclusion, post-3:00 roster restoration;11 repeat-stable contracts, smoke and 58 response contracts.
- PASS: first-minute equivalence in the three natural seeds and the healed seed; observed early births/first-volley criteria; full 300-second reports and birth/loot ledgers.
- FAIL: ≥ 180 s median natural survival; ±25% mapped-rate target.
- PENDING: competent-player LVL2–4 in minute one and no death before3:00 on a first attempt. Bots do not substitute for these playtests.
- No full-run equivalence, real-device performance, deploy, economy or full approved-bundle acceptance claimed. T14 range/kiting/cooldown and T12 economy remain separate work.

Candidates are in `T13-spawn-curve.md`; none selected. Keep PR draft for policy/acceptance review.
