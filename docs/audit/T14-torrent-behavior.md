# T14 Torrent behavior

REVIEW [draft PR #48](https://github.com/rhope-ops/no-more-beyond/pull/48). Branch: `gpt/t14-torrent-kiting`, from current main `10fb74d`.
Scope: master-plan T14 and design.md §2 Normal / §11. T12 #40 and T13 #46 remain separate draft REVIEW PRs; their work is not copied or merged here.

## Implementation

- `GAME.enemyCombat.artillery` owns the written provisional values: range 880, band minimum 704, retreat factor 0.9 of the player's current speed stat, spacing 220, swarm support of three non-Torrents within 300, and interval `10 - 2 * clamp(I, 0, 1)`. No additional balance value selected.
- Torrent steering replaces the old 550-unit orbit. Supported band positions hold, inner Torrents retreat, outer Torrents approach at family speed. Stutter does not multiply the specified speed. Local soft separation shares the movement budget. Separation cannot pull a supported Torrent out of cover merely to improve spacing.
- A lazy spatial snapshot is rebuilt only on a swarm call in which a Torrent actually thinks. Reused coarse buckets hold the real admitted population, including units beyond the bounded responseRanged registry. Exact circular queries count live, emerged, uncaptured non-Torrents, excluding bosses. Group centroids provide search candidates; projected band candidates are checked for support once per planning snapshot and reused by every Torrent. This removes the prototype's repeated validation of the same candidate for each unit. Queries of the immediate destination and separation destination still use the live members. With no supported candidate the nearest known group is approached. This is a finite spatial heuristic, not a proof of globally optimal placement for every crowd shape.
- Buckets, member arrays, group anchors and steering scratch are reused. Storage is bounded by the admitted enemy population/high-water mark, not a new gameplay cap. Restart clears retained owner references. No render effect or new persistent per-enemy timer is added.
- Linked Torrents retain link ownership, reserve accounting and elite attack processing, while their family steering replaces the generic Hierarch positional orbit. Knockback, NAM pull, terrain/arena collision, stasis, staggered AI and the existing world/OVR clock paths remain active.
- Volley admission counts only living, emerged, uncaptured type-7 units within 880 inclusive of the player's position at launch. All admitted units count; the existing 24-source visual list is not a barrage cap. Once committed, field geometry/count/intelligence remain committed. Existing cell budget, predictive field, probe strategy, warning/impact timing, SLC pocket and artillery art remain unchanged.
- The shared beat is initialized and reset through one interval function. Intelligence is applied once, clamped only for the requested interval formula. Beat timing uses simulation dt; this does not reauthor the impact/OVR timing.

## Verification

Serial final verification against main `10fb74d`:

| Check | Result | Raw evidence |
|---|---|---|
| T14 owner contracts, twice | 20/20, stable `d0fdde790c65ca22`; main fails the new range-admission assertion as expected | `T14/contracts.json` |
| Response contracts | 58/58 PASS | `T14/response.json` |
| Unaffected weapons + saved-node oracle vs main, twice per tree | exact match `f944cf7152496fe7` | `T14/unaffected.json` |
| Battery recycling/committed source trace, twice | stable `bf39162dcfd2059d` | `T14/battery.json` |
| SWP contracts, twice | 27/27, stable `84c7f9606c4f37d1` | `T14/swp.json` |
| Baseline and candidate smoke | SMOKE PASS | final output in `T14/checks.json` |
| Full seeded comparison vs main | DIFFERENT first at `finale`, after the forced run-clock jump to 890 s introduces Torrents; preceding phases match. Intentional behavior change, no full-equivalence claim | output in `T14/checks.json` |

Seeded positioning uses 12 real Torrents, a stationary 120-enemy support ring and 60 seconds of real staggered swarm updates, scoring after 10 seconds settling. Median distance **800**, band occupation **100%**, swarm occupation **100%**, median nearest-Torrent distance **409.39**. Running versus firing checks at speed stats 215 and 430 confirm the running player closes and the firing player loses ground. At I=0, launch times are 10/20/30 s; at I=1, 8.0167/16.0333/24.05 s (within one 60 Hz tick per interval). Negative and >1 intelligence clamp to the endpoint beat; I=.5 gives 9/18/27 s.

Reproduction:

```sh
python3 tests/hardening/run.py --scenario torrent_behavior.js --ref 10fb74d --reference-error 'range/state admission wrong' --repeat --json work/t14-contracts.json
python3 tests/response/run.py --json work/t14-response.json
python3 tests/hardening/run.py --scenario battery_lifecycle.js --repeat --json work/t14-battery.json
python3 tests/hardening/run.py --scenario swp_contracts.js --repeat --json work/t14-swp.json
python3 tools/smoke.py
python3 tools/equiv.py --ref 10fb74d
```

Final contracts, response, unaffected-state comparison and smoke were rerun after caching group validation. Battery/SWP and the full seeded comparison above were recorded before this planner-only optimization; that runtime is reproducible from `T14/prototype/runtime.patch`. Exact final runtime/test file hashes are in `T14/source.json`. All browser performance observations use software WebGL; none establishes player-device FPS. Mixed-family scenes deliberately contain the changed Torrent positions and volley schedules: their costs are whole-scene observations, not isolated AI cost measurements.

`tests/hardening/torrent_behavior.js` isolates movement rates in a flat arena. It also exercises actual staggered owner updates, linked units, stasis, knockback, exact range/state admission, committed markers, swarm-cell boundaries, group fallback, coincident-unit separation, pooling and shared volley timing. A stationary supported crowd provides a reachable positioning scenario; its occupation fractions are not claims about natural survival or arbitrary moving crowds. An all-melee crowd can vacate the entire 704–880 band, making simultaneous band and cover occupation impossible; the authored fallback then takes priority.

Two response fixtures formerly placed their only Torrent outside the new range. They now launch from within range, retaining the existing probe, fixed-marker, SLC-pocket and contracting-arena assertions. The dedicated T14 contract separately proves out-of-range exclusion.

## Performance: gate remains open

All runs were serial at 1280×720, 100% quality, WebGL2 via SwiftShader, with the existing bench warm-up and measurement windows. The existing `tools/bench_pairs.py --once` startup adapter supplied queue 64 and a 120 s navigation timeout; the actual command is `python3 tools/bench.py <scenario> --label <unique-label>` inside each tree. Full per-run JSON preserves **every invalid attempt and retry**, not just the final result. `T14/performance-summary.json` indexes every observation and its status; stage manifests retain source fingerprints. No page errors occurred.

The pre-cache prototype completed three alternating BMR pairs and one mixed pair. BMR pair 1 lacks a valid reference. Across the two fully valid BMR pairs, mean sim was 10.255 → 10.765 ms (+4.97%, noise by the repo's <5% guidance), and draw 6.625 → 11.23 ms (+69.5%, unresolved). The one fully valid mixed pair was **sim 16.45 → 35.07 ms (+113.2%)**, draw 9.29 → 11.12 ms (+19.7%). This is unfavorable evidence, not an accepted performance result. The next reference job was interrupted to remove repeated per-Torrent candidate validation. All completed prototype samples and its exact runtime patch/hash remain under `T14/prototype/`.

After caching, the final Torrent contracts retain the same digest. A fresh serial reference/working mixed pair and BMR pair produced:

| Final observation | Status after automatic retry | sim / draw ms |
|---|---|---|
| mixed reference | INVALID, ≥500 ms stall | 18.00 / 9.80 |
| mixed working | INVALID, ≥500 ms stall | 33.37 / 12.41 |
| BMR reference | INVALID, ≥500 ms stall | 10.54 / 5.30 |
| BMR working | VALID | 11.92 / 6.97 |

There is **no fully valid matched final pair**. Invalid timings above are retained diagnostics only: do not compute a final improvement/regression percentage from them. The optimization removes repeated work but has not established performance acceptance; the large prototype mixed cost and draw difference remain open. The PR stays **draft**. Next engineering evidence should attribute mixed CPU/allocations and terrain/draw work using the existing profiler, then obtain valid matched canonical observations or the Administrator's device capture. No change to game quality, population limits or balance was selected to make these measurements pass.

## Held work and unselected candidates

- D8 already lists an alternative range of 1,248 (band 998–1,248). This PR implements the authored 880 / 704–880 default; it does not select the alternative.
- O-34 warning curves, late-game floors/modifiers, elite follow-up behavior, strategy probabilities and other open design questions are not filled in here. Existing values and presentation remain in place.
- Candidate follow-up: validate the T12/T13/T14 bundle after review, then repeat the natural survival/curve evidence from T13 and the Administrator's device benchmark. T13's survival/rate acceptance failures and T12's performance gate are not resolved by this isolated T14 report.
- If natural crowds cannot support both the band and cover targets, DESIGN can compare fallback priorities or group-search refinements using measured evidence. No change to the authored targets or a new balance curve is selected.
- The existing barrage text notice conflicts with the later design retirement rule (Q114–115); that pre-existing alert migration belongs to T21, not this behavior patch.

## Next queue

After T14 is REVIEW, no GPT TODO is ready: T19 needs T18 and the Administrator approval; T23+ needs T21. CC T20 needs T12/T13/T14 DONE. First ready DESIGN is T18 (then T21 and T28); CLAUDE-ONLY T24; ADMINISTRATOR T01 (T06 also ready).


Paste-ready prompts for ready lanes:

**DESIGN**
> No More Beyond: read docs/claude-context.md and docs/tasks/master-plan.md. Take the first ready DESIGN task, expected T18. Record the DAB spec and proposal for the Administrator per the task brief, mark the row, and end with the next prompts per the queue rules.

**CLAUDE-ONLY**
> No More Beyond: read AGENTS.md, CLAUDE.md, docs/claude-context.md and docs/tasks/master-plan.md. Take the first ready CLAUDE-ONLY task, expected T24: node-tree design and preview for the Administrator's approval. Preserve held conflicts, mark the row, and end with the next prompts. Never delegate this lane to GPT.

**ADMINISTRATOR**
> No More Beyond: take T01 in docs/tasks/master-plan.md. Review and run the branch-cleanup commands in docs/audit/branch-cleanup-2026-11-04.md and enable GitHub's Automatically delete head branches setting. Mark T01 DONE and refresh the next prompts. T06's device captures are also ready.

No ready GPT or CC implementation prompt: T19 waits for T18 plus approval, T23+ for T21, and T20 for T12/T13/T14 DONE. Review PRs #40/#46/#48 keep their documented gates; REVIEW is not DONE.
