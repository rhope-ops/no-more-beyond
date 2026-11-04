# Master plan: Nov 4 request set

Source: Tyler's Nov 4 request (bench v54, early-game curve, Torrents, DAB, Needles, zoom aliasing, NVN economy, branches, tuner effects, SWP missiles, HUD, pickups, music, design-doc review, cards).
This file is the queue. Every agent picks its next task here and updates it here.

## How the queue works (every agent, every task)

**Pick:** the first row in the Queue whose `Status` is `TODO`, whose `Lane` is yours, and whose `Needs` are all `DONE`. A `Needs` entry marked `~` (e.g. `~T03`) only needs `REVIEW` or `DONE`. If no row qualifies, stop and tell Tyler which row blocks you.

**Claim:** set the row to `ACTIVE <branch>` in your first commit.

**Finish:**
1. Run the task's checks (always `python3 tools/smoke.py` for game code; `tools/equiv.py` for refactors; `tools/bench.py` for anything drawn every frame).
2. Set the row to `REVIEW <PR link>` (GPT, Claude Code) or `DONE <commit>` (claude.ai merges). Add one line under Log: date, task, result, numbers.
3. Apply the queue rules again to choose the next task for **each** lane, and end your reply with a paste-ready prompt for each lane that now has a ready task (use the templates below). Tyler pastes them; nothing else is needed.

**Merge:** the claude.ai session (or Claude Code when briefed) merges `REVIEW` PRs, sets them `DONE`, and does step 3.

**Blocked on Tyler:** set `WAIT-TYLER` and put the question in "Decisions for Tyler". Do not guess. Move on to the next ready row.

### Prompt templates

GPT (Codex):
> No More Beyond: read AGENTS.md, CLAUDE.md, then docs/tasks/master-plan.md. Take the first ready GPT task, work on a `gpt/<task-id>-<topic>` branch from current main, open a PR, mark the row REVIEW, and end with the next prompts per the queue rules. No design decisions: list candidates.

Claude Code (cloud):
> No More Beyond: read AGENTS.md, CLAUDE.md, docs/claude-context.md, then docs/tasks/master-plan.md. Take the first ready CC task (or merge REVIEW PRs if asked). Work on your session branch, open a PR, mark the row, and end with the next prompts per the queue rules.

Claude (claude.ai, design):
> No More Beyond: read docs/claude-context.md and docs/tasks/master-plan.md. Take the first ready DESIGN task, record decisions in docs/design.md with small edits, mark the row, and end with the next prompts per the queue rules.

## Lanes

| Lane | Who | Gets |
|---|---|---|
| GPT | Codex | Non-design engineering with numbers already given: instrumentation, mechanics from a written spec, refactors, pickups, renderer fixes. Cannot touch artifacts. |
| CC | Claude Code (cloud) | Work that needs artifact or editor access (Visual Tuner, Card Editor, game deploy), Claude-lane files (art, HUD art, music, `GAME.art/palette/music/sfx`), PR review/merge. |
| DESIGN | Claude (claude.ai or Claude Code) + Tyler | Values, curves, specs, previews for approval. Writes `docs/design.md`. |
| TYLER | Tyler | Approvals, device benchmarks, GitHub settings. |
| CLAUDE-ONLY | Claude (claude.ai or Claude Code), never GPT | Design, art **and** implementation. GPT does not take these rows even for the build step. |

## Queue

