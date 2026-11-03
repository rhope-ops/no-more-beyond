# Agent handoff: No More Beyond

Any agent (Claude, Codex, Cursor, a scheduled run) working in this repo reads this first.
Rules for the code itself are in CLAUDE.md. This file covers how to pick up and hand off work.

## Git safety (every agent, no exceptions)
A force-push rewrote `main`'s history on 2026-10-30. No code was lost, but other sessions' work can be erased this way. Rules:
- **Never force-push.** No `--force`, `-f` or `--force-with-lease`, and never delete and re-push a branch. If a push is rejected, run `git pull --rebase origin main` and push again. If that still fails, stop and write the problem in the Current task section at the end of this file for the user.
- **Never rewrite pushed history.** No rebase, amend or reset of a commit that has been pushed.
- **GPT (Codex) never pushes to `main`.** Push to your own `gpt/<topic>` branch; Claude reviews and merges.
- **Add new files by default.** Do not edit a file outside your lane (see Lanes). If you need a change there, write the need in your task brief.
- Before any push: `git fetch origin`, confirm `origin/main` is an ancestor of what you push (`git merge-base --is-ancestor origin/main HEAD`).
- These rules are only instructions. The real lock is a GitHub branch-protection rule on `main` that blocks force pushes; only the user can set that.

## Resume in 5 steps
1. `git pull --rebase origin main`. Other sessions push here too.
2. Read the Current task section at the end, then `docs/code-review.md` "Plan and progress".
   Resume at the first unchecked item. If Current task names a half-finished step, finish or undo that first.
3. Read `CLAUDE.md` (rules) and `CODEMAP.md` (where things live). Open only the files the task needs.
4. Verify the starting point: `python3 tools/smoke.py` must pass before you change anything.
5. Work in small steps. After each step, follow the checklist below.

## After every step (no exceptions)
- `python3 tools/smoke.py`: must print SMOKE PASS.
- For refactors (code moved or restructured, behavior meant to stay the same):
  `python3 tools/equiv.py --ref <equivalence reference>` must print EQUIVALENT.
  The reference commit is recorded in Current task. The smoke test alone misses broken
  behavior; this happened once (see commit 253f6d9).
- For performance-sensitive changes: `python3 tools/bench.py bmr-4000`; compare simMs/drawMs
  to bench/README.md. Under 5% difference is noise.
- Update the Current task section at the end and tick the item in docs/code-review.md.
- Commit with a clear message and push to main. Never leave work uncommitted at the end of a turn.

## If you stop mid-task
Before your context or usage runs out, commit what passes the checks. Write in
Current task what is half-done, what the next command would be, and anything you
learned that isn't in the code. Uncommitted work is lost.

## Lanes (parallel work)
Two agents work at once. Stay in your lane so pushes don't collide.

