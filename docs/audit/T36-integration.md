# T36 — interim integration and NMB testing build

Authority: master-plan T36 and the Administrator's Nov 6 request to integrate, then publish the existing NMB Site for testing. Branch: `gpt/interim`; starting reference: `a4dc716` (v56). Merge T12, T13, T14 in order, preserving T25b/c effects. No main push or history rewrite.

## T12 resolution

Kept T25b/c enhanced-root costs (including SWP 25), node cost reductions, Starting Reserve, Passive Recovery and Active Recovery. Combined T12 expiry/death-batch state with node initialization, and use pooled retirement after boosted partial collection. Benchmark accepts both `--nodes all` and `--pickups 384`.

Economy fixture now expects the newer SWP cost and explicitly checks all three Reserve effects, boosted partial collection plus expiry, free base weapons, enhanced costs and node cuts. Economy 11/11 repeat-stable; existing flight 23 contracts repeat-stable. Response 58/58 after correcting the legacy NAM fixture to own its D24 root (initial four failures retained under T36/t12-response-initial.*). These tests exercise enhanced pull/siphon; base NAM remains covered by smoke's D24 checks.

## Curve reference

The optional fresh baseline used the exact requested seed/options against isolated `a4dc716`. Stopped after the 240 s progress window when the swarm reached 45,000, retaining `T36/before.txt`; no complete JSON was produced. Its 180 s kills: 42,029 (T26 historical seed-11 reference: 42,248). Eight-minute comparison uses the recorded T26 reference (189,777 kills / 21 Echoes), not a claim of a fully matched fresh 480 s pair. The required integrated 480 s run follows after the merges.

## Publishing

Existing public Site: `appgprj_6ad6d0698bd08191a3e97cdd47ddd561`, https://no-more-beyond.saeraneth.chatgpt.site. Preserve its audience and hosting identity. Sites source helper is absent in this cloud image and unavailable through the cloud skill resource API; use ordinary credential-scoped Git and a static archive with the existing hosting manifest. Credentials stay in process memory/stdin. Only runtime files and published music/SFX assets are packaged; audition tracks are excluded. The GitHub engineering branch remains separate from the Site's own source repository.

## T13 resolution

Preserved T26's 900-second range and automatic progress logging while retaining T13 report-only output, optional progress format, final-family birth bins and early-group reporting. Updated the curve's NVN ledger to count uncollected fuel retired by T12 expiry/oldest replacement; the prior ledger incorrectly treated all retired pickups as conserved field fuel. No gameplay retuning.

## T14 resolution

T14 production code merged cleanly with T13; documentation conflicts retain the interim queue and all three task records. Enhanced NAM response-fixture correction retained alongside T14 range-valid fixture positions. Historical T14 prototype patch is retained byte-for-byte, including its pre-existing trailing whitespace; new source changes pass whitespace checks.

## Checks prepared before publication

- Starting smoke and smoke after each ordered merge: PASS.
- T12: 11 economy/Reserve/root contracts, repeat-stable; 23 pickup-flight contracts, repeat-stable; response 58/58.
- T13: 11 spawn-schedule contracts, repeat-stable; short curve completes with both NVN ledgers within floating-point tolerance.
- T14: 20 Torrent contracts repeat-stable with original digest `d0fdde790c65ca22` (median distance 800, band/cover occupation 100%, nearest-Torrent median 409.39 in the controlled supported crowd).
- Music runtime: 24/24. Packaged published music: 153 assets hash/byte-checked and fully FFmpeg-decoded within engine duration tolerance.
- Current OVR shader: real EGL compile/link/render PASS after adapting the archived Site check to the current shader uniforms/transparency semantics; stale-check initial failure retained in `T36/egl.txt`, corrected result `T36/egl-current.txt`.
- Static HTML/CSS references: 87 checked, none missing.

Source behavior intentionally changes, so the new integration reference is `a210a05`; this is not a claim of whole-run equivalence to v56. Runtime stays frozen during the long curve and benchmark observations. Existing T13 natural-survival/mapped-rate targets and device-FPS acceptance remain playtest limitations; no balance multipliers selected to force them.

The combined stress harness now accepts `--enemies 1500|4000`, seeds 300 initial rifle casts, and explicitly owns enhanced NAM's root. A separate post-measurement mass-death phase exercises real damage/cleanup, the bounded NVN field and expiry/recycling at both populations. The arsenal isolation fixture now injects the real benchmark RNG and configuration/helper block along with setup; this supplies the optional node/pickup flags, layer helper and zoom helpers without duplicating their logic. Stress navigation uses the existing tools’ 120-second startup allowance; measurement windows stay unchanged. These are test compatibility/workload changes, not gameplay changes.

## Completed eight-minute curve and Echo change

Command: `python3 tools/balance_sim.py docs/audit/T36/after.json --curve --seconds 480 --seeds 11 --immortal --slc --movement loot --policy focused`, followed by `python3 tools/echo_income.py docs/audit/T36/after.json --minutes 3 8`. No runtime source changed during observation; its fingerprint matches the frozen integration reference.

| Minute | Before kills | After kills | Before Echoes | After Echoes | Echo change |
|---|---:|---:|---:|---:|---:|
| 3 | 42,029 (fresh v56) | 26,135 | 7 | 6 | −14.3% |
| 8 | 189,777 (recorded T26) | 96,884 | 21 | 17 | −19.0% |

