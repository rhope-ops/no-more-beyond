# Card Editor rows measured from the game

All 44 active cards are covered at every declared rank: 210 rank records, six stored ordinary tiers (0–5), and 1,146 acquisition/continuation observations. The generated payload changes **15 cards / 1,227 rows**: 360 added, 720 removed, 147 modified. Six Generation game IDs change from `_multi` to `_generation`. The other 29 active cards keep their row values. The 21 whole-card MATCH records in the original audit are explicitly preserved and checked.

Row counts identify `(card, rank, tier, label)`; each removal, addition or changed endpoint counts once. The default `rows` copy is not counted again. Expanded ranks that inherit identical source rows are not counted as new numeric changes. Special cards use only their stored innate tier; ordinary cards use all six tiers.

## Run

From the repo root, using Python 3 and Playwright Chromium (`python3 -m pip install playwright`, then `python3 -m playwright install chromium`):

```sh
python3 tools/card_rows.py --merge /tmp/cards-with-rows.json
python3 tools/audit_cards.py --cards /tmp/cards-with-rows.json --rows-only --json /tmp/card-rows-proof.json --report /tmp/card-rows-proof.md
python3 tests/conformance/prove_card_rows.py
```

Optional full-catalog audit (expected exit 1 for the metadata/inactive issues below):

```sh
python3 tools/audit_cards.py --cards /tmp/cards-with-rows.json --json /tmp/card-rows-full.json --report /tmp/card-rows-full.md
```

Generator flags: `--output`, `--evidence` and `--merge` select output paths. The source `data/cards.json` and original audit cannot be used as output targets. `--merge` is a scratch catalog, not a sync. Claude must save a "Before sync" editor version per changed card, apply rows and corrected game IDs, then review prose separately before syncing. No card text, game code, editor record or design document is changed here.

## Measurement and baselines

Measurements reuse `tools/audit_cards.py` and `tests/conformance/card_probe.js`: seeded RNG, frozen Date/performance clock, disabled frame loop, fresh storage/context per weapon group, sound disabled. Every preceding rank is really taken at the same tier before measuring the next transition. Prerequisites are established for advanced cards. Numeric observations come from effective player state or real cast products, not card-preview formulas.

Existing printed baselines are retained: e.g. ROUND DAMAGE 7,227.2, ROUTE DAMAGE 106.15k, and collection radius 120. Step ratios/additive differences are projected onto those baselines; effective caps therefore reduce or remove later gains. Accumulation is cumulative from its original collection baseline. Event Horizon is cumulative from the original 110 radius (rank 1 → 220, rank 2 → 330), rather than applying rank 2’s incremental 1.5× to 110. New geometry labels use the observed initial state. Count-only SLC/SWP placeholders use actual before/after count states.

Force keeps damage/geometry labels, adds previously omitted SLC route width/blast radius, NAM throw range and DRN laser width, retains BMR pierce milestones, and puts SLC cost-cut milestones on Force. Recurrence effects are removed from Force/Generation. Generation contains counts only. For milestone-only SLC/SWP placeholders, the count row itself records the milestone; duplicate rows are not added.

Formatting follows the existing browser conventions: grouped small numbers, two decimal suffix digits above 10k, up to three decimals for seconds, two for percentages, stripped trailing zeroes. The proof compares examples directly to the browser formatter, including binary-rounding cases `417.95 → 417.9` and `1.265 → 1.26`. Previously matching rows retain their exact strings.

The audit fixtures now isolate Terminal Bloom to exactly one target, restore the player location, and grow the Diffraction orbit before testing protection. Their original editor values were correct; no gameplay fix or speculative row change was made for those fixture errors. Printed continuous values whose trailing decimal zero disappears receive only their actual display-digit rounding tolerance; discrete count claims remain exact.

## Proof

Generated rows SHA256: `72ea7efaa719b11e0270a0386bcaa1b165ed8ed7b04ed2da72aecf6d2bb203e4`. Source catalog SHA256: `c76b6a26717548b993f94790747ce59f152d16f8c715c1633cf80b5c8891f8dd`. Generator source commit: `ea39337f1000fdbd907b67c2a495dc5dd273dd54`. Generator: 9.136 seconds; fresh merged audit: 9.071 seconds. Both are below ten minutes headless.

Fresh active-row audit: **43 MATCH, 1 NOT MEASURABLE, 0 MISMATCH**; **2,227 matching claims**, one unresolved transfer-scope claim. `--rows-only` explicitly excludes inactive records, active flags and unbounded eligibility metadata; this result does not claim full card conformance. All measured numeric/categorical row endpoints match.

