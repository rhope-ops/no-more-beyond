# Design review: October 31, 2026

## Scope and status

The first pass reviewed owner paths against main at `152bc39` (v48) and recorded the Administrator's decisions from the October 31 discussion. The second pass below completes section-by-section source/check review against `6a20dc5`; manual visual/audio/balance acceptance remains separate. The HUD/player fix below is implemented on `gpt/art-followups`; the larger combat redesign remains APPROVED, not BUILT. Simulation behavior is unchanged.

## Verified implementation gaps

| Area | Current code | Approved direction / action |
| :---- | :---- | :---- |
| NAM | `ring.js: captureRingProbe` unlinks an enemy from the grid, marks it captured and moves it to the core. `weapon-nam.js: detonateConvergenceNAM` calculates damage from captured count and throws survivors outward. | Replace capture/mass with size-resistant pull and internal/external NVN siphoning. Fixed siphon radius; growing explosion radius. Remains unbuilt. |
| NAM growth | `weapon-nam.js: captureNab` grows the vortex radius from captured hostile projectiles. | Review Tidal Lock and all capture/mass-based cards with Claude's Card Editor sync. Do not silently preserve a growing siphon radius. |
| Conclave | `system-world.js: updateSiegeSwarm` uses formation offsets and synchronized fire; it does not implement the approved brain/link defense network. | Recruitment, linked protection, takeover scaling, siphon disconnection and recovery require development. |
| Bulwark / CLR | `convergence-enemies.js: convergenceDamage` applies 8x CLR shield pressure; a surviving shield still blocks the hit. Shield coverage uses a fixed angular test. `system-world.js: updateConvergenceWorld` delays regeneration after hits for all shield units. | CLR must bypass the shield entirely; tier-dependent coverage and elite regeneration under fire remain unbuilt. |
| Artillery | `system-world.js: fireArtilleryVolley` selects live Batteries within fire range and creates one immediate field around the player's current position. It carves walking and SLC pockets. | No staged movement probe, learned strategy, arena-wide coordination or aggression-scaled prediction yet. The former guaranteed walking escape is superseded by the approved high-intelligence SLC-pocket scenario. |
| Final boss | `system-combat.js: damageEnemy` still reads `designResistance` per weapon and applies shield/vulnerability phases. | Remove build-dependent resistance in a future gameplay change. Run-average intelligence, contraction, unavoidable damage and defeat at self-destruct remain unbuilt. |
| OVR collapse | `system-combat.js: update` ends OVR by changing flags and `breakAge`; `live-interface.js: liveDrawResource` renders the collapse. | No collapse damage is applied on this path. The old BUILT explosion wording overstated completion; damaging collapse is now APPROVED with geometry/damage open. |
| Player resolution | `neon-art.js: bakePlayer/drawPlayer` caches by rounded world size, then the parent transform enlarges the bitmap with zoom and DPR. | Bake for actual projected pixel size, using bounded resolution bands/caching; verify starting zoom 2.35 and zoom 1. |
| HUD clearance | `hud-ring.js: drawRing` places LVL text inside a fixed screen-size ring while player height scales with camera zoom. | Preserve model/text clearance at close zoom; review healthy, low-VIT and shielded states. |
| Spire emergence | `neon-art.js: drawSpire` draws an arch/glow without retracting door panels. `index.html: makeEnemyBase/crawlPose` starts probes on the upper body and crawls down. | Add visible doors, 0.2 s split + 0.5 s retraction after eruption, then release through the base. Boss/Mega emergence remains a distinct design task. |
| Alerts | `hud-ring.js` routes non-ready notices to the left and has a top-centre critical band; there is no aggression tier/progress readout. | Top-centre = major infrequent events; left = intermittent swarm behavior; right = readiness. Wire actual new mechanics rather than inventing notifications without events. |

## Documentation corrections

- Removed persistent BMR fire: hold LMB fires; CLR uses double-click/hold; firing slows movement.
- Path themes guide upgrade/card cohesion rather than prohibit cross-theme effects. O-06 is resolved; no card numbers were changed.
- LVL text is current level; its arc is progress to the next level. Real-device visual acceptance remains O-22.
- Corrected O-02's stale level-100 target to level 60.
- Replaced the NAM capture/mass sheet with the approved siphon model and identified the legacy permanent-node roster explicitly.
- Replaced final-boss build-dependent resistance with the approved intelligence model. Preserved unknown shield/attack values as open.