| ID | Task | Lane | Needs | Status |
|---|---|---|---|---|
| T01 | Branch cleanup: delete 22 merged branches + `gpt/core-collapse-music` (list + command in `docs/audit/branch-cleanup-2026-11-04.md`); turn on "Automatically delete head branches" | TYLER | – | TODO |
| T02 | Delete all GPT-made music (D4): `archive/music/` on main (89 MB) and branch `gpt/core-collapse-music` (in T01's command). `tests/music/runtime.test.mjs` reads GPT's Core Collapse manifest and audio as its engine fixture, so first rebuild the fixture from a Claude track (Perihelion or Claude's Core Collapse r2) and keep all 24 tests passing; then delete the folder and its references (`data/music/index.json` note) | CC | – | DONE (PR below) |
| T03 | Review PR #20 (GPT's Q1–119 design decisions): run branch smoke, merge into main | CC | T03a | DONE `b00cb31` (PR #20 merged after #27) |
| T03a | PR #20 removal map: for each of the 41 removed design.md lines in `docs/audit/pr20-review.md`, cite the superseding ledger entry or restore the rule; merge main into the branch; table in the PR description | GPT | – | DONE `9ace8ab` (PR #27 merged into #20; all 41 removals mapped, reviewed vs `docs/audit/pr20-review.md`) |
| T04 | Bench validity fixes | GPT | – | DONE `a77b96a` (PR #26) |
| T05 | Layer A/B flags for the compositor regression | GPT | ~T04 | DONE `8b90a13` (PR #30) |
| T06 | Tyler runs T05 flags (Shift+B per flag) + one Chrome trace; Claude names the cause and writes the fix brief | TYLER | T05 | TODO |
| T07 | Zoom aliasing: mipmapped enemy atlas | GPT | – | REVIEW https://github.com/Duxalian/no-more-beyond/pull/32 (draft; native GPU gate open) |
| T08 | Design pass: "Normal" difficulty values sheet (early curve, Torrents, barrage cooldown, NVN economy, pickups) + vagueness review of design.md | DESIGN | T03 | DONE `b181954` (provisional values; D6–D10 defaults below) |
| T09 | Pickup fly-in: fast homing once in range (EXP + NVN) | GPT | – | DONE `276970b` (PR #33) |
| T08e | T08 evidence only: current curve/economy measurements and candidate/vagueness inventory; no selected values or design.md edits (Tyler authorized) | GPT | – | DONE (PR #36; evidence used by T08) |
| T10 | Music: start at run start; find intensity drops | CC | – | DONE |
| T11 | HUD: restore SLC charge bar to the Tactical Neon reference; more gap from VIT | CC | – | DONE |
| T12 | NVN economy: ordinary value 1 → 0.5 (D1), drop probability 0.25, 10 s decay with accelerating shimmer | GPT | T08 | TODO |
| T13 | Early-game spawn curve (schedule clock *s(t)*) + Torrent arrival gate (values: design.md §2 "Normal difficulty") | GPT | T08 | TODO |
| T14 | Torrent kiting AI + artillery range 880 with volley admission + barrage interval 10 − 2·I s (values: design.md §2 "Normal difficulty") | GPT | T08 | TODO |
| T15 | Visual sync: port every approved tuner weapon effect (SWP first) into the game | CC | – | DONE (tuner defaults, per Tyler; SWP → T27, DSH not built) |
| T16 | SWP missiles: missile-shaped projectiles in the tuner (proposal) → Tyler approves → port | CC | T15, T27 | TODO |
| T17 | Needle rework in the tuner: no shedding rocks, base smoke/debris while emerging, arch seam door that slices open before spawns → approve → port | CC | – | DONE `c993b68` (PR #35) |
| T18 | DAB spec in design.md + tuner item (proposed visual, initial settings) | DESIGN | T08 | TODO |
| T19 | DAB gameplay implementation (`weapon-dab.js`), pooled + profiled | GPT | T18 + Tyler approval | TODO |
| T20 | Deploy checkpoint v55 for playtest (T04–T17 that are DONE) | CC | T09 T10 T11 T12 T13 T14 | TODO |
| T21 | Initial values + curves for every [APPROVED] mechanic that lacks numbers (from PR #20 and design.md); split into GPT engineering blocks in `docs/tasks/gpt-engineering-backlog.md` | DESIGN | T03 T08 | TODO |
| T22 | Card review against design.md; create missing Legendary / Mythic / Omniversal cards in the Card Editor with values; sync | CC | T21 T20 | TODO |
| T23+ | GPT engineering blocks from T21, one per PR | GPT | T21 | – |
| T24 | Node tree overhaul, design: every weapon is a pyramid of 3 branches meeting at an Omniversal-tier final node; separate utility tree that unlocks OVR in game. Spec in design.md §9 + Appendix A, preview for Tyler's approval | CLAUDE-ONLY | T03 | TODO |
| T25 | Node tree overhaul, build: tree data, Skills screen, saves migration, OVR gated by the utility tree | CLAUDE-ONLY | T24 + Tyler approval | TODO |
| T26 | Echo economy: cut Echo income hard so unlocks take several runs; values sized to T24's costs | CLAUDE-ONLY | T24 | TODO |
| T27 | SWP missile artillery: build the [APPROVED] redesign (design.md §SWP: cast centre + drag radius, octagon footprint 8→12→16→24 sides, missiles, no passive attack) replacing the orbital sweep; tuner fx-swp visuals (`previews/tuner/e-scenes.js` `swp`, GAME.fx defaults foot 90, overlay .45, missiles 16, arc 140, flight .7, trail .5, blast 12, glow .45) come with it. Raise O-41/O-45 gaps, don't decide them | GPT | – | REVIEW https://github.com/Duxalian/no-more-beyond/pull/37 (not yet reviewed) |

## Task specs

### T03 Review PR #20 (CC)
Draft PR https://github.com/Duxalian/no-more-beyond/pull/20 is docs-only (design.md, changelog, audits, backlog). Merge `origin/main` into it if behind (merge, never rebase), run smoke on the branch, check the design.md diff for whole-section rewrites (the Nov incident rule), mark ready, merge. Done: PR merged; row DONE.

### T04 Bench validity (GPT)
Files: `bench.js`, `performance.js`, `bench/README.md`. Context: `docs/audit/bench-v54-device.md`.
- Print `worstMs` and the share of frames at 1, 2, 3+ refresh intervals (detect refresh from the median interval).
- Mark a row `INVALID (reason)` when: mean frame > 1.5 × p95, `quality` changed during the window, `document.hidden` or blur occurred, or `bakesInWindow > 0`. Rerun an invalid row once automatically.
- Reconcile the spike counter with rAF intervals (swarm-1500 showed 232 spikes > 20 ms with p99 15.3 ms: impossible if both measure the same intervals). Find which clock is wrong, fix it, add a test.
Done: on the headless bench, a forced 500 ms stall marks the row INVALID; spike total ≤ count of rAF intervals > 20 ms. smoke PASS.

### T05 Layer A/B flags (GPT)
`#bench=swarm-1500&off=<flag>` with flags `hudfx` (strip SVG filters), `hud` (hide `#native-hud`/`#hud`), `floor`, `c`, `chrono` (no CSS filter), `artillery`. Shift+B gains a "layers" pass that runs swarm-1500 once per flag and prints one row each. No gameplay change when no flag is set (equiv EQUIVALENT).

### T07 Zoom aliasing (GPT)
Symptom (Tyler): at the 2nd–3rd zoom step enemies get jagged, crystallized edges. Probable cause: the enemy atlas texture in `fidelity.js:52` uses `TEXTURE_MIN_FILTER = LINEAR` without mipmaps; at zoom 1.25 and below the atlas is minified more than 2:1 and linear filtering skips texels. Fix: pad atlas cells (≥ 2 px per mip level used, or gutter to the 3rd level), `generateMipmap`, `LINEAR_MIPMAP_LINEAR`; regenerate when the atlas rebuilds. If a Canvas 2D fallback path scales sprites, give it `imageSmoothingQuality='high'` or pre-scaled copies per zoom step. Done: `tools/screens.py`-style screenshots at zoom 2.35 / 1.75 / 1.25 / 0.42 before and after, attached to the PR; no bleed between atlas cells; GPU ms within noise.

### T08 Normal-difficulty values sheet + design review (DESIGN)
Define "Normal" in design.md (no difficulty modes exist yet; Normal = the baseline every number below assumes). Set provisional values, each with a one-line rationale and the measurement that will confirm it:
- Spawn curve first 3 minutes: enemies/s and Torrent share by minute. Target from §2: competent play reaches LVL 2–4 in the first minute. Start from the current curve, measured by auto-play, and cut the early Torrent rate; first Torrent group not before ~1:30 (proposal).
- Torrents: desired distance band from the player (proposal: 0.8–1.0 × artillery range), artillery range increase (proposal: ×1.6), retreat speed vs player speed (proposal: 0.9× so they can be caught), keep "within the swarm" rule from §11.
- Barrage cooldown: 10 s at intelligence 0 → 8 s at intelligence 1 on Normal (`GAME.world.artillery.interval` is 4.6 s today); higher difficulties later lower the floor.
- NVN: per-kill value 1 → 0.5 (D1); costs unchanged; set the lower drop rate so a typical first 3 minutes affords a regular but judicious number of casts (state the count).
- Pickups: homing speed curve (T09).
- Vagueness review: list every [APPROVED] rule without a number or with conflicting text (after PR #20), batch the questions for Tyler.

### T09 Pickup fly-in (GPT)
Files: `nevenite.js` (`nvnUpdate`), `relic.js` (`updateRelicLoot`, EXP), `GAME.permanentNodes.utility.collection`. Findings so far: EXP already accelerates 620 → 2,500 px/s; NVN flies at a constant 620 (`nvnBaseSpeed`). Both step with world `dt` (`index.html:108`, `system-combat.js:12`), so Chrono (0.5%) and OVR slow pickups to a crawl: likely what Tyler sees. Attracted NVN also **stops mid-flight when the pool is full** (`p.nvn<NVN.capacity` gate), so it sits beside the player. Spec: move attracted pickups on the player's clock, not the world clock; a full NVN pool should leave pickups where they dropped rather than freeze them mid-flight (design §4 "full pool leaves pickups on the field"). Then: once a pickup is attracted, its speed is `max(base, playerSpeed × 1.5)` and accelerates (`speed += accel × dt`, accel in GAME) until collected; it never slows down and never needs the player to move into it. Same for EXP. Bounded: no allocation per frame. Done: a test where the player runs straight away at full speed collects an attracted pickup within 0.5 s; smoke PASS; equiv differs only in collection timing (document).

### T10 Music start + intensity (CC)
`system-music.js:57`: the run track starts only when `state==='play' && drop<=0` (after the landing), and `combatClockStarted` waits for the combat clock. Start the run track's intro at run start; keep `combatClockStarted` for section timing. When the opening cutscene lands in game, sync it to the first enemy spawn instead. Then check for "reverts to lower intensity": log `musicSnapshot()` inputs once per second in a 5-minute auto-play; intensity inputs that fall with no game cause (candidates: `aggression` from `RESPONSE.score`, `elite-spawn` hold decay, `kills` burst decay, `health` regen) get a floor or hysteresis. Done: music audible ≤ 0.5 s after NEW GAME; a log showing every intensity drop explained.

### T11 SLC charge bar (CC)
`hud-ring.js` (SLC segments, line ~95–114, `GAME.hud`). Match the approved Tactical Neon artifact (`previews/art-style.html`) for the SLC charge bar exactly; GPT's LVL-overlap fix changed it. Keep LVL clear of the player model by another means if needed. Increase SLC's offset from the VIT arc (`GAME.hud`). Done: side-by-side screenshot reference vs game.

### T12 NVN economy (GPT; values from T08 and Decision D1)
`nevenite.js`, `GAME.response.nvn` (`internal:1` etc.), `GAME.nevenite`.
- Ordinary per-kill NVN 1 → 0.5 (D1); elite/boss/external values ×0.5 unless T08 says otherwise; costs unchanged.
- Lower drop rate per T08.
- Each pickup decays 10 s after it drops (`GAME.nevenite.lifetime`). Merging (D2): today `nvnDeposit` merges every new drop into any pickup in the same 48 px cell, so pickups keep merging over time. Change it so merging happens only once, at drop time, when several kills land in a small area in the same moment (a multikill); the merged pickup has one timer. A drop never merges into an existing pickup later. Visual: pulse/shimmer whose rate rises from ~1 Hz to ~6 Hz over the last 60% of life, then fades. EXP does not decay.
Done: tests for decay, merge timer, collection still conserving value; bench unchanged (pickups are bounded by `lootLimit`).

### T13 Early curve + Torrent spawn (GPT; values from T08)
Change only GAME values and the spawn-schedule code that reads them. Today the schedule constants are inline in `updateHives` (`system-world.js`); move them into GAME as part of this task. Implement the schedule clock *s(t)* and Torrent gate exactly as design.md §2 "Normal difficulty"; its "Confirmed by" column is the done criteria, measured with `tools/balance_sim.py --curve` (PR #36). Done: auto-play (`tools/equiv_scenarios.py` or a new seeded curve report) prints enemies by family per 30 s for the first 5 min, before vs after.

### T14 Torrent behavior (GPT; values from T08)
Torrents keep the T08 distance band from the player, maximize spacing from other Torrents, stay inside the swarm; artillery range and barrage cooldown per T08, cooldown interpolated by intelligence. Respect §11 rules and the no-ring-cap decision (Nov 4). Owner is `GAME.enemyCombat.artillery.interval` (not `GAME.world`); today's beat is 4.6/(1+I) in `updateArtillery`: replace it, don't divide again. Values and checks: design.md §2 "Normal difficulty". Done: seeded scenario shows Torrent median distance in band; barrage intervals logged at intelligence 0 and 1.

### T15 Visual sync of tuner weapon effects (CC)
Follow CLAUDE.md "Visual sync": read the tuner database (`items`), port `approvedParams` only. List each tuner weapon item as: approved + ported / approved + not ported (port now) / not approved (ask Tyler). SWP's new graphics are visible in the tuner but not live: confirm they're approved, then port. Profile before shipping.

### T16 SWP missiles (CC)
Add a tuner proposal: small missiles with a readable body (nose, fins), a short exhaust trail and a launch puff, replacing pricks of light; bounded by `sweepLimit`, drawn from a pre-baked stamp (no per-frame path building). Tyler approves in the tuner, then port with T15's flow.

### T17 Needle rework (CC)
Tuner proposal, then port: (1) remove the falling rocks during emergence (left over from top-spawning); (2) smoke/debris at the base while emerging, stopping when fully emerged (pooled particles, capped); (3) a visible seam down the arch that slices open like a door before enemies start to spawn; spawn begins at the base. Approve, port, profile.

### T18 DAB spec (DESIGN)
Directed Antimatter Blast: costs 90 NVN; wide, long-range energy blast; tremendous damage; **passes through NVN shields** (D3). Write §6 entry with: activation (proposal: manual, aim with Chrono like SLC/SWP, release fires), width/range/damage/cooldown initial values relative to CLR and SWP, interaction with Rampart, Interdict, Hierarch links, bosses, and NVN shields (D3): the blast passes through; shielded enemies take no damage; upgrades (T22 cards) add damage to shields. Tuner item with a proposed visual (antimatter: inverted/dark core with bright rim, not red, which is reserved for enemies) and initial settings. Draft-pool placement: new weapon acquisition card, paths, Legendaries later in T22.

### T20 Deploy v55 (CC)
Bump `GAME.version`, cache-busters, publish per AGENTS.md, load the published set, 0 console errors. Tyler playtests + Shift+B.

### T21 Values and curves for approved mechanics (DESIGN)
After PR #20 merges: table of every [APPROVED; not implemented] mechanic, its owner file, missing numbers with proposed initial values (Normal), and the GPT block it lands in. Card numbers stay in the Card Editor (T22).

### T22 Cards (CC, last)
Card sync first. Then review every card against design.md (paths, Legendaries per path at rank 10, two Mythics per weapon each needing a specific Legendary pair, Omniversals needing Mythics from ≥ 2 weapons, Automation cards deprecated). Create missing Legendary/Mythic/Omniversal cards with values in Tyler's style (transformative Mythics that "break" the weapon; fixed authored ranks). Write each to the editor with a "Sync:" version so Tyler can roll back. Include DAB's cards if T18 is approved.

### T24 Node tree overhaul, design (CLAUDE-ONLY)
Tyler, Nov 4: every weapon gets something like an Omniversal-tier final upgrade at the top of a pyramid formed by **3 branches**; a **separate utility tree** unlocks **OVR** for use in game.
Today (§9, [BUILT], O-15): 96 nodes, 7 sectors (6 weapons + utility), each weapon 2 routes (A/B) of 3 foundations → 2 specializations → 1 mastery → shared apex; costs 3/8/15/30, one route + apex 70 Echoes, both 110. Appendix A lists the roster.
Deliver:
- New structure in design.md §9 + Appendix A: per weapon, 3 branches and how they join into the capstone (does it need all 3 branches, or 2 of 3?), node counts per tier, what the capstone does (a run-defining permanent effect, distinct from in-run Omniversal cards), costs per tier.
- Utility tree: its own sector/screen; OVR's unlock node and what else lives there (collection, drafting, survival, NVN start/recovery nodes now in Utility).
- Every existing node mapped: kept / moved / merged / removed. Saves: how existing Echo investment refunds.
- Independent preview under `previews/` (Tyler compares takes; don't copy other previews). Must stay within the approved Tactical Neon look.
Conflicts to resolve with Tyler, not silently: §9's A/B two-route rule and its [APPROVED] "first node unlocks the weapon's NVN upgrade" revision; PR #20 lists "permanent progression/activation architecture" as HELD (this request answers part of it; confirm which part); §2/§7 currently give OVR at run start (check after PR #20); Appendix A's 96-node roster (O-15).

### T25 Node tree overhaul, build (CLAUDE-ONLY)
After Tyler approves T24's preview: tree data in `GAME.permanentNodes` (`catalog.js`), Skills screen (`memory.js`, `pyramid-data.js`, `system-saves.js`), saves migration with refund, OVR unavailable in run until its utility node is bought (HUD, dock, hotkey O and the controls legend all agree). Checks: smoke, equiv_scenarios (saves), screenshots of the new screen.

### T26 Echo economy (CLAUDE-ONLY)
Tyler, Nov 4: Echo drop rate must go down hugely so upgrades take time. Today (`GAME.progression`, catalog.js:55): 1 Echo per 25 kills, 1 per 60 s survived, +10 on victory, 3 to start. Deliver: a target (proposal: first weapon capstone after ~8–12 normal runs, full trees after ~50+), the income rates that produce it against T24's costs, measured with auto-play runs (Echoes per run at minute 3/8/15), and design.md §4 "Echoes" updated. Ship in the same deploy as T25; an interim cut on the current tree is possible earlier if Tyler wants it.

## Decisions for Tyler

Decided 2026-11-04 (carry into `docs/design.md` in T08 / T18):
- **D1** NVN per ordinary kill 1 → **0.5** (not 0.1). Costs stay SLC 30, CLR 50, NAM 75, OVR 100, DAB 90. At 0.5, one SLC = 60 ordinary kills, DAB = 180, before the lower drop rate.
- **D2** NVN pickups merge **only once, when a multikill happens in a small area**; the merged pickup has one timer. No later merging.
- **D3** DAB **passes through** NVN shields; shielded enemies take **no damage**; upgrades add damage to shields.
- **D4** All GPT-made music is **deleted, not archived** (T02).

Open (T08, Nov 4). Each has a provisional default already in design.md §2 "Normal difficulty", so T12–T14 can build now; changing one is a one-number edit before or after the v55 playtest:
- **D6 Spawn curve 1:00–5:00.** Default: schedule clock *s(t)* (5:00 plays like today's 3:00; first minute and after 10:00 unchanged). Alternatives: (b) flat 0.5× births after 1:00 (simpler, but also thins the late run unless lifted later); (c) 0.75× (milder; bots likely still die before 3:00).
- **D7 Early Torrents.** Default: first birth ≥ 1:30, groups of 3–6, ≤ 1 group per 20 s until 3:00, no event Torrents. Alternative: first birth ≥ 2:00 with the same group rule (safer first playtest, fewer early SWP-interception moments).
- **D8 Artillery range reference.** Default: 880 (1.6 × hold distance 550), band 704–880. Alternative: 1,248 (1.6 × fire range 780), band 998–1,248: Torrents mostly offscreen at early zoom, harder to chase.
- **D9 NVN drop probability.** Default 0.25 (≈ 6 SLC-equivalents in 3:00). Alternatives: 0.35 (≈ 8–9, more casting) or 0.15 (≈ 3–4, rare casting).
- **D10 Retreat speed reference.** Default 0.9 × movement-speed stat (193.5 at base: catchable while running, not while firing). Alternative: 0.9 × running speed (280.6: catchable only with SLC or speed upgrades).

Decided 2026-11-04 (later):
- **D5** T17 Needle door timing: option (a), seam .45 / hold .2 / retract .5 s (1.15 s, was 0.70 s); tuner fx-needle defaults approved and ported.

## Log
- 2026-11-04 T08 DONE (Claude, design) `b181954`: design.md §2 "Normal difficulty" [PROVISIONAL] from GPT's v54 curves (PR #36): births/s 0.6→484 over the first 3 min (×800), unhealed bots die at 104–127 s, first volley 3–118 Torrents. Set: schedule clock *s(t)* (1:00–5:00 at half speed), Torrent gate (≥ 1:30, groups 3–6 per 20 s until 3:00), artillery range 880 + band 704–880 + volley admission, retreat 0.9 × speed stat, spacing ≥ 220, within-swarm = ≥ 3 enemies in 300, barrage 10 − 2·I s (was 4.6/(1+I): −54% to −71% attempts), NVN 0.5 × p 0.25 (target ≈ 180 NVN by 3:00), 10 s pickup life. Vagueness review: GPT's inventory (G01–G46 gaps, C01–C17 conflicts, `docs/audit/T08-vagueness.md` in PR #36) rechecked on main: fixed C01 (T12 title), C02 (T18 shield text), C03 (T14 owner key), C08 (boss cadence row); C13 already fixed on main; the rest are T21's input. Questions D6–D10 above (defaults in place). PR #36 conflicts with main (dirty): merge main into it before merging.
- 2026-11-04 Merge pass (Claude Code). Merged with merge commits, no rebase: #35 T17 (`c993b68`); #27 T03a into #20's branch (`9ace8ab`) after review against `docs/audit/pr20-review.md`: of the 41 flagged removals, 10 are now restored verbatim (Hierarch command/aura/future-difficulty/benefits/death, DRN base form and ground-laser migration, 90/60/30/0% brain table) and the other 31 match the PR's row-by-row ledger map (Armor reworded under Q102–103 with the provisional-implementation warning kept); diff vs main Markdown-only; #20 T03 (`b00cb31`, smoke PASS); #26 T04 (`a77b96a`); #30 T05 (`8b90a13`); #33 T09 (`276970b`). Each code PR after merging main: smoke PASS, `tools/equiv.py --ref origin/main` EQUIVALENT `345df92156a212f6`; T04 validity unit + browser PASS; T05 layers PASS (7/7 rows VALID); T09 pickup hardening PASS. Found: #35's approved door timing (D5, 1.15 s) broke 2 response contracts that still expected 0.70 s (`tests/response/checks.js`); updated, response 58/58 PASS. Not merged: #32 T07 (draft, GPU gate open), #36 (T08 evidence for the DESIGN pass) and #37 (T27), not in this brief.
- 2026-11-04 T17 port (Claude Code), Tyler chose option a (D5). Game: `GAME.spires.doors.normal` .2/0/.5 → .45/.2/.5 s (first spawn 1.167 s after full rise in a live run, was ~0.7 s); `GAME.art.needle` (tuner defaults); `NEON.needleDust` draws base smoke + debris while rising (per-frame budget 160 draws, shared by all Needles); seam core + tip/mid glow + panel edges in `drawSpire`; rise shake. Removed: 6 falling `rockChip`s from the top (and the unused `relicDebrisLeft`/`RELIC.spireDebrisBudget`), the top `burst()` at eruption, the bent crack line on the upper face while rising (Tyler); the spawn-pulse `burst()` moved from the top to the arch. The white spike seen under a test Needle is a dormant buried Needle's tip (intended), not a draw bug. Cost, headless CPU canvas, 6 Needles at once, drawRocks median main → branch: rising 0.2 → 0.5 ms, doors 0.2–0.3 → 0.4–0.5 ms. Device check at T20 (Shift+B). Smoke PASS. Screens: `docs/audit/t17-needle/game-port.png`.
- 2026-11-04 T17 proposal (Claude Code): tuner item `fx-needle` (World → Needle emergence), published as tuner v6. Rise 3 s with smoke (30 puff slots) and debris (12 chips) at the base only, emitted only while rising; no rocks from the top; seam slices the arch (red, glow tip), hold, doors retract, Shivers walk out of the base. Stateless (pure function of age, 2 baked stamps, ≤ 40 + 24 draws per Needle); tuner scene 0.6 ms/frame headless. Screens: `docs/audit/t17-needle/sequence.png`. Port after approval: delete `system-world.js` falling `rockChip` loop and move the top `burst()` calls to the base; door timing to `GAME.spires.doors.normal`; smoke/debris params to `GAME.art.needle`; profile with drawprof. Row WAIT-TYLER.
- 2026-11-04 T27 REVIEW https://github.com/Duxalian/no-more-beyond/pull/37: conventional 16-missile SWP, polygon centre/resize, optional hold/release, 1 s simulation return, bounded pool, OVR dome contact/clipping. O-41–45 + Q72 approvals in task brief; enhanced activation pending T24, saved IDs retained, incompatible offers and passive-counter values held for Claude. Smoke PASS;27 SWP contracts stable twice;58 response PASS;unaffected weapons/saves exactly match16d74be f944cf7152496fe7. Three BMR pairs sim+5.36% unresolved/draw+2.59%;forced SWP44 salvos/624 peak/drawer1.075 ms, zero errors/bakes. No deploy. Next GPT none (T08); CC T16 after T27 DONE, T03 after #27→#20; TYLER T01; DESIGN/CLAUDE-ONLY T03.
- 2026-11-03 CT T27 discussion: Tyler approved O-41–44 batch (brief `docs/tasks/t27-swp-missiles.md`), including conditional DISABLED: SLC and larger NVN SWP explosions with further upgrade growth. DSH/tutorial/DRN answers are owner handoffs, not scope expansion. SWP package subsequently approved with offscreen return1 s; conventional free first, enhanced activation pending T24, saved ownership retained and incompatible offers held.
- 2026-11-03 CT T27 claimed from main16d74be; baseline smoke PASS. Tyler reconfirms O-45: fixed payload thins as footprint spreads. O-41–44 bulk discussion precedes implementation; settled decisions and explicit progression/controller holds preserved. Existing review/wait states reconciled from PR #36 instead of repeating completed tasks.
- 2026-11-03 CT queue recheck: T17 proposal already open in PR #35; copied its WAIT-TYLER row and exact timing choices from the branch Markdown. No duplicate CC proposal or timing choice made. CC implementation rows now blocked; review/merge #27 into #20 is the T03 unblock.
- 2026-11-03 CT T08e REVIEW https://github.com/Duxalian/no-more-beyond/pull/36:15 preliminary runs retained (factory-stage family/HP fields withdrawn),4 corrected three-minute runs + repeat,46 grouped gaps/17 conflicts and unselected candidate sheet. Per-family/ledger/repeat/legacy checks PASS; serial post-main smoke PASS;16d74be EQUIVALENT044828a6cb938da1. Main T15 DONE/T27 preserved. T03a rechecked: REVIEW #27 at d7f50b6 (no duplicate PR). Next GPT T27, CC implementation none (T17 WAIT-TYLER #35), TYLER T01; DESIGN T08/CLAUDE-ONLY still wait T03.
- 2026-11-03 CT T08e claimed: Tyler authorized preparing T08 evidence and candidates ahead of T03 completion. T08 remains DESIGN/T03-dependent; no balance selections or design.md edits.
- 2026-11-04 T15 DONE (Claude Code), tuner defaults per Tyler ("port the tuner defaults for now"; the tuner database is still empty). v52 had already ported CLR, NAM, Chrono. Now: **BMR** rounds (`siege-art.js` `drawSiegeSlugs`): length 4.2 → 9, width 2, white core .6, 26-unit fading trail, glow .35 (capped at 120 glows/frame; strokes stay batched). **DRN** (`weapon-drn.js` `drawDrone`): deployed rings draw the linked perimeter (link glow + shimmering dashed core, cyan→NVN .35), drones are faceted diamonds with a white eye over a ground shadow (replaces the baked body + beam). **SLC** (`weapon-slc.js`): shimmering three-diamond destination telegraph; arrival = afterimages along the route, gradient streak with white core, ring, white flash, glow (blast radius stays gameplay). **OVR** (`live-optics.mjs`): echoes 6 → 3 (texture samples per pixel 7 → 4), per-echo spread .045 → .075, desaturate .55 (unchanged), ice grade .65 → .35, now `GAME.fx.ovr` uniforms; tint pair unchanged (tuner hue-rotate has no shader equivalent). Not ported: tuner rate/spread (gameplay), BMR impact sparks and muzzle wedge (need a pooled particle; existing rifle flash kept). **SWP** not portable: the tuner shows the approved-but-unbuilt missile artillery, a different weapon from the live orbital sweep → new T27. **DSH** not built in game (design §6, not implemented). Smoke PASS. drawprof (headless CPU raster), main → branch: drawSiegeSlugs bmr-4000 0.04 → 0.25 ms (+0.21 ms = 3% of a 6.94 ms frame; glows dominate, cap `GAME.fx.bmr.glowLimit` 120), arsenal-4000 0.09 → 0.11; drawDrone arsenal-4000 0.07 → 0.12. GPU cost needs Tyler's Shift+B after deploy (T20).
- 2026-11-03 CT T03a refresh: merged current main d56daa6 into existing PR #27 without rewriting history; retained all newer music/HUD/T15 entries. Rechecked the 41-row map and restored rules; branch smoke PASS. Next ready GPT T05 (T04 REVIEW #26), CC T17 proposal; TYLER T01. T03 review follows merge of #27 into #20; DESIGN/CLAUDE-ONLY still wait on T03.
- 2026-11-03 CT T03a REVIEW [PR #27](https://github.com/Duxalian/no-more-beyond/pull/27), targeting PR #20's branch: all 41 removals mapped; unsuperseded Hierarch/DRN/NAM rules restored, later decisions retained; smoke + static checks PASS. Merge #27 into #20 before T03 review; no design values chosen. T04 carried REVIEW #26 (already open). Next GPT T05, CC T10, TYLER T01; DESIGN waits on T03.
- 2026-11-03 CT T09 REVIEW https://github.com/Duxalian/no-more-beyond/pull/33: elapsed-time accelerating EXP/NVN flight, no full-pool mid-flight stranding; 23 pickup contracts repeat-stable, main regression reproduced, 58 response checks and smoke PASS, d56daa6 EQUIVALENT 044828a6cb938da1. Serial BMR sim 9.2→7.47 ms, draw 8.18→7.28 ms (one software-rendered pair; no causal speedup claim). Evidence: `docs/audit/T09-pickup-flight.md`. Next GPT none (T08 blocks T12–T14); CC T17 proposal, TYLER T01; DESIGN/CLAUDE-ONLY await T03.
- 2026-11-03 CT T09 claimed on current main d56daa6. Checked branch Markdown audits and GitHub: T03a #27, T04 #26, T05 #30 and T07 #32 are already REVIEW (T07 draft; native GPU gate unresolved); reconciled stale TODO rows rather than repeating their work.
- 2026-11-04 T15 BLOCKED (Claude Code): the Visual Tuner database (`items`, artifact W4qK4BGnFxVDbQLPajvQaj, `db` capability declared) has no documents: nothing was ever saved or approved, so there are no `approvedParams` to port (CLAUDE.md "Visual sync"). Unblock: in the tuner, for each fx item (BMR, CLR, SWP, DRN, NAM, OVR, SLC, DSH, Chrono) press Save version, then Approve in History; or Tyler says "port the tuner defaults" in chat. Next CC task: T17 (tuner proposal half).
- 2026-11-04 T11 follow-up (Claude Code): Tyler's actual SLC issue was the lost cooldown readout. The v37–v53 SVG HUD (`live-hud.mjs` `slcReadouts`, removed in e0f8c80) showed seconds to ready; the canvas ring showed `SLC n/m`. Restored in `hud-ring.js` `slcLabel`: 1 charge `SLC 2.78` → `SLC RDY`; 2 charges `2.70 7.70` → `SLC 2.72` → `SLC RDY` (queued charge adds one full recharge, charges recover in series); generalises to 3+. Screenshot: `docs/audit/hud-slc/timer-states.png`. LVL stays above the bar (Tyler).
- 2026-11-04 T11 DONE (Claude Code). Finding: the SLC drawing code in `hud-ring.js` has not changed since the HUD rewrite (19e9ff1) and is identical to `previews/art-style.html`; GPT's a0c5a2b moved only the LVL label (outside the EXP arc, to clear the opening-zoom player). The visible difference was the 1-charge state (one 22° bar, which the reference never shows) and the track touching VIT's tick tips (inner edge R+3.3 = tick tips R+3.3). Change: SLC track R+4.2 → R+6.6 and label R+9 → R+12.5 (`GAME.hud.ring.slcGap` / `slcTextGap`), +2.4 ground units of clear space. LVL placement left as GPT's fix. Side-by-side reference vs game: `docs/audit/hud-slc/` (before/after 3 charges, after 1 charge). Smoke PASS. Open for Tyler: if "the artifact look" meant 3 segments at the start or LVL back inside the ring, say which.
- 2026-11-04 T10 DONE (Claude Code). **Start:** the run track's first section was decoded only after NEW GAME, and play waited for the landing (`drop<=0`). The engine also dropped preloaded sections not yet marked needed (`music/engine.mjs` caches only `needed` sections), so section 0 was decoded twice. Now `musicPrefetch` picks the run track and decodes section 0 on the menu (new `engine.prefetch(i)` keeps it), and play starts on the first `play` frame. Headless, run start → music playing: 3.35 s → 0.21 s (−94%). Costs one decoded section (~60 MB) held while the menu is up. **Intensity drops:** music followed the raw aggression score, which falls with a 1.2 s time constant (`GAME.response.fall`) from a 3 s kill window, so ~3 s without kills dropped a level (cause found by reading the code; not measured in play). Music now rises at once and releases over `GAME.music.aggressionRelease` = 40 s for the full 0..1 range (≈10 s per quarter); gameplay aggression unchanged. Provisional: Tyler to judge in playtest. Checks: smoke PASS, music tests 24/24. Cache-busters for `system-music.js`, `catalog.js`, `music/engine.mjs` bump at deploy (T20).
- 2026-11-03 CT T04: REVIEW [PR #26](https://github.com/Duxalian/no-more-beyond/pull/26); real 500 ms stall INVALID then VALID retry (165/165 spikes vs rAF >20 ms both attempts); smoke + focused checks PASS, equiv 044828a6cb938da1; serial BMR retry VALID sim 7.82 / draw 3.03 ms. Evidence: `docs/audit/T04-bench-validity.md`. Next GPT T03a, CC T10, TYLER T01; DESIGN blocked on T03.
- 2026-11-03 CT T05 REVIEW [PR #30](https://github.com/Duxalian/no-more-beyond/pull/30): six presentation flags + baseline layers pass; seven VALID browser rows, smoke and basic/draw equivalence PASS vs `412285d`. Serial BMR sim 7.76→7.89 ms, draw 7.18→7.90 ms; no speed/device claim. Includes T04 #26 dependency; T03a/#27 and T04/#26 carried REVIEW. Next GPT T07, CC T15, TYLER T01; DESIGN/CLAUDE-ONLY wait on T03.
- 2026-11-04 T11 DONE (Claude Code). Finding: the SLC drawing code in `hud-ring.js` has not changed since the HUD rewrite (19e9ff1) and is identical to `previews/art-style.html`; GPT's a0c5a2b moved only the LVL label (outside the EXP arc, to clear the opening-zoom player). The visible difference was the 1-charge state (one 22° bar, which the reference never shows) and the track touching VIT's tick tips (inner edge R+3.3 = tick tips R+3.3). Change: SLC track R+4.2 → R+6.6 and label R+9 → R+12.5 (`GAME.hud.ring.slcGap` / `slcTextGap`), +2.4 ground units of clear space. LVL placement left as GPT's fix. Side-by-side reference vs game: `docs/audit/hud-slc/` (before/after 3 charges, after 1 charge). Smoke PASS. Open for Tyler: if "the artifact look" meant 3 segments at the start or LVL back inside the ring, say which.
- 2026-11-04 T10 DONE (Claude Code). **Start:** the run track's first section was decoded only after NEW GAME, and play waited for the landing (`drop<=0`). The engine also dropped preloaded sections not yet marked needed (`music/engine.mjs` caches only `needed` sections), so section 0 was decoded twice. Now `musicPrefetch` picks the run track and decodes section 0 on the menu (new `engine.prefetch(i)` keeps it), and play starts on the first `play` frame. Headless, run start → music playing: 3.35 s → 0.21 s (−94%). Costs one decoded section (~60 MB) held while the menu is up. **Intensity drops:** music followed the raw aggression score, which falls with a 1.2 s time constant (`GAME.response.fall`) from a 3 s kill window, so ~3 s without kills dropped a level (cause found by reading the code; not measured in play). Music now rises at once and releases over `GAME.music.aggressionRelease` = 40 s for the full 0..1 range (≈10 s per quarter); gameplay aggression unchanged. Provisional: Tyler to judge in playtest. Checks: smoke PASS, music tests 24/24. Cache-busters for `system-music.js`, `catalog.js`, `music/engine.mjs` bump at deploy (T20).
- 2026-11-04 T03 BLOCKED (Claude Code): PR #20 drops Nov 2 [APPROVED] Hierarch rules (damage-reduction table, intelligence radius boost, baseline command rule, higher-difficulty direction, berserk on Hierarch death) with no ledger entry; 41 removed lines lack an exact match. Not merged. Added T03a for GPT. T08, T21 and T24 wait on T03.
- 2026-11-04 T02 DONE (Claude Code): deleted `archive/music/` (89 MB, 349 files: GPT tracks, auditions, workshop, music lab, builders). The engine test now uses a silent 7-layer x 4-section fixture built by `tests/music/build_fixture.py` (662 KiB, same layer mix config and section lengths; no music). `tests/music/runtime.test.mjs` 24/24 pass before and after; smoke PASS. References updated in `data/music/index.json`, design.md §14, `docs/music/claude-tracks.md`. Branch `gpt/core-collapse-music` is in T01's delete command (Tyler). Next CC task: T03.
- 2026-11-04 Added T24–T26 (node tree overhaul, Echo economy), CLAUDE-ONLY per Tyler.
- 2026-11-04 Tyler decided D1–D4 (above). T02 moved to CC.
- 2026-11-04 Plan written (Claude Code). Bench v54 analysis: `docs/audit/bench-v54-device.md`. Branch cleanup list prepared (push --delete blocked from cloud sessions).