Independent repeat: payload and all 1,146 observations identical; all 21 original MATCH-card rows preserved; source catalog hash unchanged. Three corrupt-row controls (BMR damage, Event Horizon 165, Diffraction NULLIFY at rank 2) all fail. Changing runtime Force power from 0.20 to 0.21 in a disposable browser context produces 60 damage mismatches. The game files remain unchanged.

Baseline and Part A verification: smoke PASS; `tools/equiv.py --ref 60dc0c4` EQUIVALENT (`1c7489eef779f993`); all seven scenarios stable and equivalent against base `ea39337f1000fdbd907b67c2a495dc5dd273dd54` (22.84 s). Final Part B checks are recorded below.

Evidence: [measurements](card-rows-measurements.json), [fresh row proof](card-rows-proof.json), [row proof table](card-rows-proof.md), [stability / mutation / formatter controls](card-rows-validation.json), [full-scope residual findings](card-rows-full-scope.json).

## Per-card changes

| Card | Added | Removed | Modified | Total | Game ID |
|---|---:|---:|---:|---:|---|
| BMR_force | 0 | 0 | 41 | 41 | unchanged |
| BMR_generation | 0 | 78 | 37 | 115 | corrected |
| BMR_short_division | 0 | 0 | 0 | 0 | unchanged |
| BMR_postcognition | 0 | 0 | 0 | 0 | unchanged |
| CLR_force | 0 | 18 | 4 | 22 | unchanged |
| CLR_generation | 0 | 78 | 22 | 100 | corrected |
| CLR_delta_p | 0 | 0 | 0 | 0 | unchanged |
| CLR_culmination | 0 | 0 | 0 | 0 | unchanged |
| acquire_CLR | 0 | 0 | 0 | 0 | unchanged |
| DRN_force | 60 | 18 | 0 | 78 | unchanged |
| DRN_generation | 0 | 78 | 11 | 89 | corrected |
| DRN_diffraction | 0 | 0 | 0 | 0 | unchanged |
| DRN_lightcrown | 0 | 0 | 1 | 1 | unchanged |
| acquire_DRN | 0 | 0 | 0 | 0 | unchanged |
| drnAutomation | 0 | 0 | 0 | 0 | unchanged |
| NAM_force | 60 | 18 | 0 | 78 | unchanged |
| NAM_generation | 0 | 78 | 27 | 105 | corrected |
| NAM_event_horizon | 0 | 0 | 1 | 1 | unchanged |
| NAM_tidal_lock | 0 | 0 | 0 | 0 | unchanged |
| NAM_singularity | 0 | 0 | 0 | 0 | unchanged |
| acquire_NAM | 0 | 0 | 0 | 0 | unchanged |
| SLC_force | 138 | 18 | 0 | 156 | unchanged |
| SLC_generation | 60 | 198 | 0 | 258 | corrected |
| SLC_terminal_bloom | 0 | 0 | 0 | 0 | unchanged |
| SLC_long_goodbye | 0 | 0 | 0 | 0 | unchanged |
| SLC_legion | 0 | 0 | 0 | 0 | unchanged |
| SWP_force | 0 | 18 | 0 | 18 | unchanged |
| SWP_generation | 42 | 120 | 0 | 162 | corrected |
| SWP_refraction | 0 | 0 | 0 | 0 | unchanged |
| SWP_sunshard | 0 | 0 | 0 | 0 | unchanged |
| acquire_SWP | 0 | 0 | 0 | 0 | unchanged |
| swpAutomation | 0 | 0 | 0 | 0 | unchanged |
| precision | 0 | 0 | 0 | 0 | unchanged |
| vitality | 0 | 0 | 0 | 0 | unchanged |
| plating | 0 | 0 | 3 | 3 | unchanged |
| mobility | 0 | 0 | 0 | 0 | unchanged |
| assimilation | 0 | 0 | 0 | 0 | unchanged |
| accumulation | 0 | 0 | 0 | 0 | unchanged |
| precognition | 0 | 0 | 0 | 0 | unchanged |
| convergence | 0 | 0 | 0 | 0 | unchanged |
| dysonSwarm | 0 | 0 | 0 | 0 | unchanged |
| dysonSphere | 0 | 0 | 0 | 0 | unchanged |
| accumulationLegend | 0 | 0 | 0 | 0 | unchanged |
| arenaCollection | 0 | 0 | 0 | 0 | unchanged |