| Lane | Owner | Branch | Files |
|---|---|---|---|
| Consolidation, weapons, gameplay | Claude | `main` | `weapon-*.js`, `drafting.js`, `catalog.js`, the index.html inline script, all legacy gameplay files, `tools/` except `sync_cards.py` |
| Card faces (plan 2.9, 2.10) | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/2.9-2.10-card-faces.md` |
| Behavior coverage | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/coverage-scenarios.md` |
| Conformance and performance audit | GPT (Codex) | done, merged 2026-10-30 | `docs/tasks/conformance-audit.md`; reports in `docs/audit/` |
| Card Editor rows from the game | GPT (Codex) | `gpt/card-rows` → pull request | See `docs/tasks/card-rows.md` (new files only) |
| Targeted legacy retirement check | GPT (Codex) | done, merged 2026-10-30 | User-assigned check of `card-copy.js`, `ring.js`, `design.js`; retain live code and record findings |
| Opening preview (GPT's visual take) | GPT (Codex) | `gpt/opening-preview` | `previews/opening-gpt.html` (new file only; no game code, no design doc) |
| Art overhaul "Tactical Neon" | Claude | merged to `main` 2026-10-31 | `docs/tasks/art-overhaul.md` is the checklist; style rules in `docs/art-style.md`; visual reference `previews/art-style.html` |
| Design-doc review + art follow-ups (2026-10-31) | GPT (Codex) | `gpt/art-followups` → pull request | Review `docs/design.md`, then the "Next for the GPT session" list in `docs/tasks/art-overhaul.md`. May edit `hud-ring.js`, `neon-art.js`, `GAME.hud`/`GAME.art`/`GAME.spires` in `catalog.js`, and the spawn/crawl code named in that list. |
| Opening preview (Claude's visual take) | Claude | `main` | `previews/opening-claude.html` (new file only; no game code, no design doc) |
| Pending design decisions with Tyler (Nov 2) | GPT (Codex) | `gpt/design-decisions-nov2` → pull request | `docs/tasks/design-decisions-nov2.md`; docs/design.md small edits + changelog only |

- If your work needs a change in another lane's files, don't make it: write the need in your task
  brief or PR description.
- No GPT lane pushes to `main`. Claude reviews the PR, runs smoke + equiv, resolves
  conflicts and merges.
- Card sync (reading the Card Editor) can only be done by Claude.

## Tools (tools/)
| Tool | Use |
|---|---|
| smoke.py | Load, start a run, fire every weapon, check drafting rules |
| equiv.py | Seeded deterministic run; compares behavior against another commit |
| bench.py | Headless performance benchmark |
| layers.py | Find and delete dead wrapper layers |
| flatten.py | Turn a simple wrapper chain into named steps (refuses unsafe shapes) |
| chains.py / live_fn.py | Inspect wrapper chains and the live version of a function |
| deadcode.py | Remove unreferenced functions |
| codemap.py | Regenerate CODEMAP.md tables after moving code |
| sync_cards.py | Card Editor sync (see CLAUDE.md "Card sync") |

## Limits of this environment
- Pushing tags and editing GitHub releases is blocked; the user does those.
- Deploy = republish the Claude artifact listed in the project instructions; only a
  Claude session can do this.

## Current task
<!-- Overwrite this section at every handoff. -->

**Update 2026-11-03 ~07:40 CT (Claude, visuals session 3):** Visual Tuner v3 (same URL): slower Hierarch pulse; external NVN = NVN halo + hull fill + seam + motes; NVN shield = neon-blue silhouette outline (`shieldCol` #2f7bff); Stalker V body, Torrent uses old Stalker body, wider Monolith shield, Rampart W plate. Finding: shield blue vs violet rim is ΔE 15 under colour-blind simulation (FAIL), fine vs cyan (57). Tuner DB still empty. Next unchanged: Tyler tunes/approves -> 'sync visuals'.

**Update 2026-11-03 ~08:30 CT (Claude, visuals session 2):** Visual Tuner v2 published (same URL). Terrain rebuilt as a hybrid with no visible repetition: per-run landmarks baked lazily into 256-px LOD chunks (whole arena at 0.25 px/unit up front, 1 px/unit chunks near the camera, LRU 40), 6 normalised hex detail variants (3-colour grid: twins never touch, 12 orientations), a low-res region layer, and a world-space volcanic crust field. Load bake 365-530 ms per biome in headless; memory ≈ 12 MB + 0.5 MB per close chunk. Enemies: rank size steps (1/1.12/1.25/1.4), broken outline retired, outer rim + rotating ring from Innumeral up, Hierarch link glow, sensor flare per aggression tier, external NVN seam light/motes/dot and NVN shield shell (new 'Ranks & states' item). design §10/§11 updated. No game code changed; tuner DB still empty. **Next:** Tyler reviews the external-NVN proposal and tunes/approves presets -> 'sync visuals'.

**Update 2026-11-02 ~23:30 CT (Claude, audio session 4c):** All of Tyler's music notes are done and on the Music Desk (version 11, now with per-part buttons + scrub bar): Kaleidoscope r3 (combat, 150 BPM), Indivisible r3 (rebuilt: war-like call, one brass theme, 11 layers), Core Collapse/Redshift/Heliopause r2 (own palettes via `claude_song.PALETTES`), Null Grid r2 (140 BPM), menu r2 (darker). Tidal Lock r2 and Perihelion unchanged. SFX: SLC blast, SWP fire, DRN deploy, Needle wakes, Conclave link remade; elite spawn removed. data/music/index.json points at the new revisions; old manifests deleted (in history). Checks: originality PASS, mix -19.5..-20.2 dB at peak, 24 music tests, asset audit (1037), smoke PASS. **Next:** Tyler listens; still open: the hover sound pick (4 proposals), Perihelion/Tidal Lock approvals for the rotation, and whether new tracks join `inRunRotation`.

**Update 2026-11-02 ~21:00 CT (Claude, audio session 4b):** Music r2 batch 1 (Tyler chose these three first) on the Music Desk (version 7) and in data/music (index points to `*.claude-r2.json`; r1 manifests deleted, history has them): Kaleidoscope r2 (Bradbury: cello Hollis, radio voices dropping out, re-entry, falling star; bespoke builder), Tidal Lock r2 ("Mountains" techniques: clock tick, pipe organ, C# pedal held all song, wave swells), Indivisible r2 (male chant in octaves from the first fight bar, brass hero, cello drive; Approach/intro unchanged, siren kept for Tyler's listen). New instruments in claude_synth (male_choir, organ, cello, radio, squelch, tick, swell, mix). Originality PASS; mix -20 dB at peak; 24 music tests, asset audit (1087), smoke PASS. **Next:** Tyler listens; if the approach lands, batch 2 (~2-3 h): distinct Heliopause / Redshift / Core Collapse palettes, slower Null Grid (~140 BPM), darker menu theme.

**Update 2026-11-02 ~23:30 CT (Claude, audio session 4):** SFX rework from Tyler's 23 notes done and on the Music Desk (version 6, SFX tab). New: shared CHRONO aim sound (in / looping hold / out, `sfxTick` on `chronoActive()` changes; replaces slcAim), energy BMR + hit, heavier SLC release, jet-scream SWP (+ unhooked weaker `swpCounter`; interception sound removed), "fire in the hole" NAM throw, siphon now a soft drain every 0.35 s (was ~14/s ticks), rotor/wind DRN deploy, stronger laser/sniper, OVR activate = bubble forming (ovrBubble removed), elite spawn rumble, one shared glass-shatter death (elite/Hierarch brain and boss deaths separate; per-type and giant deaths removed), level-up and card-reveal removed, card hover + one-note weapon READY (hud-ring `notice` kind 'ready'). 4 hover proposals (`GAME.sfx.hover`, default hoverGlass) pending Tyler's pick; Desk disables the game's UI listeners (`GAME.sfx.ui:false`). smoke PASS, equiv vs b02e42c EQUIVALENT. audio/sfx 648 KB. **Next:** Tyler listens; music remakes (Kaleidoscope/Bradbury, Tidal Lock/"Mountains", distinct Heliopause/Redshift/Core Collapse palettes, slower Null Grid, Indivisible choir, darker menu) await his go on the estimate.

**Update 2026-11-02 ~18:40 CT (Claude, visuals session):** Merged GPT PR #12 (docs; AGENTS.md conflict resolved, smoke PASS) as `adc6b88`. Tyler set a new goal: four level types (volcanic, lunar, earth-like, venusian) with subtle machinery revealed by zoom-out + run progression; no separate main arena; cooled dim magma (design §10, O-51). Built the **Visual Tuner** artifact (https://claude.ai/artifact/W4qK4BGnFxVDbQLPajvQaj, source `previews/tuner/`): 9 enemy families (Shiver, Scythe, Vector, Stalker, Lancer, Hierarch, Monolith, Rampart, Torrent; Wall dropped for now) x 4 ranks, 8 weapon effects (BMR, CLR, SWP, DRN, NAM, OVR, SLC, DSH; approved redesigns, not the current in-game versions), 4 terrains, a combat check, live style checks and colour-blind simulation; versioned shared presets. No game code changed. Finding: approved violet rim is only 3.0:1 against bright lunar ground (art-style §2 claims 7:1, which holds for bone only); earth-like and venusian drop violet to 2.7-2.8:1. **Next:** Tyler tunes and approves presets -> Claude "sync visuals" (see CLAUDE.md) into GAME.art/neon-art.js + biome bakes, profile, playtest. GPT's independent visual take was not briefed (Tyler did not ask).

**Update 2026-11-02 ~21:00 CT (Claude, audio session 3):** SFX catalog built (hybrid, Tyler's pick): `system-sfx.js` owns all effects (51 sounds, `audio/sfx/`, 544 KB), old synthesizeSound/playWeaponSound deleted, triggers wired in owners incl. the new threat alert for elite/boss telegraphs. Boss music start 14:50 (`bossApproachAt` 890). Music Desk SFX tab = full in-game catalog (https://claude.ai/artifact/EaZyg5t7sNsiAr4jSeeWBV). Checks: smoke PASS (smoke now plays sounds), equiv --ref fa73d35 EQUIVALENT, bench bmr-4000 2 pairs sim -4% / draw +13% (noise band). Music drafts unchanged since session 2 (Perihelion r1b only in game). Next: Tyler's Desk notes (`feedback`, `sfx` collections) -> approve tracks / tune sounds; Indivisible siren cut pending Tyler's listen; hook SWP interception and DSH when those exist. No deploy.

**GPT docs-decision checkpoint, Nov 2:** `gpt/design-decisions-nov2`, draft PR #12. Review prep requested. Latest #7 NULL=14:50 (890 s), code still 895 pending Claude. Vulnerable linked two-body Hierarch pair/shield, no protected stage/minimum wait; berserk +100%; HP/shield/severance/ownership OPEN. Main e625352 music/archive changes preserved in two-parent integration. Static remote-snapshot docs checks pass; smoke BLOCKED (cloud no Python Playwright/browser, shell GitHub credentials absent). Automatic review rejected dependency installation pending user permission; no bypass, PR remains draft. Evidence docs/audit/design-decisions-nov2-review-checks.md; continuation prompt latest override updated. Artillery matrix/interceptor FPS profiling PENDING. No gameplay/card/editor/deploy/main merge. Preserve Claude audio handoff below.

**Update 2026-11-02 ~07:30 CT:** v51 published (artifact version 15). The new soundtrack is in game: `system-music.js` replaced RingMusic and the boss stinger. Each run plays a random track (Core Collapse newest / Kaleidoscope / Tidal Dominion), and Siege Mind plays after Indivisible emerges. Aiming speed is 0.5% (v50). The old placeholder .ogg files and superseded song versions are deleted. Smoke sets music volume 0, because headless music decoding (2 cores) caused 50–270 ms frame spikes and made the CLR timing flaky; real-device check pending. GPT brief for Tyler's decisions: `docs/tasks/design-decisions-nov2.md`. Equivalence reference: `fa73d35`.

**Update 2026-11-02 05:50 CT (Tyler present):** v49 published to the live game artifact (version 13, 96 files; same file set loaded locally with 0 page errors and 0 404s). Aiming speed is now 1% (`GAME.shared.chrono.scale` .01; Tyler accepts 0.5% too, which can be tried in Shift+T). PR #10 music merged as Ogg Opus 96 kbps (216 MB FLAC → 85 MB; FLACs gitignored; `tools/music/compress_assets.py`). **Equivalence reference is now `01a61e0`.** Still open: real-device Shift+B for the +6%/+21% headless cost, O-48/O-49/rest of O-50, and the card write-back decisions.

**Claude merge review, 2026-11-02 (scheduled run). Main = `851a632` (still GAME.version 48; live artifact still v47, not deployed).**

- Merged: #7 HUD/LVL clearance + player resolution; #8 combat response systems; #9 DRN pooling + lifecycle fixes; #11 Nov 1 design reconciliation (docs). Closed #5: its content was already on main from the rewritten history.
- Checks on merged main: smoke PASS; `tests/response/run.py` PASS; conformance 76 PASS / 4 MANUAL / 0 blocking; `equiv.py --ref origin/gpt/isolated-hardening` EQUIVALENT (`1db105cf94086246`). **New equivalence reference: `2a17e4a`** (#8 and #9 changed behavior on purpose; `12651fe` is retired).
- Headless bench bmr-4000, 6 alternating pairs vs `5d6156f`: simMs 9.68 → 10.30 (+6.4%), drawMs 2.56 → 3.11 (+21%). This is above the noise line. Tyler's Shift+B on the real device decides whether optimization comes before deploy.
- Held: #10 music (adds 353 binaries, repo 28 → 266 MB); the options are in the PR comment. Card Editor write-back: 0 cards written. `data/card-rows.json` was re-measured on main (5/44 cards changed), and write-back needs Tyler's decisions on the Force policies, NAM migration (O-37, `docs/tasks/combat-card-migration.md`) and Generation cycle rows (O-07).
- Open conflict: Chrono aim speed is 1% (§3, dc68021) vs 0.1% (Nov 1 summary). It is flagged inline and in O-50; code stays 0.1%.
- Next: Tyler decides O-48–O-50, #10 and the card migration items; Claude does the card sync and then deploys after the playtest. Claude's code queue (4.3 folds, 4.4, 5.x) is unchanged.
- Next command: `python3 tools/smoke.py && python3 tools/equiv.py --ref 2a17e4a`

### Previous handoff (GPT, Nov 1)

**GPT merge preparation, November 1, 2026. Branch `gpt/design-review-merge-prep`, source `gpt/design-review-nov1` at `62393fc`.**
Documentation reconciliation complete against the user-supplied initial/Segments 1–12 summary and recovered Segments 13–16. Source summary archived under `docs/audit/design-review-conversation-summary-2026-11-01.txt`; preparation evidence/scope: `docs/tasks/design-review-merge-prep.md`. Fetched and merged origin/main (already ancestor). This turn edits documentation only; cumulative PR to main inherits earlier engineering and must be reviewed accordingly. Nine enemy names/roles, CLR obstruction and moving charge, provisional OVR 2s / 10-to-5s post-end simulation cooldown, cross-system restrictions, separate limited SWP counter-missile pool, artillery/aggression/Bulwarks and permanent Hierarch enslavement/fusion recorded. Preserve internal IDs; no card values invented. O-48 = six unanswered Segment 17 questions; O-49 = NAM/Hierarch migration conflicts; O-50 = CLR/aim/OVR/interception/artillery/aggression inconsistencies. Existing approvals retained; implementation/card migration/human acceptance remain future work. Baseline smoke PASS and source equivalence digest 57434db69b158a82 EQUIVALENT; final smoke PASS, documentation scope/decision coverage PASS, git diff --check PASS. Next: Claude reviews PR, resolves explicit decisions with Tyler, implements and migrates editor separately. No main push/merge, publication, Card Editor sync or version change. Historical engineering handoffs follow.

### Previous: PR #9 isolated hardening (historical)
**GPT isolated hardening completed, November 1, 2026. Branch `gpt/isolated-hardening`, PR #9 targeting `gpt/combat-systems`.**

- Isolated worktree `.venv/isolated-hardening`; parent checkout/PR #8 unchanged. Baseline `371cba8`, DRN-only refactor checkpoint `f2f52e0`. Scope complete: `docs/tasks/isolated-hardening.md`; durable evidence `docs/audit/isolated-hardening/README.md`.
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
- Hardware: native Edge/D3D11, RTX 3080, 2560x1263 CSS at DPR 1.5 (near 3840x1895 rendered), quality 100%, zoom .55. Browser launches MUST use `--mute-audio`; game sound and music/effects volumes are also zero. Tyler explicitly objected to audible new Edge windows. Reuse a single muted window for each suite.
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

- Tyler explicitly expanded the task to implement the approved systems, allowing marked provisional base-system tuning where discussion/balance is unfinished. This authorizes the gameplay owner changes on this branch beyond the old art-only lane. Never push main or sync Card Editor.
- Implemented: performance-relative aggression + additional Spire spawning; randomized distributed swarm events; tier/progress HUD and alert routing; intelligence tactics and elite telegraphs; Conclave recruitment/takeovers/linked defenses/recovery; finite internal/external NVN; non-capturing NAM siphon/pull/explosion; Bulwark coverage/regen/CLR bypass; arena-wide adaptive Batteries; run-average final boss with high-tier contraction/damage/deadline; damaging OVR collapse; normal and provisional boss/Mega Spire doors/base emergence.
- Owner module: `system-response.js` with explicit calls from existing owners, no install-time wrappers. Values in `GAME.response`; doors in `GAME.spires.doors`. All new numeric defaults are provisional. Full implementation notes, budgets, card migrations and validation: `docs/tasks/combat-response.md`.
- NAM uses finite per-unit extractable reserves. Depleted survivors can be relinked without minting NVN. Siphoning blocks regeneration through the active core lifetime, even on slow frames. Boss health uses run-average intelligence and the time baseline, not instantaneous end DPS. Existing shield-break vulnerability and Interdict remain.
- Validation: 37 targeted checks PASS; SMOKE PASS; all seven broad scenarios pass in a single-observation run; bounded high-intelligence stress passes (81 links, 24 telegraphs, 547 cells, four NAM cores). Same five stale conformance limit failures. Paired CPU evidence and screenshots are in `docs/tasks/combat-response.md` and `docs/audit/combat-response/`.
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

- Recorded Tyler's approved decisions in `docs/design.md`: hold-to-fire BMR; thematic card paths; normal Spire doors (0.2 s split + 0.5 s retract, spawn only fully open); three notification channels; damaging OVR collapse; NAM siphoning; Conclave links; Bulwark/CLR counters; dynamic aggression/intelligence; adaptive artillery; run-average-intelligence final boss.
- New mechanics are APPROVED, not BUILT. O-06 and O-32 resolved. O-37–O-39 preserve tuning, resource accounting and exploratory ideas. No Card Editor sync or game implementation performed.
- Focused source audit: `docs/audit/design-review-2026-10-31.md`. End-to-end review is NOT complete; finish remaining sections before HUD/player and Spire code work.
- Local checkout and Git now work. Bundled Python: `C:/Users/Duxalian/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe`. Playwright/test browser installed under ignored `.venv/`. Set PYTHONPATH to `.venv/testdeps` and PLAYWRIGHT_BROWSERS_PATH to `.venv/browsers`. Windows serves `.mjs` as text/plain by default; `.venv/run_smoke.py` registers text/javascript before running unmodified smoke.py.
- Validation results are recorded in the review/PR. Keep equivalence reference `12651fe`; no refactor or behavior change in this checkpoint.
- Next: finish design/code comparison; then branch from this work for HUD clearance/player resolution and normal Spire arch spawning. Boss/Mega emergence needs an ominous proposal; do not invent final timings or card values. Claude alone syncs Card Editor and deploys the live artifact.

### Previous handoff context (retained for implementation references)

**Handoff to GPT (Codex), 2026-10-31 ~08:15 CT.** Claude is near its weekly usage cap; GPT works today and tomorrow. Claude reviews and merges GPT's pull requests when it is back.

- **State:** the Tactical Neon art overhaul is merged to `main` as **v48** (fast-forward from `art/tactical-neon`). The live game artifact is still **v47**: only Claude can republish it (deploy happens after Tyler's playtest). Playtest build: https://claude.ai/artifact/9Lr5xDczuzxQi8Us1JRgDM.
- **First step: review `docs/design.md`.** Read it end to end against the code on `main`. Report (do not silently fix) every place where the doc and the code disagree, every rule tagged [BUILT] that is not actually built, and anything unclear, as a list in your pull request description (or `docs/audit/design-review-2026-10-31.md`, a new file). Pay most attention to what changed in the last two days: §7 OVR, §10 Spires (new arch spawning rule), §11 synchronized artillery, §13 art direction and HUD, §16 register (O-34, O-35, O-36). `docs/changelog.md` lists exactly what changed and when.
- **Then:** the "Next for the GPT session" list in `docs/tasks/art-overhaul.md`: (1) HUD overlaps the player's `LVL` text at the opening zoom and the player model is blurry; (2) Spire arch spawning; (3) list candidate critical alerts for O-35. Raise [OPEN] items (O-35, O-36) to Tyler; do not decide them.
- **Updating your existing branches** (`gpt/card-rows`, `gpt/opening-preview`, or a new `gpt/art-followups`):
  1. `git fetch origin` then `git checkout gpt/<topic>`.
  2. `git merge origin/main` (merge, never rebase: that rewrites pushed history). New branch: `git checkout -b gpt/art-followups origin/main`.
  3. Expected conflict spots: `index.html` script tags (keep main's list, add your file), `catalog.js` (main merged the two `art:` blocks into one and added `GAME.hud`, `GAME.weaponLabels`, new `GAME.enemyCombat.artillery` keys), `tools/smoke.py` (now reads the HUD from `NMBHUD.model()`, not `#dps-value`/`#ability-dock`).
  4. `python3 tools/smoke.py` must print SMOKE PASS, then push your branch (never `main`, never `--force`).
- **What moved in v48 (so your code finds it):** the in-run HUD is `hud-ring.js` (`NMBHUD`, layout in `GAME.hud`); the SVG `live-hud.mjs` and the DOM readouts (`#stats`, `#dps-panel`, `#notice`, `#ability-dock`) still exist but are hidden and no longer updated for the player. Alerts: `NMBHUD.critical(text, sub, danger)`; notices `NMBHUD.notice(text, sub, kind)`. Enemy, spire and player art: `neon-art.js` (`NEON`). Artillery: `updateArtillery`/`fireArtilleryVolley`/`drawConvergenceArtillery` in `system-world.js`. OVR bubble radius comes from the HUD ring (`GAME.hud.bubbleRatio`). Player-facing BLK text is now BMR (Block Materiel Rifle); internal ids stay `BLK`.
- **Equivalence reference: `12651fe` (v48 on `main`; a fast-forward, so no merge commit)** for `equiv.py` and every scenario including `draw`. Older references (7e05c74, 386c2c1) are retired: v48 intentionally changed artillery, the HUD and drawing.
- **Conformance:** `python3 tests/conformance/run.py` shows 4 FAIL (`limits`, `force-limits-*`) that also fail before v48; they are not art regressions. Do not commit the regenerated `docs/audit/design-rules.*` unless that is your task.
- **Still open from before the art work (Claude's lane, untouched):** 4.3 wrapper folds (35 remaining), 4.4 legacy moves, 5.2/5.3, adaptive resolution (needs Tyler's real-device Shift+P/Shift+B), Card Editor Generation rows. See `docs/code-review.md`.
- **Dev keys:** Shift+T tuning; Shift+P/F4 perf snapshot; Shift+L/K +50 levels; Shift+B/1-4 benchmark.
- **Next command:** `python3 tools/smoke.py && python3 tools/equiv.py --ref 12651fe`
