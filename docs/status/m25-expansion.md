# Status: M2.5 Expansion

- **Updated:** 2026-12-11 (session NMB · Finish M2.5 and Phase C). This header replaces the older "PASS" claims below; read it first.
- **Branch with the newest work:** `claude/m25-econ-ripple-a45` (= `feat/m25-expansion` + 3A swarm economy, 4B R45 doctrine ripple, A45 test fix 8ffd42e, 4A swarm doctrine stance f9705cb, 5A swarm upkeep share c59b375, bench page builder `tools/build_bench_page.py`). Not merged; fresh review of 8ffd42e..c59b375 running.
- **Truth audit (2026-12-11, `docs/reviews/2026-12-11-truth-audit.md`, PR #88):** of 93 spec requirements, 27 Works, 25 Partial, 41 Stub. M2.5: 1 Works, 8 Partial, 41 Stub. The M2.5 flag is off in the playable game (`src/catalog.js:66`). Plan (the Maintainer, 2026-12-11, `docs/DECISIONS.md`): finish every planned feature so a player can reach it, then the "E2E audit".
- **Decided 2026-12-11:** A45 test fix (4 offsets, pooled medians, bounds kept); 4A (swarm follows its cell's stance); 5A (swarm pays upkeep by its income share; must pass balance runs, else report); rivals on the swarm wait for the measurement (`claude/m25-rivals-swarm-wip` parked).
- **Results after the 4A vein fix 30372aa (2026-12-11):** m25 e2e 62/63, A45 FAILS one-sided (60-APM bot gains 3.11% > 3%); parity smoke `--m25` 17/20 (gate: route spread 2 > 1, Eco W7-W10 60% < 70%); check.py PASS. Earlier (before the fix, Autonomy acted as Archive): A45 PASS, smoke 18/20. Asked the Maintainer: merge with known balance failures, hold, or tune.
- **Measurements:** CPU `docs/reviews/2026-12-11-probe-budget.md`; real GPU `docs/reviews/2026-12-11-probe-budget-gpu.md`; page https://claude.ai/artifact/CPmZDsTkvpciNYqzJn6UeG.
- **Decided 2026-12-11 (1A 2A 3A, `docs/DECISIONS.md`):** keep 5A; keep 4A as built, revisit balance in the probe scale stage; A45 APM check one-sided as the spec words it. Approved for later: "probe scale" stage (fix one sim step per frame first, then rerun the bench page).
- DECIDED 2026-12-11 ("1a"): merge claude/m25-econ-ripple-a45 to main with 2 KNOWN BALANCE FAILURES, to fix in the probe scale stage: A45 (60 inputs/min bot +3.11%, limit 3%) and parity smoke `--m25` (17/20; Eco W7–W10 60% < 70%). Merge on green checks + fresh review 0 MAJOR. Next after merge: wire the 41 stubs, M6, M7, Phase C C1–C6.
- MERGED 2026-12-11 18:15 CST: PR #92 → main 540c259. Fresh reviews 0 MAJOR (MAJOR "reload mid-wave docCell" fixed in ab3ed71). CI: checks green; browser red only on the 10 visual rows of not-yet-wired features (V4–V8, A47, A61, A69, A75, A81). Open MINOR: pending click can overwrite a priorityIdx change; docEmitTick/docRbFac not saved; restoreSwarmExtra slow worst case; restoreM25 alone leaves docCell on docFloor; browser.yml stops at the first failing test file. Kit: bring the check.yml change (Playwright, Pillow, 20 min) to the kit.
- S1 MERGED 2026-12-11 20:34 CST: PR #95 → main 4562570 (live M2.5, fixed 10 Hz step with render interpolation, root → v2.html, Next World keeps M2.5 state, CI skips perf). Reviews 0 MAJOR. Open MINOR: overlays (director aura, DIR AURA tag, intent overlay, hover pick, chase cam) read raw positions; interpolation tests miss 4x; swarm64k uses velocity extrapolation, not true interpolation.
- DEPLOYED 2026-12-11 20:37 CST: game artifact https://claude.ai/artifact/5SYtKy7zodWE1Kc9jdKRMx version 1797043061-fa18 = GAME.version 2.2.0-m25 (PR #99), v2 single-file bundle; replaced the old twin-stick game (302 files, 44.9 MB → 1 file, 1.9 MB). Headless: 0 console errors, 0 failed requests, M2.5 on. Live check: the Maintainer's first load.
- PROBE LOOK DECIDED 2026-12-12: "Blend" (structures and borders A at every zoom; probes A at Close/Basin, E outlines at Far); preview https://claude.ai/artifact/WjPFZGToabyCUobbMwqupZ; PR #97 (draft) rejected, close when the Blend PR opens.
- VISUAL LANE 2026-12-12 (session "NMB · Visual lane: Blend and S4"): Blend PR #104 approved by the Maintainer 2026-12-12 ("Approve and merge", through the coordinator) and merged as 1a09eb6 (PR #97 closed); previews `docs/reviews/2026-12-12-blend-preview/`. Open MINOR for S4: ring highlight goes pale at grazing angles when charging; mandala rings no longer brighten with XP. Next in this lane: S4 Visuals and UX.
- REPLAY S2 INPUTS 2026-12-12 (visual lane, PR #109 merged as 5598dbd): R87 replay codes 14–20 (focal, quorum, manifestAvatar, reabsorbAvatar, livingChain, whipSling, gambit) in `src/ux/replay.js` and the `src/m25_hud.js` KIND map; the Sim lane wires the `recordInput` calls in `src/main.js` (PR #105).
- PROBE REBUILD 2026-12-12 (visual lane, PR #114 merged as ea21f67, approved by the Maintainer): every probe draws its own species silhouette at every zoom (standing, facing the camera, as in the approved preview); per-cell cluster icons (R61) removed. Gate: the Maintainer approves the in-game screenshots next to the preview before the merge (`docs/reviews/2026-12-12-probe-rebuild/`).
- S4 VISUALS AND UX 2026-12-12 (visual lane, branch `claude/m25-s4-visuals`, started): `tests/m25_visual_e2e.py` now binds an M2.5 world for its golden-frame matrix (live start has M2.5 off since PR #111). Local run on ea21f67 + this fix: 10/18 PASS. Open rows: V4 swarm 64k (CI Low tier cap 16,384, active 29), V5 lens modes (keys R81), V7 theater/PiP canvas share, A69 theater ticker, A81 PiP in theater, A61 chase cam, A75 codex drawer, A47 Introspection telemetry lines. Also open for S4: 2 ring MINORs (PR #104), dead role-7 glyph code (PR #114 review), luma limit recalibration without the nmb.renderScale/maxFrameDt pins. HANDOFF (2026-12-12 08:35 CST, to a new visual-lane session): continue on PR #118. Run the e2e with `python3 tests/m25_visual_e2e.py --no-fail-fast --report-json <file>` (about 4 min, software GL). Screenshot gate: in-game shots next to the approved preview (method and harness: `docs/reviews/2026-12-12-probe-rebuild/README.md`, `shots2.py`); the Maintainer says yes before a visual merge. Merges: the coordinator merges (this lane's merge call is denied by the session permission check). No phone or mobile work (the Maintainer, 2026-12-12).
- LAG (TOP PRIORITY) 2026-12-12: baseline measured, not fixed: `docs/reviews/2026-12-12-lag-report/README.md`.
- HANDOFF 2026-12-11 21:00 CST: `docs/reviews/2026-12-12-handoff.md` (a new session takes over).
- S2 PLAYER CORE 2026-12-12 (sim lane, PR pending): radial Overrides menu (flag-on) lists the 2 strategic overrides plus Focal Coherence, Quorum Call, Manifest/Reabsorb Avatar, Living Chain, Whip-Sling; engine methods in `src/sim/m25_player.js`; R17 Nevenite floor debits the tier-4 orbital rock; R44 Collection bonus left as before (open design: which tier and which block pays it, options sent to the coordinator 2026-12-12). Open for the Maintainer (coordinator answers, PROVISIONAL): (1) R48 Quorum Call only, automatic MK-II+ replication unchanged until the probe scale stage; (2) Avatar cost Exotic 8 + Nevenite 2 + Memory Lock 35..50 (`GAME.m25Config`); (3) replay rows for the S2 inputs and gambits: done (Visual lane PR #109; S2 records them). Other provisional values: FC radius 0.11, assembly rate 10·(1+have)^0.82, Avatar lock tier = scaleTier+1, Bold solo completes at once, Bold Avatar with 0 helpers collapses. Found: rockMassMu maps tier-1 rocks into the Rare slot (tier-2 clamp); node test files run in no CI lane (tools/check.py is a guard file).

---


- **Date:** 2026-12-11 (paused cleanly at 2% weekly quota remaining)
- **Branch:** `feat/m25-expansion` (branched from `origin/main` `f1bd057`, which includes Phase A PR #81, Phase B PR #82, and Spec PR #83)
- **Spec:** `docs/specs/von-neumann-m2-5-expansion-spec.md` (`R44`–`R92`, `E34`–`E95`, `D25`–`D72`, `A29`–`A81`, plus `R62-HW` 5-tier hardware auto-detection up to `524,288` probes)
- **Drive folder:** `No More Beyond` (`1Fm40dktekeumUASQ48u36yC1IoOjG1B_`) — contains spec (`1xlOsvnCNLnS66nUycHcd2CYIoUBnS1kO`) and this handoff doc.

## Completed & Committed on `origin/feat/m25-expansion`

1. **Direct Sim Waves (`bddc9a0` -> `c26bc6f`):**
   - `A5.0a` (`bddc9a0`): Foundation, `R59` overhead tether cone, `R60` 64-goal flow field, `R88` `F9` profiler.
   - `A5.0b` (`0b3de34`): `src/sim/swarm64k.js` real-swarm sim core (`D72` parity `< 2 ms p99`), `R68` day/night sim half.
   - `A5.0c` (`e950edd`): `src/sim/m25_presence.js` (`R65` contact mining/quarries, `R45` doctrine wave, `R46`–`R47` FC/bandwidth, `R52`–`R53` lockdown/plasmids).
   - `A5.1` (`c26bc6f`): `src/sim/m25_coop_avatar.js` (`R48` coop replication, `R49` Avatar, `R53` Phage/CRISPR, `R69` bolides/Spire, `R71` ecology, `R90` geo-engineering).
2. **5 `/cleanroom` Audits (committed in `b2ce68d`):**
   - `docs/reviews/2026-12-11-cleanroom-{m25,swarm64k,m25_presence,m25_coop_avatar,m25_engines}/report.md`
   - `1,826` deterministic inputs, `0` old-vs-old diffs, `0` confirmed old-code bugs.
3. **Milestone `M1` — Sim Core + `A5.2` Engines + `R55` Chains + `262k` `D72-K` Swarm (`b2ce68d`):**
   - Passed 5/5 unanimous verification.
   - `65k` probes: `p50 = 0.35 ms / p99 <= 0.60 ms`; `262k` probes: `p50 = 0.43 ms / p99 <= 0.98 ms`; `m1_reality_gate W3 = 1.845 ms`; `0` circular imports; `260 <= 268` `NMBEngine` own properties.
4. **Milestone `M2` — Planet GPU Overhaul + `R62-HW` 5-Tier Probe (`16k`/`64k`/`128k`/`256k`/`512k`) + `M3` — Phase B Space M2.5 `A5.5` (checkpoint commit on `feat/m25-expansion`):**
   - **M3 (`A5.5` Space):** Passed **5/5 unanimous verification** on Iteration 3 (`13/13` PASS in `tests/m25_a55_space.test.mjs`; `<= 5` Full System / `<= 4` Cross-Fade draws, `<= 24` cap; `src/sim/system/{state,orbits,dyson,relay,heartbeat,patrol}.js`, `src/space_renderer.js`).
   - **M2 (`A5.3` Planet GPU + `R62-HW`):** Implemented `src/hw_probe.js` (5-tier ladder: `Low: 16,384`, `Mid: 65,535`, `High: 131,071`, `Ultra: 262,144`, `Max: 524,288`, `<= 50 ms` startup probe) and `src/renderer.js` (sculpted 3D morphing diamond probes `R63`, 7 lineage silhouettes `R70`, dirty-slice VBO uploads + `E59` render-only stride `R62`, `uTerrTex` borders & Orbit Swarm Icons `R61`, 6 biomes + skybox `R67`, day/night bioluminescence `R68`, weather/auroras `R66`, 4 lenses `R81`, colorblind `R85`, living chains `R55`; `11` draws `<= 20`).
   - **M2 Verification State at Pause:** `24/24` PASS in `tests/m25_a53_planet_gpu.test.mjs`, `tools/check.py --lint` PASS (`lint ok`), Playwright `V1`/`V2`/`V3`/`V9`/`V10` passed with `0` WebGL/JS errors. Was inside Iteration 5 fresh verifier sign-off when paused (run one final fresh review of M2 + verify `swarm64k.js` `524,288` `K=16` scaling).

## Remaining Milestones (Resume Here)

1. **Quick `524,288` (`512k`) Sim Scaling Check (before M4):**
   - Confirm `src/sim/swarm64k.js` cleanly allocates/runs up to `524,288` live probes with adaptive `K = 16` above `262,144` (`<= 32,768` integrated/tick, targeting `p99 < 2.0 ms/step`) and dynamic sizing from `R62-HW` active tier so Low/Mid tiers do not waste RAM.
   - Benchmark `65,535`, `262,144`, and `524,288` probes headless (`p50` and `p99` ms/step).
2. **Milestone `M4` — UX / HUD / Procedural Acoustics / Camera / Codex / Replays / PiP + `R62-HW` 5-Tier Startup UI:**
   - Wire all M2.5 HUD controls, `R62-HW` 5-tier selector/override in Settings + `F9` Profiler (persisted in `config`/save/`.nmb-replay.json`), procedural Web Audio (`src/audio.js`), Chase Cam, Time-Lapse, Codex, Replays, and PiP in `src/main.js` and `v2.html`.
3. **Milestone `M5` — Bundle Rebuild + `GAME.m25 = true` Flip + Parity & `A77` Visual Matrix:**
   - Rebuild standalone single-file bundle via `tools/build_v2_bundle.py`, flip `GAME.m25 = true`, run full `tests/m25_e2e_suite.mjs` (`63` tests) and `tests/m25_visual_e2e.py` (`10` Playwright checks).
4. **Milestone `M6` — Claude Fable 5.2 Secondary Audit (`effort: medium`) & Probe Maximization:**
   - Call `claude-fable-5-2` via `$CLAUDE_CODE_API_KEY` (`POST https://api.anthropic.com/v1/messages`, `anthropic-version: 2023-06-01`, `max_tokens: 32000`, `stream: true`, `thinking: {"type": "adaptive"}`, `output_config: {"effort": "medium"}` — do NOT use `high`).
   - Present the complete wired `R1`–`R92` + `R62-HW` engine and `65k`/`262k`/`512k` timings; ask Fable for secondary audit findings and probe-maximization ideas; apply actionable findings.
5. **Milestone `M7` — Final Verification & Lane B PR:**
   - Run full E2E Tiers 1–5, fresh independent review (`0 MAJOR`), `scripts/check.sh` (`CHECK PASS` + `CONTENT CHECK PASS`), open Lane B PR from `feat/m25-expansion` to `main`, and upload updated standalone playable bundle to Drive if requested.

## Hard Invariants (Do Not Break)

- Pure-code zero-build ES modules + WebGL2 + Canvas 2D + procedural Web Audio; zero external assets.
- Planet GPU draws `<= 20`; Space GPU draws `<= 24`; `PLANET_FS <= 64` added ALU / `<= 6` added fetches.
- `0` circular imports in `src/`; `<= 268` own properties on `NMBEngine` (currently `260`; nest M2.5 state under `this.m25`); finite planet mass ledger (`P6`); single `defAdv = min(4.0, Π)` clamp in `combat.js`; bit-exact deterministic replay.
- Never push directly to `main`; never commit `.agents/` or scratch files; never commit secrets or personal data.
- Keep hardware GPU vs. SwiftShader headless claims strictly separated (SwiftShader GPU ms is `DEFERRED-HW`).

## Resume Prompt (Copy-Paste for Next Session)

```text
Resume M2.5 Expansion on repo rhope-ops/no-more-beyond, branch feat/m25-expansion.
Read docs/status/m25-expansion.md and docs/specs/von-neumann-m2-5-expansion-spec.md first.
M1 (5/5) and M3 (5/5) are complete; M2 (Planet GPU + R62-HW 5-tier up to 524,288 probes) passed 24/24 unit tests, Playwright V1/V2/V3/V9/V10, and lint, and was paused during its final Iter 5 verifier pass.
Continue from: (1) confirm 524,288 K=16 sim scaling in src/sim/swarm64k.js + benchmark 65k/262k/512k, (2) finish M4 (UX/HUD/Acoustics/Camera/Codex/Replays/PiP + R62-HW 5-tier UI), (3) M5 (bundle rebuild + GAME.m25=true + E2E/visual matrix), (4) M6 (Claude Fable 5.2 audit at effort: medium via $CLAUDE_CODE_API_KEY + probe maximization), (5) M7 (final E2E + fresh review + scripts/check.sh + Lane B PR).
```
- HANDOFF TO ANTIGRAVITY 2026-12-12 09:00 CST: `docs/reviews/2026-12-12-antigravity-handoff/README.md`. Merged today: #112, #109, #113, #116, #114 (probe rebuild), #117 (M2.5 on in live), #105 (S2), #119 (bundle + S2 test).

## S4 lane state 2026-12-12

Branch `claude/m25-s4-visuals`, PR #118. Merged `origin/main` (post-#119) and `claude/m25-intro-telemetry` (A47).

Done on this branch (local e2e, software GL, no render pins):
- V4 PASS: the row picks the Mid tier in the New World dialog (software GL detects Low, 16,384), binds a world, sets AUTO back.
- V5 PASS: the L key cycles the 4 lenses (`src/m25_hud.js` onKey; `setLensMode` had no caller).
- A61, A75, A47 (birth focus + 4 causal telemetry lines) and the tier/replay rows PASS.
- A42 PASS: `src/main.js` keydown no longer throws on a key event sent to `window` (`instanceof Node`).
- A81 PASS: the reference frame has one ping (spire cone = existing batched pass #18); a 2nd ping with ripples and dust adds 0 draws.
- A69 + V7: Decision D2 (`A`, 2026-12-12): persistent HUD meets R80 (>= 88%); first-run tutorial card is exempt and hidden before measuring.
- Ring MINORs (PR #104) fixed in `REND_MESH_FS`: no pale Fresnel add on Blend rings; Core mandala rings brighten with XP (tierNorm 2 + xp). Shots: `docs/reviews/2026-12-12-s4/` (xp0, xpmax, grazing).
- Dead role-7 probe shader code removed. E2e render pins (`nmb.renderScale`, `nmb.maxFrameDt`) removed.
- S4 MERGED 2026-12-12: PR #118 (`82cc8c2`), `browser` + `checks` CI green, Issue #127 resolved.
- S5 WORLD EVENTS 2026-12-12 (PR #121, scope D1=A): R69 bolides & Precursor Spire, R71 truce frontier & apex pivot, R89 abyssal vents, R90 rift quakes & storm steering, R78 Rogue Visitor spawn, save round-trip, flag-off invariance (`tests/m25_s5_world_events.test.mjs` 12/12 PASS; 50-module bundle 0 errors). PROVISIONAL tunables in `GAME.m25Config` listed in PR #121 body.
- S6 EFFECTS AND TESTS 2026-12-12 (branch `antigravity/m25-s6-effects-tests`): R82 mutators (TIDAL, ARCH+E81, BOMB, PANTHEON, SANDBOX, ZEN), R70 lineages (`lineageOfFaction`, `myceliaExposedTicks`, `myceliaFrag`), R91 live ecotypes (`vboPacked` bits `14..15`) & 10 Hz Rogue Schism (`P9`), R44 Collection Option A (`traceMu` debit), R79 flag-off drift guard; 4 spec-named runtime behaviour test suites green (`tests/m25_engines.test.mjs` 10/10, `tests/m25_parity.test.mjs` 4/4 incl. A33 200-seed mirror, `tests/m25_presence.test.mjs` 8/8, `tests/m3_m25_space.test.mjs` 9/9 — 31/31 PASS, 0 source-text regex assertions).