## Representative changes

Up to three changed rows per changed card are shown below; special cards with one changed row have one example. “Removed” rows belong to another path or describe superseded behavior.

| Card / rank / tier | Label | Original | Generated |
|---|---|---|---|
| BMR_force / 2 / 5 | ROUND WIDTH | 4 → 4.9 | 4 → 4.54 |
| BMR_force / 3 / 3 | ROUND WIDTH | 4 → 4.48 | 4 → 4.43 |
| BMR_force / 3 / 4 | ROUND WIDTH | 4 → 4.64 | 4 → 4.13 |
| BMR_generation / 1 / 0 | CYCLE | 0.085s → 0.08s | — |
| BMR_generation / 2 / 5 | PROJECTILES | 1 → 6 | 1 → 3 |
| BMR_generation / 3 / 0 | MILESTONE / PIERCE | 1 → 2 | — |
| CLR_force / 3 / 0 | FULL CHARGE | 1.5s → 1.17s | — |
| CLR_force / 8 / 5 | FAN ANGLE | 40° → 49° | 40° → 41.1° |
| CLR_force / 3 / 1 | FULL CHARGE | 1.5s → 1.17s | — |
| CLR_generation / 1 / 0 | CYCLE | 9s → 8.46s | — |
| CLR_generation / 3 / 0 | FULL CHARGE | 1.5s → 1.17s | — |
| CLR_generation / 3 / 5 | FOLLOW-UP RUPTURES | 0 → 5 | 0 → 2 |
| DRN_force / 1 / 0 | LASER WIDTH | — | 5 → 5.25 |
| DRN_force / 3 / 0 | MANUAL ORBITS | 2 → 3 | — |
| DRN_force / 1 / 1 | LASER WIDTH | — | 5 → 5.32 |
| DRN_generation / 1 / 0 | CYCLE | 14s → 13.16s | — |
| DRN_generation / 3 / 0 | MANUAL ORBITS | 2 → 3 | — |
| DRN_generation / 5 / 5 | DRONES | 1 → 6 | 1 → 4 |
| DRN_lightcrown / 1 / 5 | DRONES | 1 → 3 | 1 → 9 |
| NAM_force / 1 / 0 | THROW RANGE | — | 260 → 271.7 |
| NAM_force / 3 / 0 | PULL DURATION | 2s → 2.33s | — |
| NAM_force / 1 / 1 | THROW RANGE | — | 260 → 275.2 |
| NAM_generation / 1 / 0 | CYCLE | 14s → 13.16s | — |
| NAM_generation / 3 / 0 | PULL DURATION | 2s → 2.33s | — |
| NAM_generation / 3 / 5 | CORES | 1 → 6 | 1 → 2 |
| NAM_event_horizon / 2 / 4 | CAPTURE RADIUS | 110 → 165 | 110 → 330 |
| SLC_force / 1 / 0 | ROUTE WIDTH | — | 5 → 5.25 |
| SLC_force / 1 / 0 | BLAST RADIUS | — | 85 → 88.4 |
| SLC_force / 3 / 0 | REFUND / ENEMY | 0% → 1% | — |
| SLC_generation / 1 / 0 | ROUTE DAMAGE | 106.15k → 118.89k | — |
| SLC_generation / 1 / 0 | BLAST DAMAGE | 63.24k → 70.83k | — |
| SLC_generation / 1 / 0 | CHARGE RECOVERY | 5s → 4.7s | — |
| SWP_force / 3 / 0 | SAME-PATH RECASTS | 0 → 1 | — |
| SWP_force / 3 / 1 | SAME-PATH RECASTS | 0 → 1 | — |
| SWP_force / 3 / 2 | SAME-PATH RECASTS | 0 → 1 | — |
| SWP_generation / 1 / 0 | PATH DAMAGE | 103.89k → 116.36k | — |
| SWP_generation / 1 / 0 | CYCLE | 9s → 8.46s | — |
| SWP_generation / 1 / 0 | SAME-PATH RECASTS | — | 0 → 0 |
| plating / 4 / 5 | DAMAGE REDUCTION | 0% → 15.75% | 0% → 7.75% |
| plating / 5 / 4 | DAMAGE REDUCTION | 0% → 11.2% | 0% → 10.2% |
| plating / 5 / 5 | DAMAGE REDUCTION | 0% → 15.75% | 0% → 0% |