The eight-minute change exceeds the handoff's under-10% expectation. The formula stays `floor(seconds/36) + min(8,floor(kills/20000)) + 8 on victory`; no income or cost retuning was selected. At eight minutes the new result is 13 time Echoes + 4 kill Echoes. Historical-versus-fresh comparison limit is stated above and in `T36/echo-comparison.json`. This immortal, earned-offer bot is not a human income/difficulty acceptance result.

Run: 480 s, LVL 27, 96,884 kills, peak 45,000 alive, zero page errors. Player fuel ledger error 0; drop ledger residual `8.73e-11`, including 126,634.92 NVN retired through expiry/replacement; 2,460 collected and spent, final fuel 100. First Torrent 184.77 s (no pre-180 s groups on this trajectory); first volley 194.18 s with 3 sources. Raw report includes every 30-second family window, 15-second birth bins, groups, volleys, options and source/fixture fingerprints.

## Combined regression and stress results

Final response 58/58 PASS; SWP 27/27 repeat-stable (`84c7f9606c4f37d1`); committed artillery owner recycling repeat-stable (`bf39162dcfd2059d`); all six arsenal ownership exclusions PASS; saves including v33 full-refund migration repeat-stable (`020dbf516e985a11`).

Both stress workloads PASS with 300 initial rifle casts and four enhanced NAM fields. 1,500 enemies: 24 telegraphs, 1,026 artillery cells; mass cleanup 1,500 → 0, 258 NVN pickups → 0 on expiry, 258 objects recycled. 4,000 enemies: 24 telegraphs, 1,027 cells; mass cleanup 4,000 → 0, NVN saturates at 384 then expires to 0, all 384 objects recycled. No non-finite/captured actor states; effects remain within registry limits. Allocation profiling excludes setup and the separate mass-cleanup phase. Raster artifacts are artificial scripted stress scenes (RAF disabled), not a device-FPS or final-art acceptance claim.

## Final benchmark interpretation

Three serial alternating reference/current pairs were collected for each scenario at 1280×720, 4,000 probes, quality 100%, WebGL2/SwiftShader. Every attempt and automatic retry is retained. BMR has **2/3 fully valid matched pairs**: sim 10.410 → 9.135 ms (−12.25%), draw 7.105 → 7.440 ms (+4.71%, within the repo’s 5% noise guidance). No causal CPU speedup is claimed. Pair 3's reference is invalid after retry (≥500 ms stall), so the entire pair is excluded from means.

Mixed has **0/3 fully valid matched pairs**: candidate pairs 1/2 are invalid; reference pair 3 is invalid. Diagnostic sim observations are reference 15.16 / 14.13 / 14.18 ms and current 29.80 / 26.68 / 21.44 ms. These are unfavorable but cannot establish a matched regression percentage. T14's performance gate remains open; the Administrator's native Shift+B/Shift+P is still needed. No quality, population, balance or validity thresholds were changed to force a result.

The imported benchmark helper still averaged invalid samples. Fixed `tools/bench_pairs.py` to summarize only fully valid matched pairs and emit null timings when none qualify; `--report-only` recomputes completed reports without browsers. `python3 tests/perf/bench_pairs_summary.py` PASS: invalid counterpart excludes the entire pair, no valid pair yields null, all raw observations/attempts and the input remain unchanged. Original unfiltered output is retained as `T36/bench-pairs-unfiltered.json`; corrected `T36/bench-pairs.json` and `T36/performance-summary.json` are authoritative. This changes postprocessing only; no benchmark or gameplay measurement was rerun/altered.

Combined conflict-resolution diagnostic: `tools/bench_pairs.py --once bmr-4000 --nodes all --pickups 384` is VALID, 12.25 ms sim / 11.91 ms draw, exactly 384 pickups, WebGL2 and zero page errors. This unpaired maximum-node/pickup workload verifies both flags coexist; it does not establish a performance change or device FPS.

## Packaged Site QA and handoff

The prepared static package contains the frozen `a210a05` game, generated card copy, the five runtime music modules, both published music manifests and their assets, SFX, art/fonts and Node Field stop-gap. Packaged load/start QA waits for probe/terrain warm-up, confirms T36 constants and game v56, and records **zero page errors and zero HTTP errors**. Representative NVN raster (`T36/packaged-nvn.png`, removed at T35 for the 500 KB limit; in gpt/interim history at `dfc3792`) inspected: visible purple diamonds and fading late-life pickups; no geometry/color redesign.

Published successfully on 2026-11-06 to the existing Site as **Site version 42**: https://no-more-beyond.saeraneth.chatgpt.site. Public audience preserved. Native deployment `appgdep_6aee585a49008191b1ed500cb2c9281f` returned `succeeded` with this canonical URL; the Codex browser handoff was accepted/queued. Site source commit `4b9bd5686e049329d69f0d8625580e989f6b6d1e` and the archive exactly match the saved version. Game code remains v56 + T36, behavior reference `a210a05`; engineering validation checkpoint `982bdbe` was pushed to `gpt/interim` before publication. The original GitHub main branch was not pushed. Deployment provenance is retained in `T36/deployment.json`. No native-device FPS acceptance claim; the Echo decrease and original T13 balance limits remain playtest findings.

Next ready prompts:
- GPT: No More Beyond: read AGENTS.md, CLAUDE.md and docs/tasks/master-plan.md; work on gpt/interim and take T07. Preserve T36 and its open performance/device gates.
- The Administrator: Playtest the T36 NMB Site build, run Shift+B and capture Shift+P during lag; confirm D6–D10/D27 from the master plan. T01 branch cleanup is also ready; use its listed commands.
