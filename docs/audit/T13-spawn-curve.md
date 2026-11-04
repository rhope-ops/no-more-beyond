# T13 — Normal spawn schedule and early Torrent arrivals

Branch `gpt/t13-spawn-curve`, from main `f05947c`. T12 is separately in draft
PR #40; its runtime changes are not a dependency of this task.

Authority: design.md §2 “Normal difficulty”, T13 and Tyler's Nov 4 answer:
“Cap early Torrent births at 27, keeping every group at 3–6” (D12).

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
