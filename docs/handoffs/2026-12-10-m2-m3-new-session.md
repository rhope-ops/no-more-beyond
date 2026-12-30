# No More Beyond — New Session Handoff & Build Brief (Milestone 2 / Phase A & Milestone 3 / Phase B)

Date: 2026-12-10 (America/Chicago)  
Repository: `rhope-ops/no-more-beyond` (`/home/antigravity/rhope-ops/no-more-beyond`)  
Canonical Spec: [`docs/specs/von-neumann-pivot.md`](../specs/von-neumann-pivot.md) (Draft PR #80 on `spec/m2-m3-ten-window-space`, refined with Claude Fable 5.2 audit in [`docs/reviews/2026-12-10-fable-5-2-m2-m3-spec-audit.md`](../reviews/2026-12-10-fable-5-2-m2-m3-spec-audit.md))

---

## 1. Copy-Paste Prompt for Starting the New Session

Paste this block directly into a brand-new coding session:

```text
Read AGENTS.md, docs/specs/von-neumann-pivot.md, docs/reviews/2026-12-10-fable-5-2-m2-m3-spec-audit.md, and docs/handoffs/2026-12-10-m2-m3-new-session.md in /home/antigravity/rhope-ops/no-more-beyond.

First check PR #80 (spec/m2-m3-ten-window-space): if it is still open, set Status to "Approved 2026-12-10" in docs/specs/von-neumann-pivot.md, delete docs/status/spec-m2-m3.md, run checks, and merge PR #80 to main.

Then execute Milestone 2 (Phase A: Waves A0 through A8) from docs/specs/von-neumann-pivot.md (R23–R36, E13–E18, E24–E27, E29, A15–A22) on a fresh feature branch cut from origin/main. Start strictly at Wave A0 (golden-hash harness + named RNG streams + PR #78 4 minor fixes) and Wave A1 (pure mechanical ES module split of src/sim.js gated by byte-identical golden hash) before adding any new mechanics. Run every acceptance check, rebuild the standalone playable bundle, pass an independent fresh-context review (0 MAJOR), and open the Phase A PR (Lane B, waiting for my approval before merge). Stop after Phase A PR is open so I can playtest the 10-window planetary loop before we start Phase B (Space M3).
```

Fresh-context review prompt (for each milestone PR, per `spec` Step 6):

```text
Use a fresh subagent to review the diff against docs/specs/von-neumann-pivot.md. Check that each requirement for this milestone is implemented and each listed edge case has a test. Report gaps that affect correctness, determinism, performance, or guardrails. Skip style.
```

---

## 2. Current Verified Repository State

- **`origin/main` (`a7c0ebf`):** Clean, all Milestone 1 work merged and verified:
  - **PR #77** (`cd45253`, merged): Milestone 1 Von Neumann Pivot core (`v2.html`, `src/{tokens,catalog,sim,renderer,audio,main}.js`, `tests/{m1_sim.test.mjs,m1_reality_gate.mjs,m1_e2e_suite.mjs,m1_visual_e2e.py}`).
  - **PR #78** (`0fc8784`, merged): All Claude Fable 5.2 M1 review fixes (`C1–C3`, `M1–M12`, `m1–m9`, Polish `#1–#6`), 6 rounds of fresh-context review fixes (`0 MAJOR, 4 MINOR` on `e5c2af5`).
  - **PR #79** (`a7c0ebf`, merged): Cleaned up `docs/status/fable-review-fixes.md`; `python3 tools/branches.py --session` -> `SESSION DONE`.
- **Open Spec PR #80 (`spec/m2-m3-ten-window-space`):** Holds the Fable-refined Draft `docs/specs/von-neumann-pivot.md`, `docs/reviews/2026-12-10-fable-5-2-m2-m3-spec-audit.md`, `docs/handoffs/2026-12-10-m2-m3-new-session.md`, and `docs/status/spec-m2-m3.md` (`AWAITING MERGE OK`).
- **M1 Baseline Verified Metrics (never regress below these):**
  - `node tests/m1_sim.test.mjs` -> `8/8 PASS`
  - `node tests/m1_reality_gate.mjs` -> `10/10 PASS` (`1.533 ms/step` overall; `W1=0.822`, `W2=1.721`, `W3=1.778 ms`; `2.32%` stuck `< 3%`; `0` water/peak violations; `112` rival caches, `60` rival relays, `W3 ratio=0.6x`)
  - `node tests/m1_e2e_suite.mjs` -> `104/104 PASS`
  - `python3 tests/m1_visual_e2e.py --target=server` & `--target=bundle` -> `19/19 PASS` (`13–17` GPU draw calls `<= 20`, `0` console/page/external/failed/overflow errors)

### Hard Rules & Constraints (Non-Negotiable)
1. **Zero external assets, zero build step:** Pure HTML + ES modules + WebGL2/Canvas 2D + procedural Web Audio, served via `python3 -m http.server 8000` (and bundleable into single-file HTML). Desktop only (`1280×720`–`1440 px`).
2. **Never touch guard/instruction files:** `AGENTS.md`, `CLAUDE.md`, `.claude/`, `scripts/`, `.github/`, `.check`, `docs/claude-context.md`, `tools/git-hooks/`.
3. **Git safety:** Commit with noreply identity `rhope-ops <216039913+rhope-ops@users.noreply.github.com>`. Never force-push, never push to `main`, never `--no-verify`. Visual/UI/audio PRs are **Lane B** (open PR, hold for Administrator approval).
4. **Honest verification:** Every check must run on final `HEAD`. Independent fresh-context reviewer (`Model: inherit`, diff + brief only) must return **`VERDICT: 0 MAJOR`**.
5. **Runtime note on `scripts/check.sh`:** When `.html` files change, `tools/check.py --base origin/main` runs `tools/equiv_scenarios.py --jobs 1` (`~504 s`), so running all 19 kit self-tests + `check.local.sh` in one command can exceed a `600 s` command timeout on a 2-vCPU VM. Batch `v2.html` changes cleanly and run fast Node.js/Playwright gates on every wave before final full verification.
6. **Writing style:** Chat replies, summaries, PR descriptions, and player-facing instructions use ASD-STE100 Simplified Technical English (`python3 scripts/check_instructions.py v2.html`).

---

## 3. Locked Design Decisions (`D16–D24`) & Merged Claude Fable 5.2 Formulas

All decisions below were approved by the Administrator across a 3-round grill interview (`D16–D23`) and mathematically stress-tested by Claude Fable 5.2 (`D24`).

### 3.1 10-Window Planetary Arc & 96-Card Era-Gated Economy (`R27–R29`)
- **Locked Window Durations (`10` windows = `1,485 s` active = `24.75 min` at `1×`, `6.2 min` active + `~5–7 min` drafting at `4×`):**
  `[105, 120, 135, 135, 150, 150, 150, 180, 180, 180]` (`W11+` continues at `180 s` if unconverged; terminator sweep rate derives directly from the locked duration).
- **Fixed Sim Cadence:** `10 Hz` (`dt = 0.1 s`), max `4` sim steps per rendered frame at `4×`.
- **Hivemind Level Curve:** Calibrate XP so median runs hit `L(w) ≈ 1 + 0.9·w` and XP-focused runs hit `L(w) ≈ 1 + 1.25·w` (`p95 Level at W3 <= 6`).
- **96-Card Catalog (`32` Accumulation, `32` Hivemind/Memory, `32` Blueprint) — `3` pools × `5` offered / pick `2` (`6`/window) + `1` Reroll/pool:**
  - **Per-Pool Era Split (`14 Early / 10 Mid / 8 Late` = `56` pick-slots/pool):**
    - **Early (`W1–3`, `+8%–+18%`):** `10` rankable (max Rank III: Rank II `+60%` of I, Rank III `+40%`) + `4` unique = `34` slots.
    - **Mid (`W4–6`, `+18%–+30%`):** `4` rankable (max Rank II) + `6` unique = `14` slots.
    - **Late (`W7–10+`, capstones):** `8` unique = `8` slots.
  - **Era Rules:** A draft's Era is the Era of the window just completed (`W1–3` Early, `W4–6` Mid, `W7–10+` Late). Banked drafts stamp their earning Era. Eligibility is cumulative with offer weights (`current 3.0`, `previous 1.5`, `two back 0.5`; guarantee `>= 2` current-Era cards per 5-card offer from Mid onward). If `< 6` eligible, offer `min(5, eligible)` and disable reroll; if `< 2`, auto-grant Schema XP.
  - **Hivemind Level Early-Unlock Bypass:** `Level >= 5` unlocks Mid early; `Level >= 9` unlocks Late early (~1 window ahead of schedule).
  - **Keep *Force Ratchet* in Early/Mid** (so M1 `T2-FABLE-05` stays intact); add Late capstone ***Ratchet Lattice*** (`1.16 -> 1.22`).
  - **Rebalance *Twin Budding*:** Every 3rd completed replication births a twin at `1.6×` mass (keeps mass as real limiter).
- **Stat Soft-Cap & Clamp Rule (Prevents 54-Card Runaway):**
  Sum card bonuses additively per stat -> apply `soft(x, k) = (x <= k) ? x : k + k * (x - k) / x` (identity below `k`, asymptote `2k`) -> multiply across layers (`cards × directive × species × override`) -> apply final hard clamp:
  - `repMult`: `k = 0.50`, final `<= 3.0×`
  - `speedBonus`: `k = 0.40`, final `<= 2.0×` and `v·dt <= 0.5` cell
  - `harvestFlat`: `k = 0.60`, final `<= 3.0×`
  - `combatMult + soldierCombatMult`: `k = 0.60`, final `<= 3.5×`; choke defender advantage `<= 4:1`
  - `fidelityFlat`: `k = 0.30`, final Fidelity `[0.03, 0.95]`
  - `energyDrainCut`: `k = 0.25`, final upkeep `>= 0.55×`
  - `haulMult`, `sensorBonus`, `xpGainMult`: `k = 0.60`
  - `capacityFlat`: `k = 80` (asymptote `+160`)
- **Blueprint Memory Architecture (`16` Core BPs + `16` Passive Schemas):**
  - `16` Core BPs (`5` Early `16–22` Memory / `5` Mid `26–34` / `6` Late `40–55`, `12` active slots); up to `2` Volatile discovery codify cards replace catalog draws rather than exceeding 5.
  - `16` Passive Schemas (`9` Early / `5` Mid / `2` Late, `0` Memory, capped at `schemaCap = 4 + HivemindLevel`).
  - `EffectiveCapacity = 100 + 10*(Level - 1) + 12*relays + 14*min(8, directors) + soft(capacityCards, 80) + metaInsights`.
  - **Over-Cap Gamble:** `p = clamp(0.05, 0.95, Fidelity * exp(-1.2 * over / cost))` + `+0.15` pity after `2` consecutive fails. Failure Schema XP = `25%` of cost, **capped at `40 XP/window`** across gamble + manual trial discard combined.
  - **Chronicle Unslot / Swap:** Max `1` swap per Introspection; returns BP to Volatile Buffer, frees `100%` Memory except `20%` held as temporary **Fragmentation** until the next Introspection.

### 3.2 Equal-Parity Soldier Scarcity, Supply & Convex Exhaustion (`R30–R32`)
Applied identically to Player and all Rivals (zero AI handicaps):
- **Tiered Soldier Sinks & Off-Caste Cap:** `MK-I` Soldier `+0.8` Uncommon, `MK-II` `+1.0` Uncommon, `MK-III+` `+1.2` Rare. Cap off-caste combat proficiency under Universal Plasticity at **`0.30`** (stops Collector zergs from beating Soldiers under Lanchester Square).
- **Scarcity Safety Valves (all factions):**
  1. Worldgen guarantees every Core `>= 1` Uncommon vein (`>= 40` units) within `1.5×` starting territory radius (add generator assertion).
  2. **Core Transmutation:** `10 Common -> 1 Uncommon`, capped at `6 Uncommon/window`.
  3. **Home-Field Defense:** Probes inside own Core radius fight at `1.5×`; Core HP loss capped at `25%/window` during `W1–2`.
  4. **Near-Orbit Nevenite Floor:** `1d` near-orbit mining yields `>= 1` Nevenite/window guaranteed.
- **Deployed Energy Upkeep & Live Supply Factor:** Any probe in an aggression role outside own Core/Relay coverage (any caste) burns `2.2×` Energy. Live Supply `s = clamp(energySupply / energyDemand, 0, 1)` multiplies off-relay combat by `0.55 + 0.45 * s` (alongside `-50%` replication brownout).
- **Salvage Anti-Loop Clamp:** Wreck recovery = `25%` of dead probe replication cost `× (1 + bonuses)`, **hard-clamped at `<= 60%` per resource tier**. *Husk Reclamation* spawns `1` `MK-I` Soldier per `6` wrecks and consumes those wrecks' alloy value.
- **Deployed-Load Convex Exhaustion `X ∈ [0, 1]` (No W1 Rival Self-Exhaustion, No Defender Death Spiral):**
  - `load = (deployedAggressionProbes + 0.25 * garrisonSoldiers) / max(N_alive, 0.75 * N_peakThisWindow)`.
  - Re-express rival personality `soldierShare` as multipliers on their own `Safe` (`0.60× Curious` up to `1.25× Hegemon`).
  - `Safe = clamp(0.24, 0.68, 0.20 + 0.04 * Level)`; `o = max(0, load - Safe)`.
  - Window gain `ΔX = 1.75 * mean(o) * min(1.75, 1 + 0.25 * max(0, aggressionStreak - 1))`; **`0` gain while own Core is besieged**.
  - **Integration Load:** `+0.12` per Assimilate, `+0.06` per Dismantle.
  - **Recovery:** Non-Aggression window -> `X = max(0, 0.50 * X - 0.05)`; Aggression with `load <= Safe` -> `X = 0.85 * X`; new Relay `-0.04`; Capacity card `-0.03`.
  - **Penalties:** Live same-window off-relay combat `× (1 - 0.25 * X)`; next-window Energy regen `× (1 - 0.35 * X^1.5)`, Fidelity `- 0.20 * X^1.5`, drift `+ 0.15 * X`.
  - **Visuals:** Dedicated Exhaustion gauge in HUD/Chronicle + floating **`- Overextended`** / **`+ Recovered`** pulses over Player Core and Live-Vision Rival Cores (cached in Dim-Memory `lastSeen`).
- **Rival Counter-Adaptation (`R32`):** Fires when `X > 0.40` or deployed power `> 1.5×` neighbor mean: threatened neighbors shift to `Guarded` (`<= 4:1` pass defense; E7 ramps `+10%`/contested window so turtles break), while `<= 2` opportunist `Eciton`/`Polyergus` neighbors raid outer caches/relays (Core only if target `X > 0.80`).

### 3.3 Three Victory Routes, Dynamic Split & Phase A Space Stub (`R33–R34`)
- **State Machine:** `contested -> converging(route) -> split -> sabotage -> converged(route)` with orthogonal `launched` flag.
- **Route 1 — Hegemonic Assimilation (`Aggression` + `Expansion`):** No hostile Core remains, WITH **Hegemony Tipping Point** (`>= 50%` surviving military power AND `>= 6` assimilated/dismantled Cores sends remaining rivals into Dynamic Split).
- **Route 2 — Metabolic Singularity (`Collection` + `Consolidation`):** Window-integrated **consolidated** mass `share >= max(0.30, 2 * largestRivalShare)` for `2` consecutive windows (vassal output counts) + **Planetary Mass-Driver Ring** (`30 Rare, 12 Exotic, 3 Nevenite`).
- **Route 3 — Cognitive Divergence (`Improvisation` + `Hivemind Memory`):** `Level >= 10`, `>= 4` broadcasting Relays, and `>= 5` **Apex Blueprints** (Late Core BP, or Core BP codified from Revelation, or `MK-IV+` Foreign BP, with **`>= 2` Revelation-sourced**).
- **Dynamic Split `τ` Matrix (frozen at trigger):** Rival submits (Vassalizes on R2 / Harmonically Merges on R3) iff `P_player / P_rival >= τ` (`1.2` Ascetic/Curious/Methodical; `2.0` Hungry/Erratic; `3.0` Territorial/Guarded; `4.0` Hegemon; `5.0` Desperate).
- **Sabotage & Holdouts:** Refusing rivals with path ETA `<= 60%` of window physically attack Ring/Relays; distant refusers become contained **Holdouts** (for Phase B R38). Losing a target structure **pauses** convergence at `50%` (rebuild re-arms; `max 2` assaults before stand-down).
- **Frozen Phase A Early Launch Stub:** High-Orbit Launch Tether (`W6+` + Exotic/Nevenite) allows launching before `100%` conquest. In Phase A, commits a versioned `spaceTransition` snapshot (route bonus, crust mass, Holdouts, archived BPs, level), shows *"Launch committed"* summary with route bonuses (R1 combat chassis + Foreign BPs; R2 intact crust + pre-built Mass Driver; R3 extra Relay payload + shorter lag), and offers **Continue on Planet** or **Seed New World**.

### 3.4 Full M2 Emergent Swarm Depth (`R23–R26`, `<= 0.15 ms/step` combined, `<= 1` new draw call)
All 4 have **tier-0 event-triggered baselines** for every faction (cards upgrade them; staggered on different ticks):
1. **Probe Mills & Vortex Lures (`0` new draw calls):** Pool of `32` (`_millId: Uint8`, `255=none`), seeded roll every `0.5 s` in high-Delegation (`> 0.7`) / high-Anomaly cells (`>= 8` probes); `<= 6%` faction cap, `<= 8` mills, TTL `40 s` (stuck-metric exclusion capped at `6%`). Vortex Lure reuses pool (`r=0.12`, `<= 24` rival probes, `12 s`, `30 s` CD; precedence `sink ball > lure > mill`).
2. ***Physarum* Arteries (`1` new ribbon draw call):** `<= 256` nodes, `<= 1,024` edges (`k=4`), `0.5 s` tick with lookup-table `lutPow18(Q)` (no cross-engine `Math.pow`), active `D > 0.60` (hysteresis `0.45`), prune `< 0.05` for `20 s`, speed `+20%·D`, haul `+15%·D` (through soft-caps). On sever: `O(1)` `altHop` swap + dirty-flag BFS capped at `64` nodes/tick bumping `aeGen` (no probe stranded `> 3 s`).
3. **Shimmering Defense Waves (`0` new draw calls):** Per-probe `_shimT: Float32`, tick-parity spatial grid scan (`0.08–0.25 s` neighbor age, `1.5 s` refractory), spreads awareness + `+10%` evasion (`0.4 s`) + raider slow via instance color pulse.
4. **Thermal Sink Balls (`0` new draw calls):** Pool of `8` (reuses `_millId` with type bit); triggers at `>= 12` probes within `0.05` of elite/Aberration (`heat > 0.7`), `heat += 0.02·count·dt` -> `6 s` shutdown at `1.0`, `1.5%/s` participant attrition, cap `40`, TTL `15 s`, `20 s` CD, AoE `2×` damage.
5. **Corrupted Salvage & Quarantine Smelters (`0` new draw calls):** Per-wreck `corrupt: Uint8` (`0–255`), per-smelter `qQueue, qProgress`. Raw haul yields `+25%` alloys + bounded Chaos (`<= +0.35`) + `corrupt/255 * 0.5%` infection odds for `30 s` (infected defect in `20 s` unless quarantined). Quarantine Smelters run `0.5×` speed, full Uncommon/Rare yield, `0` infection, cap `64` (overflow decays on ground, never auto-routes to normal smelters unless toggled).

### 3.5 Phase B (M3): Large Star System & Dyson Sphere (`R37–R43`)
- **Scale:** `1` Star, Home World, `8–12` mineable Asteroid/Moon bodies (table-driven orbits, Hohmann windows, solar occlusion), `4–6` Rival Home Worlds.
- **Deterministic Hydrate/Dehydrate & Heartbeat:** Only focused planet runs full sim; others run staggered `planetId mod 60` fixed-point/LUT heartbeats (`<= 0.05 ms/planet`, hydrate `<= 50 ms`). Focus switches emit recorded `HYDRATE`/`DEHYDRATE` sim inputs; assert all 5 invariants (bit-exact round-trip, exact count/stock conservation, focus-order independence, `<= 10%` 5-min drift, logged outcomes + infection continuity).
- **Draw-Call Budget (`<= 24` max load):** Starfield `1`, Star/corona `1`, Orbit lines `1`, Planets/moons `2`, Dyson swarm `1`, Probes `2`, Rings `1`, Artery ribbons `1`, Structures `2`, Projectiles/beams `2`, Relay links/lag pulses `1`, Terrain/territory `2`, Particles `1`, Post `2`, UI/text `2` = **`22` calls (`2` spare)**.
- **Multi-Hop Lagrange Relays & Fixed-Arrival Light-Lag:** `<= 64`-node unoccluded relay graph, Dijkstra on delay; `arrivalTick = issueTick + sum(ceil(dist/c)) + hopLatency * hops` fixed at issue time; in-flight hop death -> timeout `RELAY LINK SEVERED`; no route -> standing orders + explicit occlusion UI; lag preview on buttons + world ghosts + `"as of T−n s"` lagged telemetry.
- **Automated Interplanetary Patrol Routes:** `<= 8` routes/faction, `<= 6` body/node waypoints, squad template + `< 60%` auto-refill + rule (`engage / escort / retreat < 30%`); target `<= 1` manual military command/min median.
- **4 Approved Orbital-to-Surface Tools (`R38` / `D18`):** *Orbital Shade Arrays* (starve rival energy, `0` crust burn), *Kinetic Rods* (`45 s` CD, burns crust, hits even if owner flips during lag with warning), *Orbital Relay Drops* (relay / drop squad / smelter kit), *Orbital Signal Jamming* (induces Probe Mills) — all target-and-forget, lag-timed, shared orbital energy, working on hydrated AND dehydrated planets + rival Holdout space-race raid risk.
- **Dyson Sphere & Optimum % Score (`R42–R43`):** Trial-and-error Dyson Lattice Blueprinting (`Revelation` -> Star-Lifting + thermal `η(h)`; `Aberration` -> system-wide Solar Storms), exact **Finite Mass Accounting Ledger**, **Interstellar Seed Launch** unlocked at `>= 20%` Coverage OR mass exhaustion/conquest, scoring **Your Dyson Coverage % vs. Predetermined Optimum %** (`"—"` when demand/coverage is `0`).

---

## 4. Phased Build Sequence (Do Not Skip Wave Order)

### Phase A — Milestone 2 (PR #A, Lane B)
| Wave | Scope | Hard Exit Gate |
|---|---|---|
| **A0** | Golden-hash harness (`3 seeds × 3,000 ticks`); named seeded RNG streams (`world/improv/combat/swarm/weather/draft/space`); close all 4 PR #78 MINOR items (`R36`); keep `GAME.saveKey = 'nmb-von-neumann-v1'`, bump payload `v: 2` with `*.v1-backup-<ts>` (`R35`) | Existing `104/104` M1 E2E + `A21` + `A20` save tests green; Golden Hash recorded |
| **A1** | Pure mechanical ES module split of `src/sim.js` (`7,300` lines -> `src/sim/{state,rng,grid,probes,swarm,combat,economy,convergence,events,save,index}.js`, `src/sim.js` 1-line re-export, zero circular imports, all state on `S`) — **zero behavior change** | Byte-identical Golden Hash across `3 seeds × 3,000 ticks`; `104/104` M1 E2E pass |
| **A2** | 10-window pacing curve `[105..180]`, calibrated Level curve (`p95 W3 <= 6`), **96-card Era-gated catalog** (`14/10/8`, ranks I–III, Level `5`/`9` bypass), `soft(x, k)` + hard clamps, `16` Core BPs + `16` Passive Schemas, `20%` Fragmentation swap, gamble pity + `40 XP/w` cap (`R27–R29`) | `A17` (`96/96` cards `0` NaN, 10-window + `5` banked drafts pass) |
| **A3** | Equal-parity Soldier Uncommon/Rare costs, `0.30` off-caste cap, Worldgen Uncommon guarantee + Core Transmutation + W1–2 home defense + `1d` Nevenite floor, `2.2×` deployed upkeep + live Supply, `<= 60%` salvage clamp, convex deployed-load Exhaustion + rival `soldierShare` multipliers + HUD gauge & `- Overextended`/`+ Recovered` Core pulses + R32 counter-adaptation (`R30–R32`) | `A18` (zero W1 rival Exhaustion, zero defender death spiral, `E13` pass) |
| **A4** | Convergence state machine (`contested -> converging -> split -> sabotage -> converged`), all 3 Victory Routes, `τ` Dynamic Split, `ETA <= 60%` Sabotage (`50%` pause, `max 2` assaults), Holdouts, frozen Phase A `spaceTransition` stub (`R33–R34`) | `A19` structural & state-machine tests (`E14`, `E15`) |
| **A5** | Full M2 emergent swarm depth: Arteries (LUT `D`, `altHop`, `64`-node BFS, `1` ribbon draw call), Mills + Vortex Lures, Shimmering Waves, Thermal Sink Balls, Corrupted Salvage + Quarantine Smelters (`R23–R26`) | `A15`, `A16` (`<= 0.15 ms/step` combined, `<= 20` draw calls, `< 3%` stuck, `E16`, `E17`, `E24–E27`) |
| **A6** | 4 policy bots (`Aggro`, `Eco`, `Cog`, `Mixed`) + headless batch runner (`>= 50×` real time): run **400-run parity gate** (`4 bots × 5 species × 20 seeds`), extend `RG-10` to W10 Standard & Hostile (`< 2.0 ms/step`), freeze Phase A constants | `A19` parity gate (medians within `±1` window, `>= 70%` in `W7–10`, `< 5%` before `W7`); `RG-10` W10 `< 2.0 ms/step` |
| **A7** | Rebuild standalone `nmb_playable_m2.html` (or update `nmb_playable_m1.html` in place), run `A22` Playwright Visual E2E (server + bundle), full repo checks, fresh-context independent review (`0 MAJOR`), open **Phase A PR (Lane B)** | `0 MAJOR` fresh review, all checks green, PR open for Administrator playtest |

### Phase B — Milestone 3 / Space (PR #B, Lane B, starts after Phase A merge)
| Wave | Scope | Hard Exit Gate |
|---|---|---|
| **B0** | `src/sim/system/{state,orbits}.js` (`1` Star, Home World, `8–12` bodies, `4–6` Rival Worlds, LUT orbits/occlusion) + `src/space_renderer.js` seamless zoom-out | `<= 24` GPU draw calls at max load in both views |
| **B1** | `src/sim/system/heartbeat.js`: recorded `HYDRATE`/`DEHYDRATE` inputs + staggered `planetId mod 60` fixed-point/LUT heartbeats + unified System Activity Cycle + Space card pool injection (`R37`, `R39`) | `A23` (all 5 Hydrate/Dehydrate invariants, `<= 0.05 ms/planet`, `<= 50 ms` hydrate, `E21`, `E28`, `E33`) |
| **B2** | `src/sim/system/relay.js`: `<= 64`-node Dijkstra relay graph, fixed-arrival light-lag queue (`10–45 s`), expanding command rings, standing orders on occlusion, `"as of T−n s"` lagged telemetry (`R40`) | `A25` (`E12`, `E19`, `E22`, `E23`) |
| **B3** | `src/sim/system/patrol.js`: Mass-Driver ore streams, Corsair piracy, Automated Interplanetary Patrol Routes (`<= 8` routes, `<= 6` waypoints), `3` Space Overrides (`R41`) | `A26` (`<= 1` manual military cmd/min median in 10-min Mixed-bot script) |
| **B4** | `src/sim/system/o2s.js`: All 4 approved Orbital-to-Surface tools (*Shade Arrays*, *Kinetic Rods*, *Orbital Relay Drops*, *Signal Jamming*) against hydrated & dehydrated worlds + Holdout orbital raiders (`R38`) | `A24` (`E14`, `E31`) |
| **B5** | `src/sim/system/dyson.js`: Dyson Lattice trial-and-error Blueprinting (`Star-Lifting` / `Solar Storms`), Finite Mass Accounting Ledger, `>= 20%` Interstellar Seed Launch, **Your Coverage % vs. Predetermined Optimum %** (`R42–R43`) | `A27` (`E20`, `E32`) |
| **B6** | Phase A -> B `spaceTransition` handoff (route bonuses, Holdouts, `v: 2` Phase A save fixture migration `E30`), `30 min × 5 seeds` soak benchmark, `A28` Playwright Visual E2E, full checks, fresh-context review (`0 MAJOR`), open **Phase B PR (Lane B)** | `A28`, `0 MAJOR` fresh review, PR open for Administrator approval |

---

## 5. Key Files & Verification Commands

- **Core Game Files:** `v2.html`, `src/tokens.js`, `src/catalog.js`, `src/sim.js` (to become `src/sim/*.js` in Wave A1), `src/renderer.js`, `src/audio.js`, `src/main.js`.
- **Canonical Docs:** `AGENTS.md`, `docs/specs/von-neumann-pivot.md`, `docs/reviews/2026-12-10-fable-5-2-m1-review.md`, `docs/reviews/2026-12-10-fable-5-2-m2-m3-spec-audit.md`.
- **Verification Commands:**
  - `scripts/check.sh --fast` (fast repo checks, `~3–9 s`)
  - `scripts/check.sh --content <files>` (PII/secrets check)
  - `python3 scripts/check_instructions.py v2.html` (ASD-STE100 check)
  - `node tests/m1_sim.test.mjs` (`8/8`)
  - `node tests/m1_reality_gate.mjs` (`10/10`)
  - `node tests/m1_e2e_suite.mjs` (`104/104`)
  - `python3 tests/m1_visual_e2e.py --target=server` (`19/19`)
  - `python3 tools/check.py --base origin/main` (full local check)
  - `python3 tools/branches.py --session` (session state check)