## Unmeasurable scope and unfinished items

**Numeric rows unmeasurable: 0. Scope-ambiguous rows: 1 (CLR_delta_p / TRANSFER RANGE).** The isolated test measures shield pressure at 45% and shield range at 130; the exposed-unit job reaches 100. The editor does not scope its range row. Its existing values remain unchanged; choosing recipients or changing game behavior requires a design decision.

**Placeholders:** SLC Generation adds arrival echoes only at ranks 3/6/9, with the current built echo behavior (O-07). SWP Generation adds same-path recasts only at 3/6/9 (O-13). Other ranks show unchanged counts, including rank 10. These measurements are not an approval of missing per-rank gains or future numbers. SLC cost reduction is measured as built; O-06 is not decided here.

**Inactive Recurrence:** BMR, SLC, SWP, NAM, DRN and CLR Recurrence all exist in the game but remain inactive/draft in the editor catalog. The task specifies active cards, so their IDs/rows/active flags are untouched. They need a separate editor activation/row pass to expose the full three-path model. Eleven other inactive catalog-only records remain unimplemented; Nevenite recovery remains inactive.

**Metadata:** full audit after merge still reports 30 active eligibility discrepancies: Precision, Vitality, Plating, Mobility and Assimilation each say `unbounded`, but live acquisition stops at their declared caps (six tiers each). No stat row can repair that contract. Full-catalog counts are 2,233 MATCH / 48 MISMATCH / 361 NOT MEASURABLE / 24 NOT IMPLEMENTED; the other 18 mismatches are inactive Recurrence flags. This PR does not hide those findings or change metadata.

**Prose needs Claude’s review during editor writeback:** the payload deliberately contains only rows and game IDs. All six Generation cards still contain speed/cycle/delay claims that their measured count-only paths do not implement. Examples: BMR rank 2 “Increases round speed”; DRN rank 2 “Increase sniper projectile speed”; NAM rank 2 “Increase core travel speed”; SLC rank 2 “Reduce the delay between arrival echoes”; SWP rank 2 “Reduce the interval between recasts”; CLR rank 2 “Reduce the delay between ruptures”. SLC echo radius, SWP recast width, CLR follow-up fan widening, NAM launch spread and DRN orbital spacing claims also need review. BMR firing-arc text may describe wider volley geometry resulting from more rounds, rather than an independent gain; it is not established by this row audit.

SWP Force’s “Widen each sweep path” text disagrees with the unchanged sweep-width state. Old rank-10 unlock text names unimplemented Farpoint (SWP Force), Coherent Array (DRN Force) and Aftershock (CLR Generation). Lightcrown’s numeric drone row is corrected to 9 (three formations × three drones); matching damage/formation rows stay unchanged. Event Horizon’s known text/row conflict is resolved numerically as instructed. No prose is silently rewritten.

No Card Editor/artifact writeback or live artifact rendering was verified here. No real-device performance benchmark is needed for these offline scripts/data; gameplay bytes are unchanged. Ordinary tiers 4/5 are synthetic editor probes, not naturally reachable offers. Full visual/audio/prose conformance and future balance remain outside this proof.

## Handoff

Part A was pushed as `89a32f3`. Part B contains the proof, reproducible controls and this report. Allowed scope is new output files plus the GPT-owned audit harness; AGENTS.md, code-review.md, game files, source catalog, design and editor-copy.js are intentionally not edited. Claude reviews/merges the PR and performs versioned editor writeback.

Final Part B: smoke PASS; equiv against `60dc0c4` EQUIVALENT (`1c7489eef779f993`); all seven scenarios stable/equivalent against Part A `89a32f3` in 20.74 seconds, zero page errors. Full evidence: [verification](card-rows-verification.json). Main advanced to `35ceef8` during the task (performance snapshot UI and version only); no card values changed. The branch remains on its tested base.

## Re-measured on main 2026-11-02 (Claude, after merging PRs #7, #8, #9, #11)
`data/card-rows.json` regenerated with `tools/card_rows.py` on the merged main. 39 of 44 cards are unchanged from the v40 payload; 5 differ (506 leaf values): BMR_generation, CLR_generation, DRN_generation, NAM_generation, CLR_delta_p. Card Editor write-back is still pending: Force policies, NAM migration (O-37, `docs/tasks/combat-card-migration.md`) and Generation/Recurrence cycle rows (O-07) need the Administrator's decisions first. No editor cards were written.
