# Claude Fable 5.2 M1 Review Resolution Log (2026-12-10)

Scope: Milestone 1 post-merge audit fixes on branch `feat/fable-review-fixes` following PR #77 (`cd45253`) and independent fresh review findings.

## Critical Fixes

| ID | Summary | Files | Verification |
|---|---|---|---|
| C1 | Guard `collapsePrompt` against tick-N+1 auto-resolve; clamp pending rival HP >= 1; emit prompt SFX/limb alert once on creation | `src/sim.js` | `T2-FABLE-01` (100 ticks without auto-resolve, then `dismantle` succeeds) |
| C2 | Auto-pick Awakening Directive when `autoCycle` is enabled; open Introspection modal solely from `phase !== lastPhase`; cap `simulateOffline` window jumps and advance alive rivals; handle `bankedIntrospections` on boot | `src/sim.js`, `src/main.js` | `T2-FABLE-02` (2 full hands-off cycles + 24 h offline cap) |
| C3 | Persist full world state (`fog` RLE, `nodeState`, `rivals` + `lastSeen`, `probeHist`, `coreHp`, `totalTime`, `activeTrials`, `autoCycle`, `bankedIntrospections`, `directiveLocked`, `phase`) with strict clamping and corrupt-save backup (`*.corrupt-<ts>`) | `src/sim.js`, `src/main.js` | `T2-FABLE-03` (round-trip fidelity + NaN/bounds clamp) |

## Major Fixes

| ID | Summary | Files | Verification |
|---|---|---|---|
| M1 | Progressive disclosure (`applyDisclosure`) hides Doctrine/Overrides until Window 2 or Apex, Memory/Active Build until first blueprint/card, and Charted/Crust/Lenses until first Explorer or exploration | `src/main.js` | Visual E2E + manual inspection |
| M2 | Wire `repCostByTier` (with graceful lower-tier fallback), Gambit `exoticCost` (4–6 Exotic), Relay `rare >= 6`, cache energy cost `0.15`, R17 Exotic/Nevenite scarcity, and Common reserve floor | `src/catalog.js`, `src/sim.js`, `src/main.js` | `T1-DEL-05`, `m1_sim.test.mjs`, Reality Gate `RG-03` |
| M3 | Live over-cap Fidelity % gamble for both volatile and static blueprints (fail skips effect + awards 25% Schema XP), `hivemindLevel` cap `+4`, `bivouacCapacityGain: 12`, sublinear `sqrt(harvested)` Mastery capped at +1 rank/window, validated trials move to `volatileBuffer`, and manual `Discard (+14 XP)` in Chronicle | `src/catalog.js`, `src/sim.js`, `src/main.js`, `v2.html` | `T2-FABLE-04`, Introspection live Fidelity badge check |
| M4 | Fix active-harvest `_nodeHarvCounts`, linked-only Force Ratchet (`_isRatchetAnchor` + `chainPrev`), per-cell Trophallaxis cooldown, card/effect alignment (`acc_ratchet`, `acc_bevel`, `acc_cannibal`, `hiv_bivouac`, `hiv_vol_over`), `salvageHaulSlow`, `soldierCombatMult`, conditional `volatileRevBonus`, widened probe fog radii | `src/catalog.js`, `src/sim.js` | `T2-FABLE-05`, `RG-06` (50/50 cards, 114 keys, 0 NaN) |
| M5 | Geodesic distance (`SIM_X_ASPECT` + cosine latitude) and isotropic movement normalization across E–W and N–S; geodesic ping/director/siege radii and Soldier ping rally hysteresis | `src/sim.js` | `RG-03` (1.09% stuck, 0 water/peak violations), `RG-10` (1.70 ms/step overall; W1=1.05, W2=1.977, W3=1.835 ms), `ALL_M1_E2E_PASS` (103/103) |
| M6 | Archive recall returns probe to Core before decompile; auto-Doctrine on subsequent Revelations; Solar Storm ping jitter; multi-window contested vein escalation; Aberration card weighting; normalized Attention pool (`0.50/0.30/0.15`); physical rival-vs-rival sieges (`>= 3` attacking probes) + fog-gated assimilation logs | `src/catalog.js`, `src/sim.js` | `T1-RIV-06`, `RG-03`, `RG-04` |
| M7 | Restrained tapered-square monolith silhouettes across all 5 probe meshes with flush top inlays; thin concentric rings; 90/10 accent cap in `REND_MESH_FS`; starting zoom `0.10` with smaller Core + XP-driven collar glow & `1 + floor(hivemindLevel/2)` mandala rings | `src/renderer.js` | Visual E2E `01_closeup_180m_meshes.png` inspection |
| M8 | Unified CPU `_sampleElevation` (bilinear lookup on `_geoGrid`, flat water `-0.05`), icosphere subdivision 6, R8 `_geoTex` driving `PLANET_FS` water/shore/alpine biome transitions, dynamic camera `near`/`far` planes | `src/renderer.js` | Visual E2E `01`–`04` screenshots, `<= 20` draw calls |
| M9 | Dim-Memory `rv.lastSeen` snapshot gating across 3D Territory lens, HUD labels, hover tooltips, and Chronicle; authoritative `getTerritoryRadius` & `getPingPullRadius`; frontline bar drawn at live conflict centroid | `src/sim.js`, `src/renderer.js`, `src/main.js` | Visual E2E `03_fog_68km_lenses.png` + `RG-02` |
| M10 | Immediate save on `visibilitychange`, `pagehide`, and world resets; background offline catch-up after `> 5s` hidden; two-step confirmation on `Seed New World` when `windowNum > 1` | `src/main.js` | Visual E2E + lifecycle checks |
| M11 | Spatially filtered combat music (`0.35` cam / `0.20` Core, live vision) with `1.5s` enter / `6.0s` exit hysteresis; `0.6s` phase-change music voice fade-out; fog/distance-attenuated local sim SFX with screen-space pan; `resetSoundscape()` for New World | `src/audio.js`, `src/main.js` | `VIS-19`, `RG-09` |
| M12 | Preserve native `Tab` focus navigation (Attention lens moved to `A`); preserve `Space`/`Enter` on interactive controls; unified `openDialog`/`closeDialog` focus trap & restore across all blocking modals; `inert` HUD during decision sheets; `<button>` for `#radialCenterBtn` | `src/main.js`, `v2.html` | `VIS-13` (native Tab + `A` lens check), `check_instructions.py` |

