# GPT engineering backlog (multi-day)

**Design checkpoint — the Administrator, Nov 3:** Read docs/tasks/design-decisions-nov3.md and latest docs/design.md before implementing affected blocks. That checkpoint supersedes older rows below: NAM has no explosion-triggered link severance; partner-link breaks do not cascade; DRN/SWP/SLC controls and defenses updated; separate Wall is Rampart; no Watcher; 3/6/9/12 random nonrepeating bosses and separate final slot. Progression/Echo guarantee HELD. Preserve newer main artillery decisions, not historical SLC-pocket/cap assumptions.


Owner: GPT (Codex). Written by Claude, 2026-11-03, for the Administrator. Claude works on design, art, audio, cards and deploys in parallel. This file is the whole job: work the blocks in order, one branch and one pull request per block.

## Ground rules (read once per session)
- **Start:** `git fetch origin`, branch `gpt/<block-id>-<slug>` from the latest `origin/main` (or from your previous block's branch if that PR is still open; say so in the PR). Read `AGENTS.md` (Lanes), every file in `docs/status/`, `CLAUDE.md`, `CODEMAP.md`, then only the design sections your block cites.
- **Source of truth:** `docs/design.md`. Implement only text tagged **[APPROVED]**. An **[OPEN O-nn]** item is a stop sign: don't decide it. Use the simplest provisional behaviour that doesn't block other work, and log the question (see Questions below).
- **Numbers:** card per-rank values come only from the Card Editor (Claude). Never invent them. Every new tunable goes in `GAME` (`catalog.js`) under the system's own key, with the comment `// PROVISIONAL O-nn` when the design leaves it open. List every provisional value in the PR description.
- **Lane:** don't edit Claude-lane files (AGENTS.md "Lanes"). A new enemy family that needs art gets a `GAME.art.families` entry pointing at the nearest existing drawer; Claude replaces the art when it ports the Visual Tuner. Never touch audio, music, card copy, Card Editor data or `GAME.version`.
- **Code style:** change the file that owns the system (`CODEMAP.md`); no wrapper layers; delete what you replace; keep game logic separate from canvas/DOM drawing (the game will move to a real engine later).
- **FPS first:** every new object type is pooled and bounded (a hard cap in `GAME`, a draw budget, zero per-frame allocation in hot paths). Reduced fidelity beats lost frames.
- **Checks per commit:** smoke passes (`.venv/run_smoke.py`). Refactors: `tools/equiv.py --ref <reference>` prints EQUIVALENT. Behaviour changes: add or extend a focused test under `tests/` that fails before and passes after, and name the new equivalence reference in the PR. Performance-sensitive changes: `tools/bench.py bmr-4000`, 3 alternating pairs against the branch base, and report simMs/drawMs (under 5% is noise). `git diff --check` is clean.
- **Git:** never push to `main`, never force-push, never rewrite pushed history. Before every push, `git merge-base --is-ancestor origin/main HEAD` must succeed (merge main in if not; don't rebase pushed work).
- **Handoff:** at the end of every session, overwrite your `docs/status/gpt-<topic>.md` with at most 6 lines (block, branch, what's done, the next command, blockers). Commit and push what passes; uncommitted work is lost.

## Questions (don't stop the whole run for one)
Append each question to `docs/tasks/archive/gpt-questions.md` with: block id, design § and O-number, 2–3 options with trade-offs, and the provisional choice you shipped. Then continue with the next item. The Administrator answers in batches through Claude.

## PR description template
```
Block: <id> <name>         Design: §x.y (tags)        Base: <sha>
Done: <bullets, one line each>
Provisional values: <GAME path = value // O-nn>
Not done / deferred: <bullets + reason>
Checks: smoke PASS; equiv <ref> EQUIVALENT|DIFFERENT (intended: …); tests <n> pass; bench sim a→b ms, draw a→b ms
Questions logged: <ids>
```

---

## Block 0 · Cleanup to finish first (≈1 day)
Goal: a clean base for the feature work. All refactors here must stay EQUIVALENT.
- [x] **0.1 Plan 4.2 remainder** (`docs/code-review.md`): legacy skill-node gains. Classify each as live or dead with evidence. Delete the dead ones; move the live ones to `GAME`. Add any card-related ones to `docs/tasks/combat-card-migration.md` for Claude; don't change their values.
- [x] **0.2 Plan 4.3 / 4.4 remainder:** fold the remaining retained chains listed in `docs/audit/rebuild-readiness-2026-10-31.md`, where it is safe. For each chain you keep, write a one-line reason in that audit.
- [x] **0.3a (added Nov 3, v52):** these bakes are now unused after Claude's art port: `relicLensFrames` (relic.js), `siegeHoleFrames` and its bake (siege-art.js), `buildConvergenceProbeAtlas` and `art/probes-v29.webp` (convergence-art.js), `art/ground-v28.webp` if unreferenced. Confirm and delete; keep the game's visuals unchanged (`equiv_scenarios` plus a screenshot).
- [x] **0.3 Dead code sweep:** `tools/deadcode.py`, `tools/layers.py`; delete unreferenced functions and files that `index.html` doesn't load. Regenerate `CODEMAP.md` (`tools/codemap.py`).
- [x] **0.4 Player-facing renames** (§5 path names, §10 Needle, §11 families, §13 Acquisition): change runtime UI strings only. Old Spire → Needle; Force/Generation/Recurrence → PWR/GEN/AUX; Accumulation → Acquisition; family names Shard/Skitter/Dart/Bulwark/Seer/Conclave/Battery/Watcher → the approved names in §11. Internal ids and save keys stay unchanged. Card text is Claude's (generated copy); list any strings that live there.
Done when: no dead code reported, CODEMAP current, every player-visible string matches §5/§10/§11/§13, EQUIVALENT.

**Final acceptance hold (Nov 3):** implementation boxes above remain complete, but five of seven requested reference comparisons pass. Authorized main label drift and a broken cards reference are documented in `docs/audit/block-0-review.md`; the cards crash is repaired in `01e7e41`. Three canonical benchmark pairs show drawMs +21.0%, still unresolved. Block 1 has not started; the all-pass gate is unmet.

## Block 1 · Controls and Chrono (≈1 day) — design §3
- Per-ability bindings (§3 table): SWP right-click sets the centre, drag sets the radius, left-click confirms (right-click during aim cancels); NAM Q enters aim, left-click confirms, right-click cancels, releasing Q does nothing; DRN R toggles the active; SLC hold/release Space (the exception); BMR fires only while the left button is held and resumes after aim if it is still held.
- CLR allows movement while charging. Requesting another ability cancels the current aim or charge and enters the new one without firing the cancelled cast.
- Aiming slows the simulation (0.5%, `GAME.shared.chrono.scale`) but never pauses it. No movement while aiming except where §3 allows it.
- Tests: an input-sequence test per binding, including cancel-and-switch and BMR resume.

## Block 2 · NVN economy and activation (≈1 day) — §4, §5 "NVN activation", §9
- Flat activation cost for every activated ability except BMR (§4); DRN active also drains NVN while on.
- Start with zero NVN unless a permanent upgrade grants a starting reserve (§4). Keep the discovery/opening flow working (§2).
- NVN activation per weapon (§5): conventional base behaviour first; the first permanent node in each tree unlocks the NVN version (§9), including DSH → SLC.
- DSH on the very first run (§6 SLC "starting mobility"): a short dodge, no damage, brief invulnerability, passes through enemy bodies but not terrain or the arena edge, HUD bar reads `DSH`. Distances and timers are provisional (O-41).
- Tests: a resource ledger (no NVN created from nothing), the DSH→SLC unlock, and cost payment and refusal at zero NVN.

## Block 3 · Weapon redesigns (≈3–4 days) — §6, §7
One sub-block per PR is fine. For each weapon, implement the mechanism with provisional `GAME` values, keep the current card hooks working, and log every card that needs migration.
- **3.1 SLC:** arrival explodes and displaces movable enemies; destination validation against terrain, Needles and immune enemies; shimmer telegraph plus a visible blocked state; translates over rocks and Needles to valid destinations; never crosses the arena edge.
- **3.2 SWP backpack micro-missile artillery:** the targeting gesture from Block 1; random impact centres inside the footprint (never previewed); missiles outside the arena are wasted, with an OUT-OF-BOUNDS overlay; impacts at 100% overlap. Passive interception from a separate limited counter-missile pool: instant launch, about 0.2 s simulation-time travel, amber flash, bright green, then faint green until the original impact time (§6, §11). SWP has no passive attack on enemies. Profile interceptor update and cancellation, and report the FPS cost (O-45).
- **3.3 DRN linked barrier:** the passive sniper keeps elite-first targeting (§6). The active toggles a perimeter of drones joined by NVN links that follows the player exactly; links destroy ordinary rounds crossing them and damage/slow crossing enemies; links never intercept artillery or ground zones; the barrier drains NVN and shuts off at zero. Delete the orbiting ground-laser presentation once the barrier works.
- **3.4 NAM revision:** one core per cast (more only from a Mythic). Pull/siphon acts on external NVN only; internal NVN drops on death (§6 NAM, Nov 2 correction); siphoned fuel grows blast damage and radius with no cap, using a provisional curve; fuel drops at detonation; progressive Hierarch link severance per §11 / O-49. Conserve finite reserves; no double credit.
- **3.5 CLR revision:** damage carries through obstructing enemies (50% obscured counts as behind), shields take 100% unless they have an explicit percentage reduction, Needles block CLR and its preview shows the obstruction, and CLR destroys external NVN in proportion to damage (provisional coefficient, O-37). Use spatial filtering; profile before weakening the 50% rule.
- **3.6 OVR redesign (§7):** the provisional upgradeable 2 s base duration (not a maximum); cooldown starts on ending and runs on simulation time, `C(t) = 10 − 2.5t`, floor 5 s; pressing again ends it early; bubble displacement around Needles; Indivisible immune. Leave the visual pass to Claude; keep the existing Time Echo pass running.
- **3.7 BMR refinements:** the NVN/fan items marked APPROVED in the BMR sheet.
- Tests: one focused behaviour test per weapon, plus the existing 55 response checks.

## Block 4 · Enemies and the intelligence model (≈3–4 days) — §11
- **4.1 Roster:** behaviours for Shiver, Scythe, Vector, Stalker (dash to beside/behind, predicts DSH/SLC), Lancer (bursts; the elite sustained beam), Monolith (directional projected shield about 120° at base, growing with elite tier) and Rampart (physical screen, separate from NVN shields), and Torrent (keeps its distance, synchronized predictive barrages). Register new ids with existing drawers until Claude ports the art.
- **4.2 External NVN and shields:** aggression tier at spawn sets the external NVN reserve; elites get a default reserve; lowest-aggression ordinary units have none; depletion weakens the enhancements immediately; NVN shields are a by-product of the reserve and don't drain it; surviving external NVN drops on death unless CLR destroyed it. Expose per-unit `e.response.tier` (spawn aggression tier) and `e.response.nvnShield`/`nvnShieldMax` for the renderer: `drawEnemyStates` in `system-world.js` already reads `externalNVN/externalMax`, `links`, `prime`; add the new fields there (one line each) and Claude adds the art.
- **4.2a Atlas variants for rank/tier (added Nov 3, v52):** the GPU swarm atlas (`fidelity.js` `uploadSwarmAtlas`, `density.js` instance data) has one sprite per family/direction/frame. Design §11 needs rank size steps (`GAME.art.states.s1/s2/s3` = 1.12/1.25/1.4) and sensor flare by spawn tier (`flareLen`/`flareGlow`), which need either an instance scale + tier attribute or extra baked variants. Add the per-instance hook (scale from rank, tier index from `e.response.tier`), keep the existing elite ×1.35, keep atlas memory bounded, bench before/after; Claude bakes the variant art. NVN shield outline and Stalker/Monolith art wait on 4.1/4.2.
- **4.3 Aggression:** global; applies only at spawn; tier bar plus percentage always on the HUD; decreases only when DPS and kill rate decline (§11, §13).
- **4.4 Hierarch revision:** enslavement over time through visible links; exclusive ownership; permanent until severance or depletion; command activates at ≥100% accumulated intelligence; a large-radius intelligence aura without extra NVN; out-of-range units return to baseline over 2 simulation seconds; destroying the Hierarch or severing a link makes units berserk (+100% speed, never re-enslaved); linked two-body merger per the Nov 2 correction (no physical fusion). Brain damage reduction 30/60/90% for 1/2/3+ links. Values that stay open (capacity, link funding, merger durability) are provisional (O-48/O-49).
- **4.5 Artillery:** the early provisional tuning (first barrage about 9–12 cells and about 3 s warning, ramping over the first 2 minutes by elapsed time); later density follows the surviving Torrent count; velocity prediction; delayed second barrage from elite Torrents; adjacent hexes never overlap. The guaranteed-SLC-pocket rule conflicts with the newer rule (O-50): keep it behind a `GAME` flag and log the question. Then run the build matrix the design asks for (movement / SLC / SWP upgrade variants) and record escape and readability results plus performance in `docs/audit/artillery-matrix.md`. Don't choose final curve values.
- **4.6 Intelligence probability model:** behaviours exist at every intelligence level, and higher intelligence makes complex choices more likely; finish committed attacks before switching. Auras need a visible link to charge.
- **4.7 Indivisible deadline (§11):** a deadline at every intelligence level, with the baseline from full spawn as written; self-destruct is defeat.
- **Separate Wall removed (the Administrator, Nov 3):** existing Rampart owns the role; SLC crosses with valid endpoint. Movement collision/geometry remains O-40; do not add a separate family.
- Tests: a deterministic scenario per family, reserve conservation, the Hierarch link lifecycle, and the artillery first-barrage timing.

## Block 5 · Presentation and alerts (≈1 day) — §13, `docs/audit/alert-inventory-2026-11-02.md`
- Apply the alert revision exactly: stable ids, copy, retirements, serial display (no overlap), and alerts on the simulation clock outside the OVR bubble. `DELEGATION: NULL` at 14:50 (890 s). The artillery alert fires only on the first barrage and major escalation. Swarm alerts: `ALERT: {UNIT} SWARM` for spawns and `ANOMALY: {UNIT} SWARM` for coordinated behaviour.
- HUD reveal with the first hostile spawn on either route (§13). The aggression tier bar is always visible.
- Tests: an alert-id fixture covering every inventory id (fires, copy, channel, order).

## Block 6 · Opening sequence and returning deployments (≈1–2 days) — §2
- The returning-deployment branch, opening guidance and NVN discovery flow (§2), the discovery-completion gate (first NVN collected), and the Space-release requirement before DSH/SLC. Camera and timing values are provisional (O-30/O-42).
- Tests: first run, a retry after early death (repeats the intro), and a returning run (skips the probe).

## Block 7 · Performance (ongoing, ≈1–2 days)
- **7.0 (pulled forward Nov 3):** `docs/tasks/archive/draw-lag-followup.md`: frame-spike recorder, arsenal draw attribution per weapon, mixed-4000 simulation +36%. Do before Block 1.
- Plan 5.1–5.3 leftovers: swarm draw cost, pooling of new systems (interceptors, links, barrier segments), and zero-allocation hot paths.
- Adaptive resolution (plan item 3) needs the Administrator's real-device Shift+B/Shift+P numbers. Prepare the change behind a flag and log a question instead of tuning blind.
- Report a before/after table per change. Headless FPS is not device FPS; never claim device FPS.

## Out of scope for GPT
Card Editor sync and write-back, Omniversal Tuner porting and all art, music and SFX, design-doc decisions, publishing or deploying, version bumps, merging to `main`, and Wall (O-40).
