# T13 — Normal spawn schedule and early Torrent arrivals

Branch `gpt/t13-spawn-curve`, from main `f05947c`. T12 is separately in draft
PR #40; its runtime changes are not a dependency of this task.

Authority: design.md §2 “Normal difficulty”, T13 and the Administrator's Nov 4 answer:
“Cap early Torrent births at 27, keeping every group at 3–6” (T13 cap clarification).

## Behavior-preserving extraction

Moved the existing inline density/pulse/hatch constants into `GAME.spires.spawn`
and formatted the owning `updateHives` code without changing values, clocks,
ordering or spawn admission. Starting-main smoke PASS; isolated extraction smoke
PASS; `tools/equiv.py --ref f05947c` EQUIVALENT `345df92156a212f6`.
Raw outputs: `T13/extraction-smoke.txt`, `T13/extraction-equiv.txt`.

The first extraction smoke attempt overlapped the large healed baseline: its
weapon timing windows advanced only 1.8 simulation seconds and NAM/CLR damage
checks failed. The overlapping comparison then hit the 120 s load timeout.
Both failed outputs are retained (`*-contended.txt`). Pausing only the fixed-
timestep diagnostic's child processes and rerunning the same unmodified code
serially produced the PASS/EQUIVALENT above. This diagnostic measures no wall-
time performance; pausing it does not change its seeded simulation clock.

## Policy and validation

Implementation and measurements are recorded below; the final matched-current-main acceptance tables are in [T13-current-curves.md](T13-current-curves.md). Curve reports
use actual update(), empty permanent skills and earned offers. Natural runs
are censored at death; healing runs expose a full five-minute curve and must
not be treated as competent-player or survival evidence.


## Authored policy implementation

`GAME.spires.schedule` holds (0,0), (60,60), (300,180), (600,600).
Needle cap, density, pulse interval/size, hatch ramp, family unlocks, Mega Needle
arrival and response birth growth read that clock. Rise/door/hatch timers still
advance by world dt; boss schedule, combat/stat clocks, kill thresholds and EXP
values retain run time. Existing rank/elite/giant eligibility and boss escort rules are unchanged; this task changes the named arrival-rate stages and ordinary family unlocks. The late schedule returns to identity after 10:00.

Before 3:00, random Torrent slots use the existing Shiver unlock fallback.
Only a Needle already listing Torrents in its roster may allocate a group from
its existing pending hatch batch. Group size 3–6 consumes normal pending,
per-frame, crawler and population admission; no extra population is injected.
One run-wide next-group time enforces ≥20 s between groups. The T13 cap clarification limits the early
birth total to 27; fewer than3 remaining slots never produce a partial group.
Events skip Torrent before 180 s; normal roster selection resumes at 180 s.

11 production contracts repeat-stable (`5e44f0a712151dae`), policy smoke PASS,
response58/58 PASS. The contract scenario initially checked a cooldown beyond
180 s, where ordinary Torrent selection is explicitly legal; corrected the
fixture to assert the cooldown only in the early phase (no policy change).

## Preliminary frozen-base observations (f05947c)

Natural loop/first-offer/SLC seeds11/29/47:
- Before death clocks:103.95 /104.80 /102.23 s; median103.95.
- After death clocks:114.82 /151.58 /142.25 s; median142.25 (**FAIL** target≥ 180).
- First Torrent births:90.067 /90.067 /90.017 s.
- First volley counts:6 /5 /4 (**PASS**3–6).
- All three first-minute window objects match before exactly (**PASS**).
- Every observed early group is3–6, comes from one Needle, is≥20 s after the
  preceding group, and total births per run are≤ 27 (**PASS**).

The authored schedule does not by itself meet its survival target. Do not infer
that slowing the schedule guarantees survival under aggression/kill/roster
feedback. No additional values were selected to force these bots to survive.
These are preliminary because main subsequently merged T27; preserve this cohort
and revalidate after integration rather than relabel it as current-main data.


## Integration

Main b225c44 (T27) and10fb74d (T16) merged normally. Only Current task text
conflicted; retained both agents' entries. Current-main smoke PASS, 11 spawn
contracts repeat-stable with the same digest, 58 response checks PASS; output
prefixes `T13/integration-*` (b225c44) and `T13/current-*` (10fb74d).
The usage-limit auto-review rejection during the pause executed no command;
resuming through normal approval review succeeded.