## Validation

- Required browser smoke test: **SMOKE PASS**; all six weapons dealt damage and drafting checks passed.
- The first run failed solely because Windows registered `.mjs` as `text/plain`. The successful run used an ignored launcher that registers `.mjs` as `text/javascript` before running unmodified `tools/smoke.py`.
- `git diff --check`: passed. No game-code, card-data, refactor or performance change; equivalence/bench were not required for this documentation checkpoint.

## Next steps

## Second pass: remaining sections (main `6a20dc5`)

Completed a source/check review across the remaining sections. This completes the section-by-section review pass, not exhaustive visual, audio, balance or real-device acceptance. The conformance runner inventories the compound claims that still require manual acceptance; those are not counted as passes.

| Design area | Evidence and findings |
| :---- | :---- |
| §1–3 vision, run structure and input | Smoke verifies run startup and all six inputs. Opening cinematics remain correctly APPROVED. The Innate placeholder has no visible rifle barrel or controlled firing pose, so §6 BMR's BUILT presentation overstates the current art. The general vision's pale surface wording also conflicts with the approved dark surface. |
| §4 resources | `nevenite.js: nvnDrop` runs for every settled enemy death (`siege.js`), not a lower-frequency subset than EXP as the resource paragraph suggests. Values are rolled on death and merged; full reserves retain pickups. New internal/external living-enemy NVN is not present. Recovery cards/nodes remain approved work. |
| §5/6 weapons and paths | `drafting.js` implements ten-rank paths, milestones, capstones, manual Automation unlocks, affinity and Mythic gates. It does not provide three named path Legendaries per weapon; the O-08/O-10 caveats remain material. `weapon-blk.js: emitRingBullets` clamps each volley to 16 even when the 1,600-projectile engine pool has room: a separate output ceiling conflicts with the no-Generation-cap intent. Do not silently raise it in an art change. SLC/SWP/DRN/CLR smoke and base-value checks pass; NAM intentionally awaits its replacement. DRN passive damage is already computed from `p.drnDamage × GAME.abilities.drone.sniper.damage` (base multiplier 5), so its unspecified design damage remains an open tuning question rather than absent code. |
| §8 drafts and universal families | `drafting.js: draftAllowed` unlocks Convergence from `p.masteredFamily` (a mastered weapon path), whereas the doc says an ordinary family must be mastered. Rarity rename/Innate display code is present despite APPROVED wording; Omniversal remains non-offerable. Missing exact Generation/Recurrence Card Editor rows remain O-07. |
| §9 / Appendix A permanent tree | `designPyramidNodes`, `astralGeometry`, and conformance checks confirm 96 nodes, seven sectors, route prerequisites and weapon costs. Node-specific behavior is covered in the skills scenario. Structure remains O-15; the legacy NAM node roster now requires migration and is not a new approved siphon roster. Visual polish and keyboard usability still require real-device acceptance. |
| §10/11 world and enemies | Source checks confirm indestructible Spires, three-type rosters, Numeral unlock and four-boss capacity. Arch emergence and the redesigned enemies are covered above. Roster refresh/tie-breaking, elite aura growth and final encounter tuning remain explicitly open. |
| §12 powerups | Conformance confirms 8/10/6-second Mending/Overcharge/Surge and powerup effects. `startAfterConvergence` overrides the registry's 15-second first-drop value to 48 seconds, matching the doc; this is a misleading tuning constant, not a live timing mismatch. |
| §13 presentation | No FPS readout is drawn by `hud-ring.js` even though the HUD spec calls for one at bottom right. `neon-art.js` probe strokes are baked then scaled, so the blanket 1–1.5 px edge-at-every-zoom claim is not enforced. Card subtitle/stat-area implementation exists; complete card clipping/visual acceptance cannot be inferred from sampled tests. HUD clearance/player-resolution changes are tracked separately below. |
| §14 audio | `RingMusic.sync` selects tracks by 240-second time phases, not boss arrivals; `!playing` pauses every track during pause/card selection rather than continuing a muted compatible loop. Tracks loop, with an added late-run stem; this is placeholder playback, not proof of the promised original evolving score. Sound quality needs listening; O-23/O-24 remain open. |
| §15 performance/budgets | `adaptive-swarm.js` reduces cosmetics then spawn capacity; the documented internal-resolution middle step is absent from that controller (already O-25). Synchronized artillery uses `cellLimit:640`, not the old 32-shell budget in the engine table; distinguish hex cells from shells before treating the table as current. Headless checks cannot establish 30k/45k real-device FPS. |

