# Handoff history
Moved out of AGENTS.md on 2026-11-03 to keep the per-session read short. Newest first.

## Finished lanes
| Lane | Owner | Branch | Files |
|---|---|---|---|
| Consolidation, weapons, gameplay | Claude | `main` | `weapon-*.js`, `drafting.js`, `catalog.js`, the index.html inline script, all legacy gameplay files, `tools/` except `sync_cards.py` |
| Card faces (plan 2.9, 2.10) | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/archive/2.9-2.10-card-faces.md` |
| Behavior coverage | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/archive/coverage-scenarios.md` |
| Conformance and performance audit | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/archive/conformance-audit.md`; reports in `docs/audit/` |
| Card Editor rows from the game | GPT (Codex) | `gpt/card-rows` → pull request | See `docs/tasks/archive/card-rows.md` (new files only) |
| Targeted legacy retirement check | GPT (Codex) | done, merged 2026-10-30 | User-assigned check of `card-copy.js`, `ring.js`, `design.js`; retain live code and record findings |
| Opening preview (GPT's visual take) | GPT (Codex) | `gpt/opening-preview` | `previews/opening-gpt.html` (new file only; no game code, no design doc) |
| Art overhaul "Tactical Neon" | Claude | merged to `main` 2026-10-31 | `docs/tasks/archive/art-overhaul.md` is the checklist; style rules in `docs/art-style.md`; visual reference `previews/art-style.html` |
| Design-doc review + art follow-ups (2026-10-31) | GPT (Codex) | `gpt/art-followups` → pull request | Review `docs/design.md`, then the "Next for the GPT session" list in `docs/tasks/archive/art-overhaul.md`. May edit `hud-ring.js`, `neon-art.js`, `GAME.hud`/`GAME.art`/`GAME.spires` in `catalog.js`, and the spawn/crawl code named in that list. |
| Opening preview (Claude's visual take) | Claude | `main` | `previews/opening-claude.html` (new file only; no game code, no design doc) |
| Pending design decisions with the Administrator (Nov 2) | GPT (Codex) | `gpt/design-decisions-nov2` → pull request | `docs/tasks/archive/design-decisions-nov2.md`; docs/design.md small edits + changelog only |

## AGENTS.md Current task, replaced 2026-11-08 (Wd1 backdrop)
**2026-11-08 (Claude Code):** v59 deployed (artifact version 27): NVN drop on every ordinary kill (D29), start 0 NVN (T51), DRN OVR fix (T50). The Administrator answered 41 questions (design.md "[APPROVED — the Administrator, Nov 7]" lines; master-plan T50–T53).
Waiting on the Administrator: v59 playtest (T33/T38: D28 HP 1.76, NAM ≈ 150 kills early); D43 per-node feedback on Node Previewer v7 (94 PLACEHOLDER nodes), which blocks T30 (T30a on `cc/t30a-field-data` must be rebuilt on the approved nodes; T30a + T30b deploy together).
Next ready: T07 (CLAUDE: merge main into `gpt/T07-atlas-mipmaps`, checks + bench pairs, merge if PASS); then WORKER rows T40 (SLC arrival), T42 (CLR), T43 (BMR fan), T44 (SWP counters), T45 (aim controls), one worker at a time.
Flag: D26f ×1.0 puts the first capstone at ~6 runs vs the D27 target 8–12; settle at the T30a rebuild.

## Older Current-task updates

### Nov 8 Current task (moved 2026-11-08, Omniversal Tuner session)
**2026-11-08 (Claude Code):** v59 deployed (artifact version 27): NVN drop on every ordinary kill (D29), start 0 NVN (T51), DRN OVR fix (T50). The Administrator answered 41 questions (design.md "[APPROVED — the Administrator, Nov 7]" lines; master-plan T50–T53).
Waiting on the Administrator: v59 playtest (T33/T38: D28 HP 1.76, NAM ≈ 150 kills early); D43 per-node feedback on Node Previewer v7 (94 PLACEHOLDER nodes), which blocks T30 (T30a on `cc/t30a-field-data` must be rebuilt on the approved nodes; T30a + T30b deploy together).
Next ready: T07 (CLAUDE: merge main into `gpt/T07-atlas-mipmaps`, checks + bench pairs, merge if PASS); then WORKER rows T40 (SLC arrival), T42 (CLR), T43 (BMR fan), T44 (SWP counters), T45 (aim controls), one worker at a time.
Flag: D26f ×1.0 puts the first capstone at ~6 runs vs the D27 target 8–12; settle at the T30a rebuild.
Music (claude.ai, Nov 8): Redshift, Accretion, Lightcone removed. Drafts on the Music Desk, none in a rotation: r2 of Magnetar, Roche Limit, Parallax, Penumbra, Barycenter; r1+r2 A/B of Quasar, Syzygy, Ergosphere (`tools/music/claude_fusion.py`). Syzygy = the Administrator's favourite, likely boss music (why it works: docs/music/claude-tracks.md). Waiting on his Desk notes.

### code-review.md "Plan and progress" (moved 2026-11-07; T-series → docs/tasks/master-plan.md)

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

- [x] November 1 merge preparation: source 62393fc retained; available Hierarch/enemy decisions and provisional OVR timing reconciled; user-supplied Segments 1–12 and recovered Segments 13–16 reconciled; Segment 17/O-49/O-50 conflicts explicitly tracked in `docs/tasks/archive/design-review-merge-prep.md`. All supplied segments reconciled; unresolved decisions remain explicit.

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
- [x] November 1 design review §1 decisions recorded; further discussion tracked in `docs/tasks/archive/design-review-2026-11-01.md`. This is documentation review, not another cleanup block.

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
- [x] Save the Administrator's approved opening sequence, title/diagnostics, HUD reveal and skip behavior to `docs/design.md` (§2, with related references); design commit `e451f108aa27cc3ae8a17bdaba1871a43a8224be`. O-30–O-32 hold unresolved implementation decisions. Documentation only; no game implementation, preview deployment or runtime checks performed.

**Design decisions and art follow-ups (2026-10-31, GPT)**
- [x] Record the Administrator's approved combat/intelligence/presentation decisions, with status tags and unresolved tuning separated.
- [x] Focused source audit of NAM, Conclave, shields, artillery, final boss, OVR and art follow-up gaps (`docs/audit/design-review-2026-10-31.md`).
- [x] Complete section-by-section source/check review of remaining sections; manual visual/audio/balance acceptance is separate in the audit.
- [x] HUD clearance and player-resolution fix, rendered at close/normal zoom and DPR 1/1.5/2; real-device acceptance remains O-22.
- [x] Normal Spire doors/base emergence; provisional ominous boss/Mega variants implemented in combat-response branch, with playtest timing still open.

**Approved combat systems (GPT, October 31, 2026)**
- [x] Implement the approved response, defense, NAM, artillery and boss mechanics with marked provisional base values; see `docs/tasks/archive/combat-response.md`.
- [x] Implement normal Spire doors and live base emergence, plus provisional ominous boss/Mega staging.
- [x] Add explicit behavior contracts and bounded high-intelligence workload; report performance and remaining stale conformance checks.
- [ ] Real-device playtest, balance calibration and Card Editor migration/sync by Claude before release.

- [x] Combat integration follow-up (2026-10-31): enforce stripped-unit recovery across brains; validate artillery escape resources/terrain/Interdict and extend provisional warnings. Diagnostics and remaining performance/playability work: `docs/audit/combat-response/integration-review.md`.

- [x] Hardware maximum-upgrade/doubled-emission sprite capacity sweep (RTX 3080, near-4K), including true invulnerability confirmation and raw sprite counts. See `docs/audit/sprite-capacity-2026-10-31.md`; no production enemy cap changed.

**Earlier priority (the Administrator, 2026-10-31; disposition below):** Sprite-capacity results are withdrawn from gameplay planning because the test conditions were rejected. Resume cleanup for balance/card readiness: 4.2 tuning/default versus run-state ownership, competing caps, then 4.3/4.4 consolidation, reliable regression baseline and representative performance work.

**Cleanup checkpoint (2026-10-31):** boss spawn chain folded, live boss attacks moved into `system-bosses.js`, pause behavior moved into its UI owner, first-load menu fractal fixed. 46 targeted checks pass; seven repeated scenario pairs match `49fc53a`; conformance 76 PASS / four explicit MANUAL Force-policy reviews / zero FAIL. Remaining 4.3/4.4 legacy work and 5.3 allocation work are still open.

- [x] Consolidation round 2: declared `levelCost` in its owner; folded finale, powerup, sound and record-run chains (six helpers removed, 26 to 20 precise declarations in weapon/system owners). Baseline `a8393b7` equivalence and repeated scenarios pass. Evidence: `docs/audit/consolidation-round2-2026-10-31.md`.

- [x] Rebuild block 1 save compatibility: single owner, exact six-read/intermediate-write traces match `a47036f` across twelve fixtures; repeat investment/refunds idempotent. See `docs/audit/rebuild-readiness-2026-10-31.md`.

- [x] Rebuild block 1 UI/world chains and justified owner moves: offers/bank/performance/pause, Spire ownership, terrain/style/wall/radius, save writing, critical/manual-aim formulas and rank admission consolidated; two verified dead renderers removed. Remaining clock/cache/fallback/compatibility bindings have concrete evidence and deferrals in the rebuild audit. No card-copy retirement.

- [x] Confirmed artillery walking-route defect: test the complete route against live terrain rather than only the starting bucket; regression reproduced before fix. NAM manual admission/payment ledger added. 53 focused checks, smoke and unaffected basic equivalence pass.

- [x] Rebuild block 2 current-art profiling: controlled 600-enemy mixed scene and separate 4,000-enemy diagnostic, repeat-state/ledger checks, allocation review, exact warning/impact pixels and contemporary alternating rifle comparison. No device FPS/capacity or causal simulation-speedup claim. See the rebuild audit for noisy sample ranges and retained slow samples.
- [x] Confirmed duplicate artillery geometry removed; coordinate caching rejected after higher sampled allocation. No balance, collision, targeting, resource or committed-attack change in the renderer.

**Current handoff:** engineering readiness is checked against the final validation/evidence in `docs/audit/rebuild-readiness-2026-10-31.md`. Remaining work is Claude review/card migration, explicit balance decisions, human/device acceptance and Claude publication. Historical unchecked proposals above are not silently counted as implemented; their readiness dispositions are in the audit.

- [x] Final readiness checks: smoke; 55 focused checks; seven repeated reference scenarios; basic equivalence; twelve save traces; six exact artillery pixel phases; conformance; early-fractal lifecycle; normal-start resource ledger and localhost link. Detailed references, noisy performance samples, manual reviews and next-stage gates are in the rebuild audit.

**Additional isolated hardening (user-authorized unattended block):** baseline smoke/55 checks pass; a new repeat-stable DRN subsystem trace/profile isolates reflection/sniper allocation. Work is tracked in `docs/tasks/archive/isolated-hardening.md`; this reopens measured work without changing the parent readiness checkpoint or card/balance decisions.

- [x] Additional isolated DRN hardening: measured object/Set reuse, first-hit candidate query, exact repeated traces, eight lifecycle contracts, 6,000-query oracle, 12,000 grid operations, smoke/basic/broad equivalence and required rifle benchmark. Evidence in `docs/audit/isolated-hardening/README.md`. Confirmed recycled-owner/role-registry and WebGL restoration defects fixed; lifecycle evidence complete in the same audit.

- [x] Isolated lifecycle checkpoint: repeated response recycling, unique Prime/shield registry, Battery owner IDs, native context restoration, sixty active restarts, large-target collision. Final smoke/55 checks, broad repeated equivalence, saves/pixels/conformance pass. Basic late-run digest intentionally differs; test-only legacy Prime variant proves cause. PR #9 awaits Claude review.

- [x] T05 compositor layer exclusions: bench-only CSS flags, baseline + six swarm rows, Shift+B chooser, copied flag IDs and CLI --off. Browser checks PASS; candidate causes and limits in `docs/audit/T05-layer-flags.md`.


### Moved from AGENTS.md on 2026-11-07 (Nov 3–5 updates)
### v52 deploy note (main)

**Update 2026-11-03 ~10:30 CT (Claude, v52):** Tuner v1 defaults ported to the game and published as v52: new family bodies for all probe ids (`GAME.art.enemies`, `neon-art.js`), live overlays (`drawEnemyStates` in system-world: Prime ring, Hierarch eye-halo by links, external NVN glow), CLR flash + charge ladder (`weapon-clr.js`), NAM field/burst (`weapon-nam.js`), Chrono look (`live-interface.js`, CSS filter on floor/swarm), volcanic terrain (`terrain.js`, chunk LOD, warm-up at load), minimal load bar (`NMBLoad`, top of index.html), new SFX + Perihelion. Checks: smoke PASS, equiv vs c201066 EQUIVALENT (1db105cf94086246), deploy file set loads with 0 errors/404s. Headless bench 2 pairs: sim swarm-1500 +9% / bmr-4000 +1%; draw +0.55 ms (+33%) / +0.78 ms (+35%). **Needs the Administrator's Shift+B on the real device.** Not in game: sensor flare, rank size steps, NVN shield outline, Stalker/Monolith ids (GPT Block 4). Unused old bakes flagged for GPT 0.3a. **Deployed** to the game artifact as versions 16–18 (code+SFX, Perihelion audio, removed 112 unused old-track files + 4 manifests; 410→294 files). Next: the Administrator playtests + Shift+B.

### Main handoff notes (Nov 3)

**Update 2026-11-03 ~17:30 CT (Claude Code, v53 deployed):** Env check PR #14 (smoke PASS, equiv vs b02e42c EQUIVALENT, baselines in `docs/audit/cc-env-check.md`). **v53 published** to the game artifact: version `1793725580-6424` → `1793747120-a0e7` (artifact v19), 294 → 299 files (+12: `menus.css`, start-screen theme manifest + 9 audio, new hover-glass; −7 unreferenced: 4 deleted `.mjs`, `music/local-assets.mjs`, `music/revisions.mjs`, old hover-glass). Mirror of the published set: 0 console errors, 0 404s, run starts, menu theme loads. Live claude.ai page can't be loaded headless from the cloud env (403 + frame domain blocked): **the Administrator's first load = live check** (DevTools console should be empty). Report: `docs/audit/deploy-v53.md`. Open flags: mixlive +3.0 dB vs +2.0 ref; `bench.py` overwrites same-label results. **The Administrator next:** playtest, Shift+B (5 scenarios), Shift+P during lag.

**Update 2026-11-03 ~15:40 CT (Claude, menus):** In-game menu pass in new `menus.css` (loaded last; all caps, cyan outline actions, clipped corners, ON/OFF switches, tick sliders, history active tab, white apex nodes, keycap controls legend replacing the stale automation text). Claude's independent redesign: `previews/menu-claude.html`, published as artifact https://claude.ai/artifact/38VVvxdsCx5UzDCKZLhmq5 (drop-site ring menu, restyled 96-node tree from Appendix A, records chart, grouped settings, held-clock pause, results per §2). The Administrator compares; nothing from the preview is in the game yet. v53 not deployed.

**Update 2026-11-03 ~14:30 CT (Claude, v53 not deployed):** PR #13 (Block 0) **merged** (`cac3ac7`, smoke PASS, `b02e42c` EQUIVALENT). Its blockers were explained: skills diff = main's Acquisition label; cards crash = the reference contained the `ifp` bug; "+21% draw" = terrain warm-up racing the bench start (3/39 chunks baked; equal 1.32 vs 1.33 ms after warm-up). `d234560`: terrain floor keeps detailed chunks and fills only missing tiles from LOD1 (fixes the Administrator's black flicker), seam overlap, look-ahead bake (`GAME.terrain.nearZoom/seam`); Hierarch halo + external NVN overlays baked to stamps (`neon-art.js`), cached `rgba()`; Chrono vignette cached; bench waits for warm-up (`NMBLoad.after`) and adds `mixed-4000` (Shift+5). Audio: start-screen theme published (`menuTrack: no-more-beyond`), hover-glass remade smooth (no 7 Hz beating, 14 ms attack, LP 3.2 kHz), SFX bus trim `GAME.sfx.trim=.35` (-9 dB): BMR fire -25.6 vs music -23.5 dB RMS. **GPT next:** `docs/tasks/archive/draw-lag-followup.md` (frame spikes, arsenal draw attribution, mixed-4000 sim +36%), then Block 1. **The Administrator next:** playtest, Shift+B (now 5 scenarios) and Shift+P during Hierarch/arsenal lag. Bump `GAME.version` to 53 at deploy.


### Current task
**Update 2026-11-05 (Claude Code, interim handoff):** T26 Echo income and T25c NVN roots merged to main and deployed as v55; Node Previewer revised and republished. Claude is capped until Monday: GPT works on `gpt/interim` (from main) per the regenerated `docs/tasks/master-plan.md` (old queue archived as `master-plan-archive-2026-11-05.md`). First GPT rows: integrate T12–T14 (conflicts with T25b in nevenite.js/bench.js/tools/bench.py), then T30 node field build.

**Update 2026-11-04 (Claude Code, T25b REVIEW):** PR #50 (stacked on #49 T25a): node effects for 71/72 weapon branch nodes, 6 capstones, Reserve, Second Wind; NVN roots wait for D24 (O-41), interpretations D25. Smoke PASS, equiv_scenarios vs T25a STABLE (only the new `secondWindUsed` field), bench within noise; audit `docs/audit/t25b.md`. Merge order: #49 then #50. Next: the Administrator answers D21–D25; T26 Echo economy (CLAUDE-ONLY).

**Update 2026-11-04 (Claude Code, T25a REVIEW):** Node tree build part 1 on `claude/confident-euler-ojxsy4`: 107-node tree data, tabbed pyramid Skills screen, v33→34 full refund, OVR card gated by the Overdrive root. Pending effects (roots, capstones, Reserve, Second Wind, 16 branch nodes) = T25b. Smoke PASS; equiv_scenarios STABLE, diffs vs main explained in `docs/audit/t25a.md`. Ship T25a+T25b+T26 together.

**Update 2026-11-04 (Claude Code, T24 DONE):** the Administrator decided D13–D20; tree recorded in design.md §9 "T24 tree overhaul" + Appendix A, preview `previews/node-tree-t24.html`. Next: T25 (build) and T26 (Echo economy), CLAUDE-ONLY.

**Update 2026-11-04 (Claude Code, merge 3):** Merged #44 (T16 SWP missile port, `50c4e57`): smoke PASS, SWP contracts 27/27. Falling SWP missiles are now exempt from the OVR bubble (D12). Next per `docs/tasks/master-plan.md`: GPT T12, DESIGN T18 (also T21, T28), CLAUDE-ONLY T24, ADMINISTRATOR T01/T06; no CC task ready (T20 waits on T12–T14).

**Update 2026-11-04 (Claude Code, merges 2):** Merged #36 (T08e evidence) and #37 (T27 SWP missile artillery, with review fixes: neutral overlays, smoke SWP retry). Open for the Administrator: D11 in `docs/tasks/master-plan.md` (confirm GPT-recorded T27/O-41–44 approvals); then T28 updates design.md and the stale CLAUDE.md SWP hard constraint.

**Update 2026-11-04 (Claude Code, merges):** Merged #35 (T17), #27 → #20 (T03a/T03, design decisions Q1–119 now on main), #26 (T04), #30 (T05), #33 (T09); smoke PASS, equiv EQUIVALENT `345df92156a212f6` on each code PR. Response contracts updated for D5 door timing (58/58 PASS). Open: #32 (T07 draft), #36 (T08 evidence), #37 (T27). Next per `docs/tasks/master-plan.md`.

**T03a (GPT):** REVIEW [PR #27](https://github.com/rhope-ops/no-more-beyond/pull/27), targeting PR #20's branch; merge this correction there before T03 review. PR #20 removal reconciliation on `gpt/T03a-removal-map`; current main `d56daa6` merged normally and revalidated (smoke/static PASS), all 41 review rows mapped in `docs/audit/pr20-removal-map.md`. Restores unsuperseded Nov 2 rules; Q1–119 remain in `docs/tasks/design-decisions-nov3.md`. No runtime changes.
**T05 (GPT):** REVIEW [PR #30](https://github.com/rhope-ops/no-more-beyond/pull/30), `gpt/T05-layer-ab`, from main `9951349`, updated through `412285d`; T04 PR #26 merged as a dependency (merge #26 first). Six bench-only CSS flags + baseline layers pass, Shift+B chooser, CLI --off. Seven VALID browser rows; final smoke and basic/draw equivalence PASS vs `412285d`. Serial BMR sim 7.76→7.89 ms, draw 7.18→7.90 ms; no device speed claim. No design values chosen; candidates/limits and raw evidence in `docs/audit/T05-layer-flags.md`. Next ready GPT T07; queue in `docs/tasks/master-plan.md`.

**T04 (GPT):** REVIEW [PR #26](https://github.com/rhope-ops/no-more-beyond/pull/26). Benchmark validity implemented on `gpt/T04-bench-validity` from `eca6a6f`; evidence and commands in `docs/audit/T04-bench-validity.md`. Benchmark spikes now use browser rAF intervals (normal Shift+P keeps accepted game frames); invalid attempts retry once and remain in results evidence. No gameplay/design/art changes or version bump. Queue status and next task: `docs/tasks/master-plan.md`.
**T09 (GPT):** REVIEW [PR #33](https://github.com/rhope-ops/no-more-beyond/pull/33), `gpt/t09-pickup-fly-in`, from main `d56daa6`. Pickup flight uses elapsed time through Chrono/OVR; shared acceleration and speed floor, surplus NVN at its drop site. Baseline/final smoke and 58 response contracts PASS; 23 pickup contracts repeat-stable. Evidence: `docs/audit/T09-pickup-flight.md`. Queue reconciles existing T03a #27, T04 #26, T05 #30, T07 #32 review PRs; T07 native GPU gate remains open. No design/economy/card/art/version changes.
**T08e (GPT, evidence only):** REVIEW [PR #36](https://github.com/rhope-ops/no-more-beyond/pull/36), `gpt/t08-evidence`. The Administrator authorized measurements/candidates without design.md edits or balance selection. Frozen runtime d56daa6; main16d74be merged normally (T15/T27 preserved). Fifteen preliminary runs retained with factory-stage family/HP fields withdrawn; four corrected 3-minute runs +90 s repeat reconcile per-family live/death counts, fuel and source fingerprints.46 grouped gaps/17 conflicts in `docs/audit/T08-evidence.md` / `T08-vagueness.md`; final curves `T08-curves.md`. Legacy diagnostic compatible; serial smoke PASS,16d74be EQUIVALENT044828a6cb938da1. T03a still REVIEW #27; next GPT T27, CC implementation none (T17 WAIT-ADMINISTRATOR #35), ADMINISTRATOR T01; T08 DESIGN still waits T03. No game code authored.
**T27 (GPT):** REVIEW https://github.com/rhope-ops/no-more-beyond/pull/37 on `gpt/t27-swp-missiles`, based on main16d74be. Conventional free missile artillery implemented; enhanced activation pending T24, incompatible orbital offers held, saved IDs preserved. O-41–45 approvals and Q72 matching hemisphere in `docs/tasks/t27-swp-missiles.md`. Checks: smoke PASS; 27 SWP contracts stable twice (`d0c09d1d62d5a834`); 58 response PASS; unaffected weapons/save-node oracle matches16d74be exactly (`f944cf7152496fe7`, twice each). Three BMR pairs: sim+5.36% unresolved, draw+2.59%; all samples retained. Forced SWP stress:44 salvos/624 peak, drawer1.075 ms/frame, no errors/bakes; diagnostic only. OVR cooldown keeps existing real-time recovery while flight follows simulation. No deploy/version bump. Next GPT/Design blocked on T08/T03; CC T16 needs T27 DONE; review #27 into #20 first to unblock T03.

**Update 2026-11-04 (Claude Code, plan):** the Administrator's Nov 4 request set is queued in `docs/tasks/master-plan.md` (T01–T23, lanes GPT / CC / DESIGN / ADMINISTRATOR). **Every agent: pick your next task there** using its queue rules, and end each task with the next paste-ready prompts. v54 device bench analysis: `docs/audit/bench-v54-device.md` (CPU is not the limit; ~9.9 ms/frame unmeasured compositor/GPU work, 72/144 Hz bimodal; two rows invalid; spike counter inconsistent). Branch cleanup list: `docs/audit/branch-cleanup-2026-11-04.md` (the Administrator runs the delete).

**Update 2026-11-04 (Claude Code, v54):** Merged #18 (artillery hex cells on WebGL2 canvas `#artillery`; ring cap removed per the Administrator; cell budget 640->4096; canvas warmed at run start), #17 (GPT Block 7, reviewed: smoke PASS, equiv EQUIVALENT 044828a6 vs main, response/hardening PASS; GPT's canonical mixed sim +8.6% unresolved), #14, #15. Cache-busters bumped for bench/performance/system-response. v54 deployed to the game artifact. **The Administrator next:** Shift+B and Shift+P during a barrage. Open: early Torrent spawn-rate tuning for a safe first barrage (design.md O-34 superseded); one-off 2-8 ms CPU per full-size volley if spikes remain. Block 7 notes below are history.

