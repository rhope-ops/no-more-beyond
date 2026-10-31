# Design review: October 31, 2026

## Scope and status

Reviewed the design and the owner paths listed below against main at `152bc39` (v48), then recorded Tyler's decisions from the October 31 discussion in `docs/design.md`. New mechanics are APPROVED, not BUILT. This is the first focused review pass, not a completed end-to-end runtime audit. No game behavior changed in this documentation branch.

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

## Remaining review / implementation order

## Validation

- Required browser smoke test: **SMOKE PASS**; all six weapons dealt damage and drafting checks passed.
- The first run failed solely because Windows registered `.mjs` as `text/plain`. The successful run used an ignored launcher that registers `.mjs` as `text/javascript` before running unmodified `tools/smoke.py`.
- `git diff --check`: passed. No game-code, card-data, refactor or performance change; equivalence/bench were not required for this documentation checkpoint.

## Next steps

1. Complete the end-to-end comparison of unchanged design sections (progression, other weapons/cards, saves, audio, engine budgets); do not mark the overall review done yet.
2. Fix HUD clearance/player bake resolution, with rendered checks at close/normal zoom and DPR 1/1.5/2.
3. Implement normal Spire doors and base emergence. Propose ominous boss/Mega sequences before implementing them.
4. Build bounded intelligence/defense/NAM systems in separately validated steps after the review; gameplay owner-file scope needs updating for that work.
5. Claude performs Card Editor migrations/sync; no card data has been edited here.

Exact combat values await balance work. O-37 through O-39 track new tuning and exploratory questions. Instant regeneration begins only after NAM stops siphoning; no artificial per-cast extraction cap was approved.
