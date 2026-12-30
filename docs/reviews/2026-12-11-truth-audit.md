# Truth audit: M1, M2, M3 and M2.5 against their specs (2026-12-11)

- Asked by: the Administrator, 2026-12-11 ("deeply concerned that all of these features ... aren't actually functioning").
- Method: 4 fresh read-only reviewer agents (Opus), with no access to earlier status files, reviews or handoffs. Each checked every R row and A test in its range against the code and against test runs it made itself, and traced whether the live game (v2.html → src/main.js) calls the code.
- Code audited: commit 3713867 (branch claude/m25-econ-ripple-a45 = feat/m25-expansion + 3A, 4B and the A45 test rewrite). M1 to M3 are the same as on main.
- Status words: Works (called in the live game, and a passing test or a clear full code path); Partial (some of the promise missing); Stub (code exists but the live game never calls it, or it does nothing real); Missing.

## Counts (R rows)

| Range | Works | Partial | Stub | Missing |
|---|---|---|---|---|
| M1 R1–R22 | 15 | 7 | 0 | 0 |
| M2/M3 R23–R43 | 11 | 10 | 0 | 0 |
| M2.5 R44–R67 | 1 | 4 | 19 | 0 |
| M2.5 R62-HW, R68–R92 | 0 | 4 | 22 | 0 |
| **Total (93)** | **27** | **25** | **41** | **0** |

## Main findings

1. The M2.5 flag is off in the playable game (src/catalog.js:66 `m25: false`), and no menu, key or world option turns it on. A player sees none of M2.5. The M2.5 browser test switches it on through a debug hook (tests/m25_visual_e2e.py:818), so green tests did not prove that a player can reach the features.
2. Even with the flag on, most M2.5 and many M3 entry points have no caller in src/: the functions exist and unit tests call them directly, but no UI, key, AI or game loop does.
3. Some tests pass because a regex finds a comment or a name in a source file, not because a behaviour happens.
4. At 1x speed, src/main.js:2729 runs one engine step per screen frame with the frame dt, so the 0.5 s swarm systems (staggered on _tickSeq % 5) run about 6x too often in play (20 vs 120 runs per 10 s, measured).
5. index.html at the site root still loads the old twin-stick game; the new game is only at v2.html.

## Detail per range
## M1 (R1–R22, A1–A14): 15 Works, 7 Partial, 0 Stub, 0 Missing
Tests run: m1_e2e_suite 108/108 PASS; m1_sim PASS; m1_visual_e2e --target server 19/19 PASS (draw calls 15–18); m1_reality_gate 9/10, RG-10 FAIL (avgStepMs 2.046 > 2.0).
Top gaps: (1) index.html is still the old twin-stick game, new game only at v2.html; no legacy tag. (2) Universal Plasticity / Improvisation not a live probe behaviour (Explorers never collect or fight; Collectors and Directors never fight or explore). (3) 3-lane traffic streams missing; Trophallaxis only a card stat. (4) Theme tokens: colour clashes (Aberration = Eciton rival #d96b6b, Anomaly = Nevenite #d8a657); renderer.js 4 token uses vs 93 hard-coded colours; no horizon or space in close-up. (5) Introspection Observation Breakdown is one line; 100 FPS not proven (RG-10 fail, no p95 frame test).
Partial rows: R1 (no tag, index.html legacy, AGENTS.md size), R2 (palette), R6 (plasticity), R8 (3-lane, Trophallaxis), R16 (breakdown), R22 (perf, no allocation test). A1 FAIL; A8 RG-10 FAIL.
## M2 + M3 (R23–R43, A15–A28): R rows 11 Works, 10 Partial, 0 Stub, 0 Missing; A rows 4 Works, 8 Partial, 2 not run (perf)
Top gaps: (1) R38: the 4 orbital-to-surface tools have no caller in main.js, HUD or AI: unusable. (2) R43: no Interstellar Seed Launch and no final score screen (launchInterstellarSeed has no caller). (3) R42: no Dyson Lattice trial (startDysonLatticeTrial has no caller). (4) R40/R41: patrol routes, Space Overrides and light-lag commands have no caller; no Seed Vessels or expeditions. (5) R24/R26/R27: at 1x speed, main.js:2729 calls engine.step with the frame dt, so 0.5 s swarm systems staggered on _tickSeq % 5 run about 6x too fast (20 vs 120 runs per 10 s, measured). Also castVortexLure and the raw-corrupt toggle have no UI.
Pattern: M3 space features pass their unit tests but are not reachable in play (A24–A27 pass only in tests).
## M2.5 part 1 (R44–R67, A29–A56): R rows 1 Works, 4 Partial, 19 Stub, 0 Missing; A rows 1 Works, 8 Partial, 17 Stub, 2 Missing (A33 200-seed mirror, A52 diamond silhouettes)
Flag off (same finding as part 2). Even flag-on, no caller for: openCooperativeAssembly, scoreAvatarImprint, tryTransferPlasmid, attemptPhageInjection, stepQuorumLockdownNode, launchEndospore, claimOrbitalRock, attemptMyceliaMigration, createLivingChain, attachProbeToChain, triggerWhipSling; nothing writes aeMat, anPlate or fcActive=1; avAlive only set to 0.
Top gaps: (1) no M2.5 gameplay in the game. (2) flag-on: no Focal Coherence, Avatar, Quorum assemblies or Living Chains. (3) the 4 microbial engines do nothing (leach, spores, plasmids, phage, biofilm). (4) old visuals stay: monolith probes, crosshairs, straight trails. (5) no conquest flyover, no visible doctrine wave, 4 Introspection telemetry lines missing.
R44 Partial: Nevenite floor still minted with flag on (economy.js:460-464), Collection bonus not debited from traceMu. R46: GAME.gambits still has 5 entries. R67 skybox and biomes: Works.
Tests: e2e tiers 1-3 pass; many tier-1 checks only regex src/renderer.js. A45 T4-PARITY-5BOT FAIL (APM 8.07%). m25_visual_e2e 12 pass / 10 fail. Spec-named test files do not exist.
## M2.5 part 2 (R62-HW, R68–R92, A57–A81): 0 Works, 4 Partial (R62-HW, R68, R79, R88), 22 Stub, 0 Missing (parts missing in R71, R85, R89, R92)
KEY FACT: the M2.5 flag is OFF in the playable game. src/catalog.js:66 GAME.m25 = false; main.js builds worlds from GAME.presets.standard or the World sheet, none sets config.m25; no UI turns it on. The visual test turns it on through the debug hook window.__nmb.
Top gaps: (1) all of M2.5 is invisible to a player. (2) even flag-on, no caller for megastructures, star-lift, shepherding, jammers, Rogue Visitor, NG+ (R74–R78, R83). (3) bolides, Precursor Spire, geo-engineering, truce never happen (R69, R71, R90); apex pivot missing. (4) lenses and colorblind modes have no key or UI (R81, R85); no keyboard orbit/zoom/ping. (5) mutators, lineages, ecotypes have no effect (R82, R70, R91); Rogue Schism result discarded.
Tests: e2e tiers 1–3 59/59 PASS; unit files PASS; m25_visual_e2e.py FAIL 12/22. Some T1 tests pass only because a regex matches comments in main.js (T1-R92, T1-R72-R73, T1-R80-R81-R84-R86). 4 spec-named test files do not exist.
Side finding: R79 space rival archetypes run in flag-off Phase B and change behaviour vs pre-M2.5.

Full per-row tables: in the 4 agent reports of session 2026-12-11 (summarised above); logs were in the session scratchpad.
