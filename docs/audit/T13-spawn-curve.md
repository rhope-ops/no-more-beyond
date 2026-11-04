# T13 — Normal spawn schedule and early Torrent arrivals

Branch `gpt/t13-spawn-curve`, from main `f05947c`. T12 is separately in draft
PR #40; its runtime changes are not a dependency of this task.

Authority: design.md §2 “Normal difficulty”, T13 and Tyler's Nov 4 answer:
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

Implementation and final measurements follow before publication. Curve reports
use actual update(), empty permanent skills and earned offers. Natural runs
are censored at death; healing runs expose a full five-minute curve and must
not be treated as competent-player or survival evidence.


## Authored policy implementation

`GAME.spires.schedule` holds (0,0), (60,60), (300,180), (600,600).
Needle cap, density, pulse interval/size, hatch ramp, family unlocks, Mega Needle
arrival and response birth growth read that clock. Rise/door/hatch timers still
advance by world dt; boss schedule, combat/stat clocks, kill thresholds and EXP
values retain run time. The late schedule returns to identity after 10:00.

Before 3:00, random Torrent slots use the existing Shiver unlock fallback.
Only a Needle already listing Torrents in its roster may allocate a group from
its existing pending hatch batch. Group size 3–6 consumes normal pending,
per-frame, crawler and population admission; no extra population is injected.
One run-wide next-group time enforces ≥20 s between groups. The T13 cap clarification limits the early
birth total to27; fewer than3 remaining slots never produce a partial group.
Events skip Torrent before180 s; normal roster selection resumes at180 s.

11 production contracts repeat-stable (`5e44f0a712151dae`), policy smoke PASS,
response58/58 PASS. The contract scenario initially checked a cooldown beyond
180 s, where ordinary Torrent selection is explicitly legal; corrected the
fixture to assert the cooldown only in the early phase (no policy change).

## Preliminary frozen-base observations (f05947c)

Natural loop/first-offer/SLC seeds11/29/47:
- Before death clocks:103.95 /104.80 /102.23 s; median103.95.
- After death clocks:114.82 /151.58 /142.25 s; median142.25 (**FAIL** target≥180).
- First Torrent births:90.067 /90.067 /90.017 s.
- First volley counts:6 /5 /4 (**PASS**3–6).
- All three first-minute window objects match before exactly (**PASS**).
- Every observed early group is3–6, comes from one Needle, is≥20 s after the
  preceding group, and total births per run are≤27 (**PASS**).

The authored schedule does not by itself meet its survival target. Do not infer
that slowing the schedule guarantees survival under aggression/kill/roster
feedback. No additional values were selected to force these bots to survive.
These are preliminary because main subsequently merged T27; preserve this cohort
and revalidate after integration rather than relabel it as current-main data.
