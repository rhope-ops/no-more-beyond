# M2.5: wire the 41 stubs into the live game

- Asked by: the Administrator, 2026-12-11, decision 2A ("finished" = a player can reach it in the live game) and "carry on with the plan without asking".
- Source of the list: `docs/reviews/2026-12-11-truth-audit.md` (41 Stub R rows; main findings 1–5). Spec: `docs/specs/von-neumann-m2-5-expansion-spec.md`.
- Base: main 540c259 (PR #92 merged). One PR per stage; merge on green checks + fresh review 0 MAJOR.
- Known failures kept until the probe scale stage: A45 (+3.11%), parity smoke `--m25` 17/20.
- No design decisions in a stage: a worker lists candidates with trade-offs; the orchestrator asks the Administrator.

## Stages

| Stage | Scope (audit rows) | Done when |
|---|---|---|
| S1 Foundations | M2.5 on in the live game (finding 1); fixed 10 Hz sim step at 1× (finding 4); site root `index.html` opens the new game (finding 5) | a new game from v2.html runs with `engine.m25.enabled`; at 1× over 10 s of real time the 0.5 s swarm systems run 20 ± 2 times; `index.html` loads the v2 game; check.py PASS; e2e 62/63 (A45 only) |
| S2 Player core (R44–R67) | Focal Coherence, Avatar (scoreAvatarImprint, avAlive), Quorum assemblies (openCooperativeAssembly, stepQuorumLockdownNode), Living Chains (createLivingChain, attachProbeToChain, triggerWhipSling); R44 Nevenite floor and Collection debit; R46 gambit count | each function has a caller from input, AI or the game loop; a browser test reaches each from the live UI |
| S3 Microbial engines | leach, spores (launchEndospore), plasmids (tryTransferPlasmid), phage (attemptPhageInjection), biofilm, mycelia (attemptMyceliaMigration), orbital rocks (claimOrbitalRock); aeMat, anPlate writers | each engine changes game state in a live run; unit + live-run tests |
| S4 Visuals and UX | swarm diamonds and silhouettes (A52), curved trails, visible doctrine wave, conquest flyover, 4 Introspection telemetry lines, lenses and colorblind modes with keys (R81, R85), keyboard orbit/zoom/ping, theater/PiP, F9 profiler, codex | m25_visual_e2e 22/22 in CI; design and UI changes shown to the Administrator before the merge |
| S5 World events (R68–R92) | bolides, Precursor Spire, geo-engineering, truce, apex pivot (R69, R71, R90); megastructures, star-lift, shepherding, jammers, Rogue Visitor, NG+ (R74–R78, R83) | each event can happen in a live run; tests trigger it through the game loop |
| S6 Effects and tests | mutators, lineages, ecotypes take effect (R82, R70, R91); Rogue Schism result used; R79 flag-off drift; regex-only tests replaced by behaviour tests; 4 spec-named test files; A33 200-seed mirror | no test passes on a regex of source text; audit re-run shows 0 Stub |

Then: M6 audit (fresh Opus review), M7 E2E checks, playable page (deploy needs the Administrator's yes), Phase C C1–C6, the "E2E audit", the probe scale stage.

## Progress

- S1: merged 2026-12-11 (PR #95) and deployed (v2.2.0-m25).
- S3: merged 2026-12-12 (PR #96, `8d12f93`): microbial engines run from the live engine step from Mid Era. PROVISIONAL items and 2 MINOR left: `docs/handoff-history.md` ("M2.5 Stage 3"). Phase C prep: merged 2026-12-11 (PR #94): `docs/specs/phase-c-test-plan.md`.
- Probe look: decided 2026-12-12, "Blend" (see `docs/DECISIONS.md`); build after the lag fix (`docs/reviews/2026-12-12-lag-report/README.md`).
- Hand-off 2026-12-11 21:00 CST: `docs/reviews/2026-12-12-handoff.md`.
- S2: merged 2026-12-12 (PR #105, `5bc224a`), bundle + S2 test fix merged (PR #119, `51939fa`).
- S4: merged 2026-12-12 (PR #118, `82cc8c2`), Visual Gate 1 approved, 22/22 visual E2E green in CI.
- S5: PR #121 (`claude/m25-s5-world-events`, scope D1=A): planet events (R69 bolides & Spire, R71 truce & apex pivot, R89 vents, R90 quakes & storm steering) + autonomous R78 Rogue Visitor spawn; 12/12 `tests/m25_s5_world_events.test.mjs` PASS. Space player actions (R74–R78, R83) move to M3-reachability per Decision D1.
- S6: branch `antigravity/m25-s6-effects-tests` (2026-12-12): R82 all 6 mutators, R70 lineages (`lineageOfFaction`, `myceliaExposedTicks`, `myceliaFrag`), R91 live ecotypes (`vboPacked` bits `14..15`) & 10 Hz Rogue Schism (`P9`), R44 Collection Option A (`traceMu` debit), R79 flag-off drift guard; 4 spec-named runtime behaviour test suites added (`tests/m25_engines.test.mjs` 10/10, `tests/m25_parity.test.mjs` 4/4 incl. A33 200-seed mirror, `tests/m25_presence.test.mjs` 8/8, `tests/m3_m25_space.test.mjs` 9/9 — 31/31 PASS, 0 source-text regex assertions).