### Conformance runner limitations found

The current run has **71 passing checks and 5 failing checks**: `limits`, `force-limits-SLC`, `force-limits-SWP`, `force-limits-NAM`, `force-limits-CLR`. The earlier handoff's total of four was inaccurate. The runner reports 59 full BUILT/HARD rule passes, 3 failed rule mappings and 162 manual compound rules.

These failures are not five newly demonstrated regressions. `limits` still asserts retired count caps, and the force checks embed older maxima (for example SLC 780/220 versus the current design's 1000/250). Revise the tests against current approved limits before clamping gameplay. The source-level BMR 16-round emission cap above is a separate verified issue.

Reports were generated under ignored `.venv/`, not over the existing committed `design-rules.*` artifacts. This review reports differences rather than silently fixing systems outside the art lane.

### Live crawler ownership correction

The original handoff names `index.html: crawlPose`, but `installRelic` assigns `crawlPose=relicCrawlPose`, and `system-world.js: drawCrawlers` calls `relicCrawlPose` directly. The approved arch work must replace that live path, not just edit the overwritten core declaration. Coordinate this legacy-file change with Claude or move the owning implementation explicitly; the HUD change does not touch it.

## HUD/player fix

`hud-ring.js` reserves opening-view player clearance for the LVL label outside the far arc, retaining fixed on-screen placement through camera zoom. `GAME.hud.ring.levelTextGap` exposes the clearance. EXP still uses the existing arc and the OVR radius is unchanged.

`neon-art.js` bakes the player at the actual projected canvas resolution, rounding upward in half-scale bands. Logical dimensions and anchor stay unchanged. The bake cache is limited to 24 entries and the production path does not allocate a transform matrix per frame.

Captured 18 before and 18 after views: zoom 2.35/1, DPR 1/1.5/2, healthy/low-VIT/shielded. Inspected representative captures at all three DPRs and both zooms. The LVL label is clear of the player; the higher-resolution bake preserves the model shape. Real-device acceptance remains O-22; these are browser renders, not a performance claim.

### Fix validation

Opening-view comparison at DPR 2: [before](hud-clearance/before.png), [after](hud-clearance/after.png).

- Final smoke: **SMOKE PASS**, all six weapons and drafting.
- `equiv.py --ref 12651fe`: **EQUIVALENT** (digest `60ff909a9605a834`).
- Expanded scenarios against `12651fe`: **EQUIVALENT** for saves, skills, bosses, finale, cards, OVR and draw. Completed with `--jobs 1 --fast` in 117.48 s: one observation per tree, so this proves reference equality but does not establish repeated-run stability. Earlier parallel execution hit intermittent missing-script/browser-startup failures; it was stopped and superseded by the serial comparison.
- Isolated same-machine `bmr-4000`: main **7.12 ms sim / 1.28 ms draw**, fix **6.73 ms sim / 1.09 ms draw**. No regression observed in this pair; do not treat the apparent improvement as established (headless noise, especially draw). The earlier contended baseline was discarded. Saved paired evidence in `bench/results/hud-baseline-v48.json` and `bench/results/hud-resolution-v48.json`. These are CPU measurements, not player-device FPS.
- `git diff --check`: passed. OVR radius, logical player dimensions and simulation behavior are unchanged. No release version bump or deployment.

1. Section-by-section source/check comparison completed in the second pass below; manual acceptance remains separate.
2. HUD clearance/player bake resolution implemented below; real-device acceptance remains O-22.
3. Implement normal Spire doors and base emergence. Propose ominous boss/Mega sequences before implementing them.
4. Build bounded intelligence/defense/NAM systems in separately validated steps after the review; gameplay owner-file scope needs updating for that work.
5. Claude performs Card Editor migrations/sync; no card data has been edited here.

Exact combat values await balance work. O-37 through O-39 track new tuning and exploratory questions. Instant regeneration begins only after NAM stops siphoning; no artificial per-cast extraction cap was approved.


## Implementation follow-through

The approved systems described above are now implemented on `gpt/combat-systems`, stacked on the art fix. Historical findings above describe the pre-implementation source. Current mechanics, provisional settings, validation and remaining Card Editor work are recorded in `docs/tasks/archive/combat-response.md`. No old-reference equivalence is claimed for intentional gameplay changes.