Block 7 follow-up implemented/checked; `gpt/7-frame-spikes`; main `6dd608c` merged normally; review candidate, no deploy/version bump.
Done: bounded preceding-frame spikes; six minus-one arsenal scenes + optional GPU queries; cache/shared SFX options/deferred linked movement; restricted files untouched.
Checks: smoke PASS; `b02e42c` EQUIVALENT `1db105cf94086246`; 58 response contracts, strict graph/cache oracle, spike/GPU tests PASS; twelve final canonical observations/jobs 1 valid.
Numbers: isolated identical-state mixed CPU -21.2%; canonical mixed sim +8.6% (unresolved), draw -26.6%; BMR sim -16.9%, draw +7.6%. No full-frame/device speedup claimed.
Evidence/review: `docs/audit/frame-spikes.md`, `frame-spikes-performance.md`, `frame-spikes-final-bench.json`; every unfavorable/prototype sample retained. Review PR publication next; Block 1 is active on dependent gpt/1-controls.
Main zoom/settling/COPY preserved; post-merge smoke and single BMR harness check PASS. Old matrix predates upstream zoom change. Renderer/HUD/readback needs in audit. Reusable tools promoted/registered; no terrain.js/neon-art.js/live-interface.js or GAME.art/terrain/sfx edits.