The curve observer now additionally bins final-family births by 15 seconds,
reconciles bin totals with total births, and can stream progress. Those bins
allow each 30-second candidate window to be compared with the corresponding
15/30-second interval on the original schedule. `--report-only` prints saved
family windows without rerunning a browser. No gameplay RNG/time is changed.
Final matched-current-main results: [T13-current-curves.md](T13-current-curves.md).
Natural median 104.05→142.25 s fails≥ 180;7/10 mapped-rate windows fail±25%.
First-minute windows match exactly, natural first volleys 6/5/4, early group rules
PASS in all tested runs; healed full-five-minute early total 23. Both full runs
reach45000 actors; no FPS inference. Raw `current-*.json` and validation summaries
retain identical fixture fingerprints, exact source fingerprints and all windows.
PR #46 stays draft for acceptance review; no additional values selected.

### Candidates only — no further balance values selected

- Review and validate the already-implemented T14 range/kiting/barrage changes
  (draft PR #48), then remeasure the bundle before changing T13's clock.
- If design revises the clock, compare the queue's D6(b) flat0.5× post-minute-one
  arrival alternative; its late-run behavior still needs an authored decision.
- Compare D7(b), first group at120 s, against90 s while preserving group/cap rules.

These are candidates, not permission to change the current authored defaults.


## Resume on current main (Nov 4)

Continued existing `gpt/t13-spawn-curve` and draft PR #46, merging main
`3e2b899` normally. The only merge conflicts were in handoff/queue documentation;
T24's approvals and preview are preserved. No gameplay values or code changed
in this refresh. T12 remains a separate draft PR #40.

`T13/resume-provenance.json` verifies the complete root JS/MJS/index runtime
fingerprints: current main equals measured reference `10fb74d`; merged candidate
equals measured candidate `dae209e`. All four natural/healed report source
fingerprints and the exact curve fixture hash match. The retained 300-second
family reports therefore still describe the current source. Reprinted the
30-second before/after family tables with the existing `--report-only` option
into `T13/resume-before-windows.txt` / `resume-after-windows.txt`.
The survival and mapped-rate failures above remain unchanged and explicit.

Fresh serial smoke, spawn/response contracts and BMR benchmark observations
are recorded under `T13/resume-*`. Benchmark validity and comparison results
are documented below; no natural trajectory or balance values were retuned.

Queue reconciliation found T14 already REVIEW in open draft PR #48 on
`gpt/t14-torrent-kiting` (head `ed7b35d`); copied its status, no runtime merged.
No GPT TODO is ready: T19 needs T18 + approval; T23+ needs T21.
Next ready rows: DESIGN T18; CLAUDE-ONLY T25 (T24 D13–D20 approved);
ADMINISTRATOR T01 (T06 also ready).
No CC TODO is ready: T20 waits for T12/T13/T14 DONE.


Benchmark follow-up: the first serial pair used a VALID retry on main and a
VALID first attempt on T13: sim 9.05→10.20 ms, draw 6.75→11.05 ms, swarm GPU
60.79→94.22 ms. The unfavorable observations are retained in
`T13/resume-bench-before.json` / `resume-bench-after.json`; this single pair
mixes cold and warmed attempts and is not a causal performance claim.
An additional three alternating pairs use the existing `tools/bench_pairs.py`.
That tool now retains each row's `attempts` before deleting its temporary file,
so automatic INVALID attempts are preserved alongside final rows. The patch
changes evidence retention only; benchmark setup/windows/thresholds are unchanged.


Three alternating BMR pairs completed at 1280×720, WebGL2, 100% quality and
4,000 probes, with zero page errors. All six final rows and every automatic
retry are retained in `T13/resume-bench-pairs.json`.

| Pair | Tree | Final status | sim ms | draw ms | Attempts |
|---|---|---|---:|---:|---:|
| 1 | base | VALID | 11.66 | 5.63 | 2 |
| 1 | current | INVALID: ≥500 ms stall | 12.04 | 4.98 | 2 |
| 2 | base | INVALID: ≥500 ms stall | 14.24 | 6.15 | 2 |
| 2 | current | VALID | 8.29 | 4.85 | 2 |
| 3 | base | VALID | 10.06 | 9.31 | 1 |
| 3 | current | INVALID: ≥500 ms stall | 13.61 | 4.96 | 2 |

3/6 final rows are VALID; 8/11 attempts are INVALID. No pair has two
VALID final rows. The tool's pooled `means` include invalid rows and must not
be interpreted as performance acceptance or a speedup. The initial unfavorable
pair is retained too. **Performance remains unresolved**; no draw/simulation
speedup or unchanged-cost claim is made. No further benchmark reruns are useful
on these unstable host observations without a change in measurement conditions.

Measurement candidates only: controlled fixed-work CPU profiling and a stable
same-device BMR comparison. The design candidates above (approved T14 bundle,
then authored D6/D7 alternatives only if chosen) remain unselected.
