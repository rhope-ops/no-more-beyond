# Code review: v37 as imported (2026-10-29)

Measured with Chrome DevTools CPU profiling, JS coverage and DOM-write counting in headless Chromium (`bench.js` scenarios plus a natural run). Headless rendering is GPU-bound, so the measurements below concern JavaScript and DOM work, not GPU cost.

## Verdict

The per-frame engineering is mostly sound; the architecture is not. Hot paths were written with care, but every revision was appended as a new layer instead of changing existing code, so the codebase carries large amounts of overridden and duplicated work.

## What was done well

- **Object pooling** for enemies, bullets, particles and gems. Garbage collection is 0.2–0.8% of samples.
- **Spatial grid** with incremental re-bucketing (`density.js`), so collision checks are local.
- **Staggered AI** (`updateConvergenceSwarm`): far enemies update every 4–32 ticks; separation samples 2 neighbors instead of all pairs.
- **Instanced WebGL2 swarm** with a canvas fallback; tile-based overdraw culling.
- **Explicit budgets** for every effect pool, matching the design doc.

## Problems, by evidence

| # | Problem | Evidence | Impact |
|---|---|---|---|
| 1 | Append-only layering | `start()` wrapped 16 times; ~100 functions fully replaced by later files but still shipped | Every change must trace several files; old logic can resurface |
| 2 | Code that never runs | 296 KB of 989 KB JS (30%) never executed in a full benchmark run (upper bound; boss, finale and some casts not exercised). `moon.js` 73%, `pressure.js` 71%, `siege.js` 63% unused | Parse/compile cost and reading cost for every session |
| 3 | Redundant DOM writes | 56 DOM writes per frame. The ability dock is rewritten by 3 layers (`refinement.js`, `convergence-art.js`, `fidelity.js`), about 39 writes/frame, whether values changed or not. The DPS readout is written by 4 layers (2.3 writes/frame) | Style/layout invalidation every frame on real devices |
| 4 | Hottest JS is enemy update + grid rebuild | At 4,000 probes: `updateConvergenceSwarm` 27% and `updateSpatialGrid` 15% of JS time; the full grid pass runs every tick below 10,000 enemies | Main scaling cost; acceptable but improvable |
| 5 | Allocation in formatting | `formatDps` calls `toLocaleString` with options (builds a formatter each call), up to 4 times per frame; 1–2% of JS | Small, trivial to fix |
| 6 | Resolution thrash risk | `adaptResolution` resizes all 3 canvases when displayed FPS < 58 and recovers at ≥ 60, 4–8 s apart. `resize` was 1.4% of samples in a natural run. On a 60 Hz display, rounding jitter around 58–60 can oscillate | Periodic hitches from canvas reallocation; needs a real-device check |
| 7 | Stale configuration | NVN costs 20/35/40 in `catalog.js` and `nevenite.js`, overwritten to 30/50/75 at startup; `GAME.version` set by 9 files; legacy 20-item `upgrades` table in the core | Misleading to anyone reading the obvious file |
| 8 | Dead developer tools | `#qa` panels in 9 files only work on host `terminal.local` | Noise |
| 9 | Missing build tooling | `card-art.js` (261 KB) generator script absent | Card art can only be hand-edited |
| 10 | No automated checks | No tests or smoke check; only manual play | Regressions found late |

## Plan and progress

- [x] T36 interim integration: T12 → T13 → T14 with T25 node effects preserved; smoke, owner contracts, response, SWP, recycling, saves, arsenal and mass-death/expiry stress PASS. Curve and Echo change recorded (21 → 17 at 8 min); valid-pair summary repaired and tested. Mixed/device performance acceptance remains open. `docs/audit/T36-integration.md`.

