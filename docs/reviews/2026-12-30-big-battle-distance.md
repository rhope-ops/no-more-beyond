# Big-battle distance scaling and transitions (2026-12-30)

Base: `origin/claude/nmb-big-battle` (`a41efc4d`). Branch: `ag/big-battle-distance`.

## Built
- True ship length at every distance: removed `grow` scaling from `big-stage.js` and `big-far.js`; `simple(C)` reuses `C.whole[4]` when `<= 900` tris or welds it while preserving tip triangles so every ship stays within 2 % of true length.
- Quiet constant-size markers (`big-far.js`, `big-stage.js`): 6.4 px diamonds in `#9fd6ff` (own) and `#ff7660` (enemy) dimmed below bloom; full `<= 10 px`, fade smoothly `10..22 px`, gone `>= 22 px` (`DIST.markerFull/markerGone`), ray-scaled to stay centered at screen edges; warmed in `warm()`.
- Screen-size hull loading & cross-fades (`big-stage.js`, `fleet-draw.js`): hulls load by screen size (`hullOn = 24 px`, hysteresis `hullOff = 18 px`), cross-fade `28..46 px` at `<= 10 %/frame` (60 fps) with complementary 4x4 Bayer dither and per-vertex scene lighting matching `lite.js`/`stage.js`; true-hull LOD changes cross-fade at `<= 10 %/frame` via twin `s.M2` sharing compiled programs; far engine glow fades across `46..70 px`.

## Numbers (software WebGL, same machine, seed 5, 90 s battle)
| Run | Progs after open | Median ms (before -> after, delta) | p95 ms | p99 / worst ms |
|---|---:|---|---:|---:|
| `sq-1366-g0` | `0` -> `0` | `2244.5 -> 2208.4` (`-1.6 %`) | `3331.3 -> 3249.2` | `3712.1 -> 3639.7` |
| `sq-1366-g4` | `0` -> `0` | `1036.2 -> 1036.6` (`+0.04 %`) | `1561.7 -> 1598.1` | `2056.6 -> 2769.5` |
| `fl-1366-g0` | `0` -> `0` | `1736.2 -> 1814.9` (`+4.5 %`) | `2916.5 -> 2939.2` | `2979.6 -> 3466.1` |

- Approach stills (`1366x768` and `2560x1440`, `40/30/20/15/12/8/4/2 km`, seed 5) inspected side by side: distant groups no longer inflate up to 2.6x or shrink during approach; tiny ships show centered blue/red markers that fade out before ships read cleanly; far-model colour/lighting matches true hulls with no visible pop during cross-fade (`20 km` at `2560`, `15 -> 12 km` at `1366`).
- Checks passed on HEAD: `big-distance.test.mjs` (2/2 pass on branch; fails on `a41efc4d` with `+143.7 %` error at 40 km), `big-warm.test.mjs` with `THREE_DIR` (3/3), `big-log.test.mjs` (2/2), `big.test.mjs` (22/22), `tools/check.py --lint`, `scripts/check_content.py --all`.

## Review findings (2 API reviews, $0.89 total)
1. **Review 1 (`f2c6048a`, 2 MAJOR, 2 MINOR):**
   - MAJOR: Marker `p.z +=` shifted screen center outward near edges -> fixed by uniform view-space ray scaling (`p.xyz *= ...`), re-verified in `1366x768` stills.
   - MAJOR: Hidden ships kept stale `q.want = true`, churning `swap()` -> fixed `rank()`, `swap()`, and `full()` to clear `want`/`blend` and skip hidden loads.
   - MINOR: Wrecks in cross-fade band blended intact far hull -> fixed `goal = 1` for dead wanted hulls.
   - MINOR: Partial far/hull fade could hard-swap LOD -> held `s.level` while `0 < fade < 1`, kept `blend = 1` while `q.f.lod` runs, and tested effective `blend * lodShare` every frame.
2. **Review 2 (`9ac207b2`, 1 MAJOR, 1 MINOR):**
   - MAJOR: LOD fade completion frame fell into `else` and assigned `l` directly, risking a hard swap if desired LOD reversed mid-fade -> fixed to draw `s.level` (`lod.to`) on completion and start any reversal fade on the next frame; added mid-fade reversal test.
   - MINOR: Far engine glow cut off at 60 px in one frame -> faded smoothly across `46..70 px`; added test.

## Not run and not proved
- Hardware graphics card frame times and real-time 60 fps visuals: this machine has no hardware graphics device, so all browser stills and timings ran on software WebGL (and `approach` stills script saw 1 pre-existing `fleet-depth` link present on base `a41efc4d` too when skipping renders, while all battle benchmarks built 0 programs).
- The final commit repairing the two Review 2 findings was verified by all Node tests, lint, and content checks, but was not sent for a third API review (2-review limit) and benchmarks were not re-run after the small Review 1/2 logic fixes.