## Minor Fixes, Polish & Fresh PR #77 Reviewer Findings

- **m1–m9 & Polish #1–#6:** Semantic altitude labels (`Surface / Basin / Region / Orbit`), cached in-place DOM updates for `renderReserves` & `renderRadialOverrides`, two-step `End Window` confirmation with 2 s shrinking bar, proportional cursor-anchored wheel zoom (blocked only inside rail/sheets), off-globe ping rejection with deny cue + limb flash, exact spherical horizon test (`dotPE >= 1.0 - max(0, extraAlt)`), Core-anchored solar terminator + `uRecession` shader dimming + amber timer + low Recession audio swell, unified `bindEngine()` with fade transition and `>>> 0` seed masking, unified `setTiltPreset()` + eased 400 ms `goHome()`, smooth 150 ms lens cross-fades.
- **PR #77 Fresh Reviewer Findings:** Preserved `masterVolume`/`master`/`v` in `saveAudioPrefs()`; removed hardcoded session UUIDs from `tests/m1_visual_e2e.py`; fixed `02`/`03` `panToWorld` zoom snap (`null` instead of `0.0`); fixed `VIS-19` slider values (`'65'`/`'80'` with exact numeric assertions).

## Round-2 Fresh Independent Review Resolution (`nmb-fresh-reviewer`, 6 MAJOR + 5 MINOR)

- **MAJOR #1 (`src/renderer.js`):** Clamped `STAR_VS` clip-space depth (`clip.z = clip.w * 0.9999`) so the 1,100-star backdrop renders behind the globe instead of being clipped by dynamic `far = alt + 3.0`.
- **MAJOR #2 (`src/sim.js`):** Preserved clamped `remainingPlanetMass` in `safeLoad()`, tagged tectonic quake mineral veins (`quakeSpawned: true`), persisted/restored `extraNodes`, and removed the length-equality skip on `nodeState`.
- **MAJOR #3 (`src/sim.js`):** Aligned `rankCaps` (`[104, 209, 359, 99999, 99999]`) to `getDirectiveRank()` thresholds (`35, 105, 210, 360`) so Directive Mastery never skips more than +1 rank per window.
- **MAJOR #4 (`src/main.js`):** Fixed `getDisclosureState()` to read `engine.firstMiracleSeen` (was `engine.miracleSeen`).
- **MAJOR #5 (`src/sim.js`, `src/main.js`):** Persisted/restored `introspectionPending` (pools, gamble entries, picks, rerolls) across reload without double-applying Mastery XP or decay, skipped offline catch-up over pending Introspection on boot, and gated `visibilitychange` catch-up strictly to `accumulation` with all blocking modals hidden.
- **MAJOR #6 (`tests/m1_e2e_suite.mjs`):** Replaced tautological `T2-FABLE-05` with a live 5-tick simulation comparison of linked Force Ratchet chains vs unlinked Ringelmann harvesters; added round-2 assertions to `T2-FABLE-03` and `T2-FABLE-04`.
- **MINOR #1–#5 (`src/sim.js`, `src/audio.js`, `src/main.js`):** Added `sanitizeLastSeen()` in `safeLoad()`; persisted and rebased `bpSeq`; demoted fallback non-Nevenite Director replications to Collector; anchored gain in `_makeVoiceFader()` before `linearRampToValueAtTime`; fixed `syncSpeedUI(engine.speedMult || 1)`.
- **Navigation & Budding Refinements (`src/sim.js`, `tests/m1_e2e_suite.mjs`, `tests/m1_visual_e2e.py`):** Added forward-heading bias to `_assignExplorerFrontier()`, tight-pass & 1-cell alpine-shelf escape to `_slideAroundBarrier()`, two-radius detour fallback to `_recoverStuckProbe()`, Soldier skirmish commitment with distance hysteresis in `_resolveProbeGoal()`, on-site budding preference (`ACT_HARVEST`/`ACT_SIPHON`, `< 40` immediate / `-8s` fallback) in `_tickPlayerReplication()`, and deferred `_enterIntrospection()` at window end while `miraclePrompt` or `collapsePrompt` awaits player input; tightened `T4-SCEN-05` bivouac delta check directly around `resolveCollapseChoice()` and bounded Scene 5 Apex watch within Window 1.