- [x] T12 NVN economy: apply Normal values, drop-time-only merging, 10-second decay and bounded shimmer; oldest-pickup replacement per Tyler. Smoke, 9 economy contracts, 23 flight contracts, 58 response checks and standard equivalence PASS; default-size benchmark INVALID, performance gate recorded for review. Evidence: `docs/audit/T12-nvn-economy.md`.
- [x] T13 implementation and validation prepared: Normal spawn clock, shared-budget early Torrent groups, full before/after curves; smoke, 11 spawn contracts and 58 response checks PASS, extraction EQUIVALENT vs f05947c. Draft PR #46 REVIEW: survival 142.25 s <180 and 7/10 mapped-rate windows fail; acceptance remains open, no retuning selected. Refreshed on main 3e2b899: source/fixture fingerprints preserve the full curve evidence; fresh smoke/contracts PASS; three BMR pairs have no fully VALID pair (performance unresolved), with every attempt retained under `docs/audit/T13/resume-*`. See `docs/audit/T13-current-curves.md`.
- [x] T14 implementation ([draft PR #48](https://github.com/Duxalian/no-more-beyond/pull/48)): supported Torrent band/spacing/retreat, range-based volley admission and a single intelligence-interpolated beat. Final 20 Torrent contracts, 58 response contracts, unaffected weapons/saves and smoke PASS. Draft performance gate remains open (prototype mixed sim +113%; final matched pairs invalid). Evidence: `docs/audit/T14-torrent-behavior.md`.

- [x] T03a: mapped all 41 PR #20 review removals to superseding decisions or retained/restored clauses, restored unsuperseded Hierarch/DRN/NAM details, and integrated current main. Evidence and validation: `docs/audit/pr20-removal-map.md`.
- [x] T04 benchmark validity: rAF-aligned spike counts, worst/refresh-interval reporting, explicit invalidity reasons and one retained retry; regression commands and raw evidence in `docs/audit/T04-bench-validity.md`.
- [x] T09: EXP/NVN pickup flight clock, nondecreasing acceleration/speed floor, full-pool field retention and pooled-state reset; validation/evidence in `docs/audit/T09-pickup-flight.md`.
- [x] T08e authorized evidence preparation: corrected 30 s final-family/HP/EXP/NVN report, source/ledger/repeat checks,46 grouped missing-value items and17 conflicts. Candidate values remain unselected; T08 DESIGN/T03 dependency is unchanged. See `docs/audit/T08-evidence.md`.
- [x] T27 conventional SWP implementation: 27 stable missile/input/pool/OVR/clock contracts; 58 response contracts; smoke; unaffected weapons and saved SWP IDs exactly match main16d74be (`f944cf7152496fe7`). Performance/review evidence: `docs/tasks/t27-swp-missiles.md`, PR #37 (BMR sim+5.36% unresolved; stress624 peak/drawer1.075 ms); no full legacy-SWP equivalence claim.

- [x] Draw-lag task 3 implementation/checks: private pooled math cache, shared empty sound options and deferred ordinary linked-unit position writes preserve exact state. Smoke, b02e42c equivalence, 58 contracts, strict graph/cache traces and both required 3-pair matrices pass their assertions. Isolated mixed CPU -21.2%; canonical mixed sim +8.6% remains unresolved, with no whole-game speedup claim. Evidence: `docs/audit/frame-spikes-performance.md`.

- [x] Draw-lag task 2: six minus-one arsenal scenes, real owned-weapon metadata, bounded asynchronous optional swarm GPU queries and separate HUD CPU reporting. Ownership/lifecycle tests, smoke/equivalence/draw and three mixed benchmark pairs checked; no weapon look changed. Evidence: `docs/audit/frame-spikes.md`.

- [x] Draw-lag follow-up task 1: bounded preceding-frame spike attribution, direct draw-call timings, Shift+P/bench output; smoke, simulation/draw equivalence, focused recorder tests and three alternating BMR pairs pass. Readback/allocation evidence and restricted-file needs: `docs/audit/frame-spikes.md`.

- [ ] Block 0 final acceptance (Nov 3): main merged; SLC shadow regression repaired with a failing-before/passing-after test. All seven working scenarios stable/error-free, five of seven comparisons to requested `0bb52b1` pass; label drift and broken cards reference investigated. Three alternating benchmark pairs: simMs -17.7%, drawMs +21.0% (cause unresolved). Block 1 held; see `docs/audit/block-0-review.md`.

- [x] November 2 Claude merge review: PRs #7, #8, #9 and #11 merged; #5 closed (already on main; rows re-measured, 5/44 cards changed); #10 music held (+238 MB binaries). Headless bmr-4000 after #8/#9: sim +6.4%, draw +21% vs 5d6156f. Needs real-device Shift+B. Card Editor write-back held pending Force policies, O-37 NAM migration and O-07.

- [x] November 1 merge preparation: source 62393fc retained; available Hierarch/enemy decisions and provisional OVR timing reconciled; user-supplied Segments 1–12 and recovered Segments 13–16 reconciled; Segment 17/O-49/O-50 conflicts explicitly tracked in `docs/tasks/design-review-merge-prep.md`. All supplied segments reconciled; unresolved decisions remain explicit.

- [x] November 1 DRN elite-first targeting regardless of family, immune-target behavior, conventional base/NVN enhancement, perfect following and no missile interception recorded online. Health/distance ordering remains O-44. Next: CLR.

- [x] November 1 NAM base grenade/NVN magnetism, detonation fuel/conservation, collision, automatic detonation and Mythic-only extra cores recorded; SWP rapid feedback/provisional stages and shorter later barrage impact times recorded. Next: DRN; implementation/editor migration pending.

- [x] November 1 SWP/DRN targeting attribution corrected; boundary waste/two overlays, reactive red→amber/yellow→green interception and conventional free pre-NVN active recorded online. Next: NAM. No gameplay/card changes.

- [x] November 1 final SWP passive/flat activation/elite targeting/ground-boundary decisions recorded online; smart-versus-dumb boundary handling and awareness scope remain explicit handoff questions.

- [x] November 1 SLC base charge/sequential recovery, paid Interdict truncation, valid-destination shimmer and no DSH fallback recorded. Reported hit-based NVN refund remains unverified migration work.

- [x] November 1 duplicate draft-card catalog removed from design; shared contracts/limits and deprecated Automation concept retained. GEN broadened to generative functionality. Node appendix awaits §9 review.

- [x] November 1 shared PWR-damage/GEN-activation-speed/AUX-enhancement rules and BMR refinements recorded; armor status and card-doc ownership boundary flagged.

- [x] November 1 editor-minimum/offset ceiling, universal and post-cap one-stat repeatables, fixed transformative power and display-name mapping recorded online; values remain O-07/O-47.

- [x] November 1 exclusive Mythics/specific recipes/drafted acquisition and ordinary minimum-tier direction recorded online; O-46 recipes and O-47 tier/offset details remain open.

- [x] November 1 PWR/GEN/AUX labels, removal of orphan time gates, two paired Mythics per weapon and cross-weapon Omniversal prerequisites recorded online; implementation/editor migration pending.

- [x] November 1 SWP prototype geometry/interception feedback and slight DRN motion/no per-interception fuel decisions recorded online; visual pass still pending.

- [x] November 1 SWP fixed payload/cost, random footprint-only targeting, optional interception upgrade and DRN projectile-destroying perimeter recorded online; side progression remains O-45.

- [x] November 1 NVN economy/DRN barrier/SWP missile redesign and Automation deprecation recorded online; implementation and card migration pending O-44/O-45.

- [x] November 1 mouse bindings/99% provisional slowdown/difficulty-only scaling recorded online; CLR confirmation and controller mappings remain O-43. No gameplay change or local check this checkpoint.

- [x] November 1 aiming/dash-safety/discovery-reward decisions recorded; O-43 bindings/slowdown and O-44 DRN proposal remain unresolved.

- [x] November 1 DSH/tutorial continuity, first-mission SLC affordability and space-only skip recorded; exact conditions remain in O-41/O-42.

- [x] November 1 opening/Needle/NVN-activation redesign recorded; implementation remains pending O-41/O-42 and the design-review backlog.

- [x] November 1 opening mission-record continuity decisions recorded; implementation remains on the design-review backlog.

- [x] November 1 extracted NVN definition recorded: total collected, excluding starting fuel.

- [x] November 1 mission dating: start date, local day/month, fictional year after 2200 recorded; exact year remains open.

- [x] November 1 opening diagnostic review: previous mission date plus duration approved; prototype/integration distinction recorded in design-review backlog.

- [x] November 1 design review §2 combat-clock start recorded; opening implementation remains pending.
- [x] November 1 design review §1 decisions recorded; further discussion tracked in `docs/tasks/design-review-2026-11-01.md`. This is documentation review, not another cleanup block.

Each item is committed separately. A session that stops mid-way resumes from the first unchecked item.

**1. Quick wins**
- [x] 1.1 Smoke test (`tools/smoke.py`): loads, starts a run, casts every weapon, checks for errors and damage
- [x] 1.2 Single-owner, write-on-change ability dock and DPS readout (56 → 2.8 DOM writes/frame; removed 3 dock layers and 2 dead `updateDps` wrappers)
- [x] 1.3 Cached number formatters
- [x] 1.4 Stale constants removed: NVN costs live only in `GAME.nevenite.costs`; `GAME.version` set once in `catalog.js` (8 overrides removed)
- [x] 1.5 Dead `#qa` code removed (14.9 KB across 11 files)
- [x] 1.6 NAM Automation removed at its source (design.js), plus the v36 shim that stripped it at runtime; smoke test now guards it

**2. Three-path weapon split** (one owning file per weapon and for drafting; delete superseded layers)
- [x] 2.1 Path/rank data model: `GAME.paths` in `catalog.js`; gaps listed in design doc open items O-07, O-09 and O-13
- [x] 2.2 Drafting module: `drafting.js` owns cards, eligibility, offers, taking cards, stat gains and path ranks; superseded drafting code removed from `design.js`, `ring.js`, `convergence.js`, `siege.js`, `pressure.js`, `refinement.js`, `expansion.js`, `progression.js` (`tools/deadcode.py`)
- [x] 2.3–2.8 One weapon at a time into `weapon-<w>.js` (`tools/extract.py` moves live definitions; chains consolidated by hand)
  - [x] BLK (`weapon-blk.js`: rifle fire, volley emit with 3 layers merged, rifle echoes, hits, fracture, ricochet)
  - [x] SLC (`weapon-slc.js`: releaseSlice gate + cast merged from 2 layers, targeting, shadows, echoes, drawing)
  - [x] SWP (`weapon-swp.js`: input, volleys, paths, recasts, charges; queueConvergenceSweep, randomSweepVolley, sweepBudget, updateOrbital merged from their layers; 4 aliases collapsed)
  - [x] NAM (`weapon-nam.js`: 22 functions moved; captureNab, castConvergenceNAM, detonateNab, repeatConvergenceNAM, drawArsenal chains made static with `tools/staticchain.py`)
  - [x] DRN (`weapon-drn.js`: 22 functions; deployDrone's 3 dead layers removed; hunter and update aliases collapsed; triggerAutoDrone keeps the convergence hunter it always used)
  - [x] CLR (`weapon-clr.js`: 22 functions; fireCLR is one function (NVN gate + designCLR); cancelCLR, clrDirection, leftWeaponDown made static)
- [x] 2.9 (code done by GPT, merged; Claude still runs the real card sync to pull subtitles from the Card Editor) Card face catch-up with the Card Editor (design doc: Presentation, Cards): carry the per-card `subtitle` field through `tools/sync_cards.py` into `editor-copy.js`, draw it under the card name in the draft cards, and apply the fixed three-row stat area. Re-sync cards afterward.
- [x] 2.10 (done by GPT, merged; Omniversal display-only until O-29) Rarity rename and new tiers in game (design doc Section 8): Planetary…Cosmic labels; Omniversal as tier 6 with its transcendent-light halo (performance-checked, reduced-motion safe) once O-29 is decided; Innate spectrum card. Update `tools/sync_cards.py` rarity names. Until then, sync shows tier 6 cards as Cosmic and flags them.

**Dead-layer removal (all systems):** `tools/layers.py` removed 88 globals' dead layers (layers a later install replaced without keeping). Zero remain.

**2b. Consolidate remaining systems** (one per session)
- [x] Run setup: `start()` in `index.html` now calls each module's named step in the original order (16 wrapper layers flattened by `tools/flatten.py`)
- [x] Enemies: `makeEnemy()` in `index.html` runs the design and siege gates, the base, then one decorate step per module (8 wrapper layers removed; seeded 1,500-spawn comparison identical)
- [x] Draw pipeline (`draw` flattened earlier; drawing chains moved with their weapons and systems)
- [x] Saves and progression (`system-saves.js`: loadMeta's 5 layers static; save-migration snapshots are named globals; 5 save fixtures load identically to 948e786)
- [x] World, bosses and finale (`system-world.js`, `system-bosses.js`)
- **Result:** no install-time wrapper chains remain (35 converted). About 80 functions are still assigned at startup instead of declared; moving them is cleanup, not layering.

**2c. Targeted legacy retirement check (2026-10-30)**
- [x] Run `deadcode.py unreferenced` on `card-copy.js`, `ring.js` and `design.js`, and `layers.py report`: no removals identified in those files. `card-copy.js` remains on the live card-rendering path (including `cardCopyRank` consumers in the editor overlay and Xenoform faces); 270 rendered rank cases confirmed usage and identical text. Retained the file and script tag. The layer tool's separate `siege.js` declaration candidate is outside this check's requested files and was not removed. See `AGENTS.md` for evidence and handoff.

**3.** Adaptive-resolution hysteresis. Real-device data now exists (bench/README.md "Real device"): late game dropped quality to 70–75% while draw cost 15 ms/frame. Fix the draw cost first (5.1), then retune `adaptResolution` (performance.js) so it doesn't oscillate.

**4. Easy tweaking (next, 2026-10-30)** — goal: the user changes a number and previews it in seconds.
- [x] 4.1 (`tuning.js`, Shift+T) Live tuning panel (developer key): edits any `GAME.*` value in-game, applies on next run/immediately, persists in localStorage, exports a diff to paste into chat. Bounded, no per-frame cost when closed.
- [~] 4.2 Inline numbers → `catalog.js`: sweep `weapon-*.js`, `system-*.js`, `drafting.js` for hard-coded tunables (damage, radii, timings, colours) and move them to `GAME`; equivalence must hold.
  - [x] All six weapons (`GAME.abilities.*`), drafting (`GAME.families`, `GAME.drafting`, `GAME.mythics`), legendaries (`GAME.legends`), hybrids (`GAME.hybrids`), combat (`GAME.player`, OVR), enemy attacks and swarm movement (`GAME.enemyCombat`, hoisted out of the hot loop). Chrono is one value (`GAME.shared.chrono.scale`).
  - [x] Boss attack geometry/timing/escorts, ordinary rarity staging, Echo rewards/history, engine budgets, arena/automation/elite defaults and per-run weapon timing ownership (2026-10-31). Values retain the effective runtime defaults.
  - [x] Legacy skill-node gains reviewed in Block 0.1: 97 unreachable node calls and their bonuses retired; 62 current gain coefficients plus utility-effect parameters moved unchanged into `GAME.permanentNodes.gains`. Refund metadata retained. Card Editor wording review remains Claude-owned; drawing/presentation constants are separate. See `docs/audit/block-0-node-gains.md`.
  - [x] Block 0.1 first pass: relocate 57 current permanent-node gain coefficients into `GAME.permanentNodes.gains` without changing values; independent-node equivalence coverage and remaining legacy review are documented in `docs/audit/block-0-node-gains.md`.
  - Resolved: CLR/NAM current timings are derived from player ranks/nodes without writing into `GAME`; saved CLR/aura tuning paths migrate. The dead `ringLimits`/`upgradeCaps` tables are gone and engine budgets have one live owner. `siegeRankLimit` caps only precision/fortune/accumulation while `draftAllowed` caps all seven families. The older capture/mass observations are historical; current NAM migration is tracked in `docs/tasks/combat-card-migration.md`. The unused SVG HUD module group was retired in Block 0.3; the current HUD is `hud-ring.js`.
- [x] 4.3 Live owner chains consolidated; Block 0.2 re-reviewed and folded safe residual helpers. Remaining simulation/clock, cache/search, art-fallback boundaries and startup API bindings are explicitly retained with evidence in `docs/audit/rebuild-readiness-2026-10-31.md`; they are not additional nested wrapper implementations. Further tree/card/module migration is separately deferred.
- [x] 4.4 Justified legacy owner moves complete; Block 0.2 re-review retains explicit subsystem boundaries: progression, save writing, offer UI, Spires, critical/manual-aim formulas and bosses now have clear owners. Remaining coherent legacy subsystems, schema snapshots, art fallbacks and live card-copy providers have explicit evidence-based deferrals in `docs/audit/rebuild-readiness-2026-10-31.md`. Claude handles the later card-text migration; no live provider retired.
- [x] 4.5 CODEMAP regenerated after each owner move; cache keys updated.

**5. Performance and fixes**
- [~] 5.1 (v47: enemy-shot halo skipped above `GAME.presentation.hostileGlowLimit` = 600 shots; headless microbench at 1,800 shots: 13.4 → 6.1 ms per draw at 1080p, 16.7 → 7.6 ms at 4K, −54%; the single-pass rewrite alone saved nothing, the halo was the whole cost; pixel-identical below the limit. Next suspect: swarm draw.) Late-game draw cost (15 ms/frame at 7–10k enemies + 1,800 enemy shots on a 4K screen). Use the user's Shift+P draw breakdown; suspects: v39 enemy-shot halo (second wide stroke), swarm draw. Prefer reduced fidelity over frame loss.
- [~] 5.2 Current-art mixed/stress CPU and allocation profiles complete; shared artillery geometry removes duplicated work. Larger collision/grid/specialization proposals have measured, explicit deferrals in the rebuild audit. Original GPT audit top items (docs/audit/performance.md): batch canvas state changes; specialise common enemy update; BLK broad-phase; dirty-list grid; DRN (partly done in v42).
- [~] 5.3 Allocation review complete for rebuild readiness; mixed artillery temporary sampling improves, with pooling/scratch/count proposals explicitly deferred by cost and reentrancy/reset risks in the rebuild audit. Original review items: pool sniper/reflection projectiles, scratch buffers for other `ringList` callers, pool NAM cores and sweep descriptors, replace `.filter().length` counters.


A full rewrite is not recommended: the game works, and incremental consolidation removes most of the cost with far less regression risk.

**Opening design documentation (2026-10-30, separate from code cleanup)**
- [x] Save Tyler's approved opening sequence, title/diagnostics, HUD reveal and skip behavior to `docs/design.md` (§2, with related references); design commit `e451f108aa27cc3ae8a17bdaba1871a43a8224be`. O-30–O-32 hold unresolved implementation decisions. Documentation only; no game implementation, preview deployment or runtime checks performed.

**Design decisions and art follow-ups (2026-10-31, GPT)**
- [x] Record Tyler's approved combat/intelligence/presentation decisions, with status tags and unresolved tuning separated.
- [x] Focused source audit of NAM, Conclave, shields, artillery, final boss, OVR and art follow-up gaps (`docs/audit/design-review-2026-10-31.md`).
- [x] Complete section-by-section source/check review of remaining sections; manual visual/audio/balance acceptance is separate in the audit.
- [x] HUD clearance and player-resolution fix, rendered at close/normal zoom and DPR 1/1.5/2; real-device acceptance remains O-22.
- [x] Normal Spire doors/base emergence; provisional ominous boss/Mega variants implemented in combat-response branch, with playtest timing still open.

**Approved combat systems (GPT, October 31, 2026)**
- [x] Implement the approved response, defense, NAM, artillery and boss mechanics with marked provisional base values; see `docs/tasks/combat-response.md`.
- [x] Implement normal Spire doors and live base emergence, plus provisional ominous boss/Mega staging.
- [x] Add explicit behavior contracts and bounded high-intelligence workload; report performance and remaining stale conformance checks.
- [ ] Real-device playtest, balance calibration and Card Editor migration/sync by Claude before release.

- [x] Combat integration follow-up (2026-10-31): enforce stripped-unit recovery across brains; validate artillery escape resources/terrain/Interdict and extend provisional warnings. Diagnostics and remaining performance/playability work: `docs/audit/combat-response/integration-review.md`.

- [x] Hardware maximum-upgrade/doubled-emission sprite capacity sweep (RTX 3080, near-4K), including true invulnerability confirmation and raw sprite counts. See `docs/audit/sprite-capacity-2026-10-31.md`; no production enemy cap changed.

**Earlier priority (Tyler, 2026-10-31; disposition below):** Sprite-capacity results are withdrawn from gameplay planning because the test conditions were rejected. Resume cleanup for balance/card readiness: 4.2 tuning/default versus run-state ownership, competing caps, then 4.3/4.4 consolidation, reliable regression baseline and representative performance work.

**Cleanup checkpoint (2026-10-31):** boss spawn chain folded, live boss attacks moved into `system-bosses.js`, pause behavior moved into its UI owner, first-load menu fractal fixed. 46 targeted checks pass; seven repeated scenario pairs match `49fc53a`; conformance 76 PASS / four explicit MANUAL Force-policy reviews / zero FAIL. Remaining 4.3/4.4 legacy work and 5.3 allocation work are still open.

- [x] Consolidation round 2: declared `levelCost` in its owner; folded finale, powerup, sound and record-run chains (six helpers removed, 26 to 20 precise declarations in weapon/system owners). Baseline `a8393b7` equivalence and repeated scenarios pass. Evidence: `docs/audit/consolidation-round2-2026-10-31.md`.

- [x] Rebuild block 1 save compatibility: single owner, exact six-read/intermediate-write traces match `a47036f` across twelve fixtures; repeat investment/refunds idempotent. See `docs/audit/rebuild-readiness-2026-10-31.md`.

- [x] Rebuild block 1 UI/world chains and justified owner moves: offers/bank/performance/pause, Spire ownership, terrain/style/wall/radius, save writing, critical/manual-aim formulas and rank admission consolidated; two verified dead renderers removed. Remaining clock/cache/fallback/compatibility bindings have concrete evidence and deferrals in the rebuild audit. No card-copy retirement.

- [x] Confirmed artillery walking-route defect: test the complete route against live terrain rather than only the starting bucket; regression reproduced before fix. NAM manual admission/payment ledger added. 53 focused checks, smoke and unaffected basic equivalence pass.

- [x] Rebuild block 2 current-art profiling: controlled 600-enemy mixed scene and separate 4,000-enemy diagnostic, repeat-state/ledger checks, allocation review, exact warning/impact pixels and contemporary alternating rifle comparison. No device FPS/capacity or causal simulation-speedup claim. See the rebuild audit for noisy sample ranges and retained slow samples.
- [x] Confirmed duplicate artillery geometry removed; coordinate caching rejected after higher sampled allocation. No balance, collision, targeting, resource or committed-attack change in the renderer.

**Current handoff:** engineering readiness is checked against the final validation/evidence in `docs/audit/rebuild-readiness-2026-10-31.md`. Remaining work is Claude review/card migration, explicit balance decisions, human/device acceptance and Claude publication. Historical unchecked proposals above are not silently counted as implemented; their readiness dispositions are in the audit.

- [x] Final readiness checks: smoke; 55 focused checks; seven repeated reference scenarios; basic equivalence; twelve save traces; six exact artillery pixel phases; conformance; early-fractal lifecycle; normal-start resource ledger and localhost link. Detailed references, noisy performance samples, manual reviews and next-stage gates are in the rebuild audit.

**Additional isolated hardening (user-authorized unattended block):** baseline smoke/55 checks pass; a new repeat-stable DRN subsystem trace/profile isolates reflection/sniper allocation. Work is tracked in `docs/tasks/isolated-hardening.md`; this reopens measured work without changing the parent readiness checkpoint or card/balance decisions.

- [x] Additional isolated DRN hardening: measured object/Set reuse, first-hit candidate query, exact repeated traces, eight lifecycle contracts, 6,000-query oracle, 12,000 grid operations, smoke/basic/broad equivalence and required rifle benchmark. Evidence in `docs/audit/isolated-hardening/README.md`. Confirmed recycled-owner/role-registry and WebGL restoration defects fixed; lifecycle evidence complete in the same audit.

- [x] Isolated lifecycle checkpoint: repeated response recycling, unique Prime/shield registry, Battery owner IDs, native context restoration, sixty active restarts, large-target collision. Final smoke/55 checks, broad repeated equivalence, saves/pixels/conformance pass. Basic late-run digest intentionally differs; test-only legacy Prime variant proves cause. PR #9 awaits Claude review.

- [x] T05 compositor layer exclusions: bench-only CSS flags, baseline + six swarm rows, Shift+B chooser, copied flag IDs and CLI --off. Browser checks PASS; candidate causes and limits in `docs/audit/T05-layer-flags.md`.