**Update 2026-11-02 ~21:00 CT (Claude, audio session 4b):** Music r2 batch 1 (the Administrator chose these three first) on the Music Desk (version 7) and in data/music (index points to `*.claude-r2.json`; r1 manifests deleted, history has them): Kaleidoscope r2 (Bradbury: cello Hollis, radio voices dropping out, re-entry, falling star; bespoke builder), Tidal Lock r2 ("Mountains" techniques: clock tick, pipe organ, C# pedal held all song, wave swells), Indivisible r2 (male chant in octaves from the first fight bar, brass hero, cello drive; Approach/intro unchanged, siren kept for the Administrator's listen). New instruments in claude_synth (male_choir, organ, cello, radio, squelch, tick, swell, mix). Originality PASS; mix -20 dB at peak; 24 music tests, asset audit (1087), smoke PASS. **Next:** the Administrator listens; if the approach lands, batch 2 (~2-3 h): distinct Heliopause / Redshift / Core Collapse palettes, slower Null Grid (~140 BPM), darker menu theme.

**Update 2026-11-02 ~23:30 CT (Claude, audio session 4):** SFX rework from the Administrator's 23 notes done and on the Music Desk (version 6, SFX tab). New: shared CHRONO aim sound (in / looping hold / out, `sfxTick` on `chronoActive()` changes; replaces slcAim), energy BMR + hit, heavier SLC release, jet-scream SWP (+ unhooked weaker `swpCounter`; interception sound removed), "fire in the hole" NAM throw, siphon now a soft drain every 0.35 s (was ~14/s ticks), rotor/wind DRN deploy, stronger laser/sniper, OVR activate = bubble forming (ovrBubble removed), elite spawn rumble, one shared glass-shatter death (elite/Hierarch brain and boss deaths separate; per-type and giant deaths removed), level-up and card-reveal removed, card hover + one-note weapon READY (hud-ring `notice` kind 'ready'). 4 hover proposals (`GAME.sfx.hover`, default hoverGlass) pending the Administrator's pick; Desk disables the game's UI listeners (`GAME.sfx.ui:false`). smoke PASS, equiv vs b02e42c EQUIVALENT. audio/sfx 648 KB. **Next:** the Administrator listens; music remakes (Kaleidoscope/Bradbury, Tidal Lock/"Mountains", distinct Heliopause/Redshift/Core Collapse palettes, slower Null Grid, Indivisible choir, darker menu) await his go on the estimate.

**Update 2026-11-02 ~18:40 CT (Claude, visuals session):** Merged GPT PR #12 (docs; AGENTS.md conflict resolved, smoke PASS) as `adc6b88`. The Administrator set a new goal: four level types (volcanic, lunar, earth-like, venusian) with subtle machinery revealed by zoom-out + run progression; no separate main arena; cooled dim magma (design §10, O-51). Built the **Visual Tuner** artifact (https://claude.ai/artifact/W4qK4BGnFxVDbQLPajvQaj, source `previews/tuner/`): 9 enemy families (Shiver, Scythe, Vector, Stalker, Lancer, Hierarch, Monolith, Rampart, Torrent; Wall dropped for now) x 4 ranks, 8 weapon effects (BMR, CLR, SWP, DRN, NAM, OVR, SLC, DSH; approved redesigns, not the current in-game versions), 4 terrains, a combat check, live style checks and colour-blind simulation; versioned shared presets. No game code changed. Finding: approved violet rim is only 3.0:1 against bright lunar ground (art-style §2 claims 7:1, which holds for bone only); earth-like and venusian drop violet to 2.7-2.8:1. **Next:** the Administrator tunes and approves presets -> Claude "sync visuals" (see CLAUDE.md) into GAME.art/neon-art.js + biome bakes, profile, playtest. GPT's independent visual take was not briefed (the Administrator did not ask).

**Update 2026-11-02 ~21:00 CT (Claude, audio session 3):** SFX catalog built (hybrid, the Administrator's pick): `system-sfx.js` owns all effects (51 sounds, `audio/sfx/`, 544 KB), old synthesizeSound/playWeaponSound deleted, triggers wired in owners incl. the new threat alert for elite/boss telegraphs. Boss music start 14:50 (`bossApproachAt` 890). Music Desk SFX tab = full in-game catalog (https://claude.ai/artifact/EaZyg5t7sNsiAr4jSeeWBV). Checks: smoke PASS (smoke now plays sounds), equiv --ref fa73d35 EQUIVALENT, bench bmr-4000 2 pairs sim -4% / draw +13% (noise band). Music drafts unchanged since session 2 (Perihelion r1b only in game). Next: the Administrator's Desk notes (`feedback`, `sfx` collections) -> approve tracks / tune sounds; Indivisible siren cut pending the Administrator's listen; hook SWP interception and DSH when those exist. No deploy.

**GPT docs-decision checkpoint, Nov 2:** `gpt/design-decisions-nov2`, draft PR #12. Review prep requested. Latest #7 NULL=14:50 (890 s), code still 895 pending Claude. Vulnerable linked two-body Hierarch pair/shield, no protected stage/minimum wait; berserk +100%; HP/shield/severance/ownership OPEN. Main e625352 music/archive changes preserved in two-parent integration. Static remote-snapshot docs checks pass; smoke BLOCKED (cloud no Python Playwright/browser, shell GitHub credentials absent). Automatic review rejected dependency installation pending user permission; no bypass, PR remains draft. Evidence docs/audit/design-decisions-nov2-review-checks.md; continuation prompt latest override updated. Artillery matrix/interceptor FPS profiling PENDING. No gameplay/card/editor/deploy/main merge. Preserve Claude audio handoff below.

**Update 2026-11-02 ~07:30 CT:** v51 published (artifact version 15). The new soundtrack is in game: `system-music.js` replaced RingMusic and the boss stinger. Each run plays a random track (Core Collapse newest / Kaleidoscope / Tidal Dominion), and Siege Mind plays after Indivisible emerges. Aiming speed is 0.5% (v50). The old placeholder .ogg files and superseded song versions are deleted. Smoke sets music volume 0, because headless music decoding (2 cores) caused 50–270 ms frame spikes and made the CLR timing flaky; real-device check pending. GPT brief for the Administrator's decisions: `docs/tasks/archive/design-decisions-nov2.md`. Equivalence reference: `fa73d35`.

**Update 2026-11-02 05:50 CT (the Administrator present):** v49 published to the live game artifact (version 13, 96 files; same file set loaded locally with 0 page errors and 0 404s). Aiming speed is now 1% (`GAME.shared.chrono.scale` .01; the Administrator accepts 0.5% too, which can be tried in Shift+T). PR #10 music merged as Ogg Opus 96 kbps (216 MB FLAC → 85 MB; FLACs gitignored; `tools/music/compress_assets.py`). **Equivalence reference is now `01a61e0`.** Still open: real-device Shift+B for the +6%/+21% headless cost, O-48/O-49/rest of O-50, and the card write-back decisions.

**Claude merge review, 2026-11-02 (scheduled run). Main = `851a632` (still GAME.version 48; live artifact still v47, not deployed).**

- Merged: #7 HUD/LVL clearance + player resolution; #8 combat response systems; #9 DRN pooling + lifecycle fixes; #11 Nov 1 design reconciliation (docs). Closed #5: its content was already on main from the rewritten history.
- Checks on merged main: smoke PASS; `tests/response/run.py` PASS; conformance 76 PASS / 4 MANUAL / 0 blocking; `equiv.py --ref origin/gpt/isolated-hardening` EQUIVALENT (`1db105cf94086246`). **New equivalence reference: `2a17e4a`** (#8 and #9 changed behavior on purpose; `12651fe` is retired).
- Headless bench bmr-4000, 6 alternating pairs vs `5d6156f`: simMs 9.68 → 10.30 (+6.4%), drawMs 2.56 → 3.11 (+21%). This is above the noise line. The Administrator's Shift+B on the real device decides whether optimization comes before deploy.
- Held: #10 music (adds 353 binaries, repo 28 → 266 MB); the options are in the PR comment. Card Editor write-back: 0 cards written. `data/card-rows.json` was re-measured on main (5/44 cards changed), and write-back needs the Administrator's decisions on the Force policies, NAM migration (O-37, `docs/tasks/combat-card-migration.md`) and Generation cycle rows (O-07).
- Open conflict: Chrono aim speed is 1% (§3, dc68021) vs 0.1% (Nov 1 summary). It is flagged inline and in O-50; code stays 0.1%.
- Next: the Administrator decides O-48–O-50, #10 and the card migration items; Claude does the card sync and then deploys after the playtest. Claude's code queue (4.3 folds, 4.4, 5.x) is unchanged.
- Next command: `python3 tools/smoke.py && python3 tools/equiv.py --ref 2a17e4a`


### Previous handoff (GPT, Nov 1)

**GPT merge preparation, November 1, 2026. Branch `gpt/design-review-merge-prep`, source `gpt/design-review-nov1` at `62393fc`.**
Documentation reconciliation complete against the user-supplied initial/Segments 1–12 summary and recovered Segments 13–16. Source summary archived under `docs/audit/design-review-conversation-summary-2026-11-01.txt`; preparation evidence/scope: `docs/tasks/archive/design-review-merge-prep.md`. Fetched and merged origin/main (already ancestor). This turn edits documentation only; cumulative PR to main inherits earlier engineering and must be reviewed accordingly. Nine enemy names/roles, CLR obstruction and moving charge, provisional OVR 2s / 10-to-5s post-end simulation cooldown, cross-system restrictions, separate limited SWP counter-missile pool, artillery/aggression/Bulwarks and permanent Hierarch enslavement/fusion recorded. Preserve internal IDs; no card values invented. O-48 = six unanswered Segment 17 questions; O-49 = NAM/Hierarch migration conflicts; O-50 = CLR/aim/OVR/interception/artillery/aggression inconsistencies. Existing approvals retained; implementation/card migration/human acceptance remain future work. Baseline smoke PASS and source equivalence digest 57434db69b158a82 EQUIVALENT; final smoke PASS, documentation scope/decision coverage PASS, git diff --check PASS. Next: Claude reviews PR, resolves explicit decisions with the Administrator, implements and migrates editor separately. No main push/merge, publication, Card Editor sync or version change. Historical engineering handoffs follow.

### Previous: PR #9 isolated hardening (historical)
**GPT isolated hardening completed, November 1, 2026. Branch `gpt/isolated-hardening`, PR #9 targeting `gpt/combat-systems`.**

- Isolated worktree `.venv/isolated-hardening`; parent checkout/PR #8 unchanged. Baseline `371cba8`, DRN-only refactor checkpoint `f2f52e0`. Scope complete: `docs/tasks/archive/isolated-hardening.md`; durable evidence `docs/audit/isolated-hardening/README.md`.
- Bounded DRN object/Set reuse and first-hit query preserve exact old order; dense trace, eight contracts, 6,000-query oracle, 12,000 grid operations and strict basic/broad equivalence passed before intentional defect fixes. Controlled profiles reduce dense temporary allocations; no device FPS or capacity claim.
- Confirmed fail-before/pass-after fixes: duplicate/demoted/recycled Prime/shield registration, recycled Battery warning-line ownership, and accumulating WebGL restoration listeners/invalid old-context texture references. Existing numerical limits and card/balance values unchanged. Unique Prime slot accounting can deliberately change late-run populations/RNG decisions within the old limits.
- Final smoke PASS; 55 response checks; eight pool/three registry contracts; all seven broad scenarios repeated and equivalent to `371cba8`; twelve save traces and six artillery pixel phases match. Conformance 76 PASS/four MANUAL/zero blocking failures. 240-cycle response recycling repeated; large-collision fixture matches original; five native GL restores and sixty active restarts pass lifecycle checks.
- Basic old-reference equivalence is intentionally DIFFERENT at finale: corrected `1db105cf94086246`, old `57434db69b158a82`. Causality fixture proves only restoring defective Prime handling restores the old digest; corrected repeat is stable. Do not misreport final basic EQUIVALENT. Use corrected reviewed checkpoint for future refactors.
- Alternating rifle sim reference 7.58/8.47 vs working 7.96/7.88 ms, draw 1.19/1.30 vs 1.29/1.34; host/load noise precludes speedup claims. No continuous multi-hour soak claim.
- Next: Claude reviews PR #9 after parent PR #8, performs Card Editor migration and merge/publication. Human readability/balance/device performance and four Force policies remain decisions. No mandatory isolated step half-done. No main push, rewrite, version bump or Card Editor/generated-copy edit.
- Runtime: bundled Python; parent `.venv/testdeps` and `.venv/browsers` through absolute PYTHONPATH/PLAYWRIGHT_BROWSERS_PATH, PYTHONUTF8=1; parent `.venv/run_tool.py` for .mjs MIME. All browser launches headless/muted.

### Previous rebuild-readiness handoff (historical)

**GPT rebuild-readiness handoff, October 31, 2026. Branch `gpt/combat-systems`, PR #8 targeting `gpt/art-followups`.**

- Both requested engineering blocks completed through passing changes and explicit evidence-based deferrals. Main documentation `5d6156f` merged without rewriting history. No main push. Structural baseline `a47036f`; renderer/performance reference `433a81d` (after the confirmed walking-route fix).
- Checkpoints: `997f2a1` saves; `c6cc5ee` UI/world/legacy ownership; `433a81d` artillery walking-route defect. Final checkpoint adds shared artillery drawing geometry, reproducible current-art/earned-run harnesses and exact readiness evidence. See `docs/audit/rebuild-readiness-2026-10-31.md` and `docs/audit/rebuild/`.
- Saves retain six snapshots, refund/migration order and intermediate writes; twelve exact trace fixtures and repeated investment/refund checks match the original baseline. UI/world chains consolidated; save writing, offer rendering, Spire updates and critical/manual-aim formulas moved to owners. Two unreferenced renderers removed. Remaining clock/cache/fallback/skill/card bindings are explicitly retained with reasons, not counted as implemented cleanup.
- Fixed confirmed blocked walking escape: middle-route rocks were missed outside the starting grid bucket. Reproduced fail-before/pass-after. Shared artillery fill/rim geometry removes one Path2D and duplicate full-size hex construction per active artillery draw. Six warning/impact pixel phases match the reference exactly. No gameplay/card values changed.
- Final validation: SMOKE PASS; 55 focused checks PASS; basic digest `57434db69b158a82` EQUIVALENT to `433a81d`; seven broad scenarios repeat-stable in both trees and equivalent to `a47036f`; twelve save traces and six exact artillery pixel comparisons pass. Executable conformance 76 PASS / four explicitly MANUAL Force-policy reviews / zero FAIL, no page errors. Broader source-rule manual claims remain manual (59 PASS / 201 MANUAL built/hard claims).
- Profiled reproducible 600-enemy mixed combat and separate 4,000-enemy diagnostic with current art, drawing and allocation sampling. All repeat outcomes/casts/damage match. No causal CPU speedup or device FPS claim: samples are noisy, including unchanged-reference outliers. Contemporary alternating bmr-4000: reference sim 4.03/4.81 ms, draw .65/.80; current sim 3.92/3.93, draw .65/.67. Earlier slow samples retained. Pooling, nested-query scratch, dirty-grid/collision rewrites and adaptive-resolution tuning have concrete cost/contract/manual-data deferrals in the audit. Rejected coordinate caching is absent from final code.
- Normal-start, earned-only scripted run died at 84.9 simulated seconds, level 3, 164 kills, peak 544 enemies; no boss. Exact NVN ledger error zero, no page errors. No invulnerability/resource refill/granted cards; landing animation skipped. This is not human balance acceptance. Early fractal playback precedes DOMContentLoaded under delayed gameplay loading; pause/resume/reduced-motion/menu-hide pass.
- Playtest verified HTTP 200: http://127.0.0.1:61778/index.html. Existing background server remains. All browser launches headless and muted. On this Windows environment use bundled Python with PYTHONUTF8=1, PYTHONPATH=.venv/testdeps, PLAYWRIGHT_BROWSERS_PATH=.venv/browsers and `.venv/run_tool.py` for tools needing .mjs MIME registration; browser/process tests require elevated execution access here.
- Next: Claude review/merge, exact Card Editor migration (`docs/tasks/combat-card-migration.md`), balance decisions and human/foreground-device acceptance, then Claude-only publication. Four Force policies and NAM/Tidal Lock/Delta P specializations remain decisions, not restored retired limits. No GPT release publication, Card Editor source/generated-copy edits, invented per-rank values, enemy cap or version bump. Rejected sprite-capacity conclusions remain withdrawn. No required GPT implementation step is left half-done; deferred proposals are enumerated in the audit.

### Previous consolidation checkpoint (historical)

**GPT consolidation round 2, October 31, 2026. Branch `gpt/combat-systems`, PR #8.**

- User assigned another consolidation round; Claude handles card migration later. Before work, estimated structural cleanup about 75% complete (70–80%), with 6–10 focused engineering/test hours across 3–5 rounds remaining, excluding migration/balance/features. This is a weighted backlog estimate, not line coverage. Initial helper count 45 was an incorrect broad-search count and was explicitly corrected: 26 precise legacy-named helper declarations before this round, 20 after, scoped to weapon/system owners.
- Moved `levelCost` from installer assignment to a declared function in `drafting.js`. Folded finale entry, powerup collection, weapon sound and run recording into their owning functions, removing six helper declarations. Preserved entry guards, loot/cleanup order, audio cache-before-gate order, both save writes and idempotency. No gameplay/card values changed.
- Validation: baseline/final SMOKE PASS; 48 focused checks PASS; all seven broad scenarios repeat-stable in both trees and equivalent to `a8393b7`; basic digest `57434db69b158a82` EQUIVALENT. Conformance 76 PASS / four MANUAL Force reviews / zero FAIL. CODEMAP/cache keys updated. Browser output forcibly muted.
- Evidence: `docs/audit/consolidation-round2-2026-10-31.md` and JSON. Prior cleanup/fractal evidence remains in `docs/audit/cleanup-readiness-2026-10-31.md`.
- Next: save-loading compatibility chain, remaining UI/world static chains and startup-assigned functions; preserve save snapshot/refund order. Then allocation/pooling work on representative combat. Do not retire live card-copy paths without verified replacements. Card migration remains Claude's task; no publishing by GPT.
- Rejected sprite-capacity findings remain withdrawn. No enemy cap should be inferred from them. No release version bump.

### Previous benchmark handoff (historical; conclusions withdrawn)


**GPT maximum-upgrade sprite capacity bench, October 31, 2026. Branch `gpt/combat-systems`, PR #8.**

- User requested max enemy sprites with all weapon upgrades firing at maximum cadence plus automatic triggers, then doubled emission counts. Added an isolated benchmark under `bench/capacity.html` and `bench/capacity/`; no production gameplay/art/card changes.
- Hardware: native Edge/D3D11, RTX 3080, 2560x1263 CSS at DPR 1.5 (near 3840x1895 rendered), quality 100%, zoom .55. Browser launches MUST use `--mute-audio`; game sound and music/effects volumes are also zero. The Administrator explicitly objected to audible new Edge windows. Reuse a single muted window for each suite.
- All 18 paths rank 10 at Cosmic (Omniversal is zero-power display-only), eight legendary types maxed, six weapon mythics, both automations, 96 permanent nodes. All six manual triggers overlap intentionally; doubled emitted counts/budgets exercise ~3200 projectiles and 32 NAM cores. Raw density culling disabled; record actual submitted sprites separately from live population.
- Corrected doubled-workload sweep: 100 enemies 62 FPS, 250 ~60, 500 43, 1000 30, 2000 16. Hard-floor confirmation: 100 = 64.6 FPS; 250 = 58.7; 32000 retained/submitted enemies = .775 FPS. Boundary p95 20.9/27.8 ms; no locked-60 guarantee. Main cost is simulation; do not infer GPU-only capacity from drawing CPU time or adopt a production cap silently. Roughly 100 is a provisional planning budget for this deliberately extreme scene/device, pending optimization.
- Important fixture lessons: 1e100 HP suppresses health-change-dependent on-hit effects through floating-point precision. Replenished 1e12 HP preserves those effects but the first 32000 setup still lost an enemy and aborted. A positive health floor makes the confirmation actually invulnerable. 100/250 had zero floor events; 32000 had 53616 floor events and only nine samples, so its precise throughput is diagnostic, with accessor overhead and possible suppressed later same-tick hits.
- Evidence and all limitations: `docs/audit/sprite-capacity-2026-10-31.md`; raw primary sweep and completed confirmation in `bench/results/capacity-rtx3080-*.json`. Primary file retains its aborted last-stage error honestly. Confirmation workload validation passes. Normal-game smoke passed before/after benchmark work.
- Next: profile weapon collision/siphon/repeat work under this reproducible load, optimize evidenced costs, repeat longer hardware samples and representative layouts before designing a large enemy cap. No Card Editor sync or live publish by GPT.

### Previous integration handoff (historical)


**GPT integration follow-up, October 31, 2026. Branch `gpt/combat-systems`, PR #8 still targets `gpt/art-followups`.**

- Fixed cross-brain recruitment bypassing stripped defenders' recovery. Artillery escape candidates now check charge/NVN, Interdict, arrival terrain, walking distance, contraction and existing elite telegraphs. High-intelligence warnings provisionally floor at 1.2 s; walking reaction allowance .3 s. Probe overlap removed at the safe pocket; unavailable distant routes may leave a stationary pocket. Threatened stationary fallback withholds the field, retaining committed probes.
- Baseline and post-change SMOKE PASS. Final targeted suite: 39 PASS. Repeated broad saves/skills/finale stable; bosses attempt failed during incomplete script loads (`GAME is not defined`), not a gameplay assertion. Remaining repeated suite stopped after renderer/server instability; do not claim full repeated stability.
- Three synthetic natural runs died at 84.4/89.7/68.5 simulated seconds, with peak tiers 1/5/6. No natural boss arrival. Forced boss diagnostics at average .1/.5/.9 yielded no completion in 210 s / defeat of boss at 163.4 s / defeat of boss at 2.1 s. Granted all-path ranks 0/3/9 are not representative earned builds.
- Busy stress budgets pass, but noisy profiled p95 reached 49.1 ms sim / 53 ms draw. Screenshot shows severe clutter; readability and device performance are NOT accepted. Allocation samples included lazy initialization; harness now preinitializes records before sampling. No optimization speedup claimed.
- `docs/audit/combat-response/integration-review.md` records findings and limitations. Exact Claude-only Card Editor migration checklist: `docs/tasks/combat-card-migration.md`. Cards and generated copy untouched.
- Added `tests/response/integration.py`, `boss_diagnostics.py`, and draw/heap sampling to stress. Harnesses now wait for art readiness; subsequent exact-ledger rerun still hit incomplete script load (`radiantFrames` absent). Historical completed diagnostic evidence retained. Next: resolve local server/browser script-load instability, finish exact NVN ledgers + broad stability, run controlled CPU/draw profiles and representative earned-build encounters, then human warning/door readability acceptance. Do not tune boss health from artificial rank-9 results.
- Local playtest started at http://127.0.0.1:61778/index.html. Only Claude publishes/syncs; no main push or history rewrite.

### Previous implementation handoff (historical)


**GPT combat implementation, October 31, 2026. Branch `gpt/combat-systems`, stacked on `gpt/art-followups` (PR #7).**

- The Administrator explicitly expanded the task to implement the approved systems, allowing marked provisional base-system tuning where discussion/balance is unfinished. This authorizes the gameplay owner changes on this branch beyond the old art-only lane. Never push main or sync Card Editor.
- Implemented: performance-relative aggression + additional Spire spawning; randomized distributed swarm events; tier/progress HUD and alert routing; intelligence tactics and elite telegraphs; Conclave recruitment/takeovers/linked defenses/recovery; finite internal/external NVN; non-capturing NAM siphon/pull/explosion; Bulwark coverage/regen/CLR bypass; arena-wide adaptive Batteries; run-average final boss with high-tier contraction/damage/deadline; damaging OVR collapse; normal and provisional boss/Mega Spire doors/base emergence.
- Owner module: `system-response.js` with explicit calls from existing owners, no install-time wrappers. Values in `GAME.response`; doors in `GAME.spires.doors`. All new numeric defaults are provisional. Full implementation notes, budgets, card migrations and validation: `docs/tasks/archive/combat-response.md`.
- NAM uses finite per-unit extractable reserves. Depleted survivors can be relinked without minting NVN. Siphoning blocks regeneration through the active core lifetime, even on slow frames. Boss health uses run-average intelligence and the time baseline, not instantaneous end DPS. Existing shield-break vulnerability and Interdict remain.
- Validation: 37 targeted checks PASS; SMOKE PASS; all seven broad scenarios pass in a single-observation run; bounded high-intelligence stress passes (81 links, 24 telegraphs, 547 cells, four NAM cores). Same five stale conformance limit failures. Paired CPU evidence and screenshots are in `docs/tasks/archive/combat-response.md` and `docs/audit/combat-response/`.
- Test: `tests/response/run.py`; stress: `tests/response/stress.py`. Use the bundled Python and `.venv/testdeps`/`.venv/browsers` environment from retained setup. Required smoke and broader scenario checks also run. Gameplay intentionally differs from `12651fe`; do not claim old-reference equivalence for this redesign. Keep that reference for unrelated refactors until Claude establishes a new baseline after merge.
- Existing conformance still reports the same five retired count/force-limit checks; do not clamp gameplay to obsolete test limits or overwrite committed design-rules reports. Boss and NVN fixtures now test the approved behavior.
- Card Editor source/generated copy are untouched. Claude must migrate capture/mass wording, NAM stat rows, repeat/projectile specialization text and CLR/Delta P interactions before release. O-39's aggression-exclusive resource is still exploratory and was not implemented.
- Next after review: playtest and tune exposed values, especially high-tier warning windows, boss grace/damage, link limits and ominous door variants; then Claude reviews/merges and publishes a separate artifact. No live deployment by GPT.

### Previous art/setup handoff (historical)


**GPT art follow-up, October 31, 2026. Branch `gpt/art-followups`; main base `6a20dc5`.**

- PR #6 is merged. Completed the section-by-section source/check review in `docs/audit/design-review-2026-10-31.md`; visual/audio/balance/real-device acceptance remains explicitly separate. Report includes stale conformance limits, resource/Convergence/audio/HUD/budget differences; no gameplay limits silently changed.
- Implemented opening-view LVL clearance in `hud-ring.js` with `GAME.hud.ring.levelTextGap`; placement stays fixed through camera zoom. Player bake now follows projected canvas resolution in `neon-art.js`, with a 24-entry cache and upward half-scale bands. OVR radius and gameplay unchanged. Captured 18 before/after states (2 zooms × 3 DPRs × healthy/low/shielded) under ignored `.venv/`.
- Validation and performance evidence: see the audit and PR. Smoke and main equivalence passed. Test tooling remains in ignored `.venv/`; use bundled Python and the existing MIME-fixing launcher described in the retained setup context below.
- Next implementation: normal Spire doors/base emergence (0.2 s seam split, 0.5 s retraction; no spawn until fully open). IMPORTANT: the handoff's `index.html: crawlPose` is overwritten at startup; `system-world.js: drawCrawlers` directly calls live `relicCrawlPose` in `relic.js`. Replace the live path in the owner, coordinating any legacy-file change rather than editing only the dead core declaration. Boss/Mega emergence still needs an ominous proposal and O-36 tuning.
- Do not change NAM/Conclave/aggression/card values as part of this art fix. Their approved redesign is documented, not built. Claude alone syncs Card Editor and deploys.
- Equivalence reference stays `12651fe`; no release/version bump or live deployment in this branch.

### Retained setup and design handoff


**GPT progress, 2026-10-31. Branch: `gpt/design-decisions-2026-10-31`. Documentation checkpoint; no game-code changes.**

- Recorded the Administrator's approved decisions in `docs/design.md`: hold-to-fire BMR; thematic card paths; normal Spire doors (0.2 s split + 0.5 s retract, spawn only fully open); three notification channels; damaging OVR collapse; NAM siphoning; Conclave links; Bulwark/CLR counters; dynamic aggression/intelligence; adaptive artillery; run-average-intelligence final boss.
- New mechanics are APPROVED, not BUILT. O-06 and O-32 resolved. O-37–O-39 preserve tuning, resource accounting and exploratory ideas. No Card Editor sync or game implementation performed.
- Focused source audit: `docs/audit/design-review-2026-10-31.md`. End-to-end review is NOT complete; finish remaining sections before HUD/player and Spire code work.
- Local checkout and Git now work. Bundled Python: `C:/Users/<user>/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe`. Playwright/test browser installed under ignored `.venv/`. Set PYTHONPATH to `.venv/testdeps` and PLAYWRIGHT_BROWSERS_PATH to `.venv/browsers`. Windows serves `.mjs` as text/plain by default; `.venv/run_smoke.py` registers text/javascript before running unmodified smoke.py.
- Validation results are recorded in the review/PR. Keep equivalence reference `12651fe`; no refactor or behavior change in this checkpoint.
- Next: finish design/code comparison; then branch from this work for HUD clearance/player resolution and normal Spire arch spawning. Boss/Mega emergence needs an ominous proposal; do not invent final timings or card values. Claude alone syncs Card Editor and deploys the live artifact.

### Previous handoff context (retained for implementation references)

**Handoff to GPT (Codex), 2026-10-31 ~08:15 CT.** Claude is near its weekly usage cap; GPT works today and tomorrow. Claude reviews and merges GPT's pull requests when it is back.

- **State:** the Tactical Neon art overhaul is merged to `main` as **v48** (fast-forward from `art/tactical-neon`). The live game artifact is still **v47**: only Claude can republish it (deploy happens after the Administrator's playtest). Playtest build: https://claude.ai/artifact/9Lr5xDczuzxQi8Us1JRgDM.
- **First step: review `docs/design.md`.** Read it end to end against the code on `main`. Report (do not silently fix) every place where the doc and the code disagree, every rule tagged [BUILT] that is not actually built, and anything unclear, as a list in your pull request description (or `docs/audit/design-review-2026-10-31.md`, a new file). Pay most attention to what changed in the last two days: §7 OVR, §10 Spires (new arch spawning rule), §11 synchronized artillery, §13 art direction and HUD, §16 register (O-34, O-35, O-36). `docs/changelog.md` lists exactly what changed and when.
- **Then:** the "Next for the GPT session" list in `docs/tasks/archive/art-overhaul.md`: (1) HUD overlaps the player's `LVL` text at the opening zoom and the player model is blurry; (2) Spire arch spawning; (3) list candidate critical alerts for O-35. Raise [OPEN] items (O-35, O-36) to the Administrator; do not decide them.
- **Updating your existing branches** (`gpt/card-rows`, `gpt/opening-preview`, or a new `gpt/art-followups`):
  1. `git fetch origin` then `git checkout gpt/<topic>`.
  2. `git merge origin/main` (merge, never rebase: that rewrites pushed history). New branch: `git checkout -b gpt/art-followups origin/main`.
  3. Expected conflict spots: `index.html` script tags (keep main's list, add your file), `catalog.js` (main merged the two `art:` blocks into one and added `GAME.hud`, `GAME.weaponLabels`, new `GAME.enemyCombat.artillery` keys), `tools/smoke.py` (now reads the HUD from `NMBHUD.model()`, not `#dps-value`/`#ability-dock`).
  4. `python3 tools/smoke.py` must print SMOKE PASS, then push your branch (never `main`, never `--force`).
- **What moved in v48 (so your code finds it):** the in-run HUD is `hud-ring.js` (`NMBHUD`, layout in `GAME.hud`); the SVG `live-hud.mjs` and the DOM readouts (`#stats`, `#dps-panel`, `#notice`, `#ability-dock`) still exist but are hidden and no longer updated for the player. Alerts: `NMBHUD.critical(text, sub, danger)`; notices `NMBHUD.notice(text, sub, kind)`. Enemy, spire and player art: `neon-art.js` (`NEON`). Artillery: `updateArtillery`/`fireArtilleryVolley`/`drawConvergenceArtillery` in `system-world.js`. OVR bubble radius comes from the HUD ring (`GAME.hud.bubbleRatio`). Player-facing BLK text is now BMR (Block Materiel Rifle); internal ids stay `BLK`.
- **Equivalence reference: `12651fe` (v48 on `main`; a fast-forward, so no merge commit)** for `equiv.py` and every scenario including `draw`. Older references (7e05c74, 386c2c1) are retired: v48 intentionally changed artillery, the HUD and drawing.
- **Conformance:** `python3 tests/conformance/run.py` shows 4 FAIL (`limits`, `force-limits-*`) that also fail before v48; they are not art regressions. Do not commit the regenerated `docs/audit/design-rules.*` unless that is your task.
- **Still open from before the art work (Claude's lane, untouched):** 4.3 wrapper folds (35 remaining), 4.4 legacy moves, 5.2/5.3, adaptive resolution (needs the Administrator's real-device Shift+P/Shift+B), Card Editor Generation rows. See `docs/code-review.md`.
- **Dev keys:** Shift+T tuning; Shift+P/F4 perf snapshot; Shift+L/K +50 levels; Shift+B/1-4 benchmark.
- **Next command:** `python3 tools/smoke.py && python3 tools/equiv.py --ref 12651fe`

## AGENTS.md Current task, replaced 2026-11-07 (T35)
**From Nov 9: Claude works alone; GPT is paused** (the Administrator, Nov 7). First job: T35, review `gpt/interim` (GPT's T12–T14 integration, T36) into main with `.claude/skills/review-merge/SKILL.md`. Expect doc conflicts in AGENTS.md, CODEMAP.md (load order now lives in `docs/load-order.md`: rerun `tools/codemap.py`) and docs/code-review.md (keep main's version); check its evidence files against the 500 KB limit. Then in `docs/tasks/master-plan.md`: relabel GPT and GPT-OK code rows as WORKER, CC rows as CLAUDE, update its Lanes table, drop "Interim mode". Then pilot delegation (AGENTS.md "Delegation") on T31 with one `nmb-worker`; log first-attempt check pass and review findings.
**2026-11-07 (Claude Code):** instruction restructure, check tooling (`tools/check.py`, CI workflow, smoke invariants, `sync_cards.py --writeback`, `decisions.py`), 22 finished briefs → `docs/tasks/archive/`, code-review checklist → history, generated load order → `docs/load-order.md`, artifact links in CLAUDE.md, review-merge skill. T28 done: SWP, DSH, DRN (O-41–44) approved values copied into design.md §6 and the O-42/43/44 register rows; alert #42 notes DISABLED: SLC. Waiting on the Administrator: make the CI check required on `main`; install the session hook + permissions (`docs/setup/README.md`; agents are blocked from writing .claude settings).

## AGENTS.md Current task, replaced 2026-11-07 (T31 review)
**2026-11-07 (Claude Code, T35 DONE):** gpt/interim (T12–T14 via T36) merged to main with the Torrent planning bound (mixed-4000 sim +80% → +7%), 3 oversized PNGs dropped, round tails by aggression, PROVISIONAL D28 (enemy HP on the spawn clock); evidence `docs/audit/t35-review.md`. master-plan relabelled (WORKER/CLAUDE lanes, Interim mode dropped). Deploying v57.
Next: T31 DRN rebuild pilot with one `nmb-worker` (brief in the orchestrator prompt); review with review-merge; merge only after the Administrator approves.
Waiting on the Administrator: D28 (difficulty), D29 (NAM fuel; T37), T33/T38 playtest of v57; CI check required on `main`; session hook + permissions (`docs/setup/README.md`).

**2026-11-07 (Claude Code):** T35 DONE (main merge, v57 deployed, artifact version 25). T31 DRN rebuild (worker pilot) in REVIEW on `cc/t31-drn` `9aeee03`: all checks PASS, review findings and usage in the master-plan Log; merge only after the Administrator approves.
At the T31 merge: set design.md §6 DRN and §9 build tags to BUILT, update the CODEMAP DRN row and the pyramid-data root text, then deploy v58 if the Administrator asks.
Waiting on the Administrator: T31 approval; D28 (difficulty), D29 (NAM fuel, T37), D42 (DRN defaults); T33/T38 playtest of v57; which session owns the queue (a parallel session added T39–T49, D30–D41).

**2026-11-07 (Claude Code):** T31 DONE (main `9b5f13d`), D28 base 2.2 → 1.76 (provisional amount), D42 approved, v58 deployed (artifact version 26).
Half-done: T30a (node field data/saves) delegated to nmb-worker on `cc/t30a-field-data`; review it with `.claude/skills/review-merge/SKILL.md` (also run the hardening fixtures; check.py does not run them).
No CLAUDE row is ready: T22 waits on T21, T32 on the opening cinematic. T07 is a merge/review of a GPT branch (orchestrator work, not a worker row); the Administrator to confirm.
Waiting on the Administrator: D29 (NAM fuel, T37/T41), D28 amount after the T38 playtest of v58, D30–D41, D26b–g; which session owns the queue.

### 2026-11-08 (moved from Current task by claude.ai at v62)
## Moved from Current task, 2026-11-08 (proposal book)
**2026-11-08 (Claude Code):** v59 deployed (artifact version 27): NVN drop on every ordinary kill (D29), start 0 NVN (T51), DRN OVR fix (T50). The Administrator answered 41 questions (design.md "[APPROVED — the Administrator, Nov 7]" lines; master-plan T50–T53).
Waiting on the Administrator: v59 playtest (T33/T38: D28 HP 1.76, NAM ≈ 150 kills early); D43 per-node feedback on Node Previewer v7 (94 PLACEHOLDER nodes), which blocks T30 (T30a on `cc/t30a-field-data` must be rebuilt on the approved nodes; T30a + T30b deploy together).
Next ready: T07 (CLAUDE: merge main into `gpt/T07-atlas-mipmaps`, checks + bench pairs, merge if PASS); then WORKER rows T40 (SLC arrival), T42 (CLR), T43 (BMR fan), T44 (SWP counters), T45 (aim controls), one worker at a time.
Flag: D26f ×1.0 puts the first capstone at ~6 runs vs the D27 target 8–12; settle at the T30a rebuild.
Music (claude.ai, Nov 8): Redshift, Accretion, Lightcone removed. Drafts on the Music Desk, none in a rotation: r2 of Magnetar, Roche Limit, Parallax, Penumbra, Barycenter; r1+r2 A/B of Quasar, Syzygy, Ergosphere (`tools/music/claude_fusion.py`). Syzygy = the Administrator's favourite, likely boss music (why it works: docs/music/claude-tracks.md). Waiting on his Desk notes.

## AGENTS.md Current task as of the Nov 8 cleanup merge (replaced by docs/status/)
**2026-11-08 (Claude Code, `claude/zealous-bohr-2vlaj3`):** Visual Tuner replaced by the **NMB Omniversal Tuner** https://claude.ai/artifact/5cRQcoBWpbrGfjos73ZVCn (new URL; the old db was empty; Desk SFX notes copied into `notes`): Visuals + Sound effects + Game values (every GAME branch) + Menus & screens (live game copy, inspector, theme vars, menu text); snapshots with A/B and a diff table; per-item notes. Music stays on the Music Desk (the Administrator). Build `tools/build_tuner.py` (`--test`), export `tools/sync_tuner.py`, skill `sync-tuner` (replaces sync-visuals).
Tuner v2 (published): Card Editor merged in (Cards section; db copied 61 cards + 103 versions; old Card Editor URL retired, do not edit there), play bar, collapsible groups and headings, Game values in categories, alphabetical, 1428/1429 described (`previews/tuner/game-docs/`, 77 marked unclear), game copy on v63. Tuner source now includes the weapon pick modules from `claude/proposal-book` (live Tuner was built from it; only `previews/tuner/*` + `docs/proposals/tuner-modules.md` taken). When proposal-book merges: keep this branch's `previews/tuner/*`, drop its `build.sh` and `visual-tuner.html`.
**2026-11-08 (claude.ai):** v62 = main menu redesign (Tactical Neon, approved on the Design canvas "NMB Menus — Tactical Neon Redesign", board Main menu; spec design.md §13 "Main menu redesign"). New loop `assets/menu-fractal.mp4` (renderer `tools/fractal/jdz.c`), golden-ratio sigil (the Node Previewer arena uses the same spec), Innate diamond as the period, names NEW MEMORY / SCHEMAS / OLD MEMORIES / CONFIGURATIONS, `meta.lifetimeKills`, keys ENTER/S/H/O. Deployed to the game artifact.
**2026-11-08 (claude.ai):** v63 = The Long Fall is the start-screen theme (also on the run-end screen); No More Beyond retired from the deploy. Deployed to the game artifact (version 1794173362-7292, 302 files). The artifact publisher refuses `.opus` names, so the published manifest points at `.ogg` copies (deploy skill step 3).
Waiting on the Administrator: playtest of the v62 menu; review of the other 9 boards on the canvas (Schemas field, History, Settings, Loading, Draft, Pause, Results, Armory); those screens keep their old names until then.
Still open from before: v59 playtest (T33/T38), D43 node feedback (blocks T30), T07 merge, WORKER rows T40–T45.
Music (claude.ai, Nov 8, round 3): drafts on the Music Desk, none in a rotation; one version each (Roche Limit r3, Penumbra r3, Quasar r3, Core Collapse r3, Kaleidoscope r4, Tidal Lock r3, Null Grid r3, Magnetar/Parallax/Barycenter r2, Syzygy/Ergosphere r1) The Long Fall is the start-screen theme (published Nov 8; also on the run-end screen). Music Studio (renamed Desk) redone in Tactical Neon, SFX tab removed (SFX stay in audio/sfx/ for the Omniversal Tuner). Composition guides: docs/music/claude-tracks.md (Why Syzygy works, Why Perihelion works, What the Administrator muted). Waiting on his Studio notes.
**2026-11-08 (Claude Code, branch `claude/epic-euler-ikjral`): Westerlund 1 backdrop for the Node Previewer, built; waiting on the Administrator's visual review and playtest. Do not deploy before that.**
Done: worker `cc/wd1-sky` (964e466) merged in; Claude review fixed the black core under the arena (`SKY.coreCap` 0 → .010) and removed a `navigator.webdriver` branch (tools pass `?tier=high`). `node-field.html` rebuilt.
Checks: `tools/sky_check.py` SKY CHECK PASS (red px 0 at 1280/1920/2560, backdrop p99 under arena .033 ≤ .040, SEED SAME, drawSky ms ≤ old sky at every size); `check.py --no-perf` smoke ok, lint ok.
Node Previewer artifact v18 (1794146813-e180) carries the sky; previews/node-previewer.html = that page (it includes the claude.ai lane's 13:55 combat changes from `claude/sleepy-carson-ghgno4`; merge that branch with care). Review artifact deleted. Next: the Administrator's review of the screenshots and Shift+B on the 144 Hz machine; then deploy per `.claude/skills/deploy/SKILL.md` (node-field.html changes; no game code). Open: arena chrome lines push the floor p99 to .05 (info only).
Previous Current task (v59–v61, T07 next, D43 wait) is in `docs/handoff-history.md`.
**2026-11-08 (Claude Code, branch `claude/proposal-book`, not merged, not deployed):** Proposal book v3 published: https://claude.ai/artifact/4bsJvhTc4F12sGBtD4ss6K (`previews/proposal-book/`; REPEAT tier toggles, folded specs, SLC silhouette formulas, Postcognition single shadow). Visual Tuner v11 published (https://claude.ai/artifact/W4qK4BGnFxVDbQLPajvQaj): module registry `previews/tuner/c2-modules.js` + 8 weapon-pick modules `w-*.js` in group "Weapon effects · picks" (spec `docs/proposals/tuner-modules.md`); old fx items labelled "current game". HUD level notice `LVL XXX` only (hud-ring.js, smoke PASS).
Next: the Administrator tunes/approves picks in the tuner; then sync-visuals ports approvedParams into weapon drawers (FPS profile first). Waiting on the Administrator: SLC formula, OVR perimeter, final-weapon pick, O-55/O-57, terrain names, boss review.
Earlier queue (v59 playtest T33/T38, D43, T07, WORKER rows T40–T45): `docs/handoff-history.md`.

## Cloud environment "NMB" (closed 2026-11-11)
- Settings read and set in claude.ai/code (the Administrator 2026-11-11, decisions 2A 4A): name "NMB"; repo rhope-ops/no-more-beyond; network Limited + "Allow package managers", no extra domains (the 3 Playwright download hosts removed); no secrets; no environment variables; setup script = `tools/cloud-setup.sh` (line-for-line match, re-pasted after the comment change).
- Smoke in an NMB session before the change: SMOKE PASS, Playwright 1.63.0, Chromium build 1243, ffmpeg 6.1.1, audio stack OK.

## Personal-data guard (closed 2026-11-15)
Ported from rhope-ops/RADE 52596ef (minimum tier). 945 name findings in 129 files reworded to "the Administrator" (no allow or skip entries); `.pii-guard` added; the session variable `PII_GUARD_DENYLIST` is set. `python3 tools/pii_guard.py --all` prints PII GUARD PASS. Decision: `docs/DECISIONS.md` 2026-11-15.

## Design tokens (closed 2026-11-15)
The Administrator deleted both held branches (`claude/design-tokens`, `claude/gifted-ritchie-x91nu6`) and asked to close the lines (bloat audit P3, 2026-11-15). Last status text:
Two independent runs of the same task. Merge one, then delete the other branch. Do not merge both.
| | `claude/design-tokens` | `claude/gifted-ritchie-x91nu6` |
|---|---|---|
| Tokens / literals moved | 195 tokens, 179 of 2,267 literals | 1,494 of 1,494 game literals (430 left in frozen previews) |
| Size | 36 files, +6.3k lines | 87 files, +17.6k lines |
| Checks (per branch) | smoke PASS, equiv EQUIVALENT, pixel diff 0 px | smoke PASS, equiv EQUIVALENT, pixel diff 0 px |
| Swatch artifact | https://claude.ai/artifact/2GzqTRomJeXSpQJBw2NEsf | https://claude.ai/artifact/SVB3RUjd5EF8WeqXy2LeBx |
Open items: O-DS1..10 (design-tokens) or OD-M/R/K/W/T (gifted-ritchie). Both conflict with main in AGENTS.md, CLAUDE.md, index.html, menus.css; gifted-ritchie also in the previewer and tuner.

## Bloat audit (closed 2026-11-15)
First full audit and answers P1–P4, P6, P7, P11 merged; reviewer write guard added. P5, P8, P9, P10, P12 need no action unless the Administrator asks (RECs in `docs/audit/bloat-audit-2026-11-15.md`). Next full audit: 2026-11-29 or 30 commits to main (`python3 tools/bloat_check.py --brief`).

## Spec Update: Phase A (M2) & Phase B (M3) (closed 2026-12-10)
- Branch `spec/m2-m3-ten-window-space` updated `docs/specs/von-neumann-pivot.md` with the approved 3-round grill decisions for Phase A (10-window 96-card Era curve, equal-parity Soldier scarcity & Exhaustion, 3 Victory Routes with dynamic rival splits, full M2 emergent swarm depth, save v2, PR #78 minors) and Phase B (large Star System M3, 4 Orbital-to-Surface tools, light-lag multi-hop Relays, automated patrols, Dyson Sphere % vs Optimum score).
- Maintainer approved the spec (`Status: Approved 2026-12-10`) and authorized merging PR #80 and starting Phase A Waves A0–A1 using `docs/handoffs/2026-12-10-m2-m3-new-session.md`.

## M2.5 Stage 3 microbial engines and Phase C test plans (closed 2026-12-12)
- Lane D merged: PR #96 (`8d12f93`), 3 fresh reviews, last 0 MAJOR; checks.sh PASS; m25 e2e 63/63; S3 tests 14/14 + 11/11; CI `browser` red only on the known row V4-SWARM-64K-QUARRY.
- Lane E DONE: PR #94 merged 2026-12-11 (`de38bed`): `docs/specs/phase-c-test-plan.md` + pending tests `tests/m4_*`, `tests/m3_m4_seam.test.mjs` (SKIP until each wave lands). Open spec questions Q0–Q14 in the plan (A94–A96 not defined).
- PROVISIONAL in #96 (Maintainer to decide): spores launch from Core/Relays (no Fruiting Spires, no player input); "12 mass" = 12 common; plasmid stat effects (PLAS_LUT) and Lytic phage not built (spec gives no values/field); plasmids and phage infections reset on load.
- MINOR left: dead top-slot carrier count stays high until reuse (fix in killProbe, next M2.5 stage); tunables in `MB` constant belong in `GAME.m25Config`.
